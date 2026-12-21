/*
 * U-512, U-513 and U-517 of M05 C05-05 (`TEST-PLAN.md` §1).
 *
 * Pure-node suite: no DB, env or provider import. The projectors receive explicit stored rows and
 * a fixed clock, so the key-revelation truth table is deterministic.
 */

import { describe, expect, it } from 'vitest';
import {
  projectAttemptItems,
  projectReview,
  projectStoredResult,
  projectTeacherResults,
  type ProjectionRow,
} from '@/modules/assessment/projection';
import type { AssessmentClosure } from '@/modules/assessment/policy';

const NOW = new Date('2026-12-21T10:00:00.000Z');
const CLOSES_AT = new Date('2026-12-21T12:00:00.000Z');
const OPEN_ASSESSMENT: AssessmentClosure = { status: 'published', closes_at: CLOSES_AT };
const CLOSED_ASSESSMENT: AssessmentClosure = { status: 'closed', closes_at: CLOSES_AT };

const WRONG_DIAGNOSIS = 'Mengira hambatan berbanding lurus dengan arus.';
const UNSELECTED_DIAGNOSIS = 'Mengira tegangan selalu tetap di semua titik.';
const CORRECT_SECOND_DIAGNOSIS = 'Mengira daya berbanding lurus dengan hambatan.';

const ROWS: readonly ProjectionRow[] = [
  {
    question_id: 'q1',
    order_index: 1,
    stem_markdown: 'Besar arus pada rangkaian seri adalah ...',
    points: '2.50',
    option_id: 'o1-a',
    label: 'A',
    text_markdown: 'Sama di setiap hambatan',
    selected_option_id: 'o1-b',
    is_correct: true,
    distractor_diagnosis: null,
  },
  {
    question_id: 'q1',
    order_index: 1,
    stem_markdown: 'Besar arus pada rangkaian seri adalah ...',
    points: '2.50',
    option_id: 'o1-b',
    label: 'B',
    text_markdown: 'Berbanding lurus dengan hambatan',
    selected_option_id: 'o1-b',
    is_correct: false,
    distractor_diagnosis: WRONG_DIAGNOSIS,
  },
  {
    question_id: 'q1',
    order_index: 1,
    stem_markdown: 'Besar arus pada rangkaian seri adalah ...',
    points: '2.50',
    option_id: 'o1-c',
    label: 'C',
    text_markdown: 'Nol di semua titik',
    selected_option_id: 'o1-b',
    is_correct: false,
    distractor_diagnosis: UNSELECTED_DIAGNOSIS,
  },
  {
    question_id: 'q2',
    order_index: 2,
    stem_markdown: 'Satuan hambatan listrik adalah ...',
    points: '1.00',
    option_id: 'o2-a',
    label: 'A',
    text_markdown: 'Ohm',
    selected_option_id: 'o2-a',
    is_correct: true,
    distractor_diagnosis: null,
  },
  {
    question_id: 'q2',
    order_index: 2,
    stem_markdown: 'Satuan hambatan listrik adalah ...',
    points: '1.00',
    option_id: 'o2-b',
    label: 'B',
    text_markdown: 'Watt',
    selected_option_id: 'o2-a',
    is_correct: false,
    distractor_diagnosis: CORRECT_SECOND_DIAGNOSIS,
  },
];

describe('U-512 open-attempt projection is key-free', () => {
  it('groups items and strips keys and diagnoses from serialized output', () => {
    const items = projectAttemptItems(ROWS);

    expect(items).toHaveLength(2);
    expect(items.map((item) => item.id)).toEqual(['q1', 'q2']);
    expect(items[0]?.options.map((option) => option.label)).toEqual(['A', 'B', 'C']);
    expect(Object.keys(items[0]?.options[0] ?? {}).sort()).toEqual([
      'id',
      'label',
      'text_markdown',
    ]);
    expect(Object.keys(items[0] ?? {}).sort()).toEqual([
      'id',
      'options',
      'order_index',
      'points',
      'stem_markdown',
    ]);

    const serialized = JSON.stringify(items);
    expect(serialized).not.toContain('is_correct');
    expect(serialized).not.toContain('distractor_diagnosis');
    expect(serialized).not.toContain(WRONG_DIAGNOSIS);
    expect(serialized).not.toContain(UNSELECTED_DIAGNOSIS);
    expect(serialized).not.toContain(CORRECT_SECOND_DIAGNOSIS);
  });
});

describe('U-513 review projection truth table', () => {
  it('shows own selections only before closure', () => {
    const projection = projectReview(
      ROWS,
      OPEN_ASSESSMENT,
      { status: 'submitted' },
      NOW,
    );

    expect(projection.keys_revealed).toBe(false);
    expect(projection.items[0]?.selected_option_id).toBe('o1-b');
    expect(projection.items[1]?.selected_option_id).toBe('o2-a');
    expect('correct_option_id' in (projection.items[0] ?? {})).toBe(false);
    expect('correct_option_id' in (projection.items[1] ?? {})).toBe(false);

    const serialized = JSON.stringify(projection);
    expect(serialized).not.toContain('is_correct');
    expect(serialized).not.toContain('distractor_diagnosis');
    expect(serialized).not.toContain(WRONG_DIAGNOSIS);
    expect(serialized).not.toContain(UNSELECTED_DIAGNOSIS);
    expect(serialized).not.toContain(CORRECT_SECOND_DIAGNOSIS);
  });

  it('never reveals a key while the student attempt is still in progress', () => {
    const projection = projectReview(
      ROWS,
      CLOSED_ASSESSMENT,
      { status: 'in_progress' },
      NOW,
    );

    expect(projection.keys_revealed).toBe(false);
    expect('correct_option_id' in (projection.items[0] ?? {})).toBe(false);
    expect(JSON.stringify(projection)).not.toContain('distractor_diagnosis');
  });

  it('adds the correct option and only the selected wrong option diagnosis after closure', () => {
    const projection = projectReview(
      ROWS,
      CLOSED_ASSESSMENT,
      { status: 'submitted' },
      NOW,
    );

    expect(projection.keys_revealed).toBe(true);
    const first = projection.items[0];
    expect(first?.correct_option_id).toBe('o1-a');
    const firstOptions = new Map(
      (first?.options ?? []).map((option) => [option.id, option] as const),
    );
    expect(firstOptions.get('o1-a')?.distractor_diagnosis).toBeUndefined();
    expect(firstOptions.get('o1-b')?.distractor_diagnosis).toBe(WRONG_DIAGNOSIS);
    expect(firstOptions.get('o1-c')?.distractor_diagnosis).toBeUndefined();
    expect('distractor_diagnosis' in (firstOptions.get('o1-a') ?? {})).toBe(false);
    expect('distractor_diagnosis' in (firstOptions.get('o1-c') ?? {})).toBe(false);

    const second = projection.items[1];
    expect(second?.correct_option_id).toBe('o2-a');
    expect(second?.selected_option_id).toBe('o2-a');
    expect(
      second?.options.some((option) => 'distractor_diagnosis' in option),
    ).toBe(false);
  });

  it('treats the close instant as closed for a submitted attempt', () => {
    const projection = projectReview(
      ROWS,
      { status: 'published', closes_at: NOW },
      { status: 'submitted' },
      NOW,
    );

    expect(projection.keys_revealed).toBe(true);
    expect(projection.items[0]?.correct_option_id).toBe('o1-a');
  });
});

describe('projectTeacherResults closure gating (RD-ASSESS-03)', () => {
  it('returns safe options while open and the full key after closure', () => {
    const open = projectTeacherResults(ROWS, OPEN_ASSESSMENT, NOW);
    expect(open.keys_revealed).toBe(false);
    const openSerialized = JSON.stringify(open);
    expect(openSerialized).not.toContain('is_correct');
    expect(openSerialized).not.toContain('distractor_diagnosis');
    expect(openSerialized).not.toContain(WRONG_DIAGNOSIS);

    const closed = projectTeacherResults(ROWS, CLOSED_ASSESSMENT, NOW);
    expect(closed.keys_revealed).toBe(true);
    const first = closed.items[0];
    expect(first?.correct_option_id).toBe('o1-a');
    const options = new Map(
      (first?.options ?? []).map((option) => [option.id, option] as const),
    );
    expect(options.get('o1-a')?.is_correct).toBe(true);
    expect(options.get('o1-b')?.is_correct).toBe(false);
    expect(options.get('o1-b')?.distractor_diagnosis).toBe(WRONG_DIAGNOSIS);
    expect(options.get('o1-c')?.distractor_diagnosis).toBe(UNSELECTED_DIAGNOSIS);
    expect('distractor_diagnosis' in (options.get('o1-a') ?? {})).toBe(false);
  });
});

describe('U-517 stored result passthrough', () => {
  it('returns the stored result strings verbatim without recomputation', () => {
    const stored = {
      score: '2.50',
      max_score: '10.00',
      percentage: '12.34',
      correct_count: 1,
      total_count: 2,
      algorithm_version: 'scoring@9.9.9',
      computed_at: NOW,
    };

    const view = projectStoredResult(stored);

    expect(view).toEqual(stored);
    expect(view.percentage).toBe('12.34');
    expect(view.score).toBe('2.50');
  });

  it('keeps stored item points untouched on the read projection', () => {
    const projection = projectReview(
      ROWS,
      CLOSED_ASSESSMENT,
      { status: 'submitted' },
      NOW,
    );

    expect(projection.items.map((item) => item.points)).toEqual(['2.50', '1.00']);
  });
});
