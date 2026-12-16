/*
 * Classes module public entry (M01 chapter C01-04, task T01-007).
 *
 * The entry points of the platform import this file and nothing below it (`SDD.md` section 5), so
 * the ownership predicate, the driver-error reader and the transaction shapes stay private. The
 * barrel is deliberately free of `server-only`: `service.ts` carries the marker, so a client
 * component importing an operation from here still fails the build, while a form that only wants
 * the shared limits imports `modules/classes/schema.ts` directly.
 */

// --- Operations (OP-CLASS-01..08) -------------------------------------------

export {
  addStudent,
  archiveClass,
  createClass,
  issueCode,
  joinClass,
  removeStudent,
  revokeCode,
  updateClass,
} from './service';

// --- Read surface (RD-CLASS-01) and the enrollment predicate (RD-CLASS-02) --

export {
  enrolledSubjectIds,
  getClassForTeacher,
  isEnrolled,
  listClassesForTeacher,
  listRoster,
  mintClassCode,
  taughtSubjectIds,
  type AddStudentResult,
  type ClassSummary,
  type CreateClassResult,
  type IssueCodeResult,
  type JoinClassResult,
  listOwnEnrollments,
  type OwnEnrollment,
  type OkResult,
  type RosterEntry,
} from './service';

// --- Transport schemas -----------------------------------------------------

export {
  addStudentSchema,
  archiveClassSchema,
  classFields,
  createClassSchema,
  issueCodeSchema,
  joinClassSchema,
  removeStudentSchema,
  revokeCodeSchema,
  updateClassSchema,
  CLASS_CODE_ALPHABET,
  CLASS_CODE_LENGTH,
  CLASS_CODE_PATTERN,
  CLASS_NAME_MAX_LENGTH,
  CLASS_NAME_MIN_LENGTH,
  CLASS_STUDENT_IDENTIFIER_PATTERN,
  CODE_TTL_DEFAULT_DAYS,
  CODE_TTL_MAX_DAYS,
  CODE_TTL_MIN_DAYS,
  type AddStudent,
  type ArchiveClass,
  type CreateClass,
  type IssueCode,
  type JoinClass,
  type RemoveStudent,
  type RevokeCode,
  type UpdateClass,
} from './schema';
