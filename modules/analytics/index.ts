/*
 * Analytics module public entry (M02 chapter C02-04, task T02-005; M08 chapters C08-01,
 * tasks T08-001 and T08-002, and C08-02, task T08-003).
 *
 * `MODULE-MAP.md` §1 assigns `student_progress` and `learning_events` to this module. The barrel
 * is deliberately free of `server-only`: `service.ts` carries the marker, while a client form
 * that only needs the pure completion rule imports `modules/analytics/schema.ts`. The seven
 * ports of decision 7 are declared in `ports.ts`; this barrel exports their types for wiring.
 */

// --- Projection operations (OP-ANALYTICS-01) -------------------------------

export {
  completeModule,
  getModuleProgress,
  listModuleProgress,
  type CompleteModuleResult,
  type ModuleProgress,
} from './service';
export {
  EVENT_INGESTION_LIMIT,
  EVENT_INGESTION_WINDOW_SECONDS,
  getClassHeatmap,
  getStudentProgress,
  getWeakTopics,
  recordEvent,
  type ClassHeatmapResult,
  type RecordEventResult,
  type StudentProgressAttempt,
  type StudentProgressModule,
  type StudentProgressResult,
  type StudentProgressTotals,
  type WeakTopic,
} from './service';

// --- Transport schema and the pure completion rule --------------------------

export {
  analyticsFields,
  completeModuleSchema,
  planModuleCompletion,
  PROGRESS_STATUSES,
  type CompletionValues,
  type ModuleCompletionPlan,
  type ProgressSnapshot,
  type ProgressStatus,
} from './schema';

// --- M08 C08-01: decision-9 validators and decision-15 input ----------------

export {
  getWeakTopicsSchema,
  parseRecordEvent,
  recordEventSchema,
  type GetWeakTopicsInput,
  type ParseRecordEventResult,
  type RecordEventInput,
} from './schema';

// --- M08 C08-02: decision-12 heatmap input and result surfaces ---------------

export {
  getClassHeatmapSchema,
  type GetClassHeatmapInput,
} from './schema';
export type {
  HeatmapCell,
  HeatmapColumn,
  HeatmapItem,
  HeatmapItemOption,
  HeatmapRow,
  HeatmapSummary,
} from './heatmap';
export { HEATMAP_MIN_ATTEMPTS } from './heatmap';

// --- Decision-7 injected ports ----------------------------------------------

export type {
  AiCorePort,
  AiFeedbackPort,
  AiTutorPort,
  AnalyticsDeps,
  AssessmentPort,
  AttemptFact,
  AttemptFactsQuery,
  AttemptStatusName,
  ClassesPort,
  ClassScope,
  ConsultationCount,
  EnrollmentRef,
  ItemFact,
  LearningPort,
  ProviderUsage,
  QuotaRow,
  RateLimitBucket,
  RateLimitDecision,
  RateLimitPort,
  RateLimitRequest,
  StudentModuleFact,
  UsageSummary,
} from './ports';