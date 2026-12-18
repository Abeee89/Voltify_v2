/*
 * Analytics module public entry (M02 chapter C02-04, task T02-005).
 *
 * `MODULE-MAP.md` §1 assigns `student_progress` and `learning_events` to this module. The barrel is
 * deliberately free of `server-only`: `service.ts` carries the marker, while a client form that only
 * needs the pure completion rule imports `modules/analytics/schema.ts`.
 */

// --- Projection operations (OP-ANALYTICS-01) -------------------------------

export {
  completeModule,
  getModuleProgress,
  listModuleProgress,
  type CompleteModuleResult,
  type ModuleProgress,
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