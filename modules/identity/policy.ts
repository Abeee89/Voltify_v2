import 'server-only';
import { z } from 'zod';
import { auth } from '@/platform/auth/server';
import { userRole, userStatus } from '@/platform/db/schema';
import { AppError } from '@/platform/errors/app-error';

/*
 * The guard of `AUTH-RBAC.md` sections 2-4 (T01-004).
 *
 * `request -> requireRole -> Zod parse -> module function(actor) -> database`: `requireRole` reads
 * the session once and returns the actor; the module function receives that actor and applies its
 * ownership predicate, so no layer downstream can widen the scope. The guard never returns data and
 * never trusts a role sent by a client.
 *
 * Refusal mapping, in the order the checks run:
 * - a revoked or expired session row, and an account that is no longer `active`, are
 *   `AUTH_REQUIRED` (`API-ERROR-HANDLING.md` section 3: "missing, expired or revoked session;
 *   inactive account", "produced by `requireRole`"), which sends the caller to sign-in;
 * - `users.must_change_credential` blocks every operation except sign-out and the change-credential
 *   surface (`AUTH-RBAC.md` section 1 rule 4, A-08) with `FORBIDDEN`;
 * - a role the entry point does not serve is `FORBIDDEN` (A-01).
 *
 * `AUTH-RBAC.md` section 2 requires `sessions.revoked_at IS NULL`, which the authentication library
 * does not know about: it is not one of its session fields, so this module reads it explicitly.
 * It arrives with the session because `platform/auth/server.ts` declares it as an additional field
 * of the session model, which keeps the whole guard at one query.
 *
 * Uniform `NOT_FOUND` for a foreign row is not decided here: it belongs to the ownership predicate
 * of the module function that owns the row (`AUTH-RBAC.md` section 5).
 */

export type Role = (typeof userRole.enumValues)[number];
export type AccountStatus = (typeof userStatus.enumValues)[number];

/** What every module function receives as its first argument. */
export interface Actor {
  readonly userId: string;
  readonly role: Role;
  readonly status: AccountStatus;
}

/** The session facts a request is resolved from, before any rule is applied. */
export interface SessionActor {
  readonly actor: Actor;
  readonly sessionId: string;
  readonly expiresAt: Date;
  readonly revoked: boolean;
  readonly mustChangeCredential: boolean;
}

/** Home of each role (`SITEMAP.md` section 1), the target of a successful sign-in (RD-AUTH-01). */
export const ROLE_HOME: Readonly<Record<Role, string>> = {
  admin: '/admin',
  teacher: '/guru',
  student: '/siswa',
};

/** Staff sign-in page, which also hosts the form chooser of `USER-FLOW.md` UF-01. */
export const SIGN_IN_PATH = '/masuk';
/** Student sign-in page. */
export const STUDENT_SIGN_IN_PATH = '/siswa/masuk';
/**
 * Forced credential change (`USER-FLOW.md` UF-13 steps 4-5, `AUTH-RBAC.md` section 1 rule 4): the
 * one surface, together with sign-out, that a session may reach while `must_change_credential` is
 * set. C01-02 named the constant before any document carried the route; C01-03 documents it in
 * `SITEMAP.md` section 1 and `USER-FLOW.md` UF-13, which closes finding F-110.
 */
export const CHANGE_CREDENTIAL_PATH = '/ganti-sandi';
/**
 * Reset screen of `USER-FLOW.md` UF-13 steps 2-3: the public page that opens the tokenised link and
 * posts the new secret to `action:auth.confirmReset`. Documented by C01-03 in `SITEMAP.md`
 * section 1; the page itself belongs to the chapter that builds the public screens.
 */
export const RESET_CREDENTIAL_PATH = '/reset-sandi';

export function homePathForRole(role: Role): string {
  return ROLE_HOME[role];
}

const timestamp = z
  .union([z.date(), z.string(), z.number()])
  .transform((value) => new Date(value))
  .refine((value) => !Number.isNaN(value.getTime()), { message: 'invalid timestamp' });

// `nullish()`, not a union with `z.undefined()`: an absent key is only allowed by the optional
// marker, so `AUTH_REQUIRED` would be the answer to every live session.
const optionalTimestamp = timestamp.nullish().transform((value) => value ?? undefined);

/**
 * The resolved session of `auth.api.getSession`, as far as the guard reads it. A payload that does
 * not parse resolves to `undefined` - fail closed - and the caller turns that into `AUTH_REQUIRED`.
 */
const sessionSchema = z.object({
  session: z.object({
    id: z.string().min(1),
    expiresAt: timestamp,
    revokedAt: optionalTimestamp,
  }),
  user: z.object({
    id: z.string().min(1),
    role: z.enum(userRole.enumValues),
    status: z.enum(userStatus.enumValues),
    mustChangeCredential: z.boolean().nullish(),
  }),
});

export function actorFromSession(value: unknown): SessionActor | undefined {
  const parsed = sessionSchema.safeParse(value);
  if (!parsed.success) return undefined;
  const { session, user } = parsed.data;
  return {
    actor: { userId: user.id, role: user.role, status: user.status },
    sessionId: session.id,
    expiresAt: session.expiresAt,
    revoked: session.revokedAt !== undefined,
    // `users_reset_flag_consistency` guarantees the flag on a `reset_required` row, so either
    // fact alone is enough to close every operation but the credential change.
    mustChangeCredential: user.mustChangeCredential === true || user.status === 'reset_required',
  };
}

export type GuardDecision =
  | { readonly ok: true; readonly actor: Actor; readonly sessionId: string }
  | { readonly ok: false; readonly error: AppError };

export interface GuardOptions {
  /** Sign-out and the change-credential surface stay open while the flag is set (rule 4). */
  readonly allowDuringCredentialChange?: boolean;
}

/** The whole guard rule set as a pure function, so the decision is testable without a database. */
export function decideGuard(
  session: SessionActor,
  allowedRoles: readonly Role[],
  now: Date,
  options: GuardOptions = {},
): GuardDecision {
  if (session.revoked || session.expiresAt.getTime() <= now.getTime()) {
    return { ok: false, error: new AppError('AUTH_REQUIRED') };
  }
  if (session.actor.status === 'inactive') {
    return { ok: false, error: new AppError('AUTH_REQUIRED') };
  }
  if (session.mustChangeCredential && !options.allowDuringCredentialChange) {
    return { ok: false, error: new AppError('FORBIDDEN') };
  }
  if (!allowedRoles.includes(session.actor.role)) {
    return { ok: false, error: new AppError('FORBIDDEN') };
  }
  return { ok: true, actor: session.actor, sessionId: session.sessionId };
}

/** Reads the session of this request, or `undefined` when it is missing, revoked or unusable. */
export async function readSessionActor(headers: Headers): Promise<SessionActor | undefined> {
  return actorFromSession(await auth.api.getSession({ headers }));
}

/**
 * Resolves the actor of a request that must hold one of `allowedRoles`.
 * Throws `AppError` on every refusal, so the pipeline of `SDD.md` section 11 is unchanged.
 */
export async function requireRole(
  headers: Headers,
  ...allowedRoles: readonly Role[]
): Promise<Actor> {
  const session = await readSessionActor(headers);
  if (!session) throw new AppError('AUTH_REQUIRED');
  const decision = decideGuard(session, allowedRoles, new Date());
  if (!decision.ok) throw decision.error;
  return decision.actor;
}

/**
 * Resolves the session facts of a request: sign-out (OP-AUTH-03), the change-credential surface
 * (OP-AUTH-06) and its page stay open while `must_change_credential` is set (`AUTH-RBAC.md`
 * section 1 rule 4). A caller that must also know *which* session it is - the credential change
 * that revokes every other session of the account - reads `sessionId` from this value.
 */
export async function requireSessionActor(
  headers: Headers,
  options: GuardOptions = {},
): Promise<SessionActor> {
  const session = await readSessionActor(headers);
  if (!session) throw new AppError('AUTH_REQUIRED');
  const decision = decideGuard(session, userRole.enumValues, new Date(), options);
  if (!decision.ok) throw decision.error;
  return session;
}

/**
 * The actor of a request that only needs a live session, on the surfaces that stay open while the
 * credential flag is set. Every other caller reads `requireRole`, which refuses the flagged
 * session (`AUTH-RBAC.md` section 1 rule 4, A-08).
 */
export async function requireSession(headers: Headers): Promise<Actor> {
  const session = await requireSessionActor(headers, { allowDuringCredentialChange: true });
  return session.actor;
}
