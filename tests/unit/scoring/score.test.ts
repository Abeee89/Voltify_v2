/*
 * U-501..U-505 of M05 C05-04 (`TEST-PLAN.md` §1).
 *
 * Pure-node suite: no DB, env or provider import. The scorer receives stored item and answer
 * rows directly, so every arithmetic case is deterministic.
 */

import { describe, expect, it } from 'vitest';
import { AppError } from '@/platform/errors/app-error';
import { ALGORITHM_VERSION } from '@/modules/assessment/schema';
import {
  scoreAttempt,
  type ScoringAnswer,
  type ScoringItem,
} from '@/modules/assessment/scoring';

const Q1 = '11111111-1111-4111-8111-111111111111';
const Q2 = '22222222-2222-4222-8222-222222222222';
const Q3 = '33333333-3333-4333-8333-333333333333';
const Q4 = '44444444-4444-4444-8444-444444444444';

function item(
  question_id: string,
  points: string,
  correct_option_id: string,
): ScoringItem {
  return { question_id, points, correct_option_id };
}

function answer(
  question_id: string,
  selected_option_id: string | null,
): ScoringAnswer {
  return { question_id, selected_option_id };
}

describe('U-501 exact score and counts with default points', () => {
  it('counts three correct answers over four unit items', () => {
    const items = [
      item(Q1, '1.00', 'q1-correct'),
      item(Q2, '1.00', 'q2-correct'),
      item(Q3, '1.00', 'q3-correct'),
      item(Q4, '1.00', 'q4-correct'),
    ];
    const answers = [
      answer(Q1, 'q1-correct'),
      answer(Q2, 'q2-correct'),
      answer(Q3, 'q3-correct'),
      answer(Q4, 'q4-wrong'),
    ];

    const result = scoreAttempt(items, answers);

    expect(result.score).toBe('3.00');
    expect(result.max_score).toBe('4.00');
    expect(result.percentage).toBe('75.00');
    expect(result.correct_count).toBe(3);
    expect(result.total_count).toBe(4);
  });
});

describe('U-502 weighted points and two-decimal rounding', () => {
  it('sums 0.5..10 point weights in integer hundredths', () => {
    const items = [
      item(Q1, '0.50', 'q1-correct'),
      item(Q2, '10.00', 'q2-correct'),
      item(Q3, '9.50', 'q3-correct'),
    ];
    const answers = [
      answer(Q1, 'q1-correct'),
      answer(Q2, 'q2-wrong'),
      answer(Q3, 'q3-correct'),
    ];

    const result = scoreAttempt(items, answers);

    expect(result.score).toBe('10.00');
    expect(result.max_score).toBe('20.00');
    expect(result.percentage).toBe('50.00');
    expect(result.correct_count).toBe(2);
  });

  it('rounds a half boundary at the hundredth upward', () => {
    const items = [
      item(Q1, '0.50', 'q1-correct'),
      item(Q2, '6.00', 'q2-correct'),
      item(Q3, '9.50', 'q3-correct'),
    ];
    const answers = [answer(Q1, 'q1-correct')];

    const result = scoreAttempt(items, answers);

    // 0.50 / 16.00 = 3.125%, rounded to two decimals at the half boundary -> 3.13.
    expect(result.score).toBe('0.50');
    expect(result.max_score).toBe('16.00');
    expect(result.percentage).toBe('3.13');
  });
});

describe('U-503 recomputation idempotence', () => {
  it('returns an identical result for the same stored rows', () => {
    const items = [
      item(Q1, '2.50', 'q1-correct'),
      item(Q2, '0.50', 'q2-correct'),
      item(Q3, '7.00', 'q3-correct'),
    ];
    const answers = [
      answer(Q1, 'q1-correct'),
      answer(Q2, 'q2-wrong'),
      answer(Q3, 'q3-correct'),
    ];

    const first = scoreAttempt(items, answers);
    const second = scoreAttempt(items, answers);
    const reorderedAnswers = scoreAttempt(items, [...answers].reverse());

    expect(second).toEqual(first);
    expect(reorderedAnswers).toEqual(first);
  });
});

describe('U-504 unanswered items and empty answers', () => {
  it('earns zero for unanswered items while keeping them in the total', () => {
    const items = [
      item(Q1, '1.00', 'q1-correct'),
      item(Q2, '1.00', 'q2-correct'),
      item(Q3, '1.00', 'q3-correct'),
    ];
    const answers = [answer(Q1, 'q1-correct'), answer(Q3, 'q3-wrong')];

    const result = scoreAttempt(items, answers);

    expect(result.score).toBe('1.00');
    expect(result.max_score).toBe('3.00');
    expect(result.percentage).toBe('33.33');
    expect(result.correct_count).toBe(1);
    expect(result.total_count).toBe(3);
    expect(result.items[1]).toEqual({
      question_id: Q2,
      selected_option_id: null,
      correct: false,
      earned_points: '0.00',
    });
  });

  it('returns zero score and zero percentage for an empty answer set', () => {
    const items = [
      item(Q1, '1.00', 'q1-correct'),
      item(Q2, '1.00', 'q2-correct'),
      item(Q3, '1.00', 'q3-correct'),
    ];

    const result = scoreAttempt(items, []);

    expect(result.score).toBe('0.00');
    expect(result.max_score).toBe('3.00');
    expect(Number(result.max_score)).toBeGreaterThan(0);
    expect(result.percentage).toBe('0.00');
    expect(result.correct_count).toBe(0);
    expect(result.total_count).toBe(3);
    expect(result.items.every((detail) => !detail.correct)).toBe(true);
  });

  it('refuses an item set with a non-positive maximum', () => {
    expect(() => scoreAttempt([], [])).toThrow(AppError);
  });
});

describe('U-505 algorithm version and per-item detail', () => {
  it('returns the version and the selected option verdict for every item', () => {
    const items = [
      item(Q1, '2.50', 'q1-correct'),
      item(Q2, '1.00', 'q2-correct'),
    ];
    const answers = [answer(Q1, 'q1-correct'), answer(Q2, 'q2-wrong')];

    const result = scoreAttempt(items, answers);

    expect(result).toEqual({
      score: '2.50',
      max_score: '3.50',
      percentage: '71.43',
      correct_count: 1,
      total_count: 2,
      algorithm_version: ALGORITHM_VERSION,
      items: [
        {
          question_id: Q1,
          selected_option_id: 'q1-correct',
          correct: true,
          earned_points: '2.50',
        },
        {
          question_id: Q2,
          selected_option_id: 'q2-wrong',
          correct: false,
          earned_points: '0.00',
        },
      ],
    });
    expect(result.algorithm_version).toBe('scoring@1.0.0');
  });
});