// I-107 of `M01 TEST-PLAN` section 1.2 with the OP-ADMIN-01..03 halves that `TASK-BREAKDOWN.md`
// T01-008 owns (acceptance: "create/deactivate/reactivate/PIN reset pass"), plus the two surfaces
// C01-05 added for the screens: `listOwnEnrollments` (the join screen reads the teacher name
// through it, F-132) and the sign-in refusal an inactive account must meet.
//
// BLOCKED in this checkout without a database: `TEST-PLAN.md` section 2 runs integration against a
// disposable Neon branch. The suite self-skips and says so in its name; with `DATABASE_URL` and
// `AUTH_SECRET` set, `npm run test:integration` executes every scenario against that branch.
// Fixtures carry a per-run suffix and are deleted afterwards, so the branch is left as it was found.
//
// Three notes on how the scenarios reach the operations:
// - A-12 is the "only active administrator" rule, so the case can only exist while one fixture
//   administrator *is* the only active one. The suite therefore parks every other active
//   administrator as `inactive` for the duration of that one test and restores them in a `finally`,
//   writing the restore directly rather than through the operation (which needs an active caller
//   of its own). On a disposable branch, as `TEST-PLAN.md` section 2 requires, there are none to
//   park; on a branch seeded for the demo screens there is one, and it is put back.
// - an administrative reset leaves its target `reset_required` with `must_change_credential` set,
//   and `requireRole` refuses a flagged session (A-08). The scenario therefore completes the flow
//   the way a user does - `action:auth.changeCredential` with the installed secret - before the
//   later scenarios read that student's own surfaces again.
// - the active academic year is reused when the branch already has one, and created only when it
//   has none, because `academic_years_one_active` allows exactly one.
//
// Not asserted here: the audit row of F-133 (`audit_logs` has no table in M01) and the per-hour
// limits of OP-ADMIN-01 (F-124).

import { and, eq, inArray, isNull } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { hashCredential, verifyCredential } from '@/platform/auth/credential-hash';
import { sha256Hex } from '@/platform/auth/digest';
import {
  academicYears,
  accounts,
  classEnrollments,
  classes,
  loginAttempts,
  sessions,
  subjects,
  users,
} from '@/platform/db/schema';
import { AppError } from '@/platform/errors/app-error';
import type { Db } from '@/platform/db/client';
import type { Auth } from '@/platform/auth/server';
import type { Actor, Role } from '@/modules/identity/policy';

const configured = Boolean(process.env.DATABASE_URL && process.env.AUTH_SECRET);
const suite = configured ? describe : describe.skip;

/*
 * The digest of an identifier for the teardown, spelled the way `modules/identity/throttle.ts`
 * computes `identifier_hash` (`AUTH-RBAC.md` section 7 rule 3). The module itself cannot be
 * imported while the environment is missing: it reaches the database client on load.
 */
const identifierHashOf = (identifier: string): string => sha256Hex(identifier.trim().toLowerCase());

type CreateStaff = (headers: Headers, input: unknown) => Promise<{ readonly user_id: string }>;
type SetUserStatus = (headers: Headers, input: unknown) => Promise<{ readonly ok: true }>;
type ResetCredential = (headers: Headers, input: unknown) => Promise<{ readonly must_change: true }>;
type ChangeCredential = (headers: Headers, input: unknown) => Promise<{ readonly ok: true }>;
type CreateClass = (headers: Headers, input: unknown) => Promise<{ readonly class_id: string }>;
type AddStudent = (headers: Headers, input: unknown) => Promise<{ readonly enrollment_id: string }>;
type ListOwnEnrollments = (
  headers: Headers,
) => Promise<
  readonly { readonly class_id: string; readonly class_name: string; readonly teacher_name: string }[]
>;
type RequireRole = (headers: Headers, ...roles: readonly Role[]) => Promise<Actor>;
type SignIn = (
  headers: Headers,
  input: unknown,
) => Promise<{ readonly redirect: string; readonly mustChangeCredential: boolean }>;

interface Harness {
  readonly db: Db;
  readonly auth: Auth;
  readonly createStaff: CreateStaff;
  readonly setUserStatus: SetUserStatus;
  readonly resetCredential: ResetCredential;
  readonly changeCredential: ChangeCredential;
  readonly createClass: CreateClass;
  readonly addStudent: AddStudent;
  readonly listOwnEnrollments: ListOwnEnrollments;
  readonly signInStaff: SignIn;
  readonly signInStudent: SignIn;
  readonly requireRole: RequireRole;
}

let harness: Harness;
let fixtures: {
  readonly adminEmail: string;
  readonly adminSecret: string;
  readonly secondAdminEmail: string;
  readonly secondAdminSecret: string;
  readonly teacherEmail: string;
  readonly teacherSecret: string;
  readonly otherTeacherEmail: string;
  readonly otherTeacherSecret: string;
  readonly adminId: string;
  readonly secondAdminId: string;
  readonly teacherId: string;
  readonly otherTeacherId: string;
  readonly studentId: string;
  readonly otherStudentId: string;
  readonly outsiderId: string;
  readonly studentUsername: string;
  readonly studentPin: string;
  readonly otherStudentUsername: string;
  readonly otherStudentPin: string;
  readonly outsiderUsername: string;
  readonly outsiderPin: string;
  readonly identifierHashes: string[];
  readonly userIds: string[];
  readonly subjectId: string;
  readonly academicYearId: string;
  readonly ownsYear: boolean;
  readonly teacherClassId: string;
  readonly otherClassId: string;
};

const RUN = Math.random().toString(36).slice(2, 8);

/** A user identifier no row carries, for the "target does not resolve" refusals. */
const NEVER_EXISTED = '00000000-0000-4000-8000-000000000000';

/** Every account this scenario creates through the operation, so the teardown deletes its rows. */
const createdUserIds: string[] = [];

/** Administrators parked during the A-12 case, so the `finally` restores exactly those. */
const parkedAdmins: string[] = [];

/** The refusal of a call that must fail: the code, the status and the fields come as one value. */
async function refusalOf(call: () => Promise<unknown>): Promise<AppError> {
  try {
    await call();
  } catch (error) {
    if (error instanceof AppError) return error;
    throw error;
  }
  throw new Error('the call did not fail');
}

/**
 * The `Cookie` request header of a fresh session, taken from the library's own sign-in: a student
 * identifier goes through the username path (OP-AUTH-01), a staff email through the email path
 * (OP-AUTH-02).
 */
async function sessionCookie(
  body: { username: string; password: string } | { email: string; password: string },
): Promise<Headers> {
  const signedIn =
    'email' in body
      ? await harness.auth.api.signInEmail({ body, returnHeaders: true })
      : await harness.auth.api.signInUsername({ body, returnHeaders: true });
  const raw = signedIn.headers?.get('set-cookie');
  if (!raw) throw new Error('the sign-in returned no cookie');
  return new Headers({ cookie: raw.split(';')[0] ?? '' });
}

/*
 * The application's own sign-ins, not the library's: `OP-AUTH-01`/`OP-AUTH-02` are where the state
 * of the account is judged - an inactive account is refused there (`AUTH-RBAC.md` section 1) while
 * the library below them would still hand out a session - and where a flagged account is answered
 * with the change-credential path instead of its role home.
 */
async function studentSignIn(identifier: string, secret: string) {
  return harness.signInStudent(new Headers(), { identifier, secret });
}

async function staffSignIn(email: string, secret: string) {
  return harness.signInStaff(new Headers(), { email, secret });
}

/** The user row of an identifier. */
async function userOf(userId: string) {
  const [row] = await harness.db.select().from(users).where(eq(users.id, userId));
  return row;
}

/** The credential row of a user. */
async function credentialOf(userId: string) {
  const [row] = await harness.db
    .select()
    .from(accounts)
    .where(and(eq(accounts.user_id, userId), eq(accounts.provider_id, 'credential')));
  return row;
}

/** The live (unrevoked) sessions of a user. */
async function liveSessionsOf(userId: string) {
  return harness.db
    .select({ id: sessions.id })
    .from(sessions)
    .where(and(eq(sessions.user_id, userId), isNull(sessions.revoked_at)));
}

/** Every session row of a user, live or revoked. */
async function allSessionsOf(userId: string) {
  return harness.db.select({ id: sessions.id }).from(sessions).where(eq(sessions.user_id, userId));
}

/** The enrollment rows of a class, live or removed. */
async function enrollmentsOf(classId: string) {
  return harness.db
    .select({ id: classEnrollments.id })
    .from(classEnrollments)
    .where(eq(classEnrollments.class_id, classId));
}

suite('admin lifecycle integration: create, deactivate, reset and A-12 (needs a disposable Neon DATABASE_URL)', () => {
  let adminHeaders: Headers;
  let teacherHeaders: Headers;
  let otherTeacherHeaders: Headers;
  let studentHeaders: Headers;
  let outsiderHeaders: Headers;

  beforeAll(async () => {
    const [{ db }, { auth }, admin, classesService, identity] = await Promise.all([
      import('@/platform/db/client'),
      import('@/platform/auth/server'),
      import('@/modules/admin/service'),
      import('@/modules/classes/service'),
      import('@/modules/identity/policy'),
    ]);
    const identityService = await import('@/modules/identity/service');
    harness = {
      db,
      auth,
      createStaff: admin.createStaff,
      setUserStatus: admin.setUserStatus,
      resetCredential: admin.resetCredential,
      changeCredential: identityService.changeCredential,
      createClass: classesService.createClass,
      addStudent: classesService.addStudent,
      listOwnEnrollments: classesService.listOwnEnrollments,
      signInStaff: identityService.signInStaff,
      signInStudent: identityService.signInStudent,
      requireRole: identity.requireRole,
    };

    const adminEmail = `admin-a-${RUN}@example.test`;
    const secondAdminEmail = `admin-b-${RUN}@example.test`;
    const teacherEmail = `guru-${RUN}@example.test`;
    const otherTeacherEmail = `guru-lain-${RUN}@example.test`;
    const studentUsername = `c0501${RUN}`;
    const otherStudentUsername = `c0502${RUN}`;
    const outsiderUsername = `c0503${RUN}`;
    const adminSecret = 'rahasia-admin-a-2026';
    const secondAdminSecret = 'rahasia-admin-b-2026';
    const teacherSecret = 'rahasia-guru-2026';
    const otherTeacherSecret = 'rahasia-guru-lain-2026';
    const studentPin = '246810';
    const otherStudentPin = '135791';
    const outsiderPin = '975310';

    const inserted = await db
      .insert(users)
      .values([
        { name: 'Admin A C01-05', email: adminEmail, role: 'admin', status: 'active' },
        { name: 'Admin B C01-05', email: secondAdminEmail, role: 'admin', status: 'active' },
        { name: 'Guru C01-05', email: teacherEmail, role: 'teacher', status: 'active' },
        { name: 'Guru Lain C01-05', email: otherTeacherEmail, role: 'teacher', status: 'active' },
        { name: 'Siswa C01-05', username_nisn: studentUsername, role: 'student', status: 'active' },
        {
          name: 'Siswa Lain C01-05',
          username_nisn: otherStudentUsername,
          role: 'student',
          status: 'active',
        },
        {
          name: 'Siswa Luar C01-05',
          username_nisn: outsiderUsername,
          role: 'student',
          status: 'active',
        },
      ])
      .returning({ id: users.id });

    const [adminId, secondAdminId, teacherId, otherTeacherId, studentId, otherStudentId, outsiderId] =
      inserted.map((row) => row.id) as [string, string, string, string, string, string, string];

    const secrets = [
      adminSecret,
      secondAdminSecret,
      teacherSecret,
      otherTeacherSecret,
      studentPin,
      otherStudentPin,
      outsiderPin,
    ];
    const hashes = await Promise.all(secrets.map((secret) => hashCredential(secret)));
    await db.insert(accounts).values(
      inserted.map((row, index) => ({
        user_id: row.id,
        provider_id: 'credential',
        account_id: row.id,
        password_hash: hashes[index] ?? '',
        password_updated_at: new Date(),
      })),
    );

    const [subject] = await db
      .insert(subjects)
      .values({ code: `C0501${RUN}`.toUpperCase(), name: 'Dasar Teknik C01-05' })
      .returning({ id: subjects.id });

    // `academic_years_one_active` allows exactly one active year: reuse the branch's when it has
    // one, otherwise create the fixture the run needs.
    const [existingActive] = await db
      .select({ id: academicYears.id })
      .from(academicYears)
      .where(eq(academicYears.is_active, true))
      .limit(1);
    let ownsYear = false;
    let academicYearId = existingActive?.id ?? '';
    if (!existingActive) {
      const [createdYear] = await db
        .insert(academicYears)
        .values({
          name: `TA-active-${RUN}`,
          starts_on: new Date('2025-07-01T00:00:00.000Z'),
          ends_on: new Date('2026-06-30T00:00:00.000Z'),
          is_active: true,
        })
        .returning({ id: academicYears.id });
      academicYearId = createdYear?.id ?? '';
      ownsYear = true;
    }

    fixtures = {
      adminEmail,
      adminSecret,
      secondAdminEmail,
      secondAdminSecret,
      teacherEmail,
      teacherSecret,
      otherTeacherEmail,
      otherTeacherSecret,
      adminId,
      secondAdminId,
      teacherId,
      otherTeacherId,
      studentId,
      otherStudentId,
      outsiderId,
      studentUsername,
      studentPin,
      otherStudentUsername,
      otherStudentPin,
      outsiderUsername,
      outsiderPin,
      identifierHashes: [
        adminEmail,
        secondAdminEmail,
        teacherEmail,
        otherTeacherEmail,
        studentUsername,
        otherStudentUsername,
        outsiderUsername,
      ].map((identifier) => identifierHashOf(identifier)),
      userIds: inserted.map((row) => row.id),
      subjectId: subject?.id ?? '',
      academicYearId,
      ownsYear,
      teacherClassId: '',
      otherClassId: '',
    };

    /*
     * Five sessions, one per acting account: the administrator and the two teachers through the
     * email path (OP-AUTH-02), the student and the outsider through the username path (OP-AUTH-01).
     * The second administrator is a target, never a caller, and the second class below is created by
     * the administrator on behalf of the second teacher, because `createClass` takes `teacher_id`
     * only from an administrator.
     */
    const [adminSession, teacher, otherTeacher, student, outsider] = await Promise.all([
      sessionCookie({ email: adminEmail, password: adminSecret }),
      sessionCookie({ email: teacherEmail, password: teacherSecret }),
      sessionCookie({ email: otherTeacherEmail, password: otherTeacherSecret }),
      sessionCookie({ username: studentUsername, password: studentPin }),
      sessionCookie({ username: outsiderUsername, password: outsiderPin }),
    ]);
    adminHeaders = adminSession;
    teacherHeaders = teacher;
    otherTeacherHeaders = otherTeacher;
    studentHeaders = student;
    outsiderHeaders = outsider;

    // Two classes, one per owner, each with one student: the reset ownership rule of OP-ADMIN-03
    // reaches the student of the caller's class and nobody else's.
    const teacherClass = await harness.createClass(teacherHeaders, {
      name: `KELAS 1 ${RUN}`,
      subject_id: fixtures.subjectId,
      academic_year_id: fixtures.academicYearId,
    });
    const otherClass = await harness.createClass(adminHeaders, {
      name: `KELAS 2 ${RUN}`,
      teacher_id: fixtures.otherTeacherId,
      subject_id: fixtures.subjectId,
      academic_year_id: fixtures.academicYearId,
    });
    fixtures = {
      ...fixtures,
      teacherClassId: teacherClass.class_id,
      otherClassId: otherClass.class_id,
    };
    await harness.addStudent(teacherHeaders, {
      class_id: teacherClass.class_id,
      username_nisn: studentUsername,
    });
    await harness.addStudent(otherTeacherHeaders, {
      class_id: otherClass.class_id,
      username_nisn: otherStudentUsername,
    });
  }, 120_000);

  afterAll(async () => {
    if (!harness) return;
    const { db } = harness;
    // Parked administrators first: the restore is what leaves the branch as it was found.
    if (parkedAdmins.length > 0) {
      await db.update(users).set({ status: 'active' }).where(inArray(users.id, parkedAdmins));
      parkedAdmins.length = 0;
    }
    const userIds = [...fixtures.userIds, ...createdUserIds];
    /*
     * Every class a fixture account teaches, captured by owner rather than by identifier: a run
     * that failed midway still tears down what it created. The order is the order the foreign keys
     * demand - enrollments, then classes (`class_codes` and the enrollments of a removed class
     * cascade), then users, whose `classes_teacher_id_fkey` is RESTRICT.
     */
    if (userIds.length > 0) {
      const owned = await db
        .select({ id: classes.id })
        .from(classes)
        .where(inArray(classes.teacher_id, userIds));
      const classIds = owned.map((row) => row.id);
      if (classIds.length > 0) {
        await db.delete(classEnrollments).where(inArray(classEnrollments.class_id, classIds));
        await db.delete(classes).where(inArray(classes.id, classIds));
      }
      await db.delete(users).where(inArray(users.id, userIds));
    }
    if (fixtures.identifierHashes.length > 0) {
      await db
        .delete(loginAttempts)
        .where(inArray(loginAttempts.identifier_hash, fixtures.identifierHashes));
    }
    await db.delete(subjects).where(eq(subjects.id, fixtures.subjectId));
    if (fixtures.ownsYear) {
      await db.delete(academicYears).where(eq(academicYears.id, fixtures.academicYearId));
    }
  }, 120_000);

  it('OP-ADMIN-01: creates a teacher and an administrator with their first credential', async () => {
    const teacherEmail = `baru-guru-${RUN}@example.test`;
    const teacherSecret = 'rahasia-baru-1';
    const created = await harness.createStaff(adminHeaders, {
      name: '  Guru Baru C01-05  ',
      email: `  ${teacherEmail.toUpperCase()}  `,
      role: 'teacher',
      initial_secret: teacherSecret,
    });
    createdUserIds.push(created.user_id);
    const row = await userOf(created.user_id);
    expect(row?.name).toBe('Guru Baru C01-05');
    expect(row?.email).toBe(teacherEmail);
    expect(row?.role).toBe('teacher');
    expect(row?.status).toBe('active');
    expect(row?.must_change_credential).toBe(false);
    const credential = await credentialOf(created.user_id);
    expect(await verifyCredential(credential?.password_hash, teacherSecret)).toBe(true);
    // The account the operation created is a complete one: its first sign-in lands on the teacher
    // home (`ROLE_HOME.teacher`), with no forced change, because an administrator handed the secret
    // over in person.
    expect(await staffSignIn(teacherEmail, teacherSecret)).toEqual({
      redirect: '/guru',
      mustChangeCredential: false,
    });
    // The eight-character boundary floor is a teacher's, not the administrator creation floor.
    const short = await harness.createStaff(adminHeaders, {
      name: 'Guru Pendek C01-05',
      email: `guru-pendek-${RUN}@example.test`,
      role: 'teacher',
      initial_secret: '12345678',
    });
    createdUserIds.push(short.user_id);

    const adminEmail = `baru-admin-${RUN}@example.test`;
    const refused = await refusalOf(() =>
      harness.createStaff(adminHeaders, {
        name: 'Admin Baru C01-05',
        email: adminEmail,
        role: 'admin',
        initial_secret: 'a'.repeat(11),
      }),
    );
    expect(refused.code).toBe('VALIDATION_FAILED');
    expect(refused.fields?.initial_secret).toBe('Kata sandi administrator minimal 12 karakter.');
    // The refusal wrote nothing.
    const leaked = await harness.db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, adminEmail));
    expect(leaked).toHaveLength(0);

    const adminCreated = await harness.createStaff(adminHeaders, {
      name: 'Admin Baru C01-05',
      email: adminEmail,
      role: 'admin',
      initial_secret: 'rahasia-baru-administrator',
    });
    createdUserIds.push(adminCreated.user_id);
    expect((await userOf(adminCreated.user_id))?.role).toBe('admin');
  }, 60_000);

  it('OP-ADMIN-01: refuses a duplicate address, a student role and a caller without the admin role', async () => {
    const duplicate = await refusalOf(() =>
      harness.createStaff(adminHeaders, {
        name: 'Guru Kembar C01-05',
        email: fixtures.teacherEmail.toUpperCase(),
        role: 'teacher',
        initial_secret: 'rahasia-kembar-1',
      }),
    );
    expect(duplicate.code).toBe('CONFLICT');
    expect(duplicate.fields?.email).toBe('Email sudah dipakai akun lain.');

    const studentRole = await refusalOf(() =>
      harness.createStaff(adminHeaders, {
        name: 'Siswa Lewat Admin',
        email: `siswa-admin-${RUN}@example.test`,
        role: 'student',
        initial_secret: '123456',
      }),
    );
    expect(studentRole.code).toBe('VALIDATION_FAILED');
    expect(studentRole.fields?.role).toBeDefined();

    const asTeacher = await refusalOf(() =>
      harness.createStaff(teacherHeaders, {
        name: 'Guru Dari Guru',
        email: `guru-dari-guru-${RUN}@example.test`,
        role: 'teacher',
        initial_secret: 'rahasia-guru-baru',
      }),
    );
    expect(asTeacher.code).toBe('FORBIDDEN');
  }, 60_000);

  it('OP-ADMIN-02: deactivation revokes sessions and refuses sign-in; reactivation restores both', async () => {
    const before = await enrollmentsOf(fixtures.teacherClassId);
    expect(await liveSessionsOf(fixtures.studentId)).not.toHaveLength(0);

    expect(
      (
        await harness.setUserStatus(adminHeaders, {
          user_id: fixtures.studentId,
          status: 'inactive',
        })
      ).ok,
    ).toBe(true);
    expect((await userOf(fixtures.studentId))?.status).toBe('inactive');
    expect(await liveSessionsOf(fixtures.studentId)).toHaveLength(0);
    // The cookie the student already held no longer resolves.
    const stale = await refusalOf(() => harness.requireRole(studentHeaders, 'student'));
    expect(stale.code).toBe('AUTH_REQUIRED');
    // And a fresh sign-in with the correct PIN is refused by the sign-in itself, which is where the
    // state of the account is judged: the correct credential of a deactivated account is
    // `FORBIDDEN`, and the session the library had already created is dropped with it
    // (`modules/identity` `settleSignIn`).
    const deactivated = await refusalOf(() =>
      studentSignIn(fixtures.studentUsername, fixtures.studentPin),
    );
    expect(deactivated.code).toBe('FORBIDDEN');
    expect(await liveSessionsOf(fixtures.studentId)).toHaveLength(0);
    // Nothing was deleted: the enrollment and the session rows survive the deactivation.
    expect(await enrollmentsOf(fixtures.teacherClassId)).toHaveLength(before.length);
    expect((await allSessionsOf(fixtures.studentId)).length).toBeGreaterThan(0);

    // Setting the state the account already holds is a no-op that still answers ok.
    expect(
      (
        await harness.setUserStatus(adminHeaders, {
          user_id: fixtures.studentId,
          status: 'inactive',
        })
      ).ok,
    ).toBe(true);
    expect((await userOf(fixtures.studentId))?.status).toBe('inactive');

    expect(
      (
        await harness.setUserStatus(adminHeaders, {
          user_id: fixtures.studentId,
          status: 'active',
        })
      ).ok,
    ).toBe(true);
    expect((await userOf(fixtures.studentId))?.status).toBe('active');
    // The reactivated account signs in again and lands on its role home.
    expect(await studentSignIn(fixtures.studentUsername, fixtures.studentPin)).toEqual({
      redirect: '/siswa',
      mustChangeCredential: false,
    });
    studentHeaders = await sessionCookie({
      username: fixtures.studentUsername,
      password: fixtures.studentPin,
    });
    expect((await harness.requireRole(studentHeaders, 'student')).userId).toBe(fixtures.studentId);

    const unknown = await refusalOf(() =>
      harness.setUserStatus(adminHeaders, { user_id: NEVER_EXISTED, status: 'inactive' }),
    );
    expect(unknown.code).toBe('VALIDATION_FAILED');
    expect(unknown.fields?.user_id).toBe('Pengguna tidak dikenali.');

    const asTeacher = await refusalOf(() =>
      harness.setUserStatus(teacherHeaders, { user_id: fixtures.studentId, status: 'inactive' }),
    );
    expect(asTeacher.code).toBe('FORBIDDEN');
  }, 90_000);

  it('I-107 / A-12: the only active administrator cannot be deactivated, and keeps its session', async () => {
    // Park every other active administrator, so this fixture administrator is the last one.
    const others = await harness.db
      .select({ id: users.id })
      .from(users)
      .where(and(eq(users.role, 'admin'), eq(users.status, 'active')));
    const self = await harness.requireRole(adminHeaders, 'admin');
    for (const other of others) {
      if (other.id === self.userId) continue;
      parkedAdmins.push(other.id);
      await harness.db.update(users).set({ status: 'inactive' }).where(eq(users.id, other.id));
    }

    try {
      const refused = await refusalOf(() =>
        harness.setUserStatus(adminHeaders, { user_id: self.userId, status: 'inactive' }),
      );
      expect(refused.code).toBe('CONFLICT');
      expect(refused.fields?.status).toBe('Administrator terakhir tidak dapat dinonaktifkan.');
      // The account is untouched, and its session survived the refused call.
      expect((await userOf(self.userId))?.status).toBe('active');
      expect(await liveSessionsOf(self.userId)).not.toHaveLength(0);
      expect((await harness.requireRole(adminHeaders, 'admin')).userId).toBe(self.userId);
      // The same target with the state it already holds is a no-op, not a refusal.
      expect(
        (await harness.setUserStatus(adminHeaders, { user_id: self.userId, status: 'active' })).ok,
      ).toBe(true);
    } finally {
      if (parkedAdmins.length > 0) {
        await harness.db
          .update(users)
          .set({ status: 'active' })
          .where(inArray(users.id, parkedAdmins));
        parkedAdmins.length = 0;
      }
    }
  }, 90_000);

  it('OP-ADMIN-03: an administrator reset installs the secret, forces the change and revokes sessions', async () => {
    expect(await liveSessionsOf(fixtures.studentId)).not.toHaveLength(0);

    const newPin = '112233';
    expect(
      (
        await harness.resetCredential(adminHeaders, {
          user_id: fixtures.studentId,
          new_secret: newPin,
        })
      ).must_change,
    ).toBe(true);
    const row = await userOf(fixtures.studentId);
    expect(row?.must_change_credential).toBe(true);
    // The status becomes `reset_required` from `active`, satisfying the flag implication of
    // `DATABASE-CONSTRAINTS.md` section 2.
    expect(row?.status).toBe('reset_required');
    expect(await liveSessionsOf(fixtures.studentId)).toHaveLength(0);
    // The installed secret is the one the account now holds, and the previous one is gone.
    const credential = await credentialOf(fixtures.studentId);
    expect(await verifyCredential(credential?.password_hash, newPin)).toBe(true);
    expect(await verifyCredential(credential?.password_hash, fixtures.studentPin)).toBe(false);
    // The installed secret signs in and is sent to the change-credential page, not the role home;
    // the previous secret is gone.
    expect(await studentSignIn(fixtures.studentUsername, newPin)).toEqual({
      redirect: '/ganti-sandi',
      mustChangeCredential: true,
    });
    const oldSecret = await refusalOf(() =>
      studentSignIn(fixtures.studentUsername, fixtures.studentPin),
    );
    expect(oldSecret.code).toBe('AUTH_REQUIRED');
    // The flagged session is refused by a guarded operation until the user changes the credential
    // (A-08), and the change itself is the way out.
    studentHeaders = await sessionCookie({
      username: fixtures.studentUsername,
      password: newPin,
    });
    const flagged = await refusalOf(() => harness.requireRole(studentHeaders, 'student'));
    expect(flagged.code).toBe('FORBIDDEN');
    expect(
      (await harness.changeCredential(studentHeaders, { current: newPin, next: '778899' })).ok,
    ).toBe(true);
    expect((await userOf(fixtures.studentId))?.must_change_credential).toBe(false);
    expect((await harness.requireRole(studentHeaders, 'student')).userId).toBe(fixtures.studentId);

    // The floor of the new secret is the target's own role policy, not the operation's.
    const tooShort = await refusalOf(() =>
      harness.resetCredential(adminHeaders, { user_id: fixtures.studentId, new_secret: '12345' }),
    );
    expect(tooShort.code).toBe('VALIDATION_FAILED');
    expect(tooShort.fields?.new_secret).toBeDefined();
    const staffFloor = await refusalOf(() =>
      harness.resetCredential(adminHeaders, {
        user_id: fixtures.secondAdminId,
        new_secret: '1234567',
      }),
    );
    expect(staffFloor.code).toBe('VALIDATION_FAILED');
    expect(staffFloor.fields?.new_secret).toBe('Kata sandi minimal 8 karakter.');

    const unknown = await refusalOf(() =>
      harness.resetCredential(adminHeaders, { user_id: NEVER_EXISTED, new_secret: newPin }),
    );
    expect(unknown.code).toBe('VALIDATION_FAILED');
    expect(unknown.fields?.user_id).toBe('Pengguna tidak dikenali.');

    // A student holds no administrative reach at all.
    const asStudent = await refusalOf(() =>
      harness.resetCredential(studentHeaders, { user_id: fixtures.studentId, new_secret: newPin }),
    );
    expect(asStudent.code).toBe('FORBIDDEN');
  }, 90_000);


  it('OP-ADMIN-03: a reset does not reactivate an inactive account', async () => {
    // The session the outsider holds is live before the deactivation and dead after it.
    expect((await harness.requireRole(outsiderHeaders, 'student')).userId).toBe(
      fixtures.outsiderId,
    );
    await harness.setUserStatus(adminHeaders, {
      user_id: fixtures.outsiderId,
      status: 'inactive',
    });
    await harness.resetCredential(adminHeaders, {
      user_id: fixtures.outsiderId,
      new_secret: '667788',
    });
    const row = await userOf(fixtures.outsiderId);
    expect(row?.status).toBe('inactive');
    expect(row?.must_change_credential).toBe(true);
    // The credential is not the gate: the state is.
    const stillInactive = await refusalOf(() => studentSignIn(fixtures.outsiderUsername, '667788'));
    expect(stillInactive.code).toBe('FORBIDDEN');
    await harness.setUserStatus(adminHeaders, { user_id: fixtures.outsiderId, status: 'active' });
    expect(await studentSignIn(fixtures.outsiderUsername, '667788')).toEqual({
      redirect: '/ganti-sandi',
      mustChangeCredential: true,
    });
    // The reset left the flag set, so the account signs in and is sent through the change the flag
    // demands. That is the same composition the student went through above, on a reactivated
    // account.
    const reactivated = await sessionCookie({
      username: fixtures.outsiderUsername,
      password: '667788',
    });
    expect(
      (await harness.changeCredential(reactivated, { current: '667788', next: '888999' })).ok,
    ).toBe(true);
    expect((await userOf(fixtures.outsiderId))?.must_change_credential).toBe(false);
    // With the flag cleared, the same account signs in and reaches its role home.
    expect(await studentSignIn(fixtures.outsiderUsername, '888999')).toEqual({
      redirect: '/siswa',
      mustChangeCredential: false,
    });
  }, 90_000);


  it('listOwnEnrollments: the student reads class and teacher names, and nothing else', async () => {
    // The student's own view is what the join screen and the student home read (F-132).
    expect(await harness.listOwnEnrollments(studentHeaders)).toEqual([
      expect.objectContaining({
        class_id: fixtures.teacherClassId,
        class_name: `KELAS 1 ${RUN}`,
        teacher_name: 'Guru C01-05',
      }),
    ]);
    // Each student reads exactly their own class: the second one belongs to the other student.
    const other = await sessionCookie({
      username: fixtures.otherStudentUsername,
      password: fixtures.otherStudentPin,
    });
    expect(await harness.listOwnEnrollments(other)).toEqual([
      expect.objectContaining({ class_id: fixtures.otherClassId, class_name: `KELAS 2 ${RUN}` }),
    ]);
    // A student enrolled in nothing at all reads an empty list rather than a refusal.
    const noClass = await sessionCookie({
      username: fixtures.outsiderUsername,
      password: '888999',
    });
    expect(await harness.listOwnEnrollments(noClass)).toEqual([]);
    const asTeacher = await refusalOf(() => harness.listOwnEnrollments(teacherHeaders));
    expect(asTeacher.code).toBe('FORBIDDEN');
  }, 60_000);

  it('OP-ADMIN-03: a teacher reaches a student of their own class and nobody else', async () => {
    expect(
      (
        await harness.resetCredential(teacherHeaders, {
          user_id: fixtures.studentId,
          new_secret: '445566',
        })
      ).must_change,
    ).toBe(true);
    expect(await verifyCredential((await credentialOf(fixtures.studentId))?.password_hash, '445566')).toBe(
      true,
    );

    // The second class is not this teacher's, so its student is out of reach.
    const foreign = await refusalOf(() =>
      harness.resetCredential(teacherHeaders, {
        user_id: fixtures.otherStudentId,
        new_secret: '445566',
      }),
    );
    expect(foreign.code).toBe('FORBIDDEN');
    // Neither is staff, whatever class it is.
    const staff = await refusalOf(() =>
      harness.resetCredential(teacherHeaders, {
        user_id: fixtures.teacherId,
        new_secret: '445566',
      }),
    );
    expect(staff.code).toBe('FORBIDDEN');
    // The refusals wrote nothing.
    expect((await userOf(fixtures.otherStudentId))?.must_change_credential).toBe(false);
    expect(await verifyCredential((await credentialOf(fixtures.teacherId))?.password_hash, fixtures.teacherSecret)).toBe(
      true,
    );
  }, 90_000);
});