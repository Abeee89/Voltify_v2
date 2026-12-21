/*
 * U-514 (bank filter) and U-516 (reuse clone payload) of M05 C05-06 (`TEST-PLAN.md` §1).
 *
 * Pure-node suite: no DB, env or service import.
 */

import { describe, expect, it } from 'vitest';
import {
  buildQuestionClone,
  filterQuestionBank,
  type QuestionBankItem,
  type QuestionCloneIndicator,
  type QuestionCloneOption,
} from '@/modules/assessment/bank';

const items: readonly QuestionBankItem[] = [
  {
    id: '00000000-0000-4000-8000-000000000001',
    assessment_id: '11111111-1111-4111-8111-111111111111',
    class_id: '22222222-2222-4222-8222-222222222222',
    topic_tag: 'hukum-ohm',
    cognitive_level: 'c2',
    stem_markdown: 'Hitung arus pada rangkaian.',
    points: '2.50',
    order_index: 1,
  },
  {
    id: '00000000-0000-4000-8000-000000000002',
    assessment_id: '11111111-1111-4111-8111-111111111111',
    class_id: '22222222-2222-4222-8222-222222222222',
    topic_tag: 'hukum-ohm',
    cognitive_level: 'c3',
    stem_markdown: 'Terapkan Hukum Ohm pada dua hambatan.',
    points: '1.00',
    order_index: 2,
  },
  {
    id: '00000000-0000-4000-8000-000000000003',
    assessment_id: '33333333-3333-4333-8333-333333333333',
    class_id: '44444444-4444-4444-8444-444444444444',
    topic_tag: 'rangkaian',
    cognitive_level: 'c2',
    stem_markdown: 'Tentukan jenis rangkaian.',
    points: '1.00',
    order_index: 1,
  },
  {
    id: '00000000-0000-4000-8000-000000000004',
    assessment_id: '33333333-3333-4333-8333-333333333333',
    class_id: '44444444-4444-4444-8444-444444444444',
    topic_tag: 'rangkaian',
    cognitive_level: 'c3',
    stem_markdown: 'Hitung arus cabang rangkaian paralel.',
    points: '3.00',
    order_index: 2,
  },
];

describe('U-514: bank filter by topic and cognitive level', () => {
  it('returns exactly the items matching both fields', () => {
    const matched = filterQuestionBank(items, {
      topic_tag: 'hukum-ohm',
      cognitive_level: 'c2',
    });
    expect(matched.map((item) => item.id)).toEqual([items[0]?.id]);
  });

  it('applies each available field independently and returns all items when empty', () => {
    expect(filterQuestionBank(items, { topic_tag: 'hukum-ohm' }).map((item) => item.id)).toEqual([
      items[0]?.id,
      items[1]?.id,
    ]);
    expect(filterQuestionBank(items, { cognitive_level: 'c3' }).map((item) => item.id)).toEqual([
      items[1]?.id,
      items[3]?.id,
    ]);
    expect(filterQuestionBank(items, {}).map((item) => item.id)).toEqual(
      items.map((item) => item.id),
    );
  });

  it('returns an empty list when no owned item matches', () => {
    expect(filterQuestionBank(items, { topic_tag: 'pengukuran' })).toEqual([]);
  });
});

const source = {
  id: '99999999-9999-4999-8999-999999999999',
  topic_tag: 'hukum-ohm',
  cognitive_level: 'c2' as const,
  stem_markdown: 'Hitung arus pada rangkaian seri.',
  points: '2.50',
};

const sourceIndicators: readonly QuestionCloneIndicator[] = [
  { indicator_code: 'IND-01', indicator_text: 'Menghitung arus dari tegangan dan hambatan.' },
];

const sourceOptions: readonly QuestionCloneOption[] = [
  {
    label: 'A',
    text_markdown: '0,5 A',
    is_correct: true,
    distractor_diagnosis: null,
  },
  {
    label: 'B',
    text_markdown: '1 A',
    is_correct: false,
    distractor_diagnosis: 'Mengira arus berbanding lurus dengan hambatan.',
  },
  {
    label: 'C',
    text_markdown: '2 A',
    is_correct: false,
    distractor_diagnosis: 'Menukar posisi tegangan dan hambatan pada rumus.',
  },
  {
    label: 'D',
    text_markdown: '4 A',
    is_correct: false,
    distractor_diagnosis: 'Menganggap hambatan selalu bernilai satu ohm.',
  },
];

describe('U-516: reuse clone preserves content without sharing source rows', () => {
  it('copies stem, topic, level, points, indicators and four options', () => {
    const clone = buildQuestionClone(source, sourceIndicators, sourceOptions);
    expect(clone).toEqual({
      topic_tag: source.topic_tag,
      cognitive_level: source.cognitive_level,
      stem_markdown: source.stem_markdown,
      points: source.points,
      indicators: sourceIndicators,
      options: sourceOptions,
    });
  });

  it('returns fresh arrays and objects and never carries source identifiers', () => {
    const clone = buildQuestionClone(source, sourceIndicators, sourceOptions);
    expect(clone).not.toBe(source);
    expect(clone.indicators).not.toBe(sourceIndicators);
    expect(clone.options).not.toBe(sourceOptions);
    expect(clone.indicators[0]).not.toBe(sourceIndicators[0]);
    expect(clone.options[0]).not.toBe(sourceOptions[0]);
    expect('id' in clone).toBe(false);
    expect('id' in (clone.options[0] ?? {})).toBe(false);
    expect(JSON.stringify(clone)).not.toContain(source.id);
  });

  it('leaves the source objects unchanged', () => {
    const before = JSON.stringify({ source, sourceIndicators, sourceOptions });
    buildQuestionClone(source, sourceIndicators, sourceOptions);
    expect(JSON.stringify({ source, sourceIndicators, sourceOptions })).toBe(before);
  });
});
