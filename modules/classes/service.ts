import 'server-only';
import { randomInt } from 'node:crypto';
import { and, asc, eq, gt, isNull } from 'drizzle-orm';
import { db } from '@/platform/db/client';
import {
  academicYears,
  classCodes,
  classEnrollments,
  classes,
  subjects,
  users,
} from '@/platform/db/schema';
import { AppError, isAppError } from '@/platform/errors/app-error';
import { requireRole, type Actor } from '@/modules/identity';
import {
  addStudentSchema,
  archiveClassSchema,
  classFields,
  CLASS_CODE_ALPHABET,
  CLASS_CODE_LENGTH,
  createClassSchema,
  issueCodeSchema,
  joinClassSchema,
  removeStudentSchema,
  revokeCodeSchema,
  updateClassSchema,
} from './schema';

/*
 * Classes, join codes and enrollments (`FR-CLASS-001..007`, `API-SPEC.md` section 4, T01-007).
 *
 * The rules this file implements, in the order the contract states them:
 * - the guard runs first, so a student on a teacher operation is `FORBIDDEN` whatever the payload
 *   (`AUTH-RBAC.md` section 4);
 * - the ownership predicate of `AUTH-RBAC.md` section 5 is one named function, `ownedClassWhere`,
 *   applied inside the query it guards: `classes.teacher_id = $actor AND classes.archived_at IS NULL`
 *   (ADR-0008). A foreign class and a class that never existed therefore leave through the same
 *   `NOT_FOUND` with byte-identical bodies (I-108);
 * - an archived class is unreachable for every owner operation, because the predicate excludes it;
 * - a state transition and everything it implies commit together (`API-SPEC.md` section 2: no
 *   partial success): archiving also revokes the live code, rotation revokes before it issues.
 *
 * Three obligations of the frozen contract have no table to read in M01 and are recorded as
 * findings rather than faked:
 * - the per-hour limits of OP-CLASS-01/02/04/06 (`API-SPEC.md` section 12) need a persisted counter
 *   the M01 schema does not have (F-124);
 * - the "assessment is still open" refusal of OP-CLASS-03 needs `assessments` (M05), and its audit
 *   row needs an audit table (F-126);
 * - FR-CLASS-005's last-activity column needs `learning_events` (F-126).
 */

const DAY_MS = 24 * 60 * 60 * 1000;
/** How many codes the mint loop may burn on a global collision before it gives up. */
const CODE_MINT_ATTEMPTS = 5;

/** The message OP-CLASS-06 answers for every dead code (`FR-CLASS-002`, I-109). */
const DEAD_CODE_MESSAGE = 'Kode kelas sudah tidak berlaku.';
/** The message OP-CLASS-06 answers when the student is already enrolled. */
const ALREADY_ENROLLED_MESSAGE = 'Anda sudah terdaftar di kelas ini.';
/** The message OP-CLASS-01/02 answer when the unique class name of the year is taken. */
const DUPLICATE_CLASS_NAME_MESSAGE = 'Nama kelas sudah dipakai pada tahun ajaran ini.';

interface PostgresError {
  readonly code?: string;
  readonly constraint?: string;
}

/**
 * The `code`/`constraint` pair of a driver error, read through the wrappers drizzle and the Neon
 * driver put around it (`DrizzleQueryError.cause`). `undefined` for anything else, including an
 * `AppError` a transaction callback threw on purpose.
 */
function postgresError(error: unknown): PostgresError | undefined {
  if (isAppError(error)) return undefined;
  let current: unknown = error;
  for (let depth = 0; depth < 5; depth += 1) {
    if (typeof current !== 'object' || current === null) return undefined;
    const candidate = current as { code?: unknown; constraint?: unknown; cause?: unknown };
    if (typeof candidate.code === 'string') {
      return {
        code: candidate.code,
        constraint: typeof candidate.constraint === 'string' ? candidate.constraint : undefined,
      };
    }
    current = candidate.cause;
  }
  return undefined;
}

/** Whether the failure is the unique violation of one named index, never a bare `23505`. */
export function isUniqueViolation(error: unknown, constraint: string): boolean {
  const failure = postgresError(error);
  return failure?.code === '23505' && failure.constraint === constraint;
}

/**
 * A fresh join code: `CLASS_CODE_LENGTH` characters of `CLASS_CODE_ALPHABET` drawn from the
 * platform CSPRNG, uniform per character (`randomInt` rejects the biased tail itself).
 */
export function mintClassCode(): string {
  let code = '';
  for (let index = 0; index < CLASS_CODE_LENGTH; index += 1) {
    code += CLASS_CODE_ALPHABET[randomInt(CLASS_CODE_ALPHABET.length)];
  }
  return code;
}

/** `AUTH-RBAC.md` section 5, as one predicate: the class belongs to the caller and is not archived. */
function ownedClassWhere(teacherId: string) {
  return and(eq(classes.teacher_id, teacherId), isNull(classes.archived_at));
}

/**
 * The class of an owner operation. A class of another teacher, an archived class (its only code
 * path is revocation) and a class identifier that never existed all answer the same `NOT_FOUND`.
 */
async function loadOwnedClass(actor: Actor, classId: string): Promise<{ id: string; name: string }> {
  const [row] = await db
    .select({ id: classes.id, name: classes.name })
    .from(classes)
    .where(and(eq(classes.id, classId), ownedClassWhere(actor.userId)))
    .limit(1);
  if (!row) throw new AppError('NOT_FOUND');
  return row;
}

/** A class identifier that is not a UUID cannot name a row: the read surface answers not-found. */
function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

export interface CreateClassResult {
  readonly class_id: string;
}

/**
 * OP-CLASS-01: a teacher creates a class for themselves; an administrator names the owning teacher
 * (`AUTH-RBAC.md` section 4). The two reference rows must exist and the academic year must be the
 * active one, so a class cannot be created inside a closed year.
 */
export async function createClass(headers: Headers, input: unknown): Promise<CreateClassResult> {
  const actor = await requireRole(headers, 'teacher', 'admin');
  const parsed = createClassSchema.safeParse(input);
  if (!parsed.success) {
    throw new AppError('VALIDATION_FAILED', { fields: classFields(parsed.error) });
  }
  const data = parsed.data;
  /*
   * The owner is the caller for a teacher; only an administrator states it. A teacher who names
   * somebody else asks for a class they cannot own, so the call is refused instead of silently
   * assigning the class to the caller (F-125).
   */
  if (actor.role !== 'admin' && data.teacher_id !== undefined && data.teacher_id !== actor.userId) {
    throw new AppError('VALIDATION_FAILED', {
      fields: { teacher_id: 'Hanya admin yang dapat menentukan guru pemilik kelas.' },
    });
  }
  const teacherId = actor.role === 'admin' ? data.teacher_id : actor.userId;
  if (!teacherId) {
    throw new AppError('VALIDATION_FAILED', { fields: { teacher_id: 'Pilih guru pemilik kelas.' } });
  }
  if (actor.role === 'admin') {
    const [owner] = await db
      .select({ role: users.role })
      .from(users)
      .where(and(eq(users.id, teacherId), eq(users.role, 'teacher')))
      .limit(1);
    if (!owner) {
      throw new AppError('VALIDATION_FAILED', {
        fields: { teacher_id: 'Guru pemilik kelas tidak ditemukan.' },
      });
    }
  }

  const [year] = await db
    .select({ id: academicYears.id, is_active: academicYears.is_active })
    .from(academicYears)
    .where(eq(academicYears.id, data.academic_year_id))
    .limit(1);
  if (!year) {
    throw new AppError('VALIDATION_FAILED', {
      fields: { academic_year_id: 'Tahun ajaran tidak ditemukan.' },
    });
  }
  if (!year.is_active) {
    throw new AppError('VALIDATION_FAILED', {
      fields: { academic_year_id: 'Tahun ajaran ini sudah tidak aktif.' },
    });
  }

  const [subject] = await db
    .select({ id: subjects.id })
    .from(subjects)
    .where(and(eq(subjects.id, data.subject_id), eq(subjects.is_active, true)))
    .limit(1);
  if (!subject) {
    throw new AppError('VALIDATION_FAILED', {
      fields: { subject_id: 'Mata pelajaran tidak ditemukan atau tidak aktif.' },
    });
  }

  const now = new Date();
  try {
    const [row] = await db
      .insert(classes)
      .values({
        name: data.name,
        subject_id: subject.id,
        academic_year_id: year.id,
        teacher_id: teacherId,
        created_at: now,
        updated_at: now,
      })
      .returning({ id: classes.id });
    return { class_id: row?.id ?? '' };
  } catch (error) {
    if (isUniqueViolation(error, 'classes_year_teacher_name_key')) {
      throw new AppError('CONFLICT', { fields: { name: DUPLICATE_CLASS_NAME_MESSAGE } });
    }
    throw error;
  }
}

export interface OkResult {
  readonly ok: true;
}

/**
 * OP-CLASS-02: the owner renames a class. The unique name of a year is enforced by
 * `classes_year_teacher_name_key`, so the second writer of one name answers `CONFLICT` even when
 * both requests pass the read that precedes the write.
 */
export async function updateClass(headers: Headers, input: unknown): Promise<OkResult> {
  const actor = await requireRole(headers, 'teacher');
  const parsed = updateClassSchema.safeParse(input);
  if (!parsed.success) {
    throw new AppError('VALIDATION_FAILED', { fields: classFields(parsed.error) });
  }
  const owned = await loadOwnedClass(actor, parsed.data.class_id);
  const now = new Date();
  try {
    await db
      .update(classes)
      .set({ name: parsed.data.name, updated_at: now })
      .where(eq(classes.id, owned.id));
  } catch (error) {
    if (isUniqueViolation(error, 'classes_year_teacher_name_key')) {
      throw new AppError('CONFLICT', { fields: { name: DUPLICATE_CLASS_NAME_MESSAGE } });
    }
    throw error;
  }
  return { ok: true };
}

/**
 * OP-CLASS-03: the owner archives a class; an administrator may archive any class
 * (`AUTH-RBAC.md` section 4). Archiving revokes the live code in the same transaction, so a
 * student cannot enroll into a class that no longer accepts them. The "assessment is still open"
 * refusal and the audit row wait for their tables (F-126).
 */
export async function archiveClass(headers: Headers, input: unknown): Promise<OkResult> {
  const actor = await requireRole(headers, 'teacher', 'admin');
  const parsed = archiveClassSchema.safeParse(input);
  if (!parsed.success) {
    throw new AppError('VALIDATION_FAILED', { fields: classFields(parsed.error) });
  }
  const classId =
    actor.role === 'admin'
      ? parsed.data.class_id
      : (await loadOwnedClass(actor, parsed.data.class_id)).id;

  const now = new Date();
  await db.transaction(async (tx) => {
    const archived = await tx
      .update(classes)
      .set({ archived_at: now, updated_at: now })
      .where(and(eq(classes.id, classId), isNull(classes.archived_at)))
      .returning({ id: classes.id });
    if (archived.length === 0) throw new AppError('NOT_FOUND');
    await tx
      .update(classCodes)
      .set({ revoked_at: now, updated_at: now })
      .where(and(eq(classCodes.class_id, classId), isNull(classCodes.revoked_at)));
  });
  return { ok: true };
}

export interface IssueCodeResult {
  readonly code: string;
  readonly expires_at: Date;
}

/**
 * OP-CLASS-04: the owner issues a join code for one to thirty days (default fourteen). A class
 * holds at most one live code (`class_codes_one_live_per_class`), so a second issue is `CONFLICT`
 * unless `rotate` asks for the replacement that `FR-CLASS-006` requires: the old code is revoked
 * first, in the same transaction, and every enrollment is untouched.
 */
export async function issueCode(headers: Headers, input: unknown): Promise<IssueCodeResult> {
  const actor = await requireRole(headers, 'teacher');
  const parsed = issueCodeSchema.safeParse(input);
  if (!parsed.success) {
    throw new AppError('VALIDATION_FAILED', { fields: classFields(parsed.error) });
  }
  const owned = await loadOwnedClass(actor, parsed.data.class_id);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + parsed.data.ttl_days * DAY_MS);

  return db.transaction(async (tx) => {
    const [live] = await tx
      .select({ id: classCodes.id })
      .from(classCodes)
      .where(and(eq(classCodes.class_id, owned.id), isNull(classCodes.revoked_at)))
      .limit(1);
    if (live) {
      if (!parsed.data.rotate) {
        throw new AppError('CONFLICT', {
          fields: {
            class_id:
              'Kelas ini sudah memiliki kode aktif. Aktifkan ganti kode untuk menerbitkan yang baru.',
          },
        });
      }
      await tx
        .update(classCodes)
        .set({ revoked_at: now, updated_at: now })
        .where(and(eq(classCodes.class_id, owned.id), isNull(classCodes.revoked_at)));
    }

    for (let attempt = 0; attempt < CODE_MINT_ATTEMPTS; attempt += 1) {
      const code = mintClassCode();
      try {
        // A nested transaction is a savepoint: a colliding code aborts only this attempt, so the
        // loop keeps the outer transaction usable (`class_codes_code_key` is global by FR-CLASS-001).
        const issued = await tx.transaction(async (attemptTx) => {
          const [row] = await attemptTx
            .insert(classCodes)
            .values({
              class_id: owned.id,
              code,
              expires_at: expiresAt,
              created_by: actor.userId,
              created_at: now,
              updated_at: now,
            })
            .returning({ code: classCodes.code, expires_at: classCodes.expires_at });
          return row;
        });
        if (issued) return { code: issued.code, expires_at: issued.expires_at };
      } catch (error) {
        if (isUniqueViolation(error, 'class_codes_code_key')) continue;
        throw error;
      }
    }
    throw new AppError('INTERNAL', {
      cause: new Error(`class code minting exhausted ${CODE_MINT_ATTEMPTS} attempts`),
    });
  });
}

/**
 * OP-CLASS-05: the owner revokes one of their own codes. An already revoked code is `NOT_FOUND`
 * (`API-SPEC.md` section 4): revocation is not idempotent by design, because the screen that
 * offers it has just listed the live codes.
 */
export async function revokeCode(headers: Headers, input: unknown): Promise<OkResult> {
  const actor = await requireRole(headers, 'teacher');
  const parsed = revokeCodeSchema.safeParse(input);
  if (!parsed.success) {
    throw new AppError('VALIDATION_FAILED', { fields: classFields(parsed.error) });
  }
  const now = new Date();
  await db.transaction(async (tx) => {
    const [code] = await tx
      .select({ id: classCodes.id })
      .from(classCodes)
      .innerJoin(classes, eq(classes.id, classCodes.class_id))
      .where(and(eq(classCodes.id, parsed.data.code_id), ownedClassWhere(actor.userId)))
      .limit(1);
    if (!code) throw new AppError('NOT_FOUND');
    const revoked = await tx
      .update(classCodes)
      .set({ revoked_at: now, updated_at: now })
      .where(and(eq(classCodes.id, code.id), isNull(classCodes.revoked_at)))
      .returning({ id: classCodes.id });
    if (revoked.length === 0) throw new AppError('NOT_FOUND');
  });
  return { ok: true };
}

export interface JoinClassResult {
  readonly class_id: string;
  readonly class_name: string;
}

/**
 * OP-CLASS-06: a student joins with a code (`FR-AUTH-003`, `FR-CLASS-002`). The lookup requires a
 * code that is neither revoked nor expired on a class that is not archived, so every dead code -
 * revoked, expired, rotated away or belonging to an archived class - answers the one message of
 * `FR-CLASS-002`. Enrollment is one row per student per class
 * (`class_enrollments_live_unique`), so a second join is `CONFLICT` and never a duplicate row.
 */
export async function joinClass(headers: Headers, input: unknown): Promise<JoinClassResult> {
  const actor = await requireRole(headers, 'student');
  const parsed = joinClassSchema.safeParse(input);
  if (!parsed.success) {
    throw new AppError('VALIDATION_FAILED', { fields: classFields(parsed.error) });
  }
  const now = new Date();
  const [found] = await db
    .select({ class_id: classes.id, class_name: classes.name })
    .from(classCodes)
    .innerJoin(classes, eq(classes.id, classCodes.class_id))
    .where(
      and(
        eq(classCodes.code, parsed.data.code),
        isNull(classCodes.revoked_at),
        gt(classCodes.expires_at, now),
        isNull(classes.archived_at),
      ),
    )
    .limit(1);
  if (!found) {
    throw new AppError('CONFLICT', { fields: { code: DEAD_CODE_MESSAGE } });
  }

  try {
    await db.insert(classEnrollments).values({
      class_id: found.class_id,
      student_id: actor.userId,
      enrolled_at: now,
      created_at: now,
      updated_at: now,
    });
  } catch (error) {
    if (isUniqueViolation(error, 'class_enrollments_live_unique')) {
      throw new AppError('CONFLICT', { fields: { code: ALREADY_ENROLLED_MESSAGE } });
    }
    throw error;
  }
  return { class_id: found.class_id, class_name: found.class_name };
}

export interface AddStudentResult {
  readonly enrollment_id: string;
}

/**
 * OP-CLASS-07: the owner enrolls a student by `username_nisn`. An identifier of another role, or
 * of nobody, is `NOT_FOUND` (`API-SPEC.md` section 4) with an empty field map, so the form cannot
 * be used to probe which accounts exist. A live enrollment is `CONFLICT`.
 */
export async function addStudent(headers: Headers, input: unknown): Promise<AddStudentResult> {
  const actor = await requireRole(headers, 'teacher');
  const parsed = addStudentSchema.safeParse(input);
  if (!parsed.success) {
    throw new AppError('VALIDATION_FAILED', { fields: classFields(parsed.error) });
  }
  const owned = await loadOwnedClass(actor, parsed.data.class_id);
  const [student] = await db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.username_nisn, parsed.data.username_nisn), eq(users.role, 'student')))
    .limit(1);
  if (!student) throw new AppError('NOT_FOUND');

  const now = new Date();
  try {
    const [row] = await db
      .insert(classEnrollments)
      .values({
        class_id: owned.id,
        student_id: student.id,
        enrolled_at: now,
        created_at: now,
        updated_at: now,
      })
      .returning({ id: classEnrollments.id });
    return { enrollment_id: row?.id ?? '' };
  } catch (error) {
    if (isUniqueViolation(error, 'class_enrollments_live_unique')) {
      throw new AppError('CONFLICT', {
        fields: { username_nisn: 'Siswa ini sudah terdaftar di kelas.' },
      });
    }
    throw error;
  }
}

/**
 * OP-CLASS-08: the owner removes an enrollment (`FR-CLASS-003`). The row keeps its identity and
 * gains `removed_at`, so attempts and results that reference it stay readable, and the same
 * student can be added again as a new enrollment (`class_enrollments_live_unique` covers live rows
 * only). A row already removed, or one of a foreign class, is `NOT_FOUND`.
 */
export async function removeStudent(headers: Headers, input: unknown): Promise<OkResult> {
  const actor = await requireRole(headers, 'teacher');
  const parsed = removeStudentSchema.safeParse(input);
  if (!parsed.success) {
    throw new AppError('VALIDATION_FAILED', { fields: classFields(parsed.error) });
  }
  const now = new Date();
  await db.transaction(async (tx) => {
    const [enrollment] = await tx
      .select({ id: classEnrollments.id })
      .from(classEnrollments)
      .innerJoin(classes, eq(classes.id, classEnrollments.class_id))
      .where(
        and(eq(classEnrollments.id, parsed.data.enrollment_id), ownedClassWhere(actor.userId)),
      )
      .limit(1);
    if (!enrollment) throw new AppError('NOT_FOUND');
    const removed = await tx
      .update(classEnrollments)
      .set({ removed_at: now, updated_at: now })
      .where(and(eq(classEnrollments.id, enrollment.id), isNull(classEnrollments.removed_at)))
      .returning({ id: classEnrollments.id });
    if (removed.length === 0) throw new AppError('NOT_FOUND');
  });
  return { ok: true };
}

export interface ClassSummary {
  readonly class_id: string;
  readonly name: string;
}

export interface RosterEntry {
  readonly enrollment_id: string;
  readonly student_id: string;
  readonly name: string;
  readonly username_nisn: string;
  readonly enrolled_at: Date;
}

/**
 * RD-CLASS-01 read half: the classes of the caller (`FR-CLASS-004`). The predicate of
 * `AUTH-RBAC.md` section 5 is the whole query, so an archived class cannot appear.
 */
export async function listClassesForTeacher(
  headers: Headers,
): Promise<{ readonly items: readonly ClassSummary[] }> {
  const actor = await requireRole(headers, 'teacher');
  const items = await db
    .select({ class_id: classes.id, name: classes.name })
    .from(classes)
    .where(ownedClassWhere(actor.userId))
    .orderBy(asc(classes.name));
  return { items };
}

/** RD-CLASS-01 detail half: one owned class, or `NOT_FOUND` for a foreign or archived one. */
export async function getClassForTeacher(
  headers: Headers,
  classId: string,
): Promise<ClassSummary> {
  const actor = await requireRole(headers, 'teacher');
  if (!isUuid(classId)) throw new AppError('NOT_FOUND');
  const owned = await loadOwnedClass(actor, classId);
  return { class_id: owned.id, name: owned.name };
}

/**
 * RD-CLASS-01 roster (`FR-CLASS-003`, `FR-CLASS-005`): the live enrollments of an owned class with
 * the enrollment date. The last-activity column of `FR-CLASS-005` is not returned yet: it reads
 * `learning_events`, which arrives with its owning milestone (F-126).
 */
export async function listRoster(
  headers: Headers,
  classId: string,
): Promise<{ readonly items: readonly RosterEntry[] }> {
  const actor = await requireRole(headers, 'teacher');
  if (!isUuid(classId)) throw new AppError('NOT_FOUND');
  const owned = await loadOwnedClass(actor, classId);
  const rows = await db
    .select({
      enrollment_id: classEnrollments.id,
      student_id: users.id,
      name: users.name,
      username_nisn: users.username_nisn,
      enrolled_at: classEnrollments.enrolled_at,
    })
    .from(classEnrollments)
    .innerJoin(users, eq(users.id, classEnrollments.student_id))
    .where(and(eq(classEnrollments.class_id, owned.id), isNull(classEnrollments.removed_at)))
    .orderBy(asc(users.name));
  // `username_nisn` is nullable in the column type and never null for a student
  // (`users_identifier_matches_role`), so the coalesce is the type's shape, not a fallback.
  return { items: rows.map((row) => ({ ...row, username_nisn: row.username_nisn ?? '' })) };
}

/**
 * The enrollment predicate of `AUTH-RBAC.md` section 5, named so the modules of later milestones
 * (learning, assessment) call one function instead of writing the join again:
 * `EXISTS (class_enrollments WHERE student_id = $student AND class_id = $class AND removed_at IS NULL)`.
 */
export async function isEnrolled(studentId: string, classId: string): Promise<boolean> {
  const [row] = await db
    .select({ id: classEnrollments.id })
    .from(classEnrollments)
    .where(
      and(
        eq(classEnrollments.student_id, studentId),
        eq(classEnrollments.class_id, classId),
        isNull(classEnrollments.removed_at),
      ),
    )
    .limit(1);
  return Boolean(row);
}

/**
 * The subject identifiers of a student's live enrollments — the fact the `learning` module needs to
 * decide whether a published module of a subject is reachable. `MODULE-MAP.md` §4 rule 1 asks the
 * caller to read another module's data through its exported function, so the join over `classes`
 * and `class_enrollments` stays here instead of being written again in `modules/learning`.
 *
 * Archived classes are excluded, exactly as in `listOwnEnrollments`, because a student reads the
 * content of classes that are still taught; the result is deduplicated, because two classes of one
 * subject teach the same modules.
 */
export async function enrolledSubjectIds(studentId: string): Promise<readonly string[]> {
  const rows = await db
    .selectDistinct({ subject_id: classes.subject_id })
    .from(classEnrollments)
    .innerJoin(classes, eq(classes.id, classEnrollments.class_id))
    .where(
      and(
        eq(classEnrollments.student_id, studentId),
        isNull(classEnrollments.removed_at),
        isNull(classes.archived_at),
      ),
    );
  return rows.map((row) => row.subject_id);
}

/**
 * RD-LEARN-02's second half: `API-SPEC.md` §11 lets a subject teacher read a published module of a
 * subject they teach, so `modules/learning` asks this module which subjects those are instead of
 * writing the join over `classes` itself (`MODULE-MAP.md` §4 rule 1).
 *
 * The set is the subjects of the caller's live classes: an archived class teaches nothing, and the
 * result is deduplicated because one teacher may run two classes of the same subject.
 */
export async function taughtSubjectIds(teacherId: string): Promise<readonly string[]> {
  const rows = await db
    .selectDistinct({ subject_id: classes.subject_id })
    .from(classes)
    .where(and(eq(classes.teacher_id, teacherId), isNull(classes.archived_at)));
  return rows.map((row) => row.subject_id);
}

/** One row of RD-CLASS-02: the class the calling student is enrolled in, with its teacher. */
export interface OwnEnrollment {
  readonly class_id: string;
  readonly class_name: string;
  readonly teacher_name: string;
}

/**
 * RD-CLASS-02: the enrollments of the calling student only (`API-SPEC.md` section 11), with the
 * name of each class and of its teacher. Archived classes are excluded, so the list a student sees
 * is the set of classes that are still taught.
 *
 * The teacher name is resolved here because the frozen response of OP-CLASS-06 carries only
 * `class_id` and `class_name`, while `FR-AUTH-003` and `USER-FLOW.md` UF-02 step 3 promise the
 * student the teacher as well (F-132). The join screen reads this surface after a successful join
 * instead of extending the operation that A-12's suite pins (E-103).
 */
export async function listOwnEnrollments(headers: Headers): Promise<readonly OwnEnrollment[]> {
  const actor = await requireRole(headers, 'student');
  return db
    .select({
      class_id: classes.id,
      class_name: classes.name,
      teacher_name: users.name,
    })
    .from(classEnrollments)
    .innerJoin(classes, eq(classes.id, classEnrollments.class_id))
    .innerJoin(users, eq(users.id, classes.teacher_id))
    .where(
      and(
        eq(classEnrollments.student_id, actor.userId),
        isNull(classEnrollments.removed_at),
        isNull(classes.archived_at),
      ),
    )
    .orderBy(asc(classes.name));
}
