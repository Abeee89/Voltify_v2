/*
 * Administrative module public entry (M01 chapter C01-05, tasks T01-008/T01-009).
 *
 * The entry points of the platform import this file and nothing below it (`SDD.md` section 5), so
 * the driver-error reader and the ownership predicate of the reset stay private. The barrel is
 * deliberately free of `server-only`: `service.ts` carries the marker, so a client component
 * importing an operation from here still fails the build, while a form that only wants the shared
 * limits imports `modules/admin/schema.ts` directly.
 */

// --- Operations (OP-ADMIN-01..03) -------------------------------------------

export {
  createStaff,
  resetCredential,
  setUserStatus,
  type CreateStaffResult,
  type ResetCredentialResult,
  type SetUserStatusResult,
} from './service';

// --- Transport schemas -----------------------------------------------------

export {
  adminFields,
  adminSecretFloorProblem,
  createStaffSchema,
  resetCredentialSchema,
  setUserStatusSchema,
  ADMIN_SECRET_MIN_LENGTH,
  EMAIL_MAX_LENGTH,
  MANAGED_STATUSES,
  RESET_SECRET_MAX_LENGTH,
  RESET_SECRET_MIN_LENGTH,
  STAFF_NAME_MAX_LENGTH,
  STAFF_ROLES,
  STAFF_SECRET_MAX_LENGTH,
  STAFF_SECRET_MIN_LENGTH,
  type CreateStaff,
  type ResetCredential,
  type SetUserStatus,
} from './schema';
