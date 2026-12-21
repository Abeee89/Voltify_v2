/*
 * U-510 (server-clock expiry and the two window predicates) and U-511 (attempt state machine).
 *
 * Pure-node suite: no DB, env or provider import.
 */

import { describe, expect, it } from 'vitest';
import {
  ATTEMPT_STATUS_TRANSITIONS,
  canTransition,
  computeExpiresAt,
  isClosed,
  isWithinWindow,
  keysRevealed,
  type AttemptStatus,
} from '@/modules/assessment/policy';

const START = new Date('2026-12-20T10:00:00.000Z');
const CLOSE = new Date('2026-12-20T11:00:00.000Z');
const LATER = new Date('2026-12-20T12:00:00.000Z');

describe('U-510 attempt timing predicates', () => {
  it('uses the time limit when it ends before the assessment window', () => {
    expect(
      computeExpiresAt(START, {
        opens_at: START,
        closes_at: CLOSE,
        time_limit_seconds: 600,
      }).toISOString(),
    ).toBe('2026-12-20T10:10:00.000Z');
  });

  it('uses the close time when the window ends before the time limit', () => {
    const lateStart = new Date('2026-12-20T10:50:00.000Z');
    expect(
      computeExpiresAt(lateStart, {
        opens_at: START,
        closes_at: CLOSE,
        time_limit_seconds: 3600,
      }).toISOString(),
    ).toBe('2026-12-20T11:00:00.000Z');
  });

  it('uses the close time when the assessment has no time limit', () => {
    expect(
      computeExpiresAt(START, {
        opens_at: START,
        closes_at: CLOSE,
        time_limit_seconds: null,
      }).toISOString(),
    ).toBe('2026-12-20T11:00:00.000Z');
  });

  it('never lets a caller-supplied clock move the deadline', () => {
    expect(
      computeExpiresAt(
        START,
        { opens_at: START, closes_at: CLOSE, time_limit_seconds: 600 },
        LATER,
      ).toISOString(),
    ).toBe('2026-12-20T10:10:00.000Z');
  });

  it('accepts the opening instant and the whole interval before the close instant', () => {
    expect(isWithinWindow({ opens_at: START, closes_at: CLOSE }, START)).toBe(true);
    expect(
      isWithinWindow(
        { opens_at: START, closes_at: CLOSE },
        new Date('2026-12-20T10:59:59.999Z'),
      ),
    ).toBe(true);
  });

  it('refuses the close instant and both sides of the window', () => {
    expect(
      isWithinWindow({ opens_at: START, closes_at: CLOSE }, new Date('2026-12-20T09:59:59.999Z')),
    ).toBe(false);
    expect(isWithinWindow({ opens_at: START, closes_at: CLOSE }, CLOSE)).toBe(false);
    expect(isWithinWindow({ opens_at: START, closes_at: CLOSE }, LATER)).toBe(false);
  });

  it('treats a published assessment as open only before its close instant', () => {
    expect(isClosed({ status: 'published', closes_at: CLOSE }, START)).toBe(false);
    expect(
      isClosed({ status: 'published', closes_at: CLOSE }, new Date('2026-12-20T10:59:59.999Z')),
    ).toBe(false);
    expect(isClosed({ status: 'published', closes_at: CLOSE }, CLOSE)).toBe(true);
    expect(isClosed({ status: 'published', closes_at: CLOSE }, LATER)).toBe(true);
  });

  it('treats closed and archived assessments as closed before their close instant', () => {
    expect(isClosed({ status: 'closed', closes_at: CLOSE }, START)).toBe(true);
    expect(isClosed({ status: 'archived', closes_at: CLOSE }, START)).toBe(true);
    expect(isClosed({ status: 'draft', closes_at: CLOSE }, START)).toBe(false);
  });

  it('reveals keys only after closure and only once the attempt is out of progress', () => {
    const closed = { status: 'closed' as const, closes_at: CLOSE };
    const open = { status: 'published' as const, closes_at: CLOSE };

    expect(keysRevealed(closed, { status: 'submitted' }, START)).toBe(true);
    expect(keysRevealed(closed, { status: 'expired' }, START)).toBe(true);
    expect(keysRevealed(closed, { status: 'voided' }, START)).toBe(true);
    expect(keysRevealed(closed, { status: 'in_progress' }, START)).toBe(false);
    expect(keysRevealed(open, { status: 'submitted' }, START)).toBe(false);
    expect(keysRevealed(open, { status: 'submitted' }, CLOSE)).toBe(true);
    expect(keysRevealed(open, { status: 'in_progress' }, CLOSE)).toBe(false);
  });
});

describe('U-511 attempt state machine', () => {
  it('allows every documented forward transition', () => {
    expect(canTransition('in_progress', 'submitted')).toBe(true);
    expect(canTransition('in_progress', 'expired')).toBe(true);
    expect(canTransition('in_progress', 'voided')).toBe(true);
    expect(canTransition('submitted', 'voided')).toBe(true);
  });

  it('keeps expired and voided attempts terminal', () => {
    const terminal: readonly AttemptStatus[] = ['expired', 'voided'];
    for (const from of terminal) {
      for (const to of ATTEMPT_STATUS_TRANSITIONS[from]) {
        expect(canTransition(from, to)).toBe(false);
      }
    }
  });

  it('never moves backwards or skips the submitted state to a new verdict', () => {
    expect(canTransition('submitted', 'in_progress')).toBe(false);
    expect(canTransition('submitted', 'expired')).toBe(false);
    expect(canTransition('in_progress', 'in_progress')).toBe(false);
    expect(canTransition('expired', 'submitted')).toBe(false);
    expect(canTransition('voided', 'in_progress')).toBe(false);
  });

  it('exports the same table the predicate uses', () => {
    expect(ATTEMPT_STATUS_TRANSITIONS).toEqual({
      in_progress: ['submitted', 'expired', 'voided'],
      submitted: ['voided'],
      expired: [],
      voided: [],
    });
  });
});