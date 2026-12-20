/*
 * Deterministic fallback (`FR-AI-014`, `AI-FEEDBACK-SPEC.md` §4,
 * `AI-SAFETY-GUARDRAILS.md` §6).
 *
 * The fallback never calls a model: its sentence is assembled from stored attempt data, its
 * misconception rows quote the recorded wrong-option diagnosis verbatim, and its
 * recommendations come from the caller's deterministic targets (the module that covers the
 * weakest topic, then the simulation linked to it). The consumer stores the result with
 * `generated_without_ai = true` (M06) and the call log carries the matching `fallback` row.
 *
 * This module is pure: no DB, env or provider import.
 *
 * @see docs/06-ai/AI-FEEDBACK-SPEC.md §4
 * @see docs/06-ai/AI-SAFETY-GUARDRAILS.md §6
 */

import type { FeedbackOutput } from './validator';

/** Fixed refusal phrasing; changing a value is a prompt version change. */
export const TUTOR_REFUSALS = {
  live_assessment_answer: 'Saya tidak dapat menyebutkan jawaban dari kuis yang sedang berjalan.',
  outside_course: 'Saya hanya dapat membantu materi pada platform ini.',
  other_student_data: 'Saya tidak memiliki data siswa lain.',
  no_retrieval: 'Saya hanya dapat menjawab dari materi yang sudah tersedia di halaman ini.',
} as const;

export type TutorRefusalReason = keyof typeof TUTOR_REFUSALS;

/** The fixed Indonesian sentence for a refusal trigger. */
export function tutorRefusal(reason: TutorRefusalReason): string {
  return TUTOR_REFUSALS[reason];
}

export interface FallbackWrongItem {
  /** Topic tag of the wrong item, as stored on the question. */
  readonly topicTag: string;
  /** The chosen wrong option's diagnosis, quoted verbatim. */
  readonly diagnosis: string;
}

export interface FallbackTargets {
  /** Module that covers the weakest topic. */
  readonly moduleId?: string;
  /** Simulation linked to that module. */
  readonly simulationId?: string;
}

export interface FeedbackFallbackInput {
  /** Achieved score; the templates treat 100 as full marks. */
  readonly score: number;
  readonly maxScore?: number;
  readonly correctCount: number;
  readonly totalCount: number;
  readonly wrongItems: readonly FallbackWrongItem[];
  /** Weak topics already derived by the caller; defaults to the wrong items' topics. */
  readonly weakTopics?: readonly string[];
  readonly targets?: FallbackTargets;
  /** Deterministic remedial proposal; defaults to the weakest topic with two items. */
  readonly remedialOffer?: FeedbackOutput['remedial_offer'];
}

export interface FeedbackFallback {
  readonly output: FeedbackOutput;
  readonly generatedWithoutAi: true;
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function uniqueTopics(wrongItems: readonly FallbackWrongItem[]): string[] {
  const seen = new Set<string>();
  const topics: string[] = [];
  for (const item of wrongItems) {
    const topic = item.topicTag.trim();
    if (topic.length > 0 && !seen.has(topic)) {
      seen.add(topic);
      topics.push(topic);
    }
  }
  return topics;
}

function uniqueStrings(values: readonly string[]): string[] {
  const seen = new Set<string>();
  const kept: string[] = [];
  for (const value of values) {
    const trimmed = value.trim();
    if (trimmed.length > 0 && !seen.has(trimmed)) {
      seen.add(trimmed);
      kept.push(trimmed);
    }
  }
  return kept;
}

function assertCount(value: number, label: string): void {
  if (!Number.isInteger(value) || value < 0) {
    throw new TypeError(`${label} must be a non-negative integer`);
  }
}

function buildSummary(input: FeedbackFallbackInput, wrongCount: number): string {
  const maxScore = input.maxScore ?? 100;
  const parts = [
    `Skor kamu ${input.score} dari ${maxScore}.`,
    `Kamu menjawab benar ${input.correctCount} dari ${input.totalCount} soal.`,
  ];
  if (wrongCount > 0) {
    parts.push(`Ada ${wrongCount} soal yang belum tepat.`);
  }
  const topics = uniqueStrings(
    input.weakTopics && input.weakTopics.length > 0
      ? input.weakTopics
      : uniqueTopics(input.wrongItems),
  );
  if (topics.length > 0) {
    parts.push(`Topik yang perlu diperkuat: ${topics.join(', ')}.`);
  }
  parts.push('Terus berlatih, pemahamanmu akan meningkat.');
  return parts.join(' ');
}

function buildRecommendations(
  topic: string | undefined,
  targets: FallbackTargets | undefined,
): FeedbackOutput['recommendations'] {
  const rows: FeedbackOutput['recommendations'] = [];
  if (!topic) {
    return rows;
  }
  if (targets?.moduleId && UUID_PATTERN.test(targets.moduleId)) {
    rows.push({
      kind: 'module',
      target_id: targets.moduleId,
      reason: `Materi ini membahas topik ${topic} yang belum kamu kuasai.`,
    });
  }
  if (targets?.simulationId && UUID_PATTERN.test(targets.simulationId)) {
    rows.push({
      kind: 'simulation',
      target_id: targets.simulationId,
      reason: `Simulasi ini membantu memahami topik ${topic} melalui percobaan.`,
    });
  }
  return rows;
}

/**
 * Build the deterministic feedback payload. Every number in the summary (`score`, `maxScore`,
 * `correctCount`, `totalCount`, and the derived wrong count) is in the numeric set that
 * `buildNumericContext` derives from the same attempt.
 */
export function buildFeedbackFallback(input: FeedbackFallbackInput): FeedbackFallback {
  const maxScore = input.maxScore ?? 100;
  assertCount(input.score, 'score');
  assertCount(maxScore, 'maxScore');
  assertCount(input.correctCount, 'correctCount');
  assertCount(input.totalCount, 'totalCount');
  if (input.correctCount > input.totalCount) {
    throw new TypeError('correctCount cannot exceed totalCount');
  }

  const wrongCount = input.totalCount - input.correctCount;
  if (input.wrongItems.length > wrongCount) {
    throw new TypeError('wrongItems cannot exceed the number of wrong answers');
  }

  const weakTopics =
    input.weakTopics && input.weakTopics.length > 0
      ? uniqueStrings(input.weakTopics)
      : uniqueTopics(input.wrongItems);
  const weakestTopic = weakTopics[0];

  const remedialOffer: FeedbackOutput['remedial_offer'] = input.remedialOffer ?? {
    topic_tag: weakestTopic ?? 'umum',
    item_count: 2,
  };

  return {
    generatedWithoutAi: true,
    output: {
      summary: buildSummary(input, wrongCount),
      misconception_map: input.wrongItems.map((item) => ({
        topic_tag: item.topicTag,
        misconception: item.diagnosis,
        evidence: 'Diagnosis ini tercatat untuk jawaban yang belum tepat.',
      })),
      weak_topics: weakTopics,
      recommendations: buildRecommendations(weakestTopic, input.targets),
      remedial_offer: remedialOffer,
    },
  };
}