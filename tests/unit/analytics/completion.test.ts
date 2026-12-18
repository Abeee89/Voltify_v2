// U-205 of `M02 TEST-PLAN.md` section 1.1: the once-only completion rule of `FR-LEARN-005`.
//
// `planModuleCompletion` is the whole rule as a pure function: a first completion stamps both
// `completed_at` and, when the row never carried one, `first_opened_at`; a second completion keeps
// the first timestamp it wrote and reports `first: false`, so the service can skip the event. The
// database half - that a racer cannot insert a second row - is I-208, because no mock can show what
// a unique index does.

import { describe, expect, it } from 'vitest';
import { planModuleCompletion } from '@/modules/analytics/schema';

const NOW = new Date('2026-12-18T09:00:00.000Z');

describe('planModuleCompletion (U-205)', () => {
  it('stamps a completion for a student who has not opened the module before', () => {
    const plan = planModuleCompletion(null, NOW);
    expect(plan.first).toBe(true);
    expect(plan.values.status).toBe('completed');
    expect(plan.values.completed_at).toEqual(NOW);
    expect(plan.values.first_opened_at).toEqual(NOW);
  });

  it('keeps the first opening when the row already exists', () => {
    const opened = new Date('2026-12-01T07:30:00.000Z');
    const plan = planModuleCompletion(
      { status: 'in_progress', first_opened_at: opened, completed_at: null },
      NOW,
    );
    expect(plan.first).toBe(true);
    expect(plan.values.first_opened_at).toEqual(opened);
    expect(plan.values.completed_at).toEqual(NOW);
  });

  it('keeps the first completion and reports that it is not a first', () => {
    const opened = new Date('2026-12-01T07:30:00.000Z');
    const completed = new Date('2026-12-02T08:15:00.000Z');
    const plan = planModuleCompletion(
      { status: 'completed', first_opened_at: opened, completed_at: completed },
      NOW,
    );
    expect(plan.first).toBe(false);
    expect(plan.values.first_opened_at).toEqual(opened);
    expect(plan.values.completed_at).toEqual(completed);
  });

  it('is idempotent: the same row and a later clock plan the same completion', () => {
    const completed = new Date('2026-12-02T08:15:00.000Z');
    const first = planModuleCompletion(
      { status: 'completed', first_opened_at: null, completed_at: completed },
      NOW,
    );
    const later = planModuleCompletion(
      { status: 'completed', first_opened_at: null, completed_at: completed },
      new Date('2026-12-31T23:59:59.000Z'),
    );
    expect(first).toEqual(later);
  });

  it('uses the completion as the fallback first_opened_at for an already completed row', () => {
    const completed = new Date('2026-12-02T08:15:00.000Z');
    const plan = planModuleCompletion(
      { status: 'completed', first_opened_at: null, completed_at: completed },
      NOW,
    );
    expect(plan.values.first_opened_at).toEqual(completed);
  });
});