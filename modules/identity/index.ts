/*
 * Identity module public entry (M01 chapter C01-02, tasks T01-003/T01-004/T01-005/T01-012).
 *
 * The entry points of the platform import this file and nothing below it (`SDD.md` section 5), so
 * the pieces that stay private - the session payload parser, the throttle counters, the credential
 * hashing and the session token digest - cannot be reached from a page.
 *
 * This barrel is deliberately free of `server-only`: `service.ts` and `policy.ts` carry the marker,
 * so importing a function here from a client component still fails the build, while a client form
 * that only wants the shared validation limits imports `modules/identity/schema.ts` directly.
 */

// --- Operations (OP-AUTH-01..03) --------------------------------------------

export { signInStaff, signInStudent, signOut, type SignInResult } from './service';

// --- Guard (T01-004) -------------------------------------------------------

export {
  requireRole,
  requireSession,
  decideGuard,
  actorFromSession,
  homePathForRole,
  CHANGE_CREDENTIAL_PATH,
  ROLE_HOME,
  SIGN_IN_PATH,
  STUDENT_SIGN_IN_PATH,
  type AccountStatus,
  type Actor,
  type GuardDecision,
  type GuardOptions,
  type Role,
  type SessionActor,
} from './policy';

// --- Throttle (T01-005, T01-012) -------------------------------------------

export {
  SIGN_IN_IP_THROTTLE,
  SIGN_IN_THROTTLE,
  assertSignInAllowed,
  digestIdentifier,
  hashIpAddress,
  throttleVerdict,
  windowStart,
  type ThrottleRule,
  type ThrottleVerdict,
  type WindowCounters,
} from './throttle';

// --- Transport schemas -----------------------------------------------------

export {
  credentialFields,
  staffCredentialsSchema,
  studentCredentialsSchema,
  type StaffCredentials,
  type StudentCredentials,
} from './schema';
