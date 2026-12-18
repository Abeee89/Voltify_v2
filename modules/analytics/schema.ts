import { z } from 'zod';

/*
 * Transport schema and the one pure decision of the analytics projection (`DATA-DICTIONARY.md` §8,
 * `OP-ANALYTICS-01`).
 *
 * The completion rule is stated once, as a function, because two call sites depend on the same
 * answer: the service decides whether this call is the transition that writes the `module_complete`
 * event, and U-205 exercises the rule without a database. The unique key
 * `student_progress_key` remains the concurrency guard; this function only says what a write means
 * once that guard has selected one writer.
 */

export const PROGRESS_STATUSES = ['not_started', 'in_progress', 'completed'] as const;
export type ProgressStatus = (typeof PROGRESS_STATUSES)[number];

/** The columns of one `student_progress` row that the completion rule reads. */
export interface ProgressSnapshot {
  readonly status: ProgressStatus;
  readonly first_opened_at: Date | null;
  readonly completed_at: Date | null;
}

export interface CompletionValues {
  readonly status: 'completed';
  readonly first_opened_at: Date;
  readonly completed_at: Date;
}

export interface ModuleCompletionPlan {
  /** True only for the call that turns a not-completed row into the completed one. */
  readonly first: boolean;
  readonly values: CompletionValues;
}

/**
 * The completion decision of `FR-LEARN-005`: reaching the last section completes a module once.
 * A row that is already completed keeps its original `completed_at` and produces no second event;
 * the first completion stamps `completed_at`, and keeps an earlier `first_opened_at` when one was
 * already recorded.
 */
export function planModuleCompletion(
  existing: ProgressSnapshot | null,
  now: Date,
): ModuleCompletionPlan {
  if (existing?.status === 'completed') {
    return {
      first: false,
      values: {
        status: 'completed',
        first_opened_at: existing.first_opened_at ?? existing.completed_at ?? now,
        completed_at: existing.completed_at ?? now,
      },
    };
  }
  return {
    first: true,
    values: {
      status: 'completed',
      first_opened_at: existing?.first_opened_at ?? now,
      completed_at: now,
    },
  };
}

/**
 * The student's completion action: the module and the section the reader is on. The service checks
 * that the section is the module's last one, so a stale tab cannot complete a module early.
 */
export const completeModuleSchema = z.object({
  module_id: z.uuid('Modul tidak dikenali.'),
  section_id: z.uuid('Bagian tidak dikenali.'),
});

/** Maps the issues of a failed parse to `AppError.fields`, first issue per field wins. */
export function analyticsFields(error: z.ZodError): Record<string, string> {
  const fields: Record<string, string> = {};
  for (const issue of error.issues) {
    const field = issue.path[0];
    if (typeof field !== 'string' || field in fields) continue;
    fields[field] = issue.message;
  }
  return fields;
}