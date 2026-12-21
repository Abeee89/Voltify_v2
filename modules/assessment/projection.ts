/*
 * Pure assessment read projections (`FR-ASSESS-007`, `NFR-SEC-002`, `A-10`).
 *
 * Every projector builds fresh objects from an explicit safe column list. The option projection
 * for an open attempt is `{ id, label, text_markdown }` only; keys and diagnoses are added only
 * when closure policy allows them. No function here performs score arithmetic: the stored result
 * is passed through verbatim by `projectStoredResult`, and all scoring lives in `scoring.ts`.
 */

import {
  isClosed,
  keysRevealed,
  type AssessmentClosure,
  type AttemptStateSnapshot,
} from './policy';
import type { AttemptResultView } from './scoring';

/** Explicit column row shared by the attempt, review and teacher projectors. */
export interface ProjectionRow {
  readonly question_id: string;
  readonly order_index: number;
  readonly stem_markdown: string;
  readonly points: string;
  readonly option_id: string;
  readonly label: string;
  readonly text_markdown: string;
  readonly selected_option_id?: string | null;
  readonly is_correct?: boolean | null;
  readonly distractor_diagnosis?: string | null;
}

export interface AttemptOptionView {
  readonly id: string;
  readonly label: string;
  readonly text_markdown: string;
}

export interface AttemptItemView {
  readonly id: string;
  readonly order_index: number;
  readonly stem_markdown: string;
  readonly points: string;
  readonly options: readonly AttemptOptionView[];
}

/**
 * U-512 / A-10: group the safe option columns into attempt items. The projector deliberately
 * ignores every key-like field on its input, so an extra column can never reach the client even
 * if a caller hands it a wider row.
 */
export function projectAttemptItems(rows: readonly ProjectionRow[]): AttemptItemView[] {
  const byId = new Map<
    string,
    {
      readonly id: string;
      readonly order_index: number;
      readonly stem_markdown: string;
      readonly points: string;
      readonly options: AttemptOptionView[];
    }
  >();
  for (const row of rows) {
    let item = byId.get(row.question_id);
    if (item === undefined) {
      item = {
        id: row.question_id,
        order_index: row.order_index,
        stem_markdown: row.stem_markdown,
        points: row.points,
        options: [],
      };
      byId.set(row.question_id, item);
    }
    item.options.push({
      id: row.option_id,
      label: row.label,
      text_markdown: row.text_markdown,
    });
  }
  return [...byId.values()];
}

export interface ReviewOptionView {
  readonly id: string;
  readonly label: string;
  readonly text_markdown: string;
  readonly distractor_diagnosis?: string;
}

export interface ReviewItemView {
  readonly id: string;
  readonly order_index: number;
  readonly stem_markdown: string;
  readonly points: string;
  readonly selected_option_id: string | null;
  readonly correct_option_id?: string | null;
  readonly options: readonly ReviewOptionView[];
}

export interface AttemptReviewProjection {
  readonly keys_revealed: boolean;
  readonly items: readonly ReviewItemView[];
}

interface DraftReviewItem {
  readonly id: string;
  readonly order_index: number;
  readonly stem_markdown: string;
  readonly points: string;
  readonly selected_option_id: string | null;
  correct_option_id: string | null;
  readonly options: Array<{
    readonly id: string;
    readonly label: string;
    readonly text_markdown: string;
    readonly is_correct: boolean;
    readonly distractor_diagnosis: string | null;
  }>;
}

function collectRows(rows: readonly ProjectionRow[]): DraftReviewItem[] {
  const byId = new Map<string, DraftReviewItem>();
  for (const row of rows) {
    let item = byId.get(row.question_id);
    if (item === undefined) {
      item = {
        id: row.question_id,
        order_index: row.order_index,
        stem_markdown: row.stem_markdown,
        points: row.points,
        selected_option_id: row.selected_option_id ?? null,
        correct_option_id: null,
        options: [],
      };
      byId.set(row.question_id, item);
    }
    if (row.is_correct === true) item.correct_option_id = row.option_id;
    item.options.push({
      id: row.option_id,
      label: row.label,
      text_markdown: row.text_markdown,
      is_correct: row.is_correct === true,
      distractor_diagnosis: row.distractor_diagnosis ?? null,
    });
  }
  return [...byId.values()];
}

/**
 * U-513: the student review truth table.
 *
 * - before closure (or while the student's own attempt is still `in_progress`): the student's
 *   own selections and the safe option columns only;
 * - after closure and a non-open attempt: `correct_option_id` plus the diagnosis of the selected
 *   wrong option only. Unselected options and a correctly selected option never carry a
 *   diagnosis.
 */
export function projectReview(
  rows: readonly ProjectionRow[],
  assessment: AssessmentClosure,
  attempt: AttemptStateSnapshot,
  now: Date,
): AttemptReviewProjection {
  const reveal = keysRevealed(assessment, attempt, now);
  const drafts = collectRows(rows);
  const items = drafts.map((draft): ReviewItemView => {
    const selected = draft.selected_option_id;
    const correct = draft.correct_option_id;
    const selectedIsWrong = reveal && selected !== null && correct !== null && selected !== correct;
    const options = draft.options.map((option): ReviewOptionView => {
      if (
        selectedIsWrong &&
        option.id === selected &&
        option.distractor_diagnosis !== null
      ) {
        return {
          id: option.id,
          label: option.label,
          text_markdown: option.text_markdown,
          distractor_diagnosis: option.distractor_diagnosis,
        };
      }
      return {
        id: option.id,
        label: option.label,
        text_markdown: option.text_markdown,
      };
    });
    return {
      id: draft.id,
      order_index: draft.order_index,
      stem_markdown: draft.stem_markdown,
      points: draft.points,
      selected_option_id: selected,
      ...(reveal ? { correct_option_id: correct } : {}),
      options,
    };
  });
  return { keys_revealed: reveal, items };
}

export interface TeacherResultOptionView {
  readonly id: string;
  readonly label: string;
  readonly text_markdown: string;
  readonly is_correct?: boolean;
  readonly distractor_diagnosis?: string;
}

export interface TeacherResultItemView {
  readonly id: string;
  readonly order_index: number;
  readonly stem_markdown: string;
  readonly points: string;
  readonly selected_option_id: string | null;
  readonly correct_option_id?: string | null;
  readonly options: readonly TeacherResultOptionView[];
}

export interface TeacherResultsProjection {
  readonly keys_revealed: boolean;
  readonly items: readonly TeacherResultItemView[];
}

/**
 * `RD-ASSESS-03`: an owning teacher sees the key columns only after the assessment closes. While
 * it is open, the projection is the same safe option shape as an open attempt.
 */
export function projectTeacherResults(
  rows: readonly ProjectionRow[],
  assessment: AssessmentClosure,
  now: Date,
): TeacherResultsProjection {
  const reveal = isClosed(assessment, now);
  const drafts = collectRows(rows);
  const items = drafts.map((draft): TeacherResultItemView => {
    const options = draft.options.map((option): TeacherResultOptionView => {
      if (!reveal) {
        return {
          id: option.id,
          label: option.label,
          text_markdown: option.text_markdown,
        };
      }
      return {
        id: option.id,
        label: option.label,
        text_markdown: option.text_markdown,
        is_correct: option.is_correct,
        ...(!option.is_correct && option.distractor_diagnosis !== null
          ? { distractor_diagnosis: option.distractor_diagnosis }
          : {}),
      };
    });
    return {
      id: draft.id,
      order_index: draft.order_index,
      stem_markdown: draft.stem_markdown,
      points: draft.points,
      selected_option_id: draft.selected_option_id,
      ...(reveal ? { correct_option_id: draft.correct_option_id } : {}),
      options,
    };
  });
  return { keys_revealed: reveal, items };
}

/** U-517: the stored result row is returned verbatim, never recomputed on read. */
export interface StoredResultRow {
  readonly score: string;
  readonly max_score: string;
  readonly percentage: string;
  readonly correct_count: number;
  readonly total_count: number;
  readonly algorithm_version: string;
  readonly computed_at: Date;
}

export function projectStoredResult(row: StoredResultRow): AttemptResultView {
  return {
    score: row.score,
    max_score: row.max_score,
    percentage: row.percentage,
    correct_count: row.correct_count,
    total_count: row.total_count,
    algorithm_version: row.algorithm_version,
    computed_at: row.computed_at,
  };
}
