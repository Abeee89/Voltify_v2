/*
 * Progress projection (`IMPLEMENTATION-PLAN.md` M08 decision 10, T08-002).
 *
 * The rule is stated twice on purpose, at two levels:
 * - `reduceProgress` is the pure reducer `(currentRow | null, event) → nextRow` that U-803
 *   exercises without a database, including the status ordering and the idempotent completion;
 * - `applyEventProjection` is the SQL upsert inside `recordEvent`'s transaction, using the atomic
 *   `reading_seconds = student_progress.reading_seconds + excluded.reading_seconds` and the
 *   `coalesce` rules so a concurrent append cannot lose seconds. The insert values come from the
 *   reducer, so the two encodings of the rule share their starting state.
 *
 * `module_open` and `section_view` add the coalesced duration, keep the first opening and never
 * downgrade a completed row. `module_complete` completes idempotently, keeping the first
 * completion timestamp it finds. Every other event type is append-only with no projection.
 */

import { sql } from 'drizzle-orm';
import { studentProgress } from '@/platform/db/schema';
import type { AnalyticsTransaction } from './ports';
import { isProjectableEvent, type EventType } from './policy';
import type { ProgressStatus } from './schema';

/** The projection columns of one `student_progress` row. */
export interface ProgressRowState {
  readonly status: ProgressStatus;
  readonly reading_seconds: number;
  readonly first_opened_at: Date | null;
  readonly completed_at: Date | null;
}

/** The event fields the projection reads. */
export interface ProjectionEvent {
  readonly event_type: EventType;
  readonly module_id: string | null;
  readonly duration_seconds: number | null;
}

export type ProjectionOutcome =
  | { readonly project: false }
  | {
      readonly project: true;
      readonly moduleId: string;
      readonly next: ProgressRowState;
    };

const EMPTY_PROGRESS: ProgressRowState = {
  status: 'not_started',
  reading_seconds: 0,
  first_opened_at: null,
  completed_at: null,
};

/**
 * Decision 10 pure reducer. Returns `{ project: false }` for the five append-only event types
 * and for a projectable event that lacks its module (which validation already refuses).
 */
export function reduceProgress(
  current: ProgressRowState | null,
  event: ProjectionEvent,
  now: Date,
): ProjectionOutcome {
  if (!isProjectableEvent(event.event_type)) return { project: false };
  if (event.module_id === null) return { project: false };
  const base = current ?? EMPTY_PROGRESS;

  if (event.event_type === 'module_complete') {
    return {
      project: true,
      moduleId: event.module_id,
      next: {
        status: 'completed',
        reading_seconds: base.reading_seconds,
        first_opened_at: base.first_opened_at,
        completed_at: base.completed_at ?? now,
      },
    };
  }

  const added = event.duration_seconds ?? 0;
  return {
    project: true,
    moduleId: event.module_id,
    next: {
      status: base.status === 'completed' ? 'completed' : 'in_progress',
      reading_seconds: base.reading_seconds + added,
      first_opened_at: base.first_opened_at ?? now,
      completed_at: base.completed_at,
    },
  };
}

export interface ProjectionWrite {
  readonly studentId: string;
  readonly moduleId: string;
  readonly eventType: EventType;
  readonly durationSeconds: number | null;
  readonly now: Date;
}

/**
 * Upserts the projection of one event inside `recordEvent`'s transaction. The insert values are
 * the reducer's result from an empty row; the conflict branch applies the same rule atomically
 * against whatever row is stored. `module_complete` leaves `reading_seconds` and
 * `first_opened_at` untouched and keeps an existing `completed_at` (idempotent).
 */
export async function applyEventProjection(
  tx: AnalyticsTransaction,
  input: ProjectionWrite,
): Promise<void> {
  if (!isProjectableEvent(input.eventType)) return;
  const outcome = reduceProgress(
    null,
    {
      event_type: input.eventType,
      module_id: input.moduleId,
      duration_seconds: input.durationSeconds,
    },
    input.now,
  );
  if (!outcome.project) return;

  const insertValues = {
    student_id: input.studentId,
    module_id: input.moduleId,
    status: outcome.next.status,
    reading_seconds: outcome.next.reading_seconds,
    first_opened_at: outcome.next.first_opened_at,
    completed_at: outcome.next.completed_at,
  };

  if (input.eventType === 'module_complete') {
    await tx
      .insert(studentProgress)
      .values(insertValues)
      .onConflictDoUpdate({
        target: [studentProgress.student_id, studentProgress.module_id],
        set: {
          status: sql`'completed'::progress_status`,
          completed_at: sql`coalesce(${studentProgress.completed_at}, excluded.completed_at)`,
        },
      });
    return;
  }

  await tx
    .insert(studentProgress)
    .values(insertValues)
    .onConflictDoUpdate({
      target: [studentProgress.student_id, studentProgress.module_id],
      set: {
        reading_seconds: sql`${studentProgress.reading_seconds} + excluded.reading_seconds`,
        first_opened_at: sql`coalesce(${studentProgress.first_opened_at}, excluded.first_opened_at)`,
        status: sql`case when ${studentProgress.status} = 'completed' then ${studentProgress.status} else excluded.status end`,
      },
    });
}
