/*
 * Pure per-item distribution aggregation (`FR-ASSESS-010`).
 *
 * The denominator is the set of attempts whose status is `submitted`; `in_progress`, `expired`
 * and `voided` attempts never enter it. Every submitted attempt contributes exactly one bucket to
 * each item: the option it selected, or `unanswered` when the row is missing, `null`, or points at
 * an option of another item. The shares are therefore `count / submitted_attempts` and sum to 1
 * per item (0 for every bucket when no attempt was submitted).
 */

import type { AttemptStatus } from './policy';

export interface DistributionItemRow {
  readonly question_id: string;
  readonly order_index: number;
  readonly stem_markdown: string;
  readonly option_id: string | null;
  readonly label: string | null;
  readonly text_markdown: string | null;
}

export interface DistributionAttemptRow {
  readonly attempt_id: string;
  readonly status: AttemptStatus;
}

export interface DistributionAnswerRow {
  readonly attempt_id: string;
  readonly question_id: string;
  readonly selected_option_id: string | null;
}

export interface DistributionBucket {
  readonly count: number;
  readonly share: number;
}

export interface DistributionOptionView extends DistributionBucket {
  readonly option_id: string;
  readonly label: string;
  readonly text_markdown: string;
}

export interface DistributionItemView {
  readonly question_id: string;
  readonly order_index: number;
  readonly stem_markdown: string;
  readonly options: readonly DistributionOptionView[];
  readonly unanswered: DistributionBucket;
}

export interface ItemDistribution {
  readonly submitted_attempts: number;
  readonly items: readonly DistributionItemView[];
}

interface ItemGroup {
  readonly question_id: string;
  readonly order_index: number;
  readonly stem_markdown: string;
  readonly options: Map<
    string,
    { readonly option_id: string; readonly label: string; readonly text_markdown: string }
  >;
}

function shareOf(count: number, total: number): number {
  return total === 0 ? 0 : count / total;
}

/**
 * U-515: aggregate stored item, option, attempt and answer rows. Item order is `order_index`,
 * then question id; options are ordered by label A–D.
 */
export function aggregateItemDistribution(
  itemRows: readonly DistributionItemRow[],
  attemptRows: readonly DistributionAttemptRow[],
  answerRows: readonly DistributionAnswerRow[],
): ItemDistribution {
  const submittedIds = new Set<string>();
  for (const attempt of attemptRows) {
    if (attempt.status === 'submitted') submittedIds.add(attempt.attempt_id);
  }

  const groups = new Map<string, ItemGroup>();
  for (const row of itemRows) {
    let group = groups.get(row.question_id);
    if (group === undefined) {
      group = {
        question_id: row.question_id,
        order_index: row.order_index,
        stem_markdown: row.stem_markdown,
        options: new Map(),
      };
      groups.set(row.question_id, group);
    }
    if (row.option_id !== null && row.label !== null && row.text_markdown !== null) {
      if (!group.options.has(row.option_id)) {
        group.options.set(row.option_id, {
          option_id: row.option_id,
          label: row.label,
          text_markdown: row.text_markdown,
        });
      }
    }
  }

  const selectedByAttemptQuestion = new Map<string, string | null>();
  for (const answer of answerRows) {
    if (!submittedIds.has(answer.attempt_id)) continue;
    selectedByAttemptQuestion.set(
      `${answer.attempt_id}\u0000${answer.question_id}`,
      answer.selected_option_id,
    );
  }

  const orderedGroups = [...groups.values()].sort(
    (left, right) =>
      left.order_index - right.order_index || left.question_id.localeCompare(right.question_id),
  );
  const submitted = submittedIds.size;

  const items = orderedGroups.map((group): DistributionItemView => {
    const optionList = [...group.options.values()].sort((left, right) =>
      left.label.localeCompare(right.label),
    );
    const optionIds = new Set(optionList.map((option) => option.option_id));
    const counts = new Map<string, number>(optionList.map((option) => [option.option_id, 0]));
    let unansweredCount = 0;

    for (const attemptId of submittedIds) {
      const selected =
        selectedByAttemptQuestion.get(`${attemptId}\u0000${group.question_id}`) ?? null;
      if (selected !== null && optionIds.has(selected)) {
        counts.set(selected, (counts.get(selected) ?? 0) + 1);
      } else {
        unansweredCount += 1;
      }
    }

    return {
      question_id: group.question_id,
      order_index: group.order_index,
      stem_markdown: group.stem_markdown,
      options: optionList.map((option) => {
        const count = counts.get(option.option_id) ?? 0;
        return {
          ...option,
          count,
          share: shareOf(count, submitted),
        };
      }),
      unanswered: {
        count: unansweredCount,
        share: shareOf(unansweredCount, submitted),
      },
    };
  });

  return { submitted_attempts: submitted, items };
}
