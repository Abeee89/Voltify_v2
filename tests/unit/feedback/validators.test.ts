/*
 * U-603, U-604, U-605: the nine checks of `IMPLEMENTATION-PLAN.md` §5 step 2 in fixed order,
 * the numeric cross-check against the input record, and the derived-`weak_topics` rule.
 * Pure-node suite: no DB, no provider, no environment.
 */

import { describe, expect, it } from 'vitest';
import { deriveWeakTopics, weakestTopic } from '@/modules/ai-feedback/policy';
import type { FeedbackEvaluationInput, ItemOutcome } from '@/modules/ai-feedback/ports';
import {
  EVALUATION_VALIDATION_ORDER,
  VALIDATION_LIMITS,
  validateEvaluationPayload,
} from '@/modules/ai-feedback/validators';

const MODULE_ID = '11111111-1111-4111-8111-111111111111';
const SIMULATION_ID = '22222222-2222-4222-8222-222222222222';
const SET_ID = '33333333-3333-4333-8333-333333333333';
const DIAGNOSIS = 'Tegangan 12 V tertukar dengan arus listrik.';

const items: ItemOutcome[] = [
  {
    questionId: 'q-1',
    orderIndex: 1,
    topicTag: 'hukum-ohm',
    isCorrect: false,
    selectedOptionLabel: 'B',
    diagnosis: DIAGNOSIS,
  },
  { questionId: 'q-2', orderIndex: 2, topicTag: 'hukum-ohm', isCorrect: true },
];

function input(overrides: Partial<FeedbackEvaluationInput> = {}): FeedbackEvaluationInput {
  return {
    attemptId: 'attempt-1',
    studentId: 'student-1',
    classId: 'class-1',
    assessmentId: 'assessment-1',
    assessmentTitle: 'Listrik Dasar',
    submittedAt: new Date('2026-12-20T10:00:00.000Z'),
    score: 50,
    maxScore: 100,
    percentage: 50,
    correctCount: 1,
    totalCount: 2,
    items,
    targets: { moduleId: MODULE_ID, simulationId: SIMULATION_ID },
    remedialSetId: SET_ID,
    ...overrides,
  };
}

function payload(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    summary:
      'Skor kamu 50 dari 100. Kamu menjawab benar 1 dari 2 soal. Topik yang perlu diperkuat: hukum-ohm.',
    misconception_map: [
      {
        topic_tag: 'hukum-ohm',
        misconception: DIAGNOSIS,
        evidence: `Diagnosis tercatat untuk soal nomor 1: ${DIAGNOSIS}`,
      },
    ],
    weak_topics: ['hukum-ohm'],
    recommendations: [
      { kind: 'module', target_id: MODULE_ID, reason: 'Materi ini membahas topik hukum-ohm.' },
      { kind: 'simulation', target_id: SIMULATION_ID, reason: 'Simulasi ini memperkuat topik ini.' },
      { kind: 'remedial', target_id: SET_ID, reason: 'Latihan ini memperkuat pemahamanmu.' },
    ],
    remedial_offer: { topic_tag: 'hukum-ohm', item_count: 2 },
    ...overrides,
  };
}

describe('U-603 the nine checks in fixed order', () => {
  it('declares the check order of decision 8', () => {
    expect(EVALUATION_VALIDATION_ORDER).toEqual([
      'schema_invalid',
      'summary_too_long',
      'misconception_ungrounded',
      'recommendation_unresolved',
      'number_untraceable',
      'weak_topics_mismatch',
      'remedial_offer_invalid',
      'markup_rejected',
      'language_rejected',
    ]);
  });

  it('accepts a valid payload and returns the derived weak topics', () => {
    const result = validateEvaluationPayload(input(), payload());
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.weak_topics).toEqual(['hukum-ohm']);
    expect(result.value.summary).toBe(payload().summary);
    expect(result.value.recommendations).toHaveLength(3);
    expect(result.value.remedial_offer).toEqual({ topic_tag: 'hukum-ohm', item_count: 2 });
  });

  it('rejects a candidate that is not an object with the five components', () => {
    for (const candidate of [null, undefined, 'teks', 42, []]) {
      const result = validateEvaluationPayload(input(), candidate);
      expect(result.ok).toBe(false);
      if (result.ok) continue;
      expect(result.reason).toBe('schema_invalid');
    }
  });

  it('rejects a missing component and a wrongly typed member', () => {
    const missing = payload();
    delete missing.remedial_offer;
    expect(validateEvaluationPayload(input(), missing)).toMatchObject({
      ok: false,
      reason: 'schema_invalid',
    });

    const typed = payload({ remedial_offer: { topic_tag: 'hukum-ohm', item_count: '2' } });
    expect(validateEvaluationPayload(input(), typed)).toMatchObject({
      ok: false,
      reason: 'schema_invalid',
    });
  });

  it('drops unknown members instead of rejecting the payload', () => {
    const result = validateEvaluationPayload(
      input(),
      payload({ model_comment: 'tambahan', confidence: 0.9 }),
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(Object.keys(result.value).sort()).toEqual([
      'misconception_map',
      'recommendations',
      'remedial_offer',
      'summary',
      'weak_topics',
    ]);
  });

  it('rejects a summary longer than four sentences', () => {
    const result = validateEvaluationPayload(
      input(),
      payload({ summary: 'Skor kamu 50 dari 100. Kamu benar 1 dari 2. Ini topik lemah. Belajar lagi. Semangat.' }),
    );
    expect(result).toMatchObject({ ok: false, reason: 'summary_too_long' });
  });

  it('rejects a summary longer than the token cap', () => {
    const long = `${'Skor kamu 50 dari 100 dan '.repeat(60)}selesai.`;
    const result = validateEvaluationPayload(input(), payload({ summary: long }));
    expect(result).toMatchObject({ ok: false, reason: 'summary_too_long' });
    expect(VALIDATION_LIMITS.summaryTokens).toBe(300);
  });

  it('rejects a misconception row that does not quote the recorded diagnosis', () => {
    const result = validateEvaluationPayload(
      input(),
      payload({
        misconception_map: [
          {
            topic_tag: 'hukum-ohm',
            misconception: 'Siswa keliru menghitung hambatan total.',
            evidence: 'Diagnosis tercatat untuk soal nomor 1.',
          },
        ],
      }),
    );
    expect(result).toMatchObject({ ok: false, reason: 'misconception_ungrounded' });
  });

  it('rejects one row per wrong answer when a wrong answer has none', () => {
    const result = validateEvaluationPayload(input(), payload({ misconception_map: [] }));
    expect(result).toMatchObject({ ok: false, reason: 'misconception_ungrounded' });
  });

  it('rejects a misconception row longer than the row cap', () => {
    const long = `${DIAGNOSIS} ${'Penjelasan tambahan yang panjang tentang rangkaian listrik dasar. '.repeat(20)}`;
    const result = validateEvaluationPayload(
      input(),
      payload({
        misconception_map: [
          { topic_tag: 'hukum-ohm', misconception: long, evidence: 'Soal nomor 1.' },
        ],
      }),
    );
    expect(result).toMatchObject({ ok: false, reason: 'misconception_ungrounded' });
  });

  it('rejects a recommendation whose target is not readable', () => {
    const result = validateEvaluationPayload(
      input(),
      payload({
        recommendations: [
          {
            kind: 'module',
            target_id: '44444444-4444-4444-8444-444444444444',
            reason: 'Materi ini membahas topik hukum-ohm.',
          },
        ],
      }),
    );
    expect(result).toMatchObject({ ok: false, reason: 'recommendation_unresolved' });
  });

  it('rejects more than five recommendations', () => {
    const rows = Array.from({ length: 6 }, () => ({
      kind: 'module' as const,
      target_id: MODULE_ID,
      reason: 'Materi ini membahas topik hukum-ohm.',
    }));
    const result = validateEvaluationPayload(input(), payload({ recommendations: rows }));
    expect(result).toMatchObject({ ok: false, reason: 'recommendation_unresolved' });
  });

  it('rejects an invented figure in the summary', () => {
    const result = validateEvaluationPayload(
      input(),
      payload({ summary: 'Skor kamu 99 dari 100.' }),
    );
    expect(result).toMatchObject({ ok: false, reason: 'number_untraceable' });
  });

  it('rejects a weak-topic list that is not the derived list', () => {
    const result = validateEvaluationPayload(input(), payload({ weak_topics: ['daya-listrik'] }));
    expect(result).toMatchObject({ ok: false, reason: 'weak_topics_mismatch' });
  });

  it('rejects an offer for a topic other than the weakest derived topic', () => {
    const result = validateEvaluationPayload(
      input(),
      payload({ remedial_offer: { topic_tag: 'daya-listrik', item_count: 2 } }),
    );
    expect(result).toMatchObject({ ok: false, reason: 'remedial_offer_invalid' });
  });

  it('rejects an item count outside two to three', () => {
    for (const count of [1, 4]) {
      const result = validateEvaluationPayload(
        input(),
        payload({ remedial_offer: { topic_tag: 'hukum-ohm', item_count: count } }),
      );
      expect(result).toMatchObject({ ok: false, reason: 'remedial_offer_invalid' });
    }
  });

  it('rejects raw HTML, an image and an external link', () => {
    for (const summary of [
      'Skor kamu <b>50</b> dari 100.',
      'Skor kamu 50 dari 100. Lihat ![grafik](gambar.png).',
      'Skor kamu 50 dari 100. Baca https://contoh.test/materi.',
      'Skor kamu 50 dari 100. Baca [materi](materi.md).',
    ]) {
      const result = validateEvaluationPayload(input(), payload({ summary }));
      expect(result).toMatchObject({ ok: false, reason: 'markup_rejected' });
    }
  });

  it('rejects an English narrative', () => {
    const result = validateEvaluationPayload(
      input(),
      payload({ summary: 'You answered the question about current and voltage incorrectly.' }),
    );
    expect(result).toMatchObject({ ok: false, reason: 'language_rejected' });
  });

  it('reports the first failing check, not the last', () => {
    const both = validateEvaluationPayload(
      input(),
      payload({
        summary: 'Kamu memakai <b>tebal</b> pada jawaban soal nomor 1.',
      }),
    );
    expect(both).toMatchObject({ ok: false, reason: 'markup_rejected' });

    const weakFirst = validateEvaluationPayload(
      input(),
      payload({
        summary: 'Kamu memakai <b>tebal</b> pada jawaban soal nomor 1.',
        weak_topics: ['daya-listrik'],
      }),
    );
    expect(weakFirst).toMatchObject({ ok: false, reason: 'weak_topics_mismatch' });

    const numericFirst = validateEvaluationPayload(
      input(),
      payload({ summary: 'Skor kamu 99 dari 100.', weak_topics: ['daya-listrik'] }),
    );
    expect(numericFirst).toMatchObject({ ok: false, reason: 'number_untraceable' });
  });
});

describe('U-604 numeric traceability', () => {
  it('accepts every figure of the input record', () => {
    const result = validateEvaluationPayload(
      input(),
      payload({
        summary:
          'Skor kamu 50 dari 100, yaitu 50 persen. Kamu menjawab benar 1 dari 2 soal, jadi 1 jawaban belum tepat.',
        misconception_map: [
          {
            topic_tag: 'hukum-ohm',
            misconception: DIAGNOSIS,
            evidence: `Diagnosis untuk soal nomor 1 menyebut 12 V dan tercatat 1 kali: ${DIAGNOSIS}`,
          },
        ],
      }),
    );
    expect(result.ok).toBe(true);
  });

  it('accepts the item count and the order numbers', () => {
    const result = validateEvaluationPayload(
      input(),
      payload({ summary: 'Skor kamu 50 dari 100 pada 2 soal. Soal nomor 1 dan 2 sudah diperiksa.' }),
    );
    expect(result.ok).toBe(true);
  });

  it('rejects an invented figure inside an evidence field', () => {
    const result = validateEvaluationPayload(
      input(),
      payload({
        misconception_map: [
          {
            topic_tag: 'hukum-ohm',
            misconception: DIAGNOSIS,
            evidence: `Diagnosis tercatat untuk soal nomor 1 dengan 77 kesalahan: ${DIAGNOSIS}`,
          },
        ],
      }),
    );
    expect(result).toMatchObject({ ok: false, reason: 'number_untraceable' });
  });

  it('reads Indonesian thousands dots and decimal commas as the input writes them', () => {
    const thousand = input({ score: 1000, maxScore: 1000, percentage: 100, correctCount: 2 });
    const accepted = validateEvaluationPayload(
      thousand,
      payload({ summary: 'Skor kamu 1.000 dari 1.000, yaitu 100 persen.' }),
    );
    expect(accepted.ok).toBe(true);

    const rejected = validateEvaluationPayload(
      thousand,
      payload({ summary: 'Skor kamu 1.500 dari 1.000.' }),
    );
    expect(rejected).toMatchObject({ ok: false, reason: 'number_untraceable' });
  });
});

describe('U-605 the stored weak topics are the derived ones', () => {
  it('derives the list itself when the input record omits it', () => {
    const derived = deriveWeakTopics(items);
    expect(derived).toEqual(['hukum-ohm']);
    const result = validateEvaluationPayload(
      input({ weakTopics: undefined, weakestTopic: undefined }),
      payload({ weak_topics: derived }),
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.weak_topics).toEqual(derived);
  });

  it('rejects a superset, a permutation and a dropped entry alike', () => {
    const echoVariants = [
      ['hukum-ohm', 'daya-listrik'],
      ['daya-listrik'],
      [],
      ['HUKUM-OHM'],
    ];
    for (const echo of echoVariants) {
      const result = validateEvaluationPayload(input(), payload({ weak_topics: echo }));
      expect(result).toMatchObject({ ok: false, reason: 'weak_topics_mismatch' });
    }
  });

  it('uses the weakest derived topic for the offer, not the first list entry', () => {
    const mixed: ItemOutcome[] = [
      { questionId: 'q-1', orderIndex: 1, topicTag: 'rangkaian-seri', isCorrect: false },
      { questionId: 'q-2', orderIndex: 2, topicTag: 'rangkaian-seri', isCorrect: true },
      { questionId: 'q-3', orderIndex: 3, topicTag: 'hukum-ohm', isCorrect: false },
    ];
    const weak = deriveWeakTopics(mixed);
    const weakest = weakestTopic(mixed);
    expect(weak).toEqual(['rangkaian-seri', 'hukum-ohm']);
    expect(weakest).toBe('hukum-ohm');

    const accepted = validateEvaluationPayload(
      input({ items: mixed, weakTopics: undefined, weakestTopic: undefined }),
      payload({
        summary: 'Skor kamu 50 dari 100 pada 3 soal.',
        weak_topics: weak,
        misconception_map: [
          {
            topic_tag: 'rangkaian-seri',
            misconception: 'Rangkaian seri dianggap punya arus berbeda.',
            evidence: 'Soal nomor 1.',
          },
          {
            topic_tag: 'hukum-ohm',
            misconception: 'Hukum Ohm ditulis sebagai V = I / R.',
            evidence: 'Soal nomor 3.',
          },
        ],
        recommendations: [],
        remedial_offer: { topic_tag: weakest ?? '', item_count: 3 },
      }),
    );
    expect(accepted.ok).toBe(true);
  });
});
