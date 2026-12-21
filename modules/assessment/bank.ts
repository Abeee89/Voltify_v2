/*
 * Pure question-bank helpers (`FR-ASSESS-008`).
 *
 * `filterQuestionBank` is the exact topic × cognitive-level predicate of `listQuestionBank`; the
 * service applies the same two equality predicates in SQL so `questions_topic_idx` can serve the
 * query. `buildQuestionClone` produces fresh, identifier-free values for `reuseQuestion`: the
 * source row, its indicators and its four options are copied by value, never shared by reference.
 */

import type { BankFilter } from './schema';

export type BankCognitiveLevel = NonNullable<BankFilter['cognitive_level']>;

/** The explicit safe columns `listQuestionBank` returns for one owned question. */
export interface QuestionBankItem {
  readonly id: string;
  readonly assessment_id: string;
  readonly class_id: string;
  readonly topic_tag: string;
  readonly cognitive_level: BankCognitiveLevel;
  readonly stem_markdown: string;
  readonly points: string;
  readonly order_index: number;
}

/** U-514: a question is in the bank only when it satisfies every supplied filter field. */
export function filterQuestionBank(
  items: readonly QuestionBankItem[],
  filter: BankFilter,
): QuestionBankItem[] {
  return items.filter(
    (item) =>
      (filter.topic_tag === undefined || item.topic_tag === filter.topic_tag) &&
      (filter.cognitive_level === undefined || item.cognitive_level === filter.cognitive_level),
  );
}

export interface QuestionCloneSource {
  readonly topic_tag: string;
  readonly cognitive_level: BankCognitiveLevel;
  readonly stem_markdown: string;
  readonly points: string;
}

export interface QuestionCloneIndicator {
  readonly indicator_code: string;
  readonly indicator_text: string;
}

export interface QuestionCloneOption {
  readonly label: string;
  readonly text_markdown: string;
  readonly is_correct: boolean;
  readonly distractor_diagnosis: string | null;
}

/** Values copied into a new question row; identifiers are deliberately absent. */
export interface QuestionClonePayload {
  readonly topic_tag: string;
  readonly cognitive_level: BankCognitiveLevel;
  readonly stem_markdown: string;
  readonly points: string;
  readonly indicators: readonly QuestionCloneIndicator[];
  readonly options: readonly QuestionCloneOption[];
}

/**
 * U-516: copy one question's content into fresh arrays and objects. The source identifiers never
 * cross into the clone; the database assigns new question, indicator and option ids on insert.
 */
export function buildQuestionClone(
  source: QuestionCloneSource,
  indicators: readonly QuestionCloneIndicator[],
  options: readonly QuestionCloneOption[],
): QuestionClonePayload {
  return {
    topic_tag: source.topic_tag,
    cognitive_level: source.cognitive_level,
    stem_markdown: source.stem_markdown,
    points: source.points,
    indicators: indicators.map((indicator) => ({
      indicator_code: indicator.indicator_code,
      indicator_text: indicator.indicator_text,
    })),
    options: options.map((option) => ({
      label: option.label,
      text_markdown: option.text_markdown,
      is_correct: option.is_correct,
      distractor_diagnosis: option.distractor_diagnosis,
    })),
  };
}
