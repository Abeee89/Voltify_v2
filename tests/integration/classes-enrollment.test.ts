// I-108 and I-109 of `M01 TEST-PLAN` section 1.2, with the OP-CLASS-01..08 halves that
// `TASK-BREAKDOWN.md` T01-007 owns (acceptance: "create/join/enroll/roster/rotate integration tests
// pass; duplicate and expired codes return CONFLICT").
//
// BLOCKED in this checkout without a database: `TEST-PLAN.md` section 2 runs integration against a
// disposable Neon branch. The suite self-skips and says so in its name; with `DATABASE_URL` and
// `AUTH_SECRET` set, `npm run integration` executes every scenario below against that branch.
// Fixtures carry a per-run suffix and are deleted afterwards, so the branch is left as it was found.
//
// Two notes on how the scenarios reach the operations:
// - the active academic year is reused when the branch already has one (a seeded branch later in
//   M01 does), and created only when it has none; `academic_years_one_active` would otherwise
//   refuse the insert;
// - an expired code is produced by writing `expires_at` into the past (`TEST-PLAN.md` section 2:
//   the clock is overridden by writing the row's own timestamp and asserting the override), the way
//   I-103 expires its lock.
//
// Not asserted here because M01 has no table for it: the per-hour limits of OP-CLASS-01/02/04/06
// (F-124) and the "assessment is still open" refusal of OP-CLASS-03 (F-126).

import { and, eq, inArray, isNull } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { hashCredential } from '@/platform/auth/credential-hash';
import { sha256Hex } from '@/platform/auth/digest';
import {
  academicYears,
  accounts,
  classCodes,
  classEnrollments,
  classes,
  loginAttempts,
  subjects,
  users,
} from '@/platform/db/schema';
import { AppError } from '@/platform/errors/app-error';
import type { Role } from '@/modules/identity/policy';
import type { Db } from '@/platform/db/client';
import type { Auth } from '@/platform/auth/server';

const configured = Boolean(process.env.DATABASE_URL && process.env.AUTH_SECRET);
const suite = configured ? describe : describe.skip;

/*
 * The digest of an identifier for the teardown, spelled the way `modules/identity/throttle.ts`
 * computes `identifier_hash` (`AUTH-RBAC.md` section 7 rule 3). The module itself cannot be
 * imported while the environment is missing: it reaches the database client on load.
 */
const identifierHashOf = (identifier: string): string => sha256Hex(identifier.trim().toLowerCase());

type CreateClass = (headers: Headers, input: unknown) => Promise<{ readonly class_id: string }>;
type UpdateClass = (headers: Headers, input: unknown) => Promise<{ readonly ok: true }>;
type ArchiveClass = (headers: Headers, input: unknown) => Promise<{ readonly ok: true }>;
type IssueCode = (
  headers: Headers,
  input: unknown,
) => Promise<{ readonly code: string; readonly expires_at: Date }>;
type RevokeCode = (headers: Headers, input: unknown) => Promise<{ readonly ok: true }>;
type JoinClass = (
  headers: Headers,
  input: unknown,
) => Promise<{ readonly class_id: string; readonly class_name: string }>;
type AddStudent = (headers: Headers, input: unknown) => Promise<{ readonly enrollment_id: string }>;
type RemoveStudent = (headers: Headers, input: unknown) => Promise<{ readonly ok: true }>;
type ListClasses = (headers: Headers) => Promise<{ readonly items: readonly { readonly class_id: string; readonly name: string }[] }>;
type GetClass = (headers: Headers, classId: string) => Promise<{ readonly class_id: string; readonly name: string }>;
type ListRoster = (
  headers: Headers,
  classId: string,
) => Promise<{
  readonly items: readonly {
    readonly enrollment_id: string;
    readonly student_id: string;
    readonly username_nisn: string;
    readonly enrolled_at: Date;
  }[];
}>;
type IsEnrolled = (studentId: string, classId: string) => Promise<boolean>;
type RequireRole = (headers: Headers, ...roles: readonly Role[]) => Promise<Actor>;

/** The actor `requireRole` returns: the session's user and role. */
interface Actor {
  readonly userId: string;
  readonly role: Role;
}

interface Harness {
  readonly db: Db;
  readonly auth: Auth;
  readonly createClass: CreateClass;
  readonly updateClass: UpdateClass;
  readonly archiveClass: ArchiveClass;
  readonly issueCode: IssueCode;
  readonly revokeCode: RevokeCode;
  readonly joinClass: JoinClass;
  readonly addStudent: AddStudent;
  readonly removeStudent: RemoveStudent;
  readonly listClassesForTeacher: ListClasses;
  readonly getClassForTeacher: GetClass;
  readonly listRoster: ListRoster;
  readonly isEnrolled: IsEnrolled;
  readonly requireRole: RequireRole;
}

let harness: Harness;
let fixtures: {
  readonly teacherEmail: string;
  readonly teacherSecret: string;
  readonly otherTeacherEmail: string;
  readonly otherTeacherSecret: string;
  readonly adminEmail: string;
  readonly adminSecret: string;
  readonly studentUsername: string;
  readonly studentPin: string;
  readonly otherStudentUsername: string;
  readonly otherStudentPin: string;
  readonly userIds: string[];
  readonly identifierHashes: string[];
  readonly subjectId: string;
  readonly academicYearId: string;
  readonly inactiveYearId: string;
  readonly ownsYear: boolean;
};

const RUN = Math.random().toString(36).slice(2, 8);
const DAY_MS = 24 * 60 * 60 * 1000;

/** A class identifier no row carries, for the byte-identical comparison of I-108. */
const NEVER_EXISTED = '00000000-0000-4000-8000-000000000000';

/** Every class this scenario creates, so the teardown deletes exactly its own rows. */
const createdClassIds: string[] = [];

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

/** What the client sees of a refusal, for the byte-identical comparison of I-108. */
function bodyOf(error: AppError): Record<string, unknown> {
  return { code: error.code, status: error.status, message: error.message, fields: error.fields };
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

/** The class row of a created class. */
async function classOf(classId: string) {
  const [row] = await harness.db.select().from(classes).where(eq(classes.id, classId));
  return row;
}

/** The live code row of a class, if any. */
async function liveCodeOf(classId: string) {
  const [row] = await harness.db
    .select()
    .from(classCodes)
    .where(and(eq(classCodes.class_id, classId), isNull(classCodes.revoked_at)));
  return row;
}

/** The enrollment rows of a class, live or removed. */
async function enrollmentsOf(classId: string) {
  return harness.db.select().from(classEnrollments).where(eq(classEnrollments.class_id, classId));
}

suite('classes integration: create, codes, join, roster and ownership (needs a disposable Neon DATABASE_URL)', () => {
  let teacherHeaders: Headers;
  let otherTeacherHeaders: Headers;
  let adminHeaders: Headers;
  let studentHeaders: Headers;
  let otherStudentHeaders: Headers;

  beforeAll(async () => {
    const [{ db }, { auth }, service, identity] = await Promise.all([
      import('@/platform/db/client'),
      import('@/platform/auth/server'),
      import('@/modules/classes/service'),
      import('@/modules/identity/policy'),
    ]);
    harness = {
      db,
      auth,
      createClass: service.createClass,
      updateClass: service.updateClass,
      archiveClass: service.archiveClass,
      issueCode: service.issueCode,
      revokeCode: service.revokeCode,
      joinClass: service.joinClass,
      addStudent: service.addStudent,
      removeStudent: service.removeStudent,
      listClassesForTeacher: service.listClassesForTeacher,
      getClassForTeacher: service.getClassForTeacher,
      listRoster: service.listRoster,
      isEnrolled: service.isEnrolled,
      requireRole: identity.requireRole,
    };

    const teacherEmail = `guru-a-${RUN}@example.test`;
    const otherTeacherEmail = `guru-b-${RUN}@example.test`;
    const adminEmail = `admin-${RUN}@example.test`;
    const studentUsername = `c0401${RUN}`;
    const otherStudentUsername = `c0402${RUN}`;
    const [teacherSecret, otherTeacherSecret, adminSecret, studentPin, otherStudentPin] = [
      'rahasia-guru-a-2026',
      'rahasia-guru-b-2026',
      'rahasia-admin-2026',
      '246810',
      '135791',
    ];

    const inserted = await db
      .insert(users)
      .values([
        { name: 'Guru A C01-04', email: teacherEmail, role: 'teacher', status: 'active' },
        { name: 'Guru B C01-04', email: otherTeacherEmail, role: 'teacher', status: 'active' },
        { name: 'Admin C01-04', email: adminEmail, role: 'admin', status: 'active' },
        { name: 'Siswa A C01-04', username_nisn: studentUsername, role: 'student', status: 'active' },
        {
          name: 'Siswa B C01-04',
          username_nisn: otherStudentUsername,
          role: 'student',
          status: 'active',
        },
      ])
      .returning({ id: users.id });

    const secrets = [teacherSecret, otherTeacherSecret, adminSecret, studentPin, otherStudentPin];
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
      .values({ code: `C0404${RUN}`.toUpperCase(), name: 'Dasar Teknik C01-04' })
      .returning({ id: subjects.id });
    const [inactiveYear] = await db
      .insert(academicYears)
      .values({
        name: `TA-inactive-${RUN}`,
        starts_on: new Date('2024-07-01T00:00:00.000Z'),
        ends_on: new Date('2025-06-30T00:00:00.000Z'),
        is_active: false,
      })
      .returning({ id: academicYears.id });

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
      teacherEmail,
      teacherSecret,
      otherTeacherEmail,
      otherTeacherSecret,
      adminEmail,
      adminSecret,
      studentUsername,
      studentPin,
      otherStudentUsername,
      otherStudentPin,
      userIds: inserted.map((row) => row.id),
      identifierHashes: [
        teacherEmail,
        otherTeacherEmail,
        adminEmail,
        studentUsername,
        otherStudentUsername,
      ].map((identifier) => identifierHashOf(identifier)),
      subjectId: subject?.id ?? '',
      academicYearId,
      inactiveYearId: inactiveYear?.id ?? '',
      ownsYear,
    };

    /*
     * Five sessions, one per fixture account: the student and the second student through the
     * username path (OP-AUTH-01), the two teachers and the administrator through the email path
     * (OP-AUTH-02).
     */
    const [teacher, otherTeacher, admin, student, otherStudent] = await Promise.all([
      sessionCookie({ email: teacherEmail, password: teacherSecret }),
      sessionCookie({ email: otherTeacherEmail, password: otherTeacherSecret }),
      sessionCookie({ email: adminEmail, password: adminSecret }),
      sessionCookie({ username: studentUsername, password: studentPin }),
      sessionCookie({ username: otherStudentUsername, password: otherStudentPin }),
    ]);
    teacherHeaders = teacher;
    otherTeacherHeaders = otherTeacher;
    adminHeaders = admin;
    studentHeaders = student;
    otherStudentHeaders = otherStudent;
  });

  afterAll(async () => {
    if (!configured) return;
    if (createdClassIds.length > 0) {
      await harness.db
        .delete(classEnrollments)
        .where(inArray(classEnrollments.class_id, createdClassIds));
      await harness.db.delete(classCodes).where(inArray(classCodes.class_id, createdClassIds));
      await harness.db.delete(classes).where(inArray(classes.id, createdClassIds));
    }
    await harness.db.delete(users).where(inArray(users.id, fixtures.userIds));
    await harness.db.delete(subjects).where(eq(subjects.id, fixtures.subjectId));
    await harness.db.delete(academicYears).where(eq(academicYears.id, fixtures.inactiveYearId));
    if (fixtures.ownsYear) {
      await harness.db.delete(academicYears).where(eq(academicYears.id, fixtures.academicYearId));
    }
    await harness.db
      .delete(loginAttempts)
      .where(inArray(loginAttempts.identifier_hash, fixtures.identifierHashes));
  });

  it('OP-CLASS-01/02/04/05: a teacher creates, renames, issues, rotates and revokes', async () => {
    const actor = await harness.requireRole(teacherHeaders, 'teacher');
    expect(actor.role).toBe('teacher');

    const created = await harness.createClass(teacherHeaders, {
      name: `X TITL 1 ${RUN}`,
      subject_id: fixtures.subjectId,
      academic_year_id: fixtures.academicYearId,
    });
    createdClassIds.push(created.class_id);
    const row = await classOf(created.class_id);
    expect(row?.teacher_id).toBe(actor.userId);
    expect(row?.archived_at).toBeNull();

    // FR-CLASS-004: one teacher owns several classes.
    const second = await harness.createClass(teacherHeaders, {
      name: `X TITL 2 ${RUN}`,
      subject_id: fixtures.subjectId,
      academic_year_id: fixtures.academicYearId,
    });
    createdClassIds.push(second.class_id);
    expect(second.class_id).not.toBe(created.class_id);

    // The unique name of a year and a teacher.
    const duplicate = await refusalOf(() =>
      harness.createClass(teacherHeaders, {
        name: `X TITL 1 ${RUN}`,
        subject_id: fixtures.subjectId,
        academic_year_id: fixtures.academicYearId,
      }),
    );
    expect(duplicate.code).toBe('CONFLICT');
    expect(duplicate.fields.name).toBe('Nama kelas sudah dipakai pada tahun ajaran ini.');

    // The reference rows of OP-CLASS-01.
    const wrongYear = await refusalOf(() =>
      harness.createClass(teacherHeaders, {
        name: `X TITL 3 ${RUN}`,
        subject_id: fixtures.subjectId,
        academic_year_id: fixtures.inactiveYearId,
      }),
    );
    expect(wrongYear.code).toBe('VALIDATION_FAILED');
    expect(wrongYear.fields.academic_year_id).toBe('Tahun ajaran ini sudah tidak aktif.');

    const unknownSubject = await refusalOf(() =>
      harness.createClass(teacherHeaders, {
        name: `X TITL 4 ${RUN}`,
        subject_id: NEVER_EXISTED,
        academic_year_id: fixtures.academicYearId,
      }),
    );
    expect(unknownSubject.fields.subject_id).toBe('Mata pelajaran tidak ditemukan atau tidak aktif.');

    // OP-CLASS-02: the owner renames, and a duplicate name is still refused.
    const renamed = await harness.updateClass(teacherHeaders, {
      class_id: created.class_id,
      name: `X TITL 1A ${RUN}`,
    });
    expect(renamed.ok).toBe(true);
    expect((await classOf(created.class_id))?.name).toBe(`X TITL 1A ${RUN}`);

    const duplicateRename = await refusalOf(() =>
      harness.updateClass(teacherHeaders, {
        class_id: created.class_id,
        name: `X TITL 2 ${RUN}`,
      }),
    );
    expect(duplicateRename.code).toBe('CONFLICT');
    expect((await classOf(created.class_id))?.name).toBe(`X TITL 1A ${RUN}`);

    // OP-CLASS-04: FR-CLASS-001 and the default lifetime of fourteen days.
    const issued = await harness.issueCode(teacherHeaders, { class_id: created.class_id });
    expect(issued.code).toMatch(/^[A-Z0-9]{6}$/);
    const lifetime = issued.expires_at.getTime() - Date.now();
    expect(lifetime).toBeGreaterThan(13.9 * DAY_MS);
    expect(lifetime).toBeLessThanOrEqual(14 * DAY_MS);
    expect(issued.expires_at.getTime()).toBeCloseTo(
      (await liveCodeOf(created.class_id))?.expires_at.getTime() ?? 0,
      -2,
    );

    // One live code per class: a second issue is CONFLICT unless it rotates.
    const liveExists = await refusalOf(() =>
      harness.issueCode(teacherHeaders, { class_id: created.class_id }),
    );
    expect(liveExists.code).toBe('CONFLICT');
    expect(liveExists.fields.class_id).toContain('sudah memiliki kode aktif');

    const rotated = await harness.issueCode(teacherHeaders, {
      class_id: created.class_id,
      rotate: true,
      ttl_days: 1,
    });
    expect(rotated.code).not.toBe(issued.code);
    expect(rotated.expires_at.getTime() - Date.now()).toBeLessThanOrEqual(DAY_MS);
    const codes = await harness.db
      .select()
      .from(classCodes)
      .where(eq(classCodes.class_id, created.class_id));
    expect(codes).toHaveLength(2);
    // FR-CLASS-006: the previous code is invalid at once, and it is kept as history.
    const previous = codes.find((code) => code.code === issued.code);
    expect(previous?.revoked_at).not.toBeNull();
    expect((await liveCodeOf(created.class_id))?.code).toBe(rotated.code);

    // OP-CLASS-05: the live code is revoked, and the same code cannot be revoked again.
    const live = codes.find((code) => code.code === rotated.code);
    expect((await harness.revokeCode(teacherHeaders, { code_id: live?.id ?? '' })).ok).toBe(true);
    const revokedTwice = await refusalOf(() =>
      harness.revokeCode(teacherHeaders, { code_id: live?.id ?? '' }),
    );
    expect(revokedTwice.code).toBe('NOT_FOUND');
    expect(revokedTwice.fields).toEqual({});
    // The code that rotating had already invalidated is refused the same way.
    const alreadyRevoked = await refusalOf(() =>
      harness.revokeCode(teacherHeaders, { code_id: previous?.id ?? '' }),
    );
    expect(alreadyRevoked.code).toBe('NOT_FOUND');
    expect(await liveCodeOf(created.class_id)).toBeUndefined();
  }, 60_000);

  it('OP-CLASS-06 and I-109: a live code enrolls once, and every dead code is CONFLICT', async () => {
    const student = await harness.requireRole(studentHeaders, 'student');
    const joinable = await harness.createClass(teacherHeaders, {
      name: `JOIN ${RUN}`,
      subject_id: fixtures.subjectId,
      academic_year_id: fixtures.academicYearId,
    });
    createdClassIds.push(joinable.class_id);
    const issued = await harness.issueCode(teacherHeaders, { class_id: joinable.class_id });

    // FR-CLASS-001/003: the code the teacher reads aloud works whatever case the student types.
    const joined = await harness.joinClass(studentHeaders, { code: issued.code.toLowerCase() });
    expect(joined.class_id).toBe(joinable.class_id);
    expect(joined.class_name).toBe(`JOIN ${RUN}`);
    const enrollments = await enrollmentsOf(joinable.class_id);
    expect(enrollments).toHaveLength(1);
    expect(enrollments[0]?.student_id).toBe(student.userId);
    expect(enrollments[0]?.removed_at).toBeNull();
    expect(await harness.isEnrolled(student.userId, joinable.class_id)).toBe(true);

    const twice = await refusalOf(() =>
      harness.joinClass(studentHeaders, { code: issued.code }),
    );
    expect(twice.code).toBe('CONFLICT');
    expect(twice.fields.code).toBe('Anda sudah terdaftar di kelas ini.');
    expect(await enrollmentsOf(joinable.class_id)).toHaveLength(1);

    // An expired code, with the override asserted before the call. `created_at` moves back with
    // `expires_at`, because `class_codes_positive_lifetime` requires a positive lifetime.
    const past = new Date(Date.now() - DAY_MS);
    const issuedAt = new Date(Date.now() - 2 * DAY_MS);
    const [live] = await harness.db
      .select({ id: classCodes.id })
      .from(classCodes)
      .where(and(eq(classCodes.class_id, joinable.class_id), isNull(classCodes.revoked_at)));
    await harness.db
      .update(classCodes)
      .set({ created_at: issuedAt, expires_at: past })
      .where(eq(classCodes.id, live?.id ?? ''));
    const [expired] = await harness.db
      .select({ created_at: classCodes.created_at, expires_at: classCodes.expires_at })
      .from(classCodes)
      .where(eq(classCodes.id, live?.id ?? ''));
    expect(expired?.expires_at.getTime()).toBe(past.getTime());
    expect(expired?.created_at.getTime()).toBe(issuedAt.getTime());
    const deadExpired = await refusalOf(() =>
      harness.joinClass(otherStudentHeaders, { code: issued.code }),
    );
    expect(deadExpired.code).toBe('CONFLICT');
    expect(deadExpired.fields.code).toBe('Kode kelas sudah tidak berlaku.');

    // A revoked code.
    const revocable = await harness.createClass(teacherHeaders, {
      name: `REVOKE ${RUN}`,
      subject_id: fixtures.subjectId,
      academic_year_id: fixtures.academicYearId,
    });
    createdClassIds.push(revocable.class_id);
    const doomed = await harness.issueCode(teacherHeaders, { class_id: revocable.class_id });
    const [doomedRow] = await harness.db
      .select({ id: classCodes.id })
      .from(classCodes)
      .where(eq(classCodes.code, doomed.code));
    await harness.revokeCode(teacherHeaders, { code_id: doomedRow?.id ?? '' });
    const deadRevoked = await refusalOf(() =>
      harness.joinClass(otherStudentHeaders, { code: doomed.code }),
    );
    expect(deadRevoked.fields.code).toBe('Kode kelas sudah tidak berlaku.');

    // A live code on an archived class: the code is not revoked, the class is closed.
    const closed = await harness.createClass(teacherHeaders, {
      name: `CLOSED ${RUN}`,
      subject_id: fixtures.subjectId,
      academic_year_id: fixtures.academicYearId,
    });
    createdClassIds.push(closed.class_id);
    const liveOnClosed = await harness.issueCode(teacherHeaders, { class_id: closed.class_id });
    await harness.db
      .update(classes)
      .set({ archived_at: new Date() })
      .where(eq(classes.id, closed.class_id));
    const deadArchived = await refusalOf(() =>
      harness.joinClass(otherStudentHeaders, { code: liveOnClosed.code }),
    );
    expect(deadArchived.fields.code).toBe('Kode kelas sudah tidak berlaku.');

    // A code that belongs to nobody, and a teacher who tries to be a student.
    const unknown = await refusalOf(() =>
      harness.joinClass(otherStudentHeaders, { code: 'ZZZZ99' }),
    );
    expect(unknown.fields.code).toBe('Kode kelas sudah tidak berlaku.');
    const wrongRole = await refusalOf(() =>
      harness.joinClass(teacherHeaders, { code: issued.code }),
    );
    expect(wrongRole.code).toBe('FORBIDDEN');
    expect(wrongRole.fields).toEqual({});
    expect(await harness.isEnrolled(student.userId, closed.class_id)).toBe(false);
  }, 60_000);

  it('I-108: a foreign or archived class is NOT_FOUND, a student on a teacher operation is FORBIDDEN', async () => {
    const foreign = await harness.createClass(otherTeacherHeaders, {
      name: `FOREIGN ${RUN}`,
      subject_id: fixtures.subjectId,
      academic_year_id: fixtures.academicYearId,
    });
    createdClassIds.push(foreign.class_id);
    const foreignCode = await harness.issueCode(otherTeacherHeaders, {
      class_id: foreign.class_id,
    });
    const [foreignCodeRow] = await harness.db
      .select({ id: classCodes.id })
      .from(classCodes)
      .where(eq(classCodes.code, foreignCode.code));
    const [enrolledId] = await harness.db
      .insert(classEnrollments)
      .values({ class_id: foreign.class_id, student_id: fixtures.userIds[3] ?? '' })
      .returning({ id: classEnrollments.id });

    // OP-CLASS-02/04/05/07/08 and the read halves, on another teacher's class and on a class that
    // never existed: the two bodies must be indistinguishable (byte-identical response of I-108).
    const foreignCalls: readonly [string, () => Promise<unknown>][] = [
      ['updateClass', () => harness.updateClass(teacherHeaders, { class_id: foreign.class_id, name: 'X' })],
      ['issueCode', () => harness.issueCode(teacherHeaders, { class_id: foreign.class_id })],
      ['revokeCode', () => harness.revokeCode(teacherHeaders, { code_id: foreignCodeRow?.id ?? '' })],
      [
        'addStudent',
        () =>
          harness.addStudent(teacherHeaders, {
            class_id: foreign.class_id,
            username_nisn: fixtures.otherStudentUsername,
          }),
      ],
      [
        'removeStudent',
        () => harness.removeStudent(teacherHeaders, { enrollment_id: enrolledId?.id ?? '' }),
      ],
      ['getClassForTeacher', () => harness.getClassForTeacher(teacherHeaders, foreign.class_id)],
      ['listRoster', () => harness.listRoster(teacherHeaders, foreign.class_id)],
    ];
    const neverExisted = await refusalOf(() =>
      harness.getClassForTeacher(teacherHeaders, NEVER_EXISTED),
    );
    for (const [name, call] of foreignCalls) {
      const refusal = await refusalOf(call);
      expect(refusal.code, name).toBe('NOT_FOUND');
      expect(bodyOf(refusal), name).toEqual(bodyOf(neverExisted));
    }

    // The foreign class kept its state, and the code of the other teacher is still live.
    expect((await classOf(foreign.class_id))?.name).toBe(`FOREIGN ${RUN}`);
    expect((await liveCodeOf(foreign.class_id))?.code).toBe(foreignCode.code);
    expect(await enrollmentsOf(foreign.class_id)).toHaveLength(1);

    // A student on a teacher operation, with the class row frozen afterwards.
    const before = await classOf(foreign.class_id);
    const studentCall = await refusalOf(() =>
      harness.updateClass(studentHeaders, { class_id: foreign.class_id, name: 'X' }),
    );
    expect(studentCall.code).toBe('FORBIDDEN');
    expect(studentCall.fields).toEqual({});
    const archiveCall = await refusalOf(() =>
      harness.archiveClass(studentHeaders, { class_id: foreign.class_id }),
    );
    expect(archiveCall.code).toBe('FORBIDDEN');
    const guest = await refusalOf(() =>
      harness.archiveClass(new Headers({ cookie: 'sid=palsu' }), { class_id: foreign.class_id }),
    );
    expect(guest.code).toBe('AUTH_REQUIRED');
    const after = await classOf(foreign.class_id);
    expect(after?.updated_at.getTime()).toBe(before?.updated_at.getTime());
    expect(after?.archived_at).toBeNull();

    // The owner's own archived class is closed to the owner operations as well.
    const own = await harness.createClass(teacherHeaders, {
      name: `OWN ${RUN}`,
      subject_id: fixtures.subjectId,
      academic_year_id: fixtures.academicYearId,
    });
    createdClassIds.push(own.class_id);
    await harness.archiveClass(teacherHeaders, { class_id: own.class_id });
    expect((await classOf(own.class_id))?.archived_at).not.toBeNull();
    const archivedUpdate = await refusalOf(() =>
      harness.updateClass(teacherHeaders, { class_id: own.class_id, name: `OWN 2 ${RUN}` }),
    );
    expect(archivedUpdate.code).toBe('NOT_FOUND');
    expect(bodyOf(archivedUpdate)).toEqual(bodyOf(neverExisted));
    const archivedIssue = await refusalOf(() =>
      harness.issueCode(teacherHeaders, { class_id: own.class_id }),
    );
    expect(archivedIssue.code).toBe('NOT_FOUND');
    // The list of RD-CLASS-01 offers neither an archived class nor a colleague's.
    const listed = await harness.listClassesForTeacher(teacherHeaders);
    const names = listed.items.map((item) => item.name);
    expect(names).not.toContain(`OWN ${RUN}`);
    expect(names).not.toContain(`FOREIGN ${RUN}`);
    expect(names).toContain(`JOIN ${RUN}`);
  }, 60_000);

  it('OP-CLASS-07/08 and FR-CLASS-003/005: roster add, remove and re-add', async () => {
    const roster = await harness.createClass(teacherHeaders, {
      name: `ROSTER ${RUN}`,
      subject_id: fixtures.subjectId,
      academic_year_id: fixtures.academicYearId,
    });
    createdClassIds.push(roster.class_id);
    const student = await harness.requireRole(studentHeaders, 'student');

    // FR-CLASS-005: the roster is empty before anybody is added.
    expect((await harness.listRoster(teacherHeaders, roster.class_id)).items).toEqual([]);

    // `username_nisn` is `citext`, so the teacher may type the identifier in any case.
    const added = await harness.addStudent(teacherHeaders, {
      class_id: roster.class_id,
      username_nisn: fixtures.studentUsername.toUpperCase(),
    });
    expect(added.enrollment_id).not.toBe('');
    const [entry] = (await harness.listRoster(teacherHeaders, roster.class_id)).items;
    expect(entry?.student_id).toBe(student.userId);
    expect(entry?.username_nisn).toBe(fixtures.studentUsername);
    expect(entry?.enrolled_at.getTime()).toBeLessThanOrEqual(Date.now());
    expect(await harness.isEnrolled(student.userId, roster.class_id)).toBe(true);

    const duplicate = await refusalOf(() =>
      harness.addStudent(teacherHeaders, {
        class_id: roster.class_id,
        username_nisn: fixtures.studentUsername,
      }),
    );
    expect(duplicate.code).toBe('CONFLICT');
    expect(duplicate.fields.username_nisn).toBe('Siswa ini sudah terdaftar di kelas.');

    // An identifier of nobody, and an identifier that belongs to a teacher: both NOT_FOUND.
    const unknownStudent = await refusalOf(() =>
      harness.addStudent(teacherHeaders, { class_id: roster.class_id, username_nisn: `c99${RUN}9` }),
    );
    expect(unknownStudent.code).toBe('NOT_FOUND');
    expect(unknownStudent.fields).toEqual({});
    // A staff account carries no `username_nisn` (the shape check of `DATABASE-CONSTRAINTS.md`
    // section 2), so an email in this field cannot even reach the role filter of the service.
    const teacherIdentifier = await refusalOf(() =>
      harness.addStudent(teacherHeaders, {
        class_id: roster.class_id,
        username_nisn: fixtures.teacherEmail,
      }),
    );
    expect(teacherIdentifier.code).toBe('VALIDATION_FAILED');
    expect(teacherIdentifier.fields.username_nisn).toBe(
      'Gunakan 6–20 karakter huruf atau angka tanpa spasi.',
    );

    // FR-CLASS-003: removal keeps the row, so attempts and results keep their reference.
    expect((await harness.removeStudent(teacherHeaders, { enrollment_id: added.enrollment_id })).ok).toBe(
      true,
    );
    const [removed] = await harness.db
      .select()
      .from(classEnrollments)
      .where(eq(classEnrollments.id, added.enrollment_id));
    expect(removed?.removed_at).not.toBeNull();
    expect(removed?.enrolled_at.getTime()).toBeLessThanOrEqual(
      removed?.removed_at?.getTime() ?? 0,
    );
    expect(await harness.isEnrolled(student.userId, roster.class_id)).toBe(false);
    expect((await harness.listRoster(teacherHeaders, roster.class_id)).items).toEqual([]);

    const removedTwice = await refusalOf(() =>
      harness.removeStudent(teacherHeaders, { enrollment_id: added.enrollment_id }),
    );
    expect(removedTwice.code).toBe('NOT_FOUND');

    // Re-adding is a new enrollment, because the partial unique index covers live rows only.
    const readded = await harness.addStudent(teacherHeaders, {
      class_id: roster.class_id,
      username_nisn: fixtures.studentUsername,
    });
    expect(readded.enrollment_id).not.toBe(added.enrollment_id);
    expect(await enrollmentsOf(roster.class_id)).toHaveLength(2);
    expect((await harness.listRoster(teacherHeaders, roster.class_id)).items).toHaveLength(1);
  }, 60_000);

  it('OP-CLASS-03: an administrator creates and archives, and archiving revokes the live code', async () => {
    const teacher = await harness.requireRole(teacherHeaders, 'teacher');
    const admin = await harness.requireRole(adminHeaders, 'admin');
    expect(admin.role).toBe('admin');

    // `AUTH-RBAC.md` section 4: the admin path of OP-CLASS-01 names the owning teacher (F-125).
    const created = await harness.createClass(adminHeaders, {
      name: `ADMIN ${RUN}`,
      subject_id: fixtures.subjectId,
      academic_year_id: fixtures.academicYearId,
      teacher_id: teacher.userId,
    });
    createdClassIds.push(created.class_id);
    expect((await classOf(created.class_id))?.teacher_id).toBe(teacher.userId);

    const anonymous = await refusalOf(() =>
      harness.createClass(adminHeaders, {
        name: `ADMIN 2 ${RUN}`,
        subject_id: fixtures.subjectId,
        academic_year_id: fixtures.academicYearId,
      }),
    );
    expect(anonymous.code).toBe('VALIDATION_FAILED');
    expect(anonymous.fields.teacher_id).toBe('Pilih guru pemilik kelas.');

    const studentAsOwner = await refusalOf(() =>
      harness.createClass(adminHeaders, {
        name: `ADMIN 3 ${RUN}`,
        subject_id: fixtures.subjectId,
        academic_year_id: fixtures.academicYearId,
        teacher_id: fixtures.userIds[3] ?? '',
      }),
    );
    expect(studentAsOwner.fields.teacher_id).toBe('Guru pemilik kelas tidak ditemukan.');

    // A teacher states the owner themselves: their own identifier is accepted, another teacher's is
    // refused rather than silently ignored, because the class would be owned by the caller anyway.
    const ownOwner = await harness.createClass(teacherHeaders, {
      name: `ADMIN 4 ${RUN}`,
      subject_id: fixtures.subjectId,
      academic_year_id: fixtures.academicYearId,
      teacher_id: teacher.userId,
    });
    createdClassIds.push(ownOwner.class_id);
    expect((await classOf(ownOwner.class_id))?.teacher_id).toBe(teacher.userId);
    const foreignOwner = await refusalOf(() =>
      harness.createClass(teacherHeaders, {
        name: `ADMIN 5 ${RUN}`,
        subject_id: fixtures.subjectId,
        academic_year_id: fixtures.academicYearId,
        teacher_id: fixtures.userIds[1] ?? '',
      }),
    );
    expect(foreignOwner.code).toBe('VALIDATION_FAILED');
    expect(foreignOwner.fields.teacher_id).toBe(
      'Hanya admin yang dapat menentukan guru pemilik kelas.',
    );

    // OP-CLASS-03 by the administrator, on the teacher's class with a live code.
    const issued = await harness.issueCode(teacherHeaders, { class_id: created.class_id });
    const [issuedRow] = await harness.db
      .select({ id: classCodes.id })
      .from(classCodes)
      .where(eq(classCodes.code, issued.code));
    expect((await harness.archiveClass(adminHeaders, { class_id: created.class_id })).ok).toBe(true);
    expect((await classOf(created.class_id))?.archived_at).not.toBeNull();
    const [revokedWithArchive] = await harness.db
      .select()
      .from(classCodes)
      .where(eq(classCodes.id, issuedRow?.id ?? ''));
    expect(revokedWithArchive?.revoked_at).not.toBeNull();
    // The second archive of the same class finds nothing to change.
    const archivedTwice = await refusalOf(() =>
      harness.archiveClass(adminHeaders, { class_id: created.class_id }),
    );
    expect(archivedTwice.code).toBe('NOT_FOUND');
    // FR-CLASS-004: the student holds several enrollments at once.
    const first = await harness.createClass(teacherHeaders, {
      name: `MULTI 1 ${RUN}`,
      subject_id: fixtures.subjectId,
      academic_year_id: fixtures.academicYearId,
    });
    const second = await harness.createClass(teacherHeaders, {
      name: `MULTI 2 ${RUN}`,
      subject_id: fixtures.subjectId,
      academic_year_id: fixtures.academicYearId,
    });
    createdClassIds.push(first.class_id, second.class_id);
    const firstCode = await harness.issueCode(teacherHeaders, { class_id: first.class_id });
    const secondCode = await harness.issueCode(teacherHeaders, { class_id: second.class_id });
    const student = await harness.requireRole(otherStudentHeaders, 'student');
    await harness.joinClass(otherStudentHeaders, { code: firstCode.code });
    await harness.joinClass(otherStudentHeaders, { code: secondCode.code });
    const enrollments = await harness.db
      .select()
      .from(classEnrollments)
      .where(
        and(
          eq(classEnrollments.student_id, student.userId),
          isNull(classEnrollments.removed_at),
        ),
      );
    expect(enrollments).toHaveLength(2);
  }, 60_000);
});
