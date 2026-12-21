/*
 * Deterministic evaluation fallback (`FR-AI-014`, `AI-FEEDBACK-SPEC.md` §4, M06 decision 9).
 *
 * Pure and byte-reproducible: no DB, environment or provider import. The summary is assembled
 * from the stored attempt figures, every misconception row quotes the chosen wrong option's
 * recorded diagnosis verbatim, and recommendations follow the deterministic module → linked
 * simulation order. The service stores the result with `generated_without_ai = true` whenever
 * quota, provider or validation fails.
 */

import {
  deriveWeakTopics,
  weakestTopic,
  REMEDIAL_ITEM_MAX,
  REMEDIAL_ITEM_MIN,
} from './policy';
import type {
  FeedbackEvaluationInput,
  FeedbackPayload,
  ItemOutcome,
  MisconceptionRow,
  Recommendation,
  RemedialOffer,
  TopicTargets,
} from './ports';

/** The single UI notice constant (`WIREFRAME-SPEC.md` §7). */
export const FALLBACK_NOTICE = 'Hasil sementara tanpa AI';

export interface FallbackEvaluation extends FeedbackPayload {
  readonly generated_without_ai: true;
  readonly generatedWithoutAi: true;
  /** The same four-component payload, exposed for callers that persist `output`-shaped records. */
  readonly payload: FeedbackPayload;
}

function inputItems(input: FeedbackEvaluationInput): readonly ItemOutcome[] {
  return input.items ?? input.itemOutcomes ?? [];
}

function finiteNumber(value: unknown, fallback: number): number {
  const numeric = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(numeric) ? numeric : fallback;
}

function formatNumber(value: number): string {
  return Object.is(value, -0) ? '0' : String(value);
}

function normalizedTargets(input: FeedbackEvaluationInput): TopicTargets | null {
  if (input.targets !== undefined && input.targets !== null) {
    return input.targets.moduleId.length > 0 ? input.targets : null;
  }
  if (input.moduleId !== undefined && input.moduleId.length > 0) {
    return input.simulationId !== undefined && input.simulationId.length > 0
      ? { moduleId: input.moduleId, simulationId: input.simulationId }
      : { moduleId: input.moduleId };
  }
  return null;
}

function buildRecommendations(
  topic: string | null,
  targets: TopicTargets | null,
  remedialSetId: string | undefined,
): Recommendation[] {
  const rows: Recommendation[] = [];
  if (targets !== null) {
    rows.push({
      kind: 'module',
      target_id: targets.moduleId,
      reason: `Materi ini membahas topik ${topic ?? 'yang perlu diperkuat'} yang belum kamu kuasai.`,
    });
    if (targets.simulationId !== undefined && targets.simulationId.length > 0) {
      rows.push({
        kind: 'simulation',
        target_id: targets.simulationId,
        reason: `Simulasi ini membantu memahami topik ${topic ?? 'yang perlu diperkuat'} melalui percobaan.`,
      });
    }
  }
  if (remedialSetId !== undefined && remedialSetId.length > 0) {
    rows.push({
      kind: 'remedial',
      target_id: remedialSetId,
      reason: `Kerjakan latihan remedial untuk memperkuat topik ${topic ?? 'umum'}.`,
    });
  }
  return rows;
}

function buildMisconceptions(wrongItems: readonly ItemOutcome[]): MisconceptionRow[] {
  return wrongItems.map((item) => {
    const diagnosis =
      typeof item.diagnosis === 'string' && item.diagnosis.length > 0
        ? item.diagnosis
        : 'Jawaban belum tepat.';
    const label =
      item.selectedOptionLabel !== undefined && item.selectedOptionLabel.length > 0
        ? ` (pilihan ${item.selectedOptionLabel})`
        : '';
    return {
      topic_tag: item.topicTag,
      misconception: diagnosis,
      evidence: `Diagnosis tercatat untuk soal nomor ${formatNumber(finiteNumber(item.orderIndex, 0))}${label}: ${diagnosis}`,
    };
  });
}

function buildSummary(
  input: FeedbackEvaluationInput,
  wrongCount: number,
  weakTopics: readonly string[],
): string {
  const score = formatNumber(finiteNumber(input.score, 0));
  const maxScore = formatNumber(finiteNumber(input.maxScore, 100));
  const correctCount = formatNumber(finiteNumber(input.correctCount, 0));
  const totalCount = formatNumber(finiteNumber(input.totalCount, 0));
  const parts = [
    `${FALLBACK_NOTICE}.`,
    `Skor kamu ${score} dari ${maxScore}.`,
    `Kamu menjawab benar ${correctCount} dari ${totalCount} soal, dengan ${formatNumber(wrongCount)} jawaban belum tepat.`,
  ];
  if (weakTopics.length > 0) {
    parts.push(`Topik yang perlu diperkuat: ${weakTopics.join(', ')}.`);
  } else {
    parts.push('Terus berlatih, pemahamanmu akan meningkat.');
  }
  return parts.join(' ');
}

function remedialItemCount(input: FeedbackEvaluationInput): number {
  const value = input.remedialItemCount;
  if (value === undefined || !Number.isInteger(value)) return REMEDIAL_ITEM_MIN;
  return Math.max(REMEDIAL_ITEM_MIN, Math.min(REMEDIAL_ITEM_MAX, value));
}

/**
 * Build the deterministic fallback payload for an evaluation input. Same input → identical
 * serialized output; all numbers come from the stored attempt figures.
 */
export function buildFallbackEvaluation(input: FeedbackEvaluationInput): FallbackEvaluation {
  const items = inputItems(input);
  const weakTopics =
    input.weakTopics !== undefined
      ? [...input.weakTopics]
      : deriveWeakTopics(items);
  const weakest =
    input.weakestTopic !== undefined
      ? input.weakestTopic
      : weakestTopic(items);
  const targets = normalizedTargets(input);

  const totalCount = finiteNumber(input.totalCount, 0);
  const correctCount = finiteNumber(input.correctCount, 0);
  const wrongCount = Math.max(0, totalCount - correctCount);
  const wrongItems = items.filter((item) => !item.isCorrect);
  const topicForOffer = weakest ?? 'umum';
  const offer: RemedialOffer = {
    topic_tag: topicForOffer,
    item_count: remedialItemCount(input),
  };

  const payload: FeedbackPayload = {
    summary: buildSummary(input, wrongCount, weakTopics),
    misconception_map: buildMisconceptions(wrongItems),
    weak_topics: weakTopics,
    recommendations: buildRecommendations(weakest, targets, input.remedialSetId),
    remedial_offer: offer,
  };

  return {
    ...payload,
    generated_without_ai: true,
    generatedWithoutAi: true,
    payload,
  };
}
