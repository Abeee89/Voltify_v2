/*
 * Identity module public entry (M01 chapters C01-02 and C01-03; tasks T01-003/T01-004/T01-005/
 * T01-006/T01-012).
 *
 * The entry points of the platform import this file and nothing below it (`SDD.md` section 5), so
 * the pieces that stay private - the session payload parser, the throttle counters, the credential
 * hashing and the session token digest - cannot be reached from a page.
 *
 * This barrel is deliberately free of `server-only`: `service.ts` and `policy.ts` carry the marker,
 * so importing a function here from a client component still fails the build, while a client form
 * that only wants the shared validation limits imports `modules/identity/schema.ts` directly.
 */

// --- Operations (OP-AUTH-01..06) --------------------------------------------

export {
  changeCredential,
  confirmReset,
  requestReset,
  signInStaff,
  signInStudent,
  signOut,
  type SignInResult,
} from './service';

// --- Guard (T01-004) -------------------------------------------------------

export {
  requireRole,
  requireSession,
  requireSessionActor,
  decideGuard,
  actorFromSession,
  readSessionActor,
  homePathForRole,
  CHANGE_CREDENTIAL_PATH,
  RESET_CREDENTIAL_PATH,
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

// --- Persisted throttles (T01-005, T01-012, T01-006) ------------------------

export {
  RESET_REQUEST_THROTTLE,
  SIGN_IN_IP_THROTTLE,
  SIGN_IN_THROTTLE,
  assertResetRequestAllowed,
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
  changeCredentialSchema,
  credentialFields,
  nextSecretProblem,
  resetConfirmationSchema,
  resetRequestSchema,
  secretPolicyOf,
  staffCredentialsSchema,
  studentCredentialsSchema,
  type ChangeCredential,
  type ResetConfirmation,
  type ResetRequest,
  type SecretPolicy,
  type StaffCredentials,
  type StudentCredentials,
} from './schema';
