import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { userRole } from '@/platform/db/schema';
import {
  CHANGE_CREDENTIAL_PATH,
  SIGN_IN_PATH,
  STUDENT_SIGN_IN_PATH,
  decideGuard,
  homePathForRole,
  readSessionActor,
  type Actor,
  type Role,
  type SessionActor,
} from '@/modules/identity';

/*
 * The page half of the guard (`AUTH-RBAC.md` sections 3-5, `SITEMAP.md` section 1).
 *
 * A page never raises an `AppError`: the guards of the identity module throw, which is what a
 * handler and an action want, while a route the reader may not see answers with a redirect
 * (`A-04`, I-102). The four helpers below are that difference, in one file, so the redirect target
 * of every public and member route is decided once.
 */

/** Reads the session of this request without raising, for a page that only needs to look. */
export async function readVisitor(): Promise<SessionActor | undefined> {
  return readSessionActor(await headers());
}

/**
 * The surface a session belongs on: the change-credential screen while `must_change_credential` is
 * set (`AUTH-RBAC.md` section 1 rule 4), the role home otherwise, and `undefined` for a session
 * that is absent, revoked, expired or inactive.
 */
export function landingPathFor(session: SessionActor | undefined): string | undefined {
  if (session === undefined) return undefined;
  if (session.mustChangeCredential) return CHANGE_CREDENTIAL_PATH;
  const decision = decideGuard(session, userRole.enumValues, new Date(), {
    allowDuringCredentialChange: true,
  });
  return decision.ok ? homePathForRole(decision.actor.role) : undefined;
}

/**
 * RD-AUTH-01 on the sign-in and reset routes: a visitor who already holds a live session is sent
 * to the surface that session belongs on, so a signed-in reader never fills a sign-in form again.
 */
export async function redirectAuthenticatedVisitor(): Promise<void> {
  const landing = landingPathFor(await readVisitor());
  if (landing !== undefined) redirect(landing);
}

/**
 * The actor of a member page. An anonymous visitor is sent to the sign-in form of the surface that
 * asked (`/siswa/masuk` for a student route, `/masuk` for staff), a flagged session to the
 * credential change, and a session of another role to its own home: the page never explains what
 * exists behind a door the reader cannot open.
 */
export async function requirePageActor(role: Role): Promise<Actor> {
  const session = await readVisitor();
  if (session === undefined) redirect(role === 'student' ? STUDENT_SIGN_IN_PATH : SIGN_IN_PATH);
  const landing = landingPathFor(session);
  if (landing === undefined) redirect(SIGN_IN_PATH);
  if (session.actor.role !== role) redirect(landing);
  return session.actor;
}

/**
 * The session of `/ganti-sandi` (`OP-AUTH-06`): any role, and the one member surface a flagged
 * session reaches (`AUTH-RBAC.md` section 1 rule 4, `USER-FLOW.md` UF-13 step 4). It answers with
 * the whole session rather than the actor, because the page explains the flag as well as guarding
 * on it.
 */
export async function requireChangeCredentialSession(): Promise<SessionActor> {
  const session = await readVisitor();
  if (session === undefined) redirect(SIGN_IN_PATH);
  const decision = decideGuard(session, userRole.enumValues, new Date(), {
    allowDuringCredentialChange: true,
  });
  if (!decision.ok) redirect(SIGN_IN_PATH);
  return session;
}
