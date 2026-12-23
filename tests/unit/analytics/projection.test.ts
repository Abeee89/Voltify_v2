/*
 * C08-01 unit coverage: U-803 (the decision-10 pure projection reducer).
 *
 * `reduceProgress` is the whole arithmetic without a database: accumulation of reading seconds,
 * once-only `first_opened_at`, status ordering, the idempotent completion timestamp and the
 * append-only event types that never touch `student_progress`.
 */

import { describe, expect, it } from 'vitest';
import {
  reduceProgress,
  type ProgressRowState,
  type ProjectionOutcome,
} from '@/modules/analytics/progress';
import type { EventType } from '@/modules/analytics/policy';
const T1 = new Date('2026-12-23T08:00:00.000Z');
const T2 = new Date('2026-12-23T08:05:00.000Z');
const T3 = new Date('2026-12-23T08:10:00.000Z');
const T4 = new Date('2026-12-23T08:20:00.000Z');
const MODULE_ID = '3f1c8b2e-9d4a-4c1f-8b7e-2a5d6c9e0f13';

function expectProjected(outcome: ProjectionOutcome): ProgressRowState {
  if (!outcome.project) throw new Error('expected a projection');
  expect(outcome.moduleId).toBe(MODULE_ID);
  return outcome.next;
}

describe('U-803 projection reducer', () => {
  it('accumulates reading_seconds over two section_view events and keeps the first opening', () => {
    const first = expectProjected(
      reduceProgress(
        null,
        { event_type: 'section_view', module_id: MODULE_ID, duration_seconds: 30 },
        T1,
      ),
    );
    expect(first).toEqual({
      status: 'in_progress',
      reading_seconds: 30,
      first_opened_at: T1,
      completed_at: null,
    });

    const second = expectProjected(
      reduceProgress(
        first,
        { event_type: 'section_view', module_id: MODULE_ID, duration_seconds: 20 },
        T2,
      ),
    );
    expect(second.reading_seconds).toBe(50);
    expect(second.first_opened_at).toEqual(T1);
    expect(second.status).toBe('in_progress');
  });

  it('moves not_started to in_progress and treats a null duration as zero', () => {
    const starting: ProgressRowState = {
      status: 'not_started',
      reading_seconds: 0,
      first_opened_at: null,
      completed_at: null,
    };
    const next = expectProjected(
      reduceProgress(
        starting,
        { event_type: 'module_open', module_id: MODULE_ID, duration_seconds: null },
        T1,
      ),
    );
    expect(next.status).toBe('in_progress');
    expect(next.reading_seconds).toBe(0);
    expect(next.first_opened_at).toEqual(T1);
  });

  it('completes with completed_at and leaves it unchanged on a second module_complete', () => {
    const started: ProgressRowState = {
      status: 'in_progress',
      reading_seconds: 120,
      first_opened_at: T1,
      completed_at: null,
    };
    const completed = expectProjected(
      reduceProgress(
        started,
        { event_type: 'module_complete', module_id: MODULE_ID, duration_seconds: null },
        T2,
      ),
    );
    expect(completed).toEqual({
      status: 'completed',
      reading_seconds: 120,
      first_opened_at: T1,
      completed_at: T2,
    });

    const repeated = expectProjected(
      reduceProgress(
        completed,
        { event_type: 'module_complete', module_id: MODULE_ID, duration_seconds: null },
        T4,
      ),
    );
    expect(repeated.completed_at).toEqual(T2);
    expect(repeated.status).toBe('completed');
    expect(repeated.reading_seconds).toBe(120);
  });

  it('does not downgrade a completed row on a later module_open', () => {
    const completed: ProgressRowState = {
      status: 'completed',
      reading_seconds: 120,
      first_opened_at: T1,
      completed_at: T2,
    };
    const reopened = expectProjected(
      reduceProgress(
        completed,
        { event_type: 'module_open', module_id: MODULE_ID, duration_seconds: 15 },
        T3,
      ),
    );
    expect(reopened.status).toBe('completed');
    expect(reopened.completed_at).toEqual(T2);
    expect(reopened.first_opened_at).toEqual(T1);
    expect(reopened.reading_seconds).toBe(135);
  });

  it('projects nothing for the five append-only event types or an unmoduled event', () => {
    const appendOnly: readonly EventType[] = [
      'simulation_interaction',
      'tutor_question',
      'assessment_start',
      'assessment_submit',
      'flashcard_review',
    ];
    for (const eventType of appendOnly) {
      expect(
        reduceProgress(null, { event_type: eventType, module_id: MODULE_ID, duration_seconds: 5 }, T1),
      ).toEqual({ project: false });
    }
    expect(
      reduceProgress(
        null,
        { event_type: 'section_view', module_id: null, duration_seconds: 5 },
        T1,
      ),
    ).toEqual({ project: false });
  });
});
