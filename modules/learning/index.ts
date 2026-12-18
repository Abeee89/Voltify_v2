/*
 * Learning module public entry (M02 chapter C02-01, task T02-001).
 *
 * The entry points of the platform import this file and nothing below it (`SDD.md` section 5), so
 * the ownership predicate, the driver-error reader and the two-phase reorder stay private. The
 * barrel is deliberately free of `server-only`: `service.ts` carries the marker, so a client
 * component importing an operation from here still fails the build, while a form that only wants
 * the shared limits imports `modules/learning/schema.ts` directly.
 */

// --- Authoring operations (OP-LEARN-01..07) --------------------------------

export {
  archiveModule,
  deleteSection,
  publishModule,
  reorderSections,
  saveModule,
  saveModuleMeta,
  saveObjective,
  saveSection,
  type ModuleIdResult,
  type ObjectiveIdResult,
  type OkResult,
  type PublishModuleResult,
  type SaveModuleResult,
  type SectionIdResult,
} from './service';

// --- Student read surface (RD-LEARN-01) ------------------------------------

export {
  getModuleForStudent,
  getModuleSequence,
  listModulesForStudent,
  type ModuleSequence,
  type SequenceStep,
  type StudentModule,
  type StudentModuleSummary,
  type StudentObjective,
  type StudentSimulationLink,
  type StudentSection,
} from './service';

// --- Teacher read surface (RD-LEARN-02) ------------------------------------

export {
  getModuleForTeacher,
  listModulesForTeacher,
  type TeacherModule,
  type TeacherModuleObjective,
  type TeacherModuleSection,
  type TeacherModuleSummary,
} from './service';

// --- Transport schemas and the markdown storage policy ----------------------

export {
  archiveModuleSchema,
  COGNITIVE_LEVELS,
  deleteSectionSchema,
  learningFields,
  MODULE_ORDER_MAX,
  MODULE_ORDER_MIN,
  MODULE_STATUSES,
  MODULE_SUMMARY_MAX_LENGTH,
  MODULE_TITLE_MAX_LENGTH,
  MODULE_TITLE_MIN_LENGTH,
  OBJECTIVE_CODE_MAX_LENGTH,
  OBJECTIVE_CODE_PATTERN,
  OBJECTIVE_STATEMENT_MAX_LENGTH,
  publicationGaps,
  PUBLICATION_GAP_MESSAGES,
  publishModuleSchema,
  reorderSectionsSchema,
  sanitizeSectionBody,
  saveModuleMetaSchema,
  saveModuleSchema,
  saveObjectiveSchema,
  saveSectionSchema,
  SECTION_BODY_MAX_LENGTH,
  SECTION_CONTENT_TYPES,
  SECTION_HEADING_MAX_LENGTH,
  SECTION_HEADING_MIN_LENGTH,
  SECTION_ORDER_MESSAGE,
  sectionOrderProblem,
  type ArchiveModule,
  type DeleteSection,
  type PublicationGap,
  type PublishModule,
  type ReorderSections,
  type SaveModuleInput,
  type SaveModuleMeta,
  type SaveObjective,
  type SaveSection,
} from './schema';