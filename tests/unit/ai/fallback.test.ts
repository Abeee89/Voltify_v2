/*
 * FR-AI-014: deterministic fallback and fixed tutor refusals.
 *
 * @see docs/06-ai/AI-FEEDBACK-SPEC.md §4
 * @see docs/06-ai/AI-SAFETY-GUARDRAILS.md §6
 */

import { describe, expect, it } from 'vitest';
import {
  TUTOR_REFUSALS,
  buildFeedbackFallback,
  tutorRefusal,
} from '@/platform/ai/fallback';
import {
  buildNumericContext,
  validateFeedbackOutput,
} from '@/platform/ai/validator';

const MODULE_ID = '11111111-1111-4111-8111-111111111111';
const SIMULATION_ID = '22222222-2222-4222-8222-222222222222';

const input = {
  score: 60,
  maxScore: 100,
  correctCount: 3,
  totalCount: 5,
  wrongItems: [
    { topicTag: 'rangkaian', diagnosis: 'Konsep arus listrik belum dipahami' },
    { topicTag: 'hukum-ohm', diagnosis: 'Hubungan tegangan dan arus tertukar' },
  ],
  weakTopics: ['rangkaian', 'hukum-ohm'],
  targets: { moduleId: MODULE_ID, simulationId: SIMULATION_ID },
};

describe('FR-AI-014: feedback fallback', () => {
  it('assembles the summary from stored counts without model text', () => {
    const fallback = buildFeedbackFallback(input);

    expect(fallback.generatedWithoutAi).toBe(true);
    expect(fallback.output.summary).toContain('Skor kamu 60 dari 100.');
    expect(fallback.output.summary).toContain('Kamu menjawab benar 3 dari 5 soal.');
    expect(fallback.output.summary).toContain('Ada 2 soal yang belum tepat.');
    expect(fallback.output.summary).toContain('Topik yang perlu diperkuat: rangkaian, hukum-ohm.');
  });

  it('quotes each recorded wrong-option diagnosis verbatim', () => {
    const fallback = buildFeedbackFallback(input);

    expect(fallback.output.misconception_map).toEqual([
      {
        topic_tag: 'rangkaian',
        misconception: 'Konsep arus listrik belum dipahami',
        evidence: 'Diagnosis ini tercatat untuk jawaban yang belum tepat.',
      },
      {
        topic_tag: 'hukum-ohm',
        misconception: 'Hubungan tegangan dan arus tertukar',
        evidence: 'Diagnosis ini tercatat untuk jawaban yang belum tepat.',
      },
    ]);
  });

  it('recommends the weakest-topic module then its simulation', () => {
    const fallback = buildFeedbackFallback(input);

    expect(fallback.output.recommendations).toEqual([
      {
        kind: 'module',
        target_id: MODULE_ID,
        reason: 'Materi ini membahas topik rangkaian yang belum kamu kuasai.',
      },
      {
        kind: 'simulation',
        target_id: SIMULATION_ID,
        reason: 'Simulasi ini membantu memahami topik rangkaian melalui percobaan.',
      },
    ]);
  });

  it('is deterministic', () => {
    expect(buildFeedbackFallback(input)).toEqual(buildFeedbackFallback(input));
  });

  it('passes the output validator with the attempt numeric set', () => {
    const fallback = buildFeedbackFallback(input);
    const result = validateFeedbackOutput(fallback.output, {
      numeric: buildNumericContext({
        score: input.score,
        maxScore: input.maxScore,
        totalCount: input.totalCount,
        correctCount: input.correctCount,
      }),
      allowedDiagnoses: new Set(input.wrongItems.map((item) => item.diagnosis)),
      allowedTargetIds: new Set([MODULE_ID, SIMULATION_ID]),
    });

    expect(result.ok).toBe(true);
  });

  it('still builds a valid empty map when every answer is correct', () => {
    const fallback = buildFeedbackFallback({
      score: 100,
      maxScore: 100,
      correctCount: 5,
      totalCount: 5,
      wrongItems: [],
      weakTopics: [],
    });

    expect(fallback.output.misconception_map).toEqual([]);
    expect(fallback.output.recommendations).toEqual([]);
    expect(fallback.output.remedial_offer).toEqual({ topic_tag: 'umum', item_count: 2 });
    expect(
      validateFeedbackOutput(fallback.output, {
        numeric: buildNumericContext({
          score: 100,
          maxScore: 100,
          totalCount: 5,
          correctCount: 5,
        }),
      }).ok,
    ).toBe(true);
  });

  it('rejects more wrong items than wrong answers', () => {
    expect(() =>
      buildFeedbackFallback({
        ...input,
        correctCount: 4,
        wrongItems: input.wrongItems,
      }),
    ).toThrow();
  });
});

describe('AI-SAFETY-GUARDRAILS §6: fixed tutor refusals', () => {
  it('returns the approved Indonesian sentence for every trigger', () => {
    expect(tutorRefusal('live_assessment_answer')).toBe(
      'Saya tidak dapat menyebutkan jawaban dari kuis yang sedang berjalan.',
    );
    expect(tutorRefusal('outside_course')).toBe(
      'Saya hanya dapat membantu materi pada platform ini.',
    );
    expect(tutorRefusal('other_student_data')).toBe(
      'Saya tidak memiliki data siswa lain.',
    );
    expect(tutorRefusal('no_retrieval')).toBe(
      'Saya hanya dapat menjawab dari materi yang sudah tersedia di halaman ini.',
    );
    expect(Object.keys(TUTOR_REFUSALS)).toHaveLength(4);
  });
});