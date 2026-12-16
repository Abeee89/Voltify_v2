import 'server-only';
import { and, eq, isNull } from 'drizzle-orm';
import { hashCredential } from '@/platform/auth/credential-hash';
import { db } from '@/platform/db/client';
import { accounts, classEnrollments, classes, sessions, users } from '@/platform/db/schema';
import { AppError, isAppError } from '@/platform/errors/app-error';
import { nextSecretProblem, requireRole, secretPolicyOf, type Role } from '@/modules/identity';
import {
  adminFields,
  adminSecretFloorProblem,
  createStaffSchema,
  resetCredentialSchema,
  setUserStatusSchema,
} from './schema';

/*
 * Account lifecycle: creation, deactivation and credential reset (`FR-ADMIN-001`, `FR-ADMIN-002`,
 * `API-SPEC.md` section 10, T01-008). The rules this file implements, in the order the contract
 * states them:
 *
 * - the guard runs first, so a student on an administrative operation is `FORBIDDEN` whatever the
 *   payload, and a teacher reaches only the reset (`AUTH-RBAC.md` sections 3-4);
 * - an administrator resets anybody, a teacher resets a student of a class that teacher owns;
 *   every other target is `FORBIDDEN` (OP-ADMIN-03);
 * - a deactivation revokes every live session of the target and the guard refuses an `inactive`
 *   account at its next request, which together are FR-ADMIN-001's "can no longer authenticate";
 * - the last active administrator cannot be deactivated (A-12, I-107). The rule is decided inside
 *   a transaction that locks the active administrator rows, so two concurrent deactivations of the
 *   two remaining administrators cannot both pass and leave the platform without one;
 * - an administrative reset revokes every session of the target and sets
 *   `must_change_credential` (`AUTH-RBAC.md` section 1 rules 3-4), so the target must choose a new
 *   secret at its next sign-in. The status becomes `reset_required` only when the account was
 *   `active`: a reset must never reactivate a deactivated account, and
 *   `users_reset_flag_consistency` holds either way.
 *
 * Two obligations of the frozen contract have no table to read in M01 and are recorded as findings
 * rather than faked: the `audit_logs` row every one of the three operations is specified to write
 * (F-133) and the student account of US-ADMIN-002, which OP-ADMIN-01's role enum does not accept
 * (F-134).
 */

/** The message OP-ADMIN-01 answers when the unique index on `users.email` refuses the insert. */
const DUPLICATE_EMAIL_MESSAGE = 'Email sudah dipakai akun lain.';
/** `API-ERROR-HANDLING.md` section 3: a reference that does not resolve is named by field. */
const UNKNOWN_USER_MESSAGE = 'Pengguna tidak dikenali.';
/** The message OP-ADMIN-02 answers when the deactivation would leave no active administrator. */
const LAST_ADMIN_MESSAGE = 'Administrator terakhir tidak dapat dinonaktifkan.';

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
function isUniqueViolation(error: unknown, constraint: string): boolean {
  const failure = postgresError(error);
  return failure?.code === '23505' && failure.constraint === constraint;
}

/**
 * The first unmet secret rule of a *new* account: the administrator's twelve-character creation
 * minimum (`AUTH-RBAC.md` section 1) on top of the boundary floor of the role. Private, because the
 * two rules it composes are the module's public surface: `adminSecretFloorProblem` of `./schema`
 * and `nextSecretProblem` of `modules/identity`.
 */
function creationSecretProblem(role: Role, secret: string): string | undefined {
  if (role === 'admin') return adminSecretFloorProblem(secret);
  return nextSecretProblem(secretPolicyOf(role), secret);
}

/** The identifier of the account OP-ADMIN-01 created. */
export interface CreateStaffResult {
  readonly user_id: string;
}

/** The answer of OP-ADMIN-02: the state is what the request asked for. */
export interface SetUserStatusResult {
  readonly ok: true;
}

/** The answer of OP-ADMIN-03: the target must choose its own secret at the next sign-in. */
export interface ResetCredentialResult {
  readonly must_change: true;
}

/**
 * OP-ADMIN-01: creates a teacher or administrator account with its first credential (`FR-ADMIN-001`
 * on the creation side, US-ADMIN-001).
 *
 * The account row and its credential row are written in one transaction, because an account without
 * a credential could never sign in and a credential without an account could never be found. The
 * credential is the one `accounts_one_credential_per_user` describes: `provider_id = 'credential'`
 * with `account_id` equal to the user identifier, which is what Better Auth looks up at sign-in
 * (`platform/auth/server.ts`). The plaintext secret never leaves this call and is never logged.
 *
 * A duplicate email is the one refusal the contract names: `CONFLICT` with the field named, never
 * the constraint name and never the value (`AUTH-RBAC.md` section 1, `API-ERROR-HANDLING.md` §6).
 */
export async function createStaff(
  headers: Headers,
  input: unknown,
): Promise<CreateStaffResult> {
  await requireRole(headers, 'admin');
  const parsed = createStaffSchema.safeParse(input);
  if (!parsed.success) {
    throw new AppError('VALIDATION_FAILED', { fields: adminFields(parsed.error) });
  }
  const { name, email, role, initial_secret } = parsed.data;
  const problem = creationSecretProblem(role, initial_secret);
  if (problem !== undefined) {
    throw new AppError('VALIDATION_FAILED', { fields: { initial_secret: problem } });
  }

  const now = new Date();
  const userId = crypto.randomUUID();
  const hash = await hashCredential(initial_secret);
  try {
    await db.transaction(async (tx) => {
      await tx.insert(users).values({
        id: userId,
        name,
        email,
        role,
        status: 'active',
        must_change_credential: false,
        created_at: now,
        updated_at: now,
      });
      await tx.insert(accounts).values({
        id: crypto.randomUUID(),
        user_id: userId,
        provider_id: 'credential',
        account_id: userId,
        password_hash: hash,
        password_updated_at: now,
        created_at: now,
        updated_at: now,
      });
    });
  } catch (error) {
    if (isUniqueViolation(error, 'users_email_key')) {
      throw new AppError('CONFLICT', { fields: { email: DUPLICATE_EMAIL_MESSAGE } });
    }
    throw error;
  }
  return { user_id: userId };
}

/**
 * OP-ADMIN-02: activates or deactivates one account (`FR-ADMIN-001`).
 *
 * Deactivation is the operation the chapter's acceptance criterion A-12 constrains: it revokes
 * every live session of the target and refuses to leave the platform without an active
 * administrator. The count and the state change share one transaction, and the count reads its rows
 * with `FOR UPDATE`: a plain count would let two concurrent deactivations of the two last
 * administrators both see two and both commit, leaving zero. The lock is on the rows of the
 * `(role = 'admin', status = 'active')` set, so an administrator being deactivated is serialised
 * behind the one already inside the transaction.
 *
 * Setting the state an account already has is a no-op that answers `ok`, which keeps a double
 * submission from raising a `CONFLICT` the user cannot act on. Reactivation restores the account,
 * its classes, its enrollments and its future sign-ins unchanged, which is the second half of
 * US-ADMIN-001's acceptance: nothing about a deactivation deletes a row.
 */
export async function setUserStatus(
  headers: Headers,
  input: unknown,
): Promise<SetUserStatusResult> {
  await requireRole(headers, 'admin');
  const parsed = setUserStatusSchema.safeParse(input);
  if (!parsed.success) {
    throw new AppError('VALIDATION_FAILED', { fields: adminFields(parsed.error) });
  }
  const { user_id, status } = parsed.data;
  const now = new Date();

  await db.transaction(async (tx) => {
    const [target] = await tx
      .select({ id: users.id, role: users.role, status: users.status })
      .from(users)
      .where(eq(users.id, user_id))
      .limit(1);
    if (!target) {
      throw new AppError('VALIDATION_FAILED', { fields: { user_id: UNKNOWN_USER_MESSAGE } });
    }

    if (status === 'inactive' && target.role === 'admin' && target.status === 'active') {
      const activeAdmins = await tx
        .select({ id: users.id })
        .from(users)
        .where(and(eq(users.role, 'admin'), eq(users.status, 'active')))
        .for('update');
      if (activeAdmins.length <= 1) {
        throw new AppError('CONFLICT', { fields: { status: LAST_ADMIN_MESSAGE } });
      }
    }

    if (target.status !== status) {
      await tx
        .update(users)
        .set({ status, updated_at: now })
        .where(eq(users.id, target.id));
    }
    if (status === 'inactive') {
      await tx
        .update(sessions)
        .set({ revoked_at: now, updated_at: now })
        .where(and(eq(sessions.user_id, target.id), isNull(sessions.revoked_at)));
    }
  });

  return { ok: true };
}

/**
 * OP-ADMIN-03: replaces one account's credential and forces its owner to choose a new one
 * (`FR-ADMIN-002`, `FR-AUTH-006` on the reset side, US-ADMIN-002).
 *
 * Two actors reach this operation and they do not reach the same targets: an administrator reaches
 * every account, a teacher reaches a student enrolled in a class they own. The teacher predicate is
 * `AUTH-RBAC.md` section 5's ownership rule applied to the enrollment - a live enrollment in a
 * class that is not archived and whose `teacher_id` is the caller - so a teacher cannot reset a
 * colleague's student and cannot reset staff at all. It is answered as `FORBIDDEN`, the code the
 * contract names for this operation.
 *
 * The transaction writes the same three facts the flow of UF-13 step 3 describes: the credential
 * row holds the new hash, `must_change_credential` is set, and every session of the target is
 * revoked (`AUTH-RBAC.md` section 1 rule 3). The status becomes `reset_required` only from
 * `active`; an `inactive` account keeps its state, because a reset is not a reactivation. The reset
 * token path of `requestReset`/`confirmReset` is untouched by this operation: an administrator
 * installs a known secret instead of sending a link.
 */
export async function resetCredential(
  headers: Headers,
  input: unknown,
): Promise<ResetCredentialResult> {
  const actor = await requireRole(headers, 'admin', 'teacher');
  const parsed = resetCredentialSchema.safeParse(input);
  if (!parsed.success) {
    throw new AppError('VALIDATION_FAILED', { fields: adminFields(parsed.error) });
  }
  const { user_id, new_secret } = parsed.data;
  const now = new Date();

  await db.transaction(async (tx) => {
    const [target] = await tx
      .select({ id: users.id, role: users.role, status: users.status })
      .from(users)
      .where(eq(users.id, user_id))
      .limit(1);
    if (!target) {
      throw new AppError('VALIDATION_FAILED', { fields: { user_id: UNKNOWN_USER_MESSAGE } });
    }

    if (actor.role === 'teacher') {
      if (target.role !== 'student') throw new AppError('FORBIDDEN');
      const [enrollment] = await tx
        .select({ id: classEnrollments.id })
        .from(classEnrollments)
        .innerJoin(classes, eq(classes.id, classEnrollments.class_id))
        .where(
          and(
            eq(classEnrollments.student_id, target.id),
            eq(classes.teacher_id, actor.userId),
            isNull(classEnrollments.removed_at),
            isNull(classes.archived_at),
          ),
        )
        .limit(1);
      if (!enrollment) throw new AppError('FORBIDDEN');
    }

    const problem = nextSecretProblem(secretPolicyOf(target.role), new_secret);
    if (problem !== undefined) {
      throw new AppError('VALIDATION_FAILED', { fields: { new_secret: problem } });
    }

    const hash = await hashCredential(new_secret);
    await tx
      .update(accounts)
      .set({ password_hash: hash, password_updated_at: now, updated_at: now })
      .where(and(eq(accounts.user_id, target.id), eq(accounts.provider_id, 'credential')));
    await tx
      .update(users)
      .set({
        must_change_credential: true,
        status: target.status === 'active' ? 'reset_required' : target.status,
        updated_at: now,
      })
      .where(eq(users.id, target.id));
    await tx
      .update(sessions)
      .set({ revoked_at: now, updated_at: now })
      .where(and(eq(sessions.user_id, target.id), isNull(sessions.revoked_at)));
  });

  return { must_change: true };
}
