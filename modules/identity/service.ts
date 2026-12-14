import 'server-only';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { auth } from '@/platform/auth/server';
import { digestSessionToken } from '@/platform/auth/session-token';
import { db } from '@/platform/db/client';
import { sessions, users, userRole, userStatus } from '@/platform/db/schema';
import { AppError } from '@/platform/errors/app-error';
import {
  CHANGE_CREDENTIAL_PATH,
  homePathForRole,
  SIGN_IN_PATH,
  type Role,
} from './policy';
import { credentialFields, staffCredentialsSchema, studentCredentialsSchema } from './schema';
import {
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
 * Sign-out deletes the session row (T01-003 step 3). "Revocation" of *other* sessions
 * (`sessions.revoked_at`) is written by C01-03 and C01-05 and honoured by the guard, not here.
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
