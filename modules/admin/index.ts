/*
 * Administrative module public entry (M01 chapter C01-05, tasks T01-008/T01-009; M02 chapter C02-02,
 * task T02-002).
 *
 * The entry points of the platform import this file and nothing below it (`SDD.md` section 5), so
 * the driver-error reader and the ownership predicate of the reset stay private. The barrel is
 * deliberately free of `server-only`: `service.ts` carries the marker, so a client component
 * importing an operation from here still fails the build, while a form that only wants the shared
 * limits imports `modules/admin/schema.ts` directly.
 */

// --- Operations (OP-ADMIN-01..03, OP-ADMIN-06) ------------------------------

export {
  createStaff,
  resetCredential,
  setUserStatus,
  upsertCpMapping,
  type CreateStaffResult,
  type ResetCredentialResult,
  type SetUserStatusResult,
  type UpsertCpMappingResult,
} from './service';

// --- Read surfaces (RD-ADMIN-01's curriculum page, RD-LEARN-02's pickers) ----
export {
  listCpMappings,
  listCpOptions,
  getCpReference,
  listSubjectOptions,
  type CpMappingEntry,
  type CpMappingSubject,
  type CpOption,
  type CpReference,
  type SubjectOption,
} from './service';

// --- Transport schemas ------------------------------------------------------

export {
  adminFields,
  adminSecretFloorProblem,
  createStaffSchema,
  resetCredentialSchema,
  setUserStatusSchema,
  upsertCpMappingSchema,
  ADMIN_SECRET_MIN_LENGTH,
  CP_CODE_MAX_LENGTH,
  CP_ELEMENT_MAX_LENGTH,
  CP_STATEMENT_MAX_LENGTH,
  EMAIL_MAX_LENGTH,
  MANAGED_STATUSES,
  RESET_SECRET_MAX_LENGTH,
  RESET_SECRET_MIN_LENGTH,
  STAFF_NAME_MAX_LENGTH,
  STAFF_ROLES,
  STAFF_SECRET_MAX_LENGTH,
  STAFF_SECRET_MIN_LENGTH,
  VALIDATED_NEEDS_ELEMENT_MESSAGE,
  VALIDATION_STATUSES,
  type CreateStaff,
  type ResetCredential,
  type SetUserStatus,
  type UpsertCpMapping,
  type ValidationStatus,
} from './schema';
