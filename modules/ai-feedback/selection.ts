/*
 * Deterministic remedial item selection (`IMPLEMENTATION-PLAN.md` M06 decision 12).
 *
 * The port returns candidates already filtered to the attempt's class and the weakest topic.
 * Selection excludes every item the student answered correctly, orders by question id ascending,
 * takes at most three, and tops up from correctly answered items in the same order only when
 * fewer than two remain. Fewer than two candidates still means no set is proposed (`null`).
 */

import { REMEDIAL_ITEM_MAX, REMEDIAL_ITEM_MIN } from './policy';
import type { TopicBankQuestion } from './ports';

type CandidateLike = TopicBankQuestion & {
  readonly id?: string;
  readonly question_id?: string;
  readonly topic_tag?: string;
};

function candidateQuestionId(candidate: CandidateLike): string | null {
  const raw = candidate.questionId ?? candidate.question_id ?? candidate.id;
  return typeof raw === 'string' && raw.length > 0 ? raw : null;
}

function uniqueSortedCandidates(candidates: readonly TopicBankQuestion[]): string[] {
  const ids = new Set<string>();
  for (const candidate of candidates) {
    const questionId = candidateQuestionId(candidate as CandidateLike);
    if (questionId !== null) ids.add(questionId);
  }
  return [...ids].sort((a, b) => a.localeCompare(b));
}

/**
 * Returns the deterministic 2–3 question id list, or `null` when the topic bank cannot supply at
 * least two distinct questions.
 */
export function selectRemedialItems(
  candidates: readonly TopicBankQuestion[],
  answeredCorrectIds: readonly string[],
  answeredWrongIds: readonly string[],
  maxItems: number = REMEDIAL_ITEM_MAX,
): string[] | null {
  void answeredWrongIds;

  const correct = new Set(answeredCorrectIds);
  const ordered = uniqueSortedCandidates(candidates);
  const fresh = ordered.filter((questionId) => !correct.has(questionId));
  const selected = fresh.slice(0, Math.max(0, Math.min(maxItems, REMEDIAL_ITEM_MAX)));

  if (selected.length < REMEDIAL_ITEM_MIN) {
    const selectedSet = new Set(selected);
    for (const questionId of ordered) {
      if (selected.length >= REMEDIAL_ITEM_MIN) break;
      if (selectedSet.has(questionId)) continue;
      // Top-up is allowed only from the topic's correctly answered items (decision 12).
      if (!correct.has(questionId)) continue;
      selected.push(questionId);
      selectedSet.add(questionId);
    }
  }

  return selected.length >= REMEDIAL_ITEM_MIN ? selected : null;
}
