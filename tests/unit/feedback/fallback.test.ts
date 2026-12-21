/*
 * U-606 selection and U-609/U-610 fallback determinism/content.
 */

import { describe, expect, it } from 'vitest';
import { FALLBACK_NOTICE, buildFallbackEvaluation } from '@/modules/ai-feedback/fallback';
import { REMEDIAL_ITEM_MAX } from '@/modules/ai-feedback/policy';
import { selectRemedialItems } from '@/modules/ai-feedback/selection';
import type { FeedbackEvaluationInput, TopicBankQuestion } from '@/modules/ai-feedback/ports';

const moduleId = '11111111-1111-4111-8111-111111111111';
const simulationId = '22222222-2222-4222-8222-222222222222';
const remedialSetId = '33333333-3333-4333-8333-333333333333';

function input(): FeedbackEvaluationInput {
  return {
    attemptId: '44444444-4444-4444-8444-444444444444',
    studentId: '55555555-5555-4555-8555-555555555555',
    classId: '66666666-6666-4666-8666-666666666666',
    assessmentId: '77777777-7777-4777-8777-777777777777',
    assessmentTitle: 'Listrik Dasar',
    submittedAt: new Date('2026-12-20T10:00:00.000Z'),
    score: 50,
    maxScore: 100,
    percentage: 50,
    correctCount: 1,
    totalCount: 2,
    items: [
      {
        questionId: '88888888-8888-4888-8888-888888888888',
        orderIndex: 1,
        topicTag: 'hukum-ohm',
        isCorrect: false,
        selectedOptionLabel: 'B',
        diagnosis: 'Tertukar antara tegangan dan arus.',
      },
      {
        questionId: '99999999-9999-4999-8999-999999999999',
        orderIndex: 2,
        topicTag: 'hukum-ohm',
        isCorrect: true,
      },
    ],
    weakTopics: ['hukum-ohm'],
    weakestTopic: 'hukum-ohm',
    targets: { moduleId, simulationId },
    remedialSetId,
    remedialItemCount: 2,
  };
}

describe('U-609/U-610 deterministic fallback', () => {
  it('is byte-identical for the same input', () => {
    const first = buildFallbackEvaluation(input());
    const second = buildFallbackEvaluation(input());
    expect(JSON.stringify(first)).toBe(JSON.stringify(second));
  });

  it('contains one misconception row per wrong item naming the diagnosis verbatim', () => {
    const fallback = buildFallbackEvaluation(input());
    expect(fallback.generated_without_ai).toBe(true);
    expect(fallback.misconception_map).toHaveLength(1);
    expect(fallback.misconception_map[0].topic_tag).toBe('hukum-ohm');
    expect(fallback.misconception_map[0].misconception).toContain(
      'Tertukar antara tegangan dan arus.',
    );
    expect(fallback.weak_topics).toEqual(['hukum-ohm']);
    expect(fallback.remedial_offer).toEqual({ topic_tag: 'hukum-ohm', item_count: 2 });
  });

  it('orders recommendations module then linked simulation', () => {
    const fallback = buildFallbackEvaluation(input());
    expect(fallback.recommendations.map((row) => row.kind)).toEqual([
      'module',
      'simulation',
      'remedial',
    ]);
    expect(fallback.recommendations[0].target_id).toBe(moduleId);
    expect(fallback.recommendations[1].target_id).toBe(simulationId);
    expect(fallback.recommendations[2].target_id).toBe(remedialSetId);
  });

  it('uses the single notice constant and Indonesian narrative with no AI authorship claim', () => {
    expect(FALLBACK_NOTICE).toBe('Hasil sementara tanpa AI');
    const fallback = buildFallbackEvaluation(input());
    expect(fallback.summary.startsWith(FALLBACK_NOTICE)).toBe(true);
    expect(fallback.summary).not.toMatch(/dibuat oleh AI|AI menulis|model AI/i);
    expect(fallback.summary).toMatch(/Skor kamu|Kamu menjawab benar|Topik yang perlu diperkuat/);
  });
});

describe('U-606 deterministic remedial selection', () => {
  const candidates: TopicBankQuestion[] = [
    { questionId: '00000000-0000-4000-8000-000000000004', topicTag: 'hukum-ohm' },
    { questionId: '00000000-0000-4000-8000-000000000001', topicTag: 'hukum-ohm' },
    { questionId: '00000000-0000-4000-8000-000000000003', topicTag: 'hukum-ohm' },
    { questionId: '00000000-0000-4000-8000-000000000002', topicTag: 'hukum-ohm' },
  ];

  it('excludes correctly answered items, sorts by id and caps at three', () => {
    expect(
      selectRemedialItems(
        candidates,
        ['00000000-0000-4000-8000-000000000002'],
        ['00000000-0000-4000-8000-000000000004'],
      ),
    ).toEqual([
      '00000000-0000-4000-8000-000000000001',
      '00000000-0000-4000-8000-000000000003',
      '00000000-0000-4000-8000-000000000004',
    ]);
    expect(REMEDIAL_ITEM_MAX).toBe(3);
  });
  it('tops up from correctly answered items only to the minimum of two', () => {
    expect(
      selectRemedialItems(
        candidates,
        [
          '00000000-0000-4000-8000-000000000001',
          '00000000-0000-4000-8000-000000000002',
          '00000000-0000-4000-8000-000000000003',
        ],
        [],
      ),
    ).toEqual([
      '00000000-0000-4000-8000-000000000004',
      '00000000-0000-4000-8000-000000000001',
    ]);
  });

  it('returns null when fewer than two candidates exist', () => {
    expect(
      selectRemedialItems(
        [{ questionId: '00000000-0000-4000-8000-000000000001', topicTag: 'hukum-ohm' }],
        [],
        [],
      ),
    ).toBeNull();
  });
});
