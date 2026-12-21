/*
 * U-515 (distribution counts and shares) of M05 C05-06 (`TEST-PLAN.md` §1).
 *
 * Pure-node suite: no DB, env or service import.
 */

import { describe, expect, it } from 'vitest';
import {
  aggregateItemDistribution,
  type DistributionAnswerRow,
  type DistributionAttemptRow,
  type DistributionItemRow,
} from '@/modules/assessment/distribution';

const Q1 = '00000000-0000-4000-8000-000000000101';
const Q2 = '00000000-0000-4000-8000-000000000102';

const OPTION_IDS = {
  q1A: '10000000-0000-4000-8000-000000000001',
  q1B: '10000000-0000-4000-8000-000000000002',
  q1C: '10000000-0000-4000-8000-000000000003',
  q1D: '10000000-0000-4000-8000-000000000004',
  q2A: '20000000-0000-4000-8000-000000000001',
  q2B: '20000000-0000-4000-8000-000000000002',
  q2C: '20000000-0000-4000-8000-000000000003',
  q2D: '20000000-0000-4000-8000-000000000004',
} as const;

const ITEM_ROWS: readonly DistributionItemRow[] = [
  // Deliberately out of order to prove the aggregator sorts by order_index.
  { question_id: Q2, order_index: 2, stem_markdown: 'Soal dua.', option_id: OPTION_IDS.q2B, label: 'B', text_markdown: 'Pilihan B' },
  { question_id: Q2, order_index: 2, stem_markdown: 'Soal dua.', option_id: OPTION_IDS.q2D, label: 'D', text_markdown: 'Pilihan D' },
  { question_id: Q2, order_index: 2, stem_markdown: 'Soal dua.', option_id: OPTION_IDS.q2A, label: 'A', text_markdown: 'Pilihan A' },
  { question_id: Q2, order_index: 2, stem_markdown: 'Soal dua.', option_id: OPTION_IDS.q2C, label: 'C', text_markdown: 'Pilihan C' },
  { question_id: Q1, order_index: 1, stem_markdown: 'Soal satu.', option_id: OPTION_IDS.q1A, label: 'A', text_markdown: 'Pilihan A' },
  { question_id: Q1, order_index: 1, stem_markdown: 'Soal satu.', option_id: OPTION_IDS.q1B, label: 'B', text_markdown: 'Pilihan B' },
  { question_id: Q1, order_index: 1, stem_markdown: 'Soal satu.', option_id: OPTION_IDS.q1C, label: 'C', text_markdown: 'Pilihan C' },
  { question_id: Q1, order_index: 1, stem_markdown: 'Soal satu.', option_id: OPTION_IDS.q1D, label: 'D', text_markdown: 'Pilihan D' },
];

const submitted = ['s1', 's2', 's3', 's4', 's5', 's6', 's7', 's8'];
const attempts: readonly DistributionAttemptRow[] = [
  ...submitted.map((attempt_id) => ({ attempt_id, status: 'submitted' as const })),
  { attempt_id: 'ip1', status: 'in_progress' },
  { attempt_id: 'ip2', status: 'in_progress' },
  { attempt_id: 'ex1', status: 'expired' },
  { attempt_id: 'ex2', status: 'expired' },
  { attempt_id: 'void1', status: 'voided' },
];

const answers: readonly DistributionAnswerRow[] = [
  { attempt_id: 's1', question_id: Q1, selected_option_id: OPTION_IDS.q1A },
  { attempt_id: 's2', question_id: Q1, selected_option_id: OPTION_IDS.q1A },
  { attempt_id: 's3', question_id: Q1, selected_option_id: OPTION_IDS.q1A },
  { attempt_id: 's4', question_id: Q1, selected_option_id: OPTION_IDS.q1B },
  { attempt_id: 's5', question_id: Q1, selected_option_id: OPTION_IDS.q1C },
  { attempt_id: 's6', question_id: Q1, selected_option_id: OPTION_IDS.q1C },
  { attempt_id: 's7', question_id: Q1, selected_option_id: null },
  // A selection from another item is not a valid bucket for Q1; it counts as unanswered.
  { attempt_id: 's8', question_id: Q1, selected_option_id: OPTION_IDS.q2A },

  { attempt_id: 's1', question_id: Q2, selected_option_id: OPTION_IDS.q2B },
  { attempt_id: 's2', question_id: Q2, selected_option_id: OPTION_IDS.q2B },
  { attempt_id: 's3', question_id: Q2, selected_option_id: OPTION_IDS.q2B },
  { attempt_id: 's4', question_id: Q2, selected_option_id: OPTION_IDS.q2B },
  { attempt_id: 's5', question_id: Q2, selected_option_id: null },

  // Non-submitted attempts never enter the denominator.
  { attempt_id: 'ip1', question_id: Q1, selected_option_id: OPTION_IDS.q1D },
  { attempt_id: 'ex1', question_id: Q1, selected_option_id: OPTION_IDS.q1A },
  { attempt_id: 'void1', question_id: Q1, selected_option_id: OPTION_IDS.q1B },
];

describe('U-515: per-item distribution counts and shares', () => {
  const result = aggregateItemDistribution(ITEM_ROWS, attempts, answers);

  it('uses only submitted attempts as the denominator', () => {
    expect(result.submitted_attempts).toBe(8);
    expect(result.items.map((item) => item.question_id)).toEqual([Q1, Q2]);
  });

  it('reports every option count, share and the explicit unanswered bucket', () => {
    const first = result.items[0];
    expect(first?.options.map((option) => option.label)).toEqual(['A', 'B', 'C', 'D']);
    const counts = Object.fromEntries(
      (first?.options ?? []).map((option) => [option.label, option.count]),
    );
    expect(counts).toEqual({ A: 3, B: 1, C: 2, D: 0 });
    expect(first?.unanswered.count).toBe(2);

    for (const option of first?.options ?? []) {
      expect(option.share).toBeCloseTo(option.count / 8);
    }
    expect(first?.unanswered.share).toBeCloseTo(2 / 8);
  });

  it('keeps option counts plus unanswered equal to the submitted count and shares summing to 1', () => {
    for (const item of result.items) {
      const optionCount = item.options.reduce((sum, option) => sum + option.count, 0);
      const optionShare = item.options.reduce((sum, option) => sum + option.share, 0);
      expect(optionCount + item.unanswered.count).toBe(result.submitted_attempts);
      expect(optionShare + item.unanswered.share).toBeCloseTo(1);
    }

    const second = result.items[1];
    const secondCounts = Object.fromEntries(
      (second?.options ?? []).map((option) => [option.label, option.count]),
    );
    expect(secondCounts).toEqual({ A: 0, B: 4, C: 0, D: 0 });
    expect(second?.unanswered.count).toBe(4);
  });

  it('returns zero counts and shares when no attempt was submitted', () => {
    const empty = aggregateItemDistribution(ITEM_ROWS.slice(0, 4), attempts.slice(8), []);
    expect(empty.submitted_attempts).toBe(0);
    expect(empty.items).toHaveLength(1);
    expect(empty.items[0]?.unanswered).toEqual({ count: 0, share: 0 });
    expect(empty.items[0]?.options.every((option) => option.count === 0 && option.share === 0)).toBe(
      true,
    );
  });
});
