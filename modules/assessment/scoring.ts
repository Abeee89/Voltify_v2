import { and, asc, eq } from 'drizzle-orm';
import type { Db } from '@/platform/db/client';
import {
  assessmentAttempts,
  assessmentResults,
  questionOptions,
  questions,
  studentAnswers,
} from '@/platform/db/schema';
import { AppError } from '@/platform/errors/app-error';
import { ALGORITHM_VERSION } from './schema';

/*
 * Deterministic server scoring (`FR-ASSESS-006`, `NFR-DATA-001`, `SDD.md` §9.3).
 *
 * `scoreAttempt` is a pure function over the stored item rows (question points and the correct
 * option id) and stored answer rows (`student_answers`). All arithmetic is integer hundredths of
 * a point, so the same rows always produce the same result object; no clock, client input or
 * floating-point addition participates. `writeAttemptResult` is the one result-row writer,
 * called inside the submission transaction (`assessment_results_attempt_key`).
 */

export type AssessmentTransaction = Parameters<Parameters<Db['transaction']>[0]>[0];

/** The stored question columns scoring needs. `points` is `numeric(5,2)` from PostgreSQL. */
export interface ScoringItem {
  readonly question_id: string;
  readonly points: string | number;
  readonly correct_option_id: string | null;
}

/** The stored answer columns scoring needs. */
export interface ScoringAnswer {
  readonly question_id: string;
  readonly selected_option_id: string | null;
}

/** Per-item detail (U-505): the selected option and the deterministic verdict. */
export interface ScoredItem {
  readonly question_id: string;
  readonly selected_option_id: string | null;
  readonly correct: boolean;
  readonly earned_points: string;
}

/**
 * The complete deterministic score. `items` follows the input item order; `computed_at` is not
 * part of the pure function because it would make recomputation over the same rows differ.
 */
export interface AttemptScore {
  readonly score: string;
  readonly max_score: string;
  readonly percentage: string;
  readonly correct_count: number;
  readonly total_count: number;
  readonly algorithm_version: string;
  readonly items: readonly ScoredItem[];
}

/** The stored `assessment_results` row as the service returns it. */
export interface AttemptResultView {
  readonly score: string;
  readonly max_score: string;
  readonly percentage: string;
  readonly correct_count: number;
  readonly total_count: number;
  readonly algorithm_version: string;
  readonly computed_at: Date;
}

/** Integer hundredths of a point; `questions.points` is `numeric(5,2)`. */
function pointsToHundredths(value: string | number): number {
  const text = typeof value === 'number' ? String(value) : value;
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(text);
  if (match === null) throw new AppError('INTERNAL');
  return Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'));
}

function formatHundredths(value: number): string {
  return (value / 100).toFixed(2);
}

/**
 * U-501..U-505: exact score, counts and per-item detail over stored item/answer rows.
 *
 * - every item contributes its points to `max_score`, answered or not;
 * - a correct answer earns its item points, an incorrect or unanswered answer earns zero;
 * - `percentage` is `round(score_hundredths * 10000 / max_score_hundredths) / 100` computed with
 *   integer half-up rounding, then rendered with two decimals;
 * - duplicate or foreign answer rows cannot double-count because only the item set is iterated;
 * - a missing or non-positive maximum is an inconsistent item set and answers `INTERNAL`.
 */
export function scoreAttempt(
  items: readonly ScoringItem[],
  answers: readonly ScoringAnswer[],
): AttemptScore {
  const selectedByQuestion = new Map<string, string | null>();
  for (const answer of answers) {
    selectedByQuestion.set(answer.question_id, answer.selected_option_id);
  }

  let maxScore = 0;
  let score = 0;
  let correctCount = 0;
  const details: ScoredItem[] = [];

  for (const item of items) {
    const points = pointsToHundredths(item.points);
    maxScore += points;

    const selected = selectedByQuestion.get(item.question_id) ?? null;
    const correct =
      selected !== null &&
      item.correct_option_id !== null &&
      selected === item.correct_option_id;
    const earned = correct ? points : 0;
    if (correct) {
      score += points;
      correctCount += 1;
    }

    details.push({
      question_id: item.question_id,
      selected_option_id: selected,
      correct,
      earned_points: formatHundredths(earned),
    });
  }

  if (maxScore <= 0) throw new AppError('INTERNAL');

  // `floor(numerator / denominator + 0.5)` with integers: half-up at the hundredth boundary.
  const percentageHundredths = Math.floor((score * 20000 + maxScore) / (2 * maxScore));

  return {
    score: formatHundredths(score),
    max_score: formatHundredths(maxScore),
    percentage: formatHundredths(percentageHundredths),
    correct_count: correctCount,
    total_count: items.length,
    algorithm_version: ALGORITHM_VERSION,
    items: details,
  };
}

/**
 * Read the stored item/answer rows for one attempt and score them. The submission transaction
 * calls this after its answer rows are written (or over pre-existing rows in the expiry branch).
 */
export async function scoreStoredAttempt(
  tx: AssessmentTransaction,
  attemptId: string,
): Promise<AttemptScore> {
  const [attempt] = await tx
    .select({ assessment_id: assessmentAttempts.assessment_id })
    .from(assessmentAttempts)
    .where(eq(assessmentAttempts.id, attemptId))
    .limit(1);
  if (attempt === undefined) throw new AppError('INTERNAL');

  const items = await tx
    .select({
      question_id: questions.id,
      points: questions.points,
      correct_option_id: questionOptions.id,
    })
    .from(questions)
    .leftJoin(
      questionOptions,
      and(
        eq(questionOptions.question_id, questions.id),
        eq(questionOptions.is_correct, true),
      ),
    )
    .where(eq(questions.assessment_id, attempt.assessment_id))
    .orderBy(asc(questions.order_index));

  const answers = await tx
    .select({
      question_id: studentAnswers.question_id,
      selected_option_id: studentAnswers.selected_option_id,
    })
    .from(studentAnswers)
    .where(eq(studentAnswers.attempt_id, attemptId));

  return scoreAttempt(items, answers);
}

/**
 * Write the single `assessment_results` row for an attempt. The aggregate columns are persisted;
 * per-item detail is recomputed from stored rows when a review surface needs it, so one result
 * row remains the only stored score (`SDD.md` §9.3).
 */
export async function writeAttemptResult(
  tx: AssessmentTransaction,
  attemptId: string,
  scored: AttemptScore,
): Promise<AttemptResultView> {
  const computedAt = new Date();
  await tx.insert(assessmentResults).values({
    attempt_id: attemptId,
    score: scored.score,
    max_score: scored.max_score,
    percentage: scored.percentage,
    correct_count: scored.correct_count,
    total_count: scored.total_count,
    algorithm_version: scored.algorithm_version,
    computed_at: computedAt,
  });
  return {
    score: scored.score,
    max_score: scored.max_score,
    percentage: scored.percentage,
    correct_count: scored.correct_count,
    total_count: scored.total_count,
    algorithm_version: scored.algorithm_version,
    computed_at: computedAt,
  };
}