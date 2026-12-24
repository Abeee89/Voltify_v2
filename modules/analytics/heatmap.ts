/*
 * Pure misconception heatmap arithmetic (`IMPLEMENTATION-PLAN.md` M08 decision 12,
 * `FR-ANALYTICS-002`, `RD-AI-01`).
 *
 * Attempts arrive as `AttemptFact` rows from `AssessmentPort`; this module defensively applies
 * the same scope the port query asks for (`submitted`/`expired`, closed assessments only, the
 * optional assessment type and the coalesced window), then computes the topic-by-indicator grid,
 * the summary line and the item drill-down payload without touching a database.
 */

import type { AssessmentTypeName, AttemptFact } from './ports';

/** The wireframe's representative-data floor (`WIREFRAME-SPEC.md` §10, `U-806`). */
export const HEATMAP_MIN_ATTEMPTS = 5;

/** Decision 12's maximum window length, shared with `U-806`/export range checks. */
export const HEATMAP_MAX_RANGE_DAYS = 366;
export const HEATMAP_MAX_RANGE_MS = HEATMAP_MAX_RANGE_DAYS * 24 * 60 * 60 * 1000;

/** The frozen assessment-type vocabulary and its linked-item order. */
export const HEATMAP_ASSESSMENT_TYPES = ['pretest', 'quiz', 'posttest'] as const;

const ASSESSMENT_TYPE_RANK: Readonly<Record<AssessmentTypeName, number>> = {
  pretest: 0,
  quiz: 1,
  posttest: 2,
};

export interface HeatmapScope {
  readonly assessmentType?: AssessmentTypeName;
  readonly from?: Date;
  readonly to?: Date;
}

export interface HeatmapCell {
  readonly indicatorCode: string;
  readonly wrongCount: number;
  readonly answeredCount: number;
  /** `null` when the topic has no answered item: the view renders a dash, not zero. */
  readonly wrongShare: number | null;
}

export interface HeatmapRow {
  readonly topicTag: string;
  readonly wrongCount: number;
  readonly answeredCount: number;
  readonly unansweredCount: number;
  readonly attempts: number;
  readonly wrongShare: number | null;
  /** One cell per class-wide indicator column, in the column order of the result. */
  readonly cells: readonly HeatmapCell[];
}

export interface HeatmapColumn {
  readonly indicatorCode: string;
  readonly wrongCount: number;
}

export interface HeatmapSummary {
  readonly attempts: number;
  readonly averagePercentage: number;
  readonly insufficientData: boolean;
  readonly weakestTopic: string | null;
}

export interface HeatmapItemOption {
  readonly label: string;
  readonly selectedCount: number;
  readonly distractorDiagnosis: string | null;
}

export interface HeatmapItem {
  readonly questionId: string;
  readonly orderIndex: number;
  readonly topicTag: string;
  readonly indicatorCodes: readonly string[];
  readonly indicatorTexts: readonly string[];
  readonly stemMarkdown: string;
  readonly answeredCount: number;
  readonly wrongCount: number;
  readonly options: readonly HeatmapItemOption[];
}

export interface ClassHeatmapResult {
  readonly classId: string;
  readonly className: string;
  readonly summary: HeatmapSummary;
  readonly columns: readonly HeatmapColumn[];
  readonly rows: readonly HeatmapRow[];
  readonly items: readonly HeatmapItem[];
}

/**
 * Decision 12's attempt scope, applied defensively even when the port query already asked for it:
 * only `submitted`/`expired` attempts of closed assessments, optionally of one assessment type,
 * windowed inclusively on `coalesce(submittedAt, expiresAt)`.
 */
export function filterHeatmapAttempts(
  attempts: readonly AttemptFact[],
  scope: HeatmapScope = {},
): AttemptFact[] {
  const kept: AttemptFact[] = [];
  for (const attempt of attempts) {
    if (attempt.status !== 'submitted' && attempt.status !== 'expired') continue;
    if (!attempt.assessmentClosed) continue;
    if (scope.assessmentType !== undefined && attempt.assessmentType !== scope.assessmentType) {
      continue;
    }
    const anchor = attempt.submittedAt ?? attempt.expiresAt;
    if (scope.from !== undefined && anchor.getTime() < scope.from.getTime()) continue;
    if (scope.to !== undefined && anchor.getTime() > scope.to.getTime()) continue;
    kept.push(attempt);
  }
  return kept;
}

interface TopicAccumulator {
  readonly topicTag: string;
  answeredCount: number;
  unansweredCount: number;
  wrongCount: number;
  readonly attemptIds: Set<string>;
  readonly wrongByIndicator: Map<string, number>;
}

interface ItemAccumulator {
  readonly questionId: string;
  readonly assessmentId: string;
  readonly assessmentType: AssessmentTypeName;
  readonly orderIndex: number;
  readonly topicTag: string;
  readonly stemMarkdown: string;
  readonly indicatorCodes: string[];
  readonly indicatorTexts: string[];
  readonly optionOrder: string[];
  readonly selectedCounts: Map<string, number>;
  readonly diagnosisByLabel: Map<string, string>;
  answeredCount: number;
  wrongCount: number;
}

function increment(map: Map<string, number>, key: string): void {
  map.set(key, (map.get(key) ?? 0) + 1);
}

function compareNumberDescending(left: number, right: number): number {
  return right - left;
}

function compareShareDescending(left: number | null, right: number | null): number {
  if (left === null && right === null) return 0;
  if (left === null) return 1;
  if (right === null) return -1;
  return compareNumberDescending(left, right);
}

function roundTwoDecimals(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Builds the decision-12 heatmap for one class from the attempt facts in scope.
 *
 * - Rows are `topic_tag`; cells use the class-wide indicator columns. An item with N indicators
 *   increments N cells, so the cell shares of a row can sum above the row's `wrongShare`.
 * - Unanswered items (`selectedLabel === null`) increment `unansweredCount` and are excluded
 *   from both the row and cell denominators.
 * - Rows sort by `wrongShare` descending then `topicTag` ascending (no answered item sorts last);
 *   columns sort by class-wide `wrongCount` descending then `indicatorCode` ascending; linked
 *   items sort by assessment type, assessment id, `orderIndex` and question id.
 */
export function computeClassHeatmap(
  classId: string,
  className: string,
  attempts: readonly AttemptFact[],
  scope: HeatmapScope = {},
): ClassHeatmapResult {
  const scoped = filterHeatmapAttempts(attempts, scope);
  const topics = new Map<string, TopicAccumulator>();
  const items = new Map<string, ItemAccumulator>();
  const indicatorCodes = new Set<string>();

  const topicFor = (topicTag: string): TopicAccumulator => {
    let entry = topics.get(topicTag);
    if (!entry) {
      entry = {
        topicTag,
        answeredCount: 0,
        unansweredCount: 0,
        wrongCount: 0,
        attemptIds: new Set<string>(),
        wrongByIndicator: new Map<string, number>(),
      };
      topics.set(topicTag, entry);
    }
    return entry;
  };

  for (const attempt of scoped) {
    for (const fact of attempt.items) {
      const topic = topicFor(fact.topicTag);
      topic.attemptIds.add(attempt.attemptId);

      let item = items.get(fact.questionId);
      if (!item) {
        item = {
          questionId: fact.questionId,
          assessmentId: attempt.assessmentId,
          assessmentType: attempt.assessmentType,
          orderIndex: fact.orderIndex,
          topicTag: fact.topicTag,
          stemMarkdown: fact.stemMarkdown,
          indicatorCodes: [],
          indicatorTexts: [],
          optionOrder: [],
          selectedCounts: new Map<string, number>(),
          diagnosisByLabel: new Map<string, string>(),
          answeredCount: 0,
          wrongCount: 0,
        };
        items.set(fact.questionId, item);
      }

      for (const label of fact.optionLabels) {
        if (!item.optionOrder.includes(label)) item.optionOrder.push(label);
      }
      if (fact.selectedLabel !== null && !item.optionOrder.includes(fact.selectedLabel)) {
        item.optionOrder.push(fact.selectedLabel);
      }

      const itemIndicators: string[] = [];
      fact.indicatorCodes.forEach((code, index) => {
        if (itemIndicators.includes(code)) return;
        itemIndicators.push(code);
        indicatorCodes.add(code);
        const existing = item.indicatorCodes.indexOf(code);
        if (existing === -1) {
          item.indicatorCodes.push(code);
          item.indicatorTexts.push(fact.indicatorTexts[index] ?? '');
        } else if (item.indicatorTexts[existing] === '') {
          item.indicatorTexts[existing] = fact.indicatorTexts[index] ?? '';
        }
      });

      if (fact.selectedLabel === null) {
        topic.unansweredCount += 1;
        continue;
      }

      topic.answeredCount += 1;
      item.answeredCount += 1;
      increment(item.selectedCounts, fact.selectedLabel);
      if (fact.isCorrect === false) {
        topic.wrongCount += 1;
        item.wrongCount += 1;
        if (
          fact.distractorDiagnosis !== null &&
          !item.diagnosisByLabel.has(fact.selectedLabel)
        ) {
          item.diagnosisByLabel.set(fact.selectedLabel, fact.distractorDiagnosis);
        }
        for (const code of itemIndicators) {
          increment(topic.wrongByIndicator, code);
        }
      }
    }
  }

  const indicatorTotals = new Map<string, number>();
  for (const code of indicatorCodes) indicatorTotals.set(code, 0);
  for (const topic of topics.values()) {
    for (const [code, count] of topic.wrongByIndicator) {
      indicatorTotals.set(code, (indicatorTotals.get(code) ?? 0) + count);
    }
  }

  const columns: HeatmapColumn[] = [...indicatorTotals.entries()]
    .map(([indicatorCode, wrongCount]) => ({ indicatorCode, wrongCount }))
    .sort(
      (left, right) =>
        compareNumberDescending(left.wrongCount, right.wrongCount) ||
        left.indicatorCode.localeCompare(right.indicatorCode),
    );

  const rows: HeatmapRow[] = [...topics.values()]
    .map((topic) => {
      const wrongShare =
        topic.answeredCount === 0 ? null : topic.wrongCount / topic.answeredCount;
      const cells: HeatmapCell[] = columns.map((column) => {
        const wrongCount = topic.wrongByIndicator.get(column.indicatorCode) ?? 0;
        return {
          indicatorCode: column.indicatorCode,
          wrongCount,
          answeredCount: topic.answeredCount,
          wrongShare: topic.answeredCount === 0 ? null : wrongCount / topic.answeredCount,
        };
      });
      return {
        topicTag: topic.topicTag,
        wrongCount: topic.wrongCount,
        answeredCount: topic.answeredCount,
        unansweredCount: topic.unansweredCount,
        attempts: topic.attemptIds.size,
        wrongShare,
        cells,
      };
    })
    .sort(
      (left, right) =>
        compareShareDescending(left.wrongShare, right.wrongShare) ||
        left.topicTag.localeCompare(right.topicTag),
    );

  const linkedItems: HeatmapItem[] = [...items.values()]
    .sort((left, right) => {
      const leftRank = ASSESSMENT_TYPE_RANK[left.assessmentType];
      const rightRank = ASSESSMENT_TYPE_RANK[right.assessmentType];
      return (
        leftRank - rightRank ||
        left.assessmentId.localeCompare(right.assessmentId) ||
        left.orderIndex - right.orderIndex ||
        left.questionId.localeCompare(right.questionId)
      );
    })
    .map((item) => ({
      questionId: item.questionId,
      orderIndex: item.orderIndex,
      topicTag: item.topicTag,
      indicatorCodes: item.indicatorCodes,
      indicatorTexts: item.indicatorTexts,
      stemMarkdown: item.stemMarkdown,
      answeredCount: item.answeredCount,
      wrongCount: item.wrongCount,
      options: item.optionOrder.map((label) => ({
        label,
        selectedCount: item.selectedCounts.get(label) ?? 0,
        distractorDiagnosis: item.diagnosisByLabel.get(label) ?? null,
      })),
    }));

  const averagePercentage =
    scoped.length === 0
      ? 0
      : roundTwoDecimals(
          scoped.reduce((sum, attempt) => sum + attempt.percentage, 0) / scoped.length,
        );
  const weakestTopic = rows.find((row) => row.answeredCount > 0)?.topicTag ?? null;

  return {
    classId,
    className,
    summary: {
      attempts: scoped.length,
      averagePercentage,
      insufficientData: scoped.length < HEATMAP_MIN_ATTEMPTS,
      weakestTopic,
    },
    columns,
    rows,
    items: linkedItems,
  };
}
