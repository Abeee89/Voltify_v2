import 'server-only';
import { and, eq, gt, isNull, ne, or } from 'drizzle-orm';
import { z } from 'zod';
import { hashCredential, verifyCredential } from '@/platform/auth/credential-hash';
import { digestOpaqueToken, mintOpaqueToken } from '@/platform/auth/opaque-token';
import { auth } from '@/platform/auth/server';
import { digestSessionToken } from '@/platform/auth/session-token';
import { limits } from '@/platform/config/limits';
import { db } from '@/platform/db/client';
import {
  accounts,
  sessions,
  users,
  userRole,
  userStatus,
  verifications,
} from '@/platform/db/schema';
import { AppError } from '@/platform/errors/app-error';
import {
  CHANGE_CREDENTIAL_PATH,
  homePathForRole,
  requireSessionActor,
  SIGN_IN_PATH,
  type Role,
} from './policy';
import {
  changeCredentialSchema,
  credentialFields,
  nextSecretProblem,
  resetConfirmationSchema,
  resetRequestSchema,
  staffCredentialsSchema,
  studentCredentialsSchema,
  type SecretPolicy,
} from './schema';
import {
  assertResetRequestAllowed,
  assertSignInAllowed,
  clientIp,
  digestIdentifier,
  hashIpAddress,
  recordLoginAttempt,
} from './throttle';

/*
 * Credentials, sessions and revocation (`AUTH-RBAC.md` sections 1-2, T01-003).
 *
 * One sign-in is: validate -> throttle read -> credential check -> eligibility -> session row ->
 * success record. The order is the contract's:
 * - the throttle is read *before* the secret is verified, so the sixth attempt of A-05 is refused
 *   even when it carries the correct secret;
 * - the eligibility check runs *after* it, because `API-SPEC.md` section 3 refuses an inactive
 *   account with `FORBIDDEN` rather than a credential error;
 * - an unknown identifier and a wrong secret leave through the same branch, with the same code,
 *   the same message and the same work (the library hashes the presented secret on the
 *   identifier-not-found path too, so both sides pay one Argon2id verification).
 *
 * The sign-in itself is the library's, with our Argon2id hooks and our session token digest
 * (`platform/auth/server.ts`), so the session row, the `__Host-sid` cookie and its lifetime per
 * role are written by one code path. The module never sees a plaintext secret beyond the call.
 *
 * Sign-out deletes the session row (T01-003 step 3). The revocation marker of other sessions
 * (`sessions.revoked_at`, `AUTH-RBAC.md` section 2) is written by the reset confirmation and the
 * credential change below (C01-03) and by the administrative reset (C01-05); the guard honours it.
 */

export interface SignInResult {
  /** The path the form redirects to on success (`API-SPEC.md` section 3: `redirect: str`). */
  readonly redirect: string;
  /** True when the form must go to the change-credential page instead of the role home. */
  readonly mustChangeCredential: boolean;
}

/** The user fields of a sign-in response that the identity module decides with. */
const signedInUserSchema = z.object({
  id: z.string().min(1),
  role: z.enum(userRole.enumValues),
  status: z.enum(userStatus.enumValues),
  mustChangeCredential: z.boolean().nullish(),
});

interface SignInOutcome {
  readonly token: string;
  readonly user: unknown;
}

interface AttemptContext {
  readonly identifierHash: string;
  readonly ipHash: string | undefined;
  /** The one server clock reading of this request: the window read and the row use the same one. */
  readonly now: Date;
}

function attemptContext(identifier: string, headers: Headers): AttemptContext {
  const address = clientIp(headers);
  return {
    identifierHash: digestIdentifier(identifier),
    ipHash: address === undefined ? undefined : hashIpAddress(address),
    now: new Date(),
  };
}

/**
 * A credential failure is an `UNAUTHORIZED` answer of the authentication library. Anything else is
 * a real fault: it never counts as a failed attempt and never becomes a credential error, because
 * that would let an outage poison the throttle of every identifier it touched.
 */
function isCredentialFailure(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'statusCode' in error &&
    (error as { statusCode?: unknown }).statusCode === 401
  );
}

async function attemptSignIn(
  call: () => Promise<SignInOutcome>,
  context: AttemptContext,
): Promise<SignInOutcome> {
  try {
    return await call();
  } catch (error) {
    if (!isCredentialFailure(error)) throw new AppError('INTERNAL', { cause: error });
    await recordLoginAttempt({ ...context, succeeded: false });
    throw new AppError('AUTH_REQUIRED', { cause: error });
  }
}

/** Deletes the row of the session a sign-in just created, when the account may not hold one. */
async function dropSession(token: string): Promise<void> {
  await db.delete(sessions).where(eq(sessions.token_hash, digestSessionToken(token)));
}

async function settleSignIn(
  outcome: SignInOutcome,
  servedRoles: readonly Role[],
  context: AttemptContext,
): Promise<SignInResult> {
  const parsed = signedInUserSchema.safeParse(outcome.user);
  if (!parsed.success) {
    throw new AppError('INTERNAL', { cause: parsed.error });
  }
  const { id, role, status } = parsed.data;
  const mustChangeCredential = parsed.data.mustChangeCredential === true || status === 'reset_required';
  // The credentials were correct, so this refusal reveals nothing a caller did not already know:
  // it is the section 4 matrix ("`no` - the guard refuses the role") plus the API-SPEC rule that an
  // inactive account is `FORBIDDEN`. The session that was already created is dropped with it.
  if (status === 'inactive') {
    await dropSession(outcome.token);
    throw new AppError('FORBIDDEN');
  }
  if (!servedRoles.includes(role)) {
    await dropSession(outcome.token);
    throw new AppError('FORBIDDEN');
  }
  await recordLoginAttempt({ ...context, succeeded: true });
  await db
    .update(users)
    .set({ last_login_at: context.now })
    .where(eq(users.id, id));
  return {
    redirect: mustChangeCredential ? CHANGE_CREDENTIAL_PATH : homePathForRole(role),
    mustChangeCredential,
  };
}

/** OP-AUTH-01: a student signs in with a username or NISN and a PIN. */
export async function signInStudent(headers: Headers, input: unknown): Promise<SignInResult> {
  const parsed = studentCredentialsSchema.safeParse(input);
  if (!parsed.success) {
    throw new AppError('VALIDATION_FAILED', { fields: credentialFields(parsed.error) });
  }
  const context = attemptContext(parsed.data.identifier, headers);
  await assertSignInAllowed(context);
  const outcome = await attemptSignIn(
    () =>
      auth.api.signInUsername({
        body: { username: parsed.data.identifier, password: parsed.data.secret },
        headers,
      }),
    context,
  );
  return settleSignIn(outcome, ['student'], context);
}

/** OP-AUTH-02: an administrator or teacher signs in with an email and a password. */
export async function signInStaff(headers: Headers, input: unknown): Promise<SignInResult> {
  const parsed = staffCredentialsSchema.safeParse(input);
  if (!parsed.success) {
    throw new AppError('VALIDATION_FAILED', { fields: credentialFields(parsed.error) });
  }
  const context = attemptContext(parsed.data.email, headers);
  await assertSignInAllowed(context);
  const outcome = await attemptSignIn(
    () =>
      auth.api.signInEmail({
        body: { email: parsed.data.email, password: parsed.data.secret },
        headers,
      }),
    context,
  );
  return settleSignIn(outcome, ['admin', 'teacher'], context);
}

/**
 * OP-AUTH-03: deletes the session row and answers the sign-in path. It never fails on a session
 * that is already gone: the library's sign-out reads the signed cookie, treats a missing or
 * unreadable session as "nothing to delete" and clears the cookie either way.
 */
export async function signOut(headers: Headers): Promise<{ redirect: string }> {
  try {
    await auth.api.signOut({ headers });
  } catch (error) {
    throw new AppError('INTERNAL', { cause: error });
  }
  return { redirect: SIGN_IN_PATH };
}

/*
 * Credential reset and change (`TASK-BREAKDOWN.md` T01-006, `AUTH-RBAC.md` sections 1-2).
 *
 * The three operations are one flow: OP-AUTH-04 appends a single-use token row, OP-AUTH-05 consumes
 * it and installs the secret the holder chose while revoking every session of the account, and
 * OP-AUTH-06 replaces the secret of the calling account and clears the flag that OP-AUTH-05 set.
 *
 * Two properties are shared with sign-in and are not repeated per function:
 * - a plaintext secret is hashed and verified here and is never stored, logged or returned
 *   (`AUTH-RBAC.md` section 1 rules 1-2);
 * - every refusal is an `AppError` with the contract's code, and `VALIDATION_FAILED` carries one
 *   Indonesian sentence per request field (`API-ERROR-HANDLING.md` section 5).
 *
 * Both write paths run in one transaction, because `API-SPEC.md` section 2 forbids a partial
 * success: the token is claimed, the hash is replaced, the flag is set or cleared and the sessions
 * are revoked, or none of it happened.
 */

const MINUTE_MS = 60_000;

/** `AUTH-RBAC.md` section 1: a student's next secret is a PIN or a password, a staff member's is a password. */
function secretPolicyOf(role: Role): SecretPolicy {
  return role === 'student' ? 'student' : 'staff';
}

/** One answer for every unusable token: missing, already used, expired or without an account. */
function invalidResetToken(): AppError {
  return new AppError('VALIDATION_FAILED', {
    fields: { token: 'Tautan reset sudah tidak berlaku. Minta tautan baru.' },
  });
}

/** Resolves the account an identifier belongs to, by email or by student identifier. */
async function accountByIdentifier(
  identifier: string,
): Promise<{ readonly id: string; readonly role: Role } | undefined> {
  const [row] = await db
    .select({ id: users.id, role: users.role })
    .from(users)
    .where(or(eq(users.email, identifier), eq(users.username_nisn, identifier)))
    .limit(1);
  return row;
}

/** The stored hash of one account's credential, or `undefined` when it holds none. */
async function credentialHashOf(
  userId: string,
): Promise<string | undefined> {
  const [row] = await db
    .select({ password_hash: accounts.password_hash })
    .from(accounts)
    .where(and(eq(accounts.user_id, userId), eq(accounts.provider_id, 'credential')))
    .limit(1);
  return row?.password_hash ?? undefined;
}

/**
 * OP-AUTH-04: records a reset request and always answers `accepted: true`.
 *
 * An anonymous operation, so it takes no session and no actor. The row is written whether or not
 * the identifier belongs to an account: the answer, the work and the request count stay identical
 * for the two cases, so the operation reveals nothing about which identifiers exist
 * (`API-SPEC.md` section 3). The fourth request of an hour is `RATE_LIMITED` for every identifier
 * alike.
 *
 * M01 approves no mail provider, so the token this row digests has no delivery channel yet: it is
 * minted, digested and dropped here, and the row is what the confirmation and the request count
 * read. Recorded as finding F-118; the row is otherwise exactly the one a later notification
 * chapter will hand to a delivery client.
 */
export async function requestReset(input: unknown): Promise<{ readonly accepted: true }> {
  const parsed = resetRequestSchema.safeParse(input);
  if (!parsed.success) {
    throw new AppError('VALIDATION_FAILED', { fields: credentialFields(parsed.error) });
  }
  const { identifier } = parsed.data;
  const now = new Date();
  await assertResetRequestAllowed(identifier, now);
  await db.insert(verifications).values({
    identifier,
    token_hash: digestOpaqueToken(mintOpaqueToken()),
    expires_at: new Date(now.getTime() + limits.resetTokenMinutes * MINUTE_MS),
    created_at: now,
    updated_at: now,
  });
  return { accepted: true };
}

/**
 * OP-AUTH-05: consumes the single-use token of a reset link and installs the new secret.
 *
 * The token is claimed by the update itself, inside the transaction: `used_at IS NULL` and a live
 * `expires_at` are part of the predicate, so two confirmations of one token cannot both succeed and
 * the second answer is `VALIDATION_FAILED` (A-06, I-104). A used or expired token is refused
 * before the secret is hashed, so a refused submission costs no Argon2id pass and leaves the token
 * as it was; the new secret's role policy is checked before the claim for the same reason, so a
 * too-short secret does not burn the link.
 *
 * On success the account keeps the status it had - only an administrative reset enters
 * `reset_required` (C01-05) - and gains `must_change_credential`, so the next sign-in reaches the
 * change-credential screen and nothing else (rule 4). Every session of the account is revoked
 * (rule 3, `AUTH-RBAC.md` section 2): the old secret is no longer valid and neither is any device
 * that signed in with it.
 */
export async function confirmReset(input: unknown): Promise<{ readonly redirect: string }> {
  const parsed = resetConfirmationSchema.safeParse(input);
  if (!parsed.success) {
    throw new AppError('VALIDATION_FAILED', { fields: credentialFields(parsed.error) });
  }
  const { token, secret } = parsed.data;
  const tokenHash = digestOpaqueToken(token);
  const now = new Date();
  const [issued] = await db
    .select({
      identifier: verifications.identifier,
      used_at: verifications.used_at,
      expires_at: verifications.expires_at,
    })
    .from(verifications)
    .where(
      and(
        eq(verifications.token_hash, tokenHash),
        eq(verifications.purpose, 'credential_reset'),
      ),
    )
    .limit(1);
  if (!issued || issued.used_at !== null || issued.expires_at.getTime() <= now.getTime()) {
    throw invalidResetToken();
  }
  const account = await accountByIdentifier(issued.identifier);
  if (!account) throw invalidResetToken();
  const problem = nextSecretProblem(secretPolicyOf(account.role), secret);
  if (problem) throw new AppError('VALIDATION_FAILED', { fields: { secret: problem } });

  const hash = await hashCredential(secret);
  await db.transaction(async (tx) => {
    const claimed = await tx
      .update(verifications)
      .set({ used_at: now, updated_at: now })
      .where(
        and(
          eq(verifications.token_hash, tokenHash),
          eq(verifications.purpose, 'credential_reset'),
          isNull(verifications.used_at),
          gt(verifications.expires_at, now),
        ),
      )
      .returning({ id: verifications.id });
    if (claimed.length === 0) throw invalidResetToken();
    await tx
      .update(accounts)
      .set({ password_hash: hash, password_updated_at: now, updated_at: now })
      .where(and(eq(accounts.user_id, account.id), eq(accounts.provider_id, 'credential')));
    await tx
      .update(users)
      .set({ must_change_credential: true, updated_at: now })
      .where(eq(users.id, account.id));
    await tx
      .update(sessions)
      .set({ revoked_at: now, updated_at: now })
      .where(and(eq(sessions.user_id, account.id), isNull(sessions.revoked_at)));
  });
  return { redirect: SIGN_IN_PATH };
}

/**
 * OP-AUTH-06: replaces the secret of the calling account and clears `must_change_credential`.
 *
 * The caller's own account only, and the one write that stays open while the flag is set (rule 4),
 * which is why the guard here is `requireSessionActor` and not `requireRole`: every role may call
 * it and the session id is needed for the revocation below.
 *
 * The contract names one refusal for this operation, a `next` that equals `current`. A `current`
 * that does not match the stored hash is not in the catalogue, so it is answered as a
 * field-level `VALIDATION_FAILED` instead of an `AUTH_REQUIRED` that would send a signed-in caller
 * back to sign-in (F-122). Nothing about the caller's session changes until the transaction
 * commits: a wrong secret leaves the account, the flag and the other sessions untouched.
 *
 * The answer is the contract's `ok: bool`; the screen that called it resolves its destination with
 * `homePathForRole` from the same session (`USER-FLOW.md` UF-13 step 5, F-123).
 */
export async function changeCredential(headers: Headers, input: unknown): Promise<{ readonly ok: true }> {
  const session = await requireSessionActor(headers, { allowDuringCredentialChange: true });
  const parsed = changeCredentialSchema.safeParse(input);
  if (!parsed.success) {
    throw new AppError('VALIDATION_FAILED', { fields: credentialFields(parsed.error) });
  }
  const { current, next } = parsed.data;
  if (next === current) {
    throw new AppError('VALIDATION_FAILED', {
      fields: { next: 'Kata sandi baru harus berbeda dari kata sandi saat ini.' },
    });
  }
  const problem = nextSecretProblem(secretPolicyOf(session.actor.role), next);
  if (problem) throw new AppError('VALIDATION_FAILED', { fields: { next: problem } });
  const stored = await credentialHashOf(session.actor.userId);
  if (!(await verifyCredential(stored, current))) {
    throw new AppError('VALIDATION_FAILED', {
      fields: { current: 'Kata sandi saat ini tidak sesuai.' },
    });
  }

  const now = new Date();
  const hash = await hashCredential(next);
  const userId = session.actor.userId;
  await db.transaction(async (tx) => {
    await tx
      .update(accounts)
      .set({ password_hash: hash, password_updated_at: now, updated_at: now })
      .where(and(eq(accounts.user_id, userId), eq(accounts.provider_id, 'credential')));
    // `DATABASE-CONSTRAINTS.md` section 2: `reset_required` is left by a successful credential
    // change, which is also what `users_reset_flag_consistency` demands once the flag is false.
    await tx
      .update(users)
      .set({ must_change_credential: false, updated_at: now })
      .where(and(eq(users.id, userId), ne(users.status, 'reset_required')));
    await tx
      .update(users)
      .set({ status: 'active', must_change_credential: false, updated_at: now })
      .where(and(eq(users.id, userId), eq(users.status, 'reset_required')));
    // Rule 3 and A-07: the device that made the change keeps its session, every other one ends.
    await tx
      .update(sessions)
      .set({ revoked_at: now, updated_at: now })
      .where(
        and(
          eq(sessions.user_id, userId),
          ne(sessions.id, session.sessionId),
          isNull(sessions.revoked_at),
        ),
      );
  });
  return { ok: true };
}
