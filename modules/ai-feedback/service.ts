/*
 * AI diagnostic feedback orchestration (`OP-AI-01`, M06 C06-01 / T06-001, T06-004, T06-005).
 * Visibility is the owning student / owning teacher predicate; foreign or missing attempts are
 * `NOT_FOUND`. Only submitted/expired attempts are evaluated. One transaction writes the
 * evaluation, its deterministic remedial proposal and the student notification.
 */

import 'server-only';
import { randomUUID } from 'node:crypto';
import { and, eq } from 'drizzle-orm';
import { db } from '@/platform/db/client';
import { aiEvaluations, remedialItems, remedialSets } from '@/platform/db/schema';
import { getEnv } from '@/platform/config/env';
import { AppError } from '@/platform/errors/app-error';
import type { Actor } from '@/modules/identity';
import { buildFallbackEvaluation } from './fallback';
import {
  canRegenerateEvaluation,
  canViewEvaluation,
  deriveWeakTopics,
  MASTERY_THRESHOLD_PERCENT,
  nextRevision,
  REVISION_MAX,
  REMEDIAL_ITEM_MAX,
  REMEDIAL_ITEM_MIN,
  weakestTopic,
} from './policy';
import { selectRemedialItems } from './selection';
import type {
  AttemptResultFigures,
  FeedbackAttempt,
  FeedbackAttemptStatus,
  FeedbackDeps,
  FeedbackEvaluationInput,
  FeedbackOutcome,
  FeedbackPayload,
  FeedbackTransaction,
  GeneratedFeedback,
  ItemOutcome,
  MisconceptionRow,
  Recommendation,
  RecommendationKind,
  RemedialOffer,
  TopicBankQuestion,
  TopicTargets,
} from './ports';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ATTEMPT_STATUSES: readonly FeedbackAttemptStatus[] = [
  'in_progress',
  'submitted',
  'expired',
  'voided',
];
const RECOMMENDATION_KINDS: readonly RecommendationKind[] = ['module', 'simulation', 'remedial'];

export interface StoredEvaluation {
  readonly id: string;
  readonly attempt_id: string;
  readonly student_id: string;
  readonly summary: string;
  readonly misconception_map: readonly MisconceptionRow[];
  readonly weak_topics: readonly string[];
  readonly recommendations: readonly Recommendation[];
  readonly chunk_ids: readonly string[];
  readonly prompt_key: string | null;
  readonly prompt_version: number | null;
  readonly model: string | null;
  readonly generated_without_ai: boolean;
  readonly revision: number;
  readonly created_at: Date;
  readonly updated_at: Date;
}

export interface AttemptEvaluationResult extends StoredEvaluation {
  readonly outcome: FeedbackOutcome | null;
}

export interface EvaluateAttemptInput {
  readonly attemptId: string;
  readonly regenerate?: boolean;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function stringValue(value: unknown): string | null {
  return typeof value === 'string' && value.trim().length > 0 ? value : null;
}

function finiteNumber(value: unknown): number | null {
  const numeric = typeof value === 'number' ? value : typeof value === 'string' ? Number(value) : NaN;
  return Number.isFinite(numeric) ? numeric : null;
}

function extractAttemptId(input: unknown): string | null {
  if (!isRecord(input)) return null;
  const raw = input.attemptId ?? input.attempt_id;
  return typeof raw === 'string' && UUID_PATTERN.test(raw) ? raw : null;
}

function normalizeAttempt(raw: unknown): FeedbackAttempt | null {
  if (!isRecord(raw)) return null;
  const attemptId = stringValue(raw.attemptId ?? raw.attempt_id ?? raw.id);
  const studentId = stringValue(raw.studentId ?? raw.student_id);
  const classId = stringValue(raw.classId ?? raw.class_id);
  const assessmentId = stringValue(raw.assessmentId ?? raw.assessment_id);
  const status = stringValue(raw.status);
  if (
    attemptId === null ||
    studentId === null ||
    classId === null ||
    assessmentId === null ||
    status === null ||
    !ATTEMPT_STATUSES.includes(status as FeedbackAttemptStatus)
  ) {
    return null;
  }
  const submittedRaw = raw.submittedAt ?? raw.submitted_at;
  const submittedAt =
    submittedRaw instanceof Date
      ? submittedRaw
      : typeof submittedRaw === 'string'
        ? new Date(submittedRaw)
        : null;
  const teacherId = stringValue(
    raw.teacherId ?? raw.teacher_id ?? raw.classTeacherId ?? raw.class_teacher_id,
  ) ?? undefined;
  return {
    attemptId,
    studentId,
    classId,
    assessmentId,
    assessmentTitle: stringValue(raw.assessmentTitle ?? raw.assessment_title ?? raw.title) ?? '',
    status: status as FeedbackAttemptStatus,
    submittedAt,
    teacherId,
  };
}

function normalizeResult(raw: unknown): AttemptResultFigures | null {
  if (!isRecord(raw)) return null;
  const score = finiteNumber(raw.score);
  const maxScore = finiteNumber(raw.maxScore ?? raw.max_score);
  const percentage = finiteNumber(raw.percentage);
  const correctCount = finiteNumber(raw.correctCount ?? raw.correct_count);
  const totalCount = finiteNumber(raw.totalCount ?? raw.total_count);
  if (
    score === null ||
    maxScore === null ||
    percentage === null ||
    correctCount === null ||
    totalCount === null
  ) {
    return null;
  }
  return { score, maxScore, percentage, correctCount, totalCount };
}

function normalizeItems(raw: unknown): ItemOutcome[] {
  if (!Array.isArray(raw)) return [];
  const items: ItemOutcome[] = [];
  for (const [index, entry] of raw.entries()) {
    if (!isRecord(entry)) continue;
    const questionId = stringValue(entry.questionId ?? entry.question_id ?? entry.id);
    const topicTag = stringValue(entry.topicTag ?? entry.topic_tag);
    if (questionId === null || topicTag === null) continue;
    const orderIndex = finiteNumber(entry.orderIndex ?? entry.order_index) ?? index + 1;
    const isCorrect = Boolean(entry.isCorrect ?? entry.is_correct);
    const selectedOptionLabel = stringValue(
      entry.selectedOptionLabel ?? entry.selected_option_label,
    );
    const diagnosis = stringValue(entry.diagnosis ?? entry.distractor_diagnosis);
    items.push({
      questionId,
      orderIndex,
      topicTag,
      isCorrect,
      ...(selectedOptionLabel !== null ? { selectedOptionLabel } : {}),
      ...(diagnosis !== null ? { diagnosis } : {}),
    });
  }
  return items.sort((a, b) => a.orderIndex - b.orderIndex || a.questionId.localeCompare(b.questionId));
}

function normalizeCandidates(raw: unknown): TopicBankQuestion[] {
  if (!Array.isArray(raw)) return [];
  const rows: TopicBankQuestion[] = [];
  for (const entry of raw) {
    if (!isRecord(entry)) continue;
    const questionId = stringValue(entry.questionId ?? entry.question_id ?? entry.id);
    const topicTag = stringValue(entry.topicTag ?? entry.topic_tag);
    if (questionId !== null && topicTag !== null) rows.push({ questionId, topicTag });
  }
  return rows;
}

function normalizeTargets(raw: unknown): TopicTargets | null {
  if (!isRecord(raw)) return null;
  const moduleId = stringValue(raw.moduleId ?? raw.module_id ?? raw.id);
  if (moduleId === null) return null;
  const simulationId = stringValue(raw.simulationId ?? raw.simulation_id);
  return simulationId === null ? { moduleId } : { moduleId, simulationId };
}

function normalizeMisconceptions(raw: unknown): MisconceptionRow[] {
  if (!Array.isArray(raw)) return [];
  const rows: MisconceptionRow[] = [];
  for (const entry of raw) {
    if (!isRecord(entry)) continue;
    const topicTag = stringValue(entry.topic_tag ?? entry.topicTag);
    const misconception = stringValue(entry.misconception);
    const evidence = stringValue(entry.evidence);
    if (topicTag !== null && misconception !== null && evidence !== null) {
      rows.push({ topic_tag: topicTag, misconception, evidence });
    }
  }
  return rows;
}

function normalizeRecommendations(raw: unknown): Recommendation[] {
  if (!Array.isArray(raw)) return [];
  const rows: Recommendation[] = [];
  for (const entry of raw) {
    if (!isRecord(entry)) continue;
    const kind = stringValue(entry.kind);
    const targetId = stringValue(entry.target_id ?? entry.targetId);
    const reason = stringValue(entry.reason);
    if (
      kind !== null &&
      RECOMMENDATION_KINDS.includes(kind as RecommendationKind) &&
      targetId !== null &&
      reason !== null
    ) {
      rows.push({ kind: kind as RecommendationKind, target_id: targetId, reason });
    }
  }
  return rows;
}

function toStoredEvaluation(row: typeof aiEvaluations.$inferSelect): StoredEvaluation {
  return {
    id: row.id,
    attempt_id: row.attempt_id,
    student_id: row.student_id,
    summary: row.summary,
    misconception_map: normalizeMisconceptions(row.misconception_map),
    weak_topics: Array.isArray(row.weak_topics)
      ? row.weak_topics.filter((value): value is string => typeof value === 'string')
      : [],
    recommendations: normalizeRecommendations(row.recommendations),
    chunk_ids: Array.isArray(row.chunk_ids) ? row.chunk_ids : [],
    prompt_key: row.prompt_key,
    prompt_version: row.prompt_version,
    model: row.model,
    generated_without_ai: row.generated_without_ai,
    revision: row.revision,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

async function findExistingEvaluation(
  attemptId: string,
): Promise<typeof aiEvaluations.$inferSelect | null> {
  const [row] = await db
    .select()
    .from(aiEvaluations)
    .where(eq(aiEvaluations.attempt_id, attemptId))
    .limit(1);
  return row ?? null;
}

function isAttemptReadable(actor: Actor, attempt: FeedbackAttempt): boolean {
  if (actor.status !== 'active') return false;
  const teacherId = attempt.teacherId ?? attempt.classTeacherId;
  if (actor.role === 'teacher' && teacherId === undefined) return true;
  return canViewEvaluation(actor, {
    studentId: attempt.studentId,
    teacherId: attempt.teacherId,
    classTeacherId: attempt.classTeacherId,
  });
}

function isAttemptRegenerable(actor: Actor, attempt: FeedbackAttempt): boolean {
  if (actor.status !== 'active' || actor.role !== 'teacher') return false;
  const teacherId = attempt.teacherId ?? attempt.classTeacherId;
  if (teacherId === undefined) return true;
  return canRegenerateEvaluation(actor, {
    studentId: attempt.studentId,
    teacherId: attempt.teacherId,
    classTeacherId: attempt.classTeacherId,
  });
}

function configuredMasteryThreshold(): number {
  try {
    const value = getEnv().AI_FEEDBACK_MASTERY_THRESHOLD_PERCENT;
    return typeof value === 'number' && Number.isFinite(value) ? value : MASTERY_THRESHOLD_PERCENT;
  } catch {
    return MASTERY_THRESHOLD_PERCENT;
  }
}

function extractNumbers(text: string): number[] {
  const values: number[] = [];
  for (const match of text.match(/\d+(?:[.,]\d+)*/g) ?? []) {
    let numeric: number;
    if (/^\d{1,3}(?:\.\d{3})+$/.test(match) || /^\d{1,3}(?:,\d{3})+$/.test(match)) {
      numeric = Number(match.replace(/[.,]/g, ''));
    } else if (/^\d+,\d+$/.test(match)) {
      numeric = Number(match.replace(',', '.'));
    } else {
      numeric = Number(match);
    }
    if (Number.isFinite(numeric)) values.push(numeric);
  }
  return values;
}

function isAllowedNumber(value: number, allowed: ReadonlySet<number>): boolean {
  for (const candidate of allowed) {
    if (Math.abs(candidate - value) < 1e-6) return true;
  }
  return false;
}

function buildAllowedNumbers(input: FeedbackEvaluationInput, items: readonly ItemOutcome[]): Set<number> {
  const allowed = new Set<number>();
  const add = (value: number | null | undefined): void => {
    if (typeof value === 'number' && Number.isFinite(value)) allowed.add(value);
  };
  add(input.score);
  add(input.maxScore);
  add(input.percentage);
  add(input.correctCount);
  add(input.totalCount);
  add(input.totalCount - input.correctCount);
  add(items.length);
  const diagnosisCounts = new Map<string, number>();
  for (const item of items) {
    add(item.orderIndex);
    if (item.diagnosis !== undefined) {
      diagnosisCounts.set(item.diagnosis, (diagnosisCounts.get(item.diagnosis) ?? 0) + 1);
      for (const value of extractNumbers(item.diagnosis)) allowed.add(value);
    }
  }
  for (const count of diagnosisCounts.values()) add(count);
  return allowed;
}

function estimatedTokens(text: string): number {
  const words = text.trim().split(/\s+/).filter((word) => word.length > 0).length;
  return words * 1.3;
}

function hasIndonesianMarkers(text: string): boolean {
  const words = text.toLowerCase().match(/[a-z]+/g) ?? [];
  const markers = new Set([
    'dan', 'yang', 'kamu', 'dari', 'untuk', 'tidak', 'dengan', 'soal', 'topik', 'jawaban',
    'belum', 'sudah', 'ini', 'itu', 'pada', 'atau', 'akan', 'bisa', 'lebih', 'benar', 'salah',
    'skor', 'hasil', 'sementara', 'tanpa', 'latihan', 'materi', 'modul', 'simulasi', 'tepat',
    'perlu', 'diperkuat', 'tercatat', 'diagnosis', 'kerjakan', 'memperkuat', 'pemahamanmu',
  ]);
  return words.some((word) => markers.has(word));
}

function normalizeCandidatePayload(
  candidate: unknown,
  input: FeedbackEvaluationInput,
  items: readonly ItemOutcome[],
  weakTopics: readonly string[],
  weakest: string | null,
  allowedTargets: ReadonlySet<string>,
): FeedbackPayload | null {
  if (!isRecord(candidate)) return null;

  const summary = stringValue(candidate.summary);
  if (summary === null) return null;
  if (estimatedTokens(summary) > 300) return null;
  const sentences = summary.split(/[.!?]+/u).filter((part) => part.trim().length > 0);
  if (sentences.length > 4) return null;

  const rawMap = candidate.misconception_map;
  if (!Array.isArray(rawMap)) return null;
  const misconceptionMap: MisconceptionRow[] = [];
  for (const entry of rawMap) {
    if (!isRecord(entry)) return null;
    const topicTag = stringValue(entry.topic_tag);
    const misconception = stringValue(entry.misconception);
    const evidence = stringValue(entry.evidence);
    if (topicTag === null || misconception === null || evidence === null) return null;
    if (estimatedTokens(`${misconception} ${evidence}`) > 80) return null;
    misconceptionMap.push({ topic_tag: topicTag, misconception, evidence });
  }

  const rawWeak = candidate.weak_topics;
  if (!Array.isArray(rawWeak) || rawWeak.some((value) => typeof value !== 'string')) return null;
  const modelWeak = rawWeak as string[];
  if (
    modelWeak.length !== weakTopics.length ||
    modelWeak.some((value, index) => value !== weakTopics[index])
  ) {
    return null;
  }

  const rawRecommendations = candidate.recommendations;
  if (!Array.isArray(rawRecommendations) || rawRecommendations.length > 5) return null;
  const recommendations: Recommendation[] = [];
  for (const entry of rawRecommendations) {
    if (!isRecord(entry)) return null;
    const kind = stringValue(entry.kind);
    const targetId = stringValue(entry.target_id);
    const reason = stringValue(entry.reason);
    if (
      kind === null ||
      !RECOMMENDATION_KINDS.includes(kind as RecommendationKind) ||
      targetId === null ||
      reason === null ||
      !allowedTargets.has(targetId)
    ) {
      return null;
    }
    recommendations.push({ kind: kind as RecommendationKind, target_id: targetId, reason });
  }

  const rawOffer = candidate.remedial_offer;
  if (!isRecord(rawOffer)) return null;
  const offerTopic = stringValue(rawOffer.topic_tag);
  const offerCount = finiteNumber(rawOffer.item_count);
  if (
    offerTopic === null ||
    offerCount === null ||
    !Number.isInteger(offerCount) ||
    offerCount < REMEDIAL_ITEM_MIN ||
    offerCount > REMEDIAL_ITEM_MAX
  ) {
    return null;
  }
  if (weakest !== null && offerTopic !== weakest) return null;
  const remedialOffer: RemedialOffer = { topic_tag: offerTopic, item_count: offerCount };

  const wrongItems = items.filter((item) => !item.isCorrect);
  if (misconceptionMap.length !== wrongItems.length) return null;
  const consumed = new Set<number>();
  for (const wrong of wrongItems) {
    const matchIndex = misconceptionMap.findIndex(
      (row, index) =>
        !consumed.has(index) &&
        row.topic_tag === wrong.topicTag &&
        (wrong.diagnosis === undefined || row.misconception.includes(wrong.diagnosis)),
    );
    if (matchIndex < 0) return null;
    consumed.add(matchIndex);
  }

  const allowedNumbers = buildAllowedNumbers(input, items);
  const numericTexts = [summary, ...misconceptionMap.map((row) => row.evidence)];
  for (const text of numericTexts) {
    for (const value of extractNumbers(text)) {
      if (!isAllowedNumber(value, allowedNumbers)) return null;
    }
  }

  const markupText = [summary, ...misconceptionMap.flatMap((row) => [row.misconception, row.evidence])].join('\n');
  if (/<[^>]+>/u.test(markupText) || /!\[/u.test(markupText) || /https?:\/\//iu.test(markupText)) {
    return null;
  }
  if (!hasIndonesianMarkers(summary)) return null;

  return {
    summary,
    misconception_map: misconceptionMap,
    weak_topics: [...weakTopics],
    recommendations,
    remedial_offer: remedialOffer,
  };
}

function withRemedialRecommendation(
  recommendations: readonly Recommendation[],
  setId: string | undefined,
  topic: string | null,
): Recommendation[] {
  const rows = recommendations.filter((row) => row.kind !== 'remedial');
  if (setId !== undefined) {
    rows.push({
      kind: 'remedial',
      target_id: setId,
      reason: `Kerjakan latihan remedial untuk memperkuat topik ${topic ?? 'umum'}.`,
    });
  }
  return rows;
}

function payloadFromFallback(fallback: FeedbackPayload): FeedbackPayload {
  return {
    summary: fallback.summary,
    misconception_map: fallback.misconception_map,
    weak_topics: fallback.weak_topics,
    recommendations: fallback.recommendations,
    remedial_offer: fallback.remedial_offer,
  };
}

export type RemedialProposalItems =
  | readonly string[]
  | readonly { readonly questionId?: string; readonly question_id?: string }[];

export interface ProposeRemedialSetInput {
  readonly evaluationId: string;
  readonly studentId: string;
  readonly classId: string;
  readonly topicTag: string;
  readonly items: RemedialProposalItems;
  readonly deps?: FeedbackDeps;
  readonly setId?: string;
}

export interface ProposeRemedialSetResult {
  readonly setId: string;
  readonly created: boolean;
}

function proposalQuestionIds(items: RemedialProposalItems): string[] {
  const ids: string[] = [];
  const seen = new Set<string>();
  for (const item of items) {
    const raw = typeof item === 'string' ? item : item.questionId ?? item.question_id;
    if (typeof raw === 'string' && raw.length > 0 && !seen.has(raw)) {
      seen.add(raw);
      ids.push(raw);
    }
  }
  return ids;
}

/**
 * Transaction-scoped proposal leg (decision 12). Existing `(evaluation_id, topic_tag)` sets,
 * including rejected ones, are returned untouched and never re-proposed.
 */
export async function proposeRemedialSet(
  tx: FeedbackTransaction,
  input: ProposeRemedialSetInput,
): Promise<ProposeRemedialSetResult | null> {
  void input.classId;
  void input.deps;
  const [existing] = await tx
    .select({ id: remedialSets.id })
    .from(remedialSets)
    .where(
      and(
        eq(remedialSets.evaluation_id, input.evaluationId),
        eq(remedialSets.topic_tag, input.topicTag),
      ),
    )
    .limit(1);
  if (existing !== undefined) return { setId: existing.id, created: false };

  const questionIds = proposalQuestionIds(input.items);
  if (questionIds.length < REMEDIAL_ITEM_MIN) return null;
  const chosen = questionIds.slice(0, REMEDIAL_ITEM_MAX);
  const setId = input.setId ?? randomUUID();
  await tx.insert(remedialSets).values({
    id: setId,
    evaluation_id: input.evaluationId,
    student_id: input.studentId,
    topic_tag: input.topicTag,
    status: 'proposed',
  });
  await tx.insert(remedialItems).values(
    chosen.map((questionId, index) => ({
      set_id: setId,
      question_id: questionId,
      order_index: index + 1,
    })),
  );
  return { setId, created: true };
}

/**
 * `OP-AI-01`: create-or-read-or-regenerate the evaluation for one submitted/expired attempt.
 * The provider is called outside the write transaction; a fallback is stored whenever quota,
 * provider or payload validation fails, while the returned `outcome` stays distinguishable.
 */
export async function evaluateAttempt(
  actor: Actor,
  input: EvaluateAttemptInput,
  deps: FeedbackDeps,
): Promise<AttemptEvaluationResult> {
  const attemptId = extractAttemptId(input);
  if (attemptId === null) throw new AppError('NOT_FOUND');

  const rawAttempt = await deps.assessment.getAttemptForFeedback(actor, { attemptId });
  const attempt = rawAttempt === null ? null : normalizeAttempt(rawAttempt);
  if (attempt === null || !isAttemptReadable(actor, attempt)) {
    throw new AppError('NOT_FOUND');
  }
  if (attempt.status !== 'submitted' && attempt.status !== 'expired') {
    throw new AppError('CONFLICT');
  }

  const regenerate = isRecord(input) && input.regenerate === true;
  if (regenerate && !isAttemptRegenerable(actor, attempt)) {
    throw new AppError('NOT_FOUND');
  }

  const [rawResult, rawItems] = await Promise.all([
    deps.assessment.getResultForAttempt(attemptId),
    deps.assessment.getItemOutcomes(attemptId),
  ]);
  const result = normalizeResult(rawResult);
  if (result === null) throw new AppError('CONFLICT');
  const items = normalizeItems(rawItems);

  const existingRow = await findExistingEvaluation(attemptId);
  if (existingRow !== null && !regenerate) {
    return { ...toStoredEvaluation(existingRow), outcome: null };
  }

  let targetRevision = 1;
  if (existingRow !== null) {
    if (existingRow.revision >= REVISION_MAX) {
      throw new AppError('RATE_LIMITED', { fields: { retry_after_seconds: '0' } });
    }
    const next = nextRevision(existingRow.revision);
    if (next === null) {
      throw new AppError('RATE_LIMITED', { fields: { retry_after_seconds: '0' } });
    }
    targetRevision = next;
  }

  const threshold = configuredMasteryThreshold();
  const weakTopics = deriveWeakTopics(items, threshold);
  const weakest = weakestTopic(items, threshold);

  let targets: TopicTargets | null = null;
  if (weakest !== null && deps.learning !== undefined) {
    try {
      targets = normalizeTargets(
        await deps.learning.resolveTopicTargets(actor, {
          classId: attempt.classId,
          topicTag: weakest,
        }),
      );
    } catch {
      targets = null;
    }
  }

  let existingSetId: string | undefined;
  if (existingRow !== null && weakest !== null) {
    const [existingSet] = await db
      .select({ id: remedialSets.id })
      .from(remedialSets)
      .where(
        and(
          eq(remedialSets.evaluation_id, existingRow.id),
          eq(remedialSets.topic_tag, weakest),
        ),
      )
      .limit(1);
    existingSetId = existingSet?.id;
  }

  let selectedIds: string[] | null = null;
  if (weakest !== null && existingSetId === undefined) {
    const rawCandidates = await deps.assessment.listTopicBankQuestions({
      classId: attempt.classId,
      topicTag: weakest,
    });
    const correctIds = items.filter((item) => item.isCorrect).map((item) => item.questionId);
    const wrongIds = items.filter((item) => !item.isCorrect).map((item) => item.questionId);
    selectedIds = selectRemedialItems(
      normalizeCandidates(rawCandidates),
      correctIds,
      wrongIds,
    );
  }
  const proposalSetId =
    existingSetId ?? (selectedIds !== null ? randomUUID() : undefined);

  const inputRecord: FeedbackEvaluationInput = {
    attemptId: attempt.attemptId,
    studentId: attempt.studentId,
    classId: attempt.classId,
    assessmentId: attempt.assessmentId,
    assessmentTitle: attempt.assessmentTitle,
    submittedAt: attempt.submittedAt,
    score: result.score,
    maxScore: result.maxScore,
    percentage: result.percentage,
    correctCount: result.correctCount,
    totalCount: result.totalCount,
    items,
    weakTopics,
    weakestTopic: weakest,
    targets,
    ...(proposalSetId !== undefined ? { remedialSetId: proposalSetId } : {}),
    ...(selectedIds !== null ? { remedialItemCount: selectedIds.length } : {}),
  };

  let outcome: FeedbackOutcome = 'provider_error';
  let generated: GeneratedFeedback | null = null;
  let fallback = false;
  let validatedPayload: FeedbackPayload | null = null;

  const quota = await deps.aiCore.checkQuota(actor, {
    studentId: attempt.studentId,
    classId: attempt.classId,
    feature: 'feedback',
  });
  if (!quota.allowed) {
    outcome = 'quota_blocked';
    fallback = true;
  } else {
    try {
      generated = await deps.aiCore.generateFeedback(actor, {
        promptKey: 'diagnostic-feedback',
        input: inputRecord,
        fallbackBuilder: buildFallbackEvaluation,
      });
    } catch {
      generated = null;
      outcome = 'provider_error';
      fallback = true;
    }

    if (generated !== null) {
      const portOutcome = generated.outcome ?? 'success';
      if (portOutcome === 'quota_blocked') {
        outcome = 'quota_blocked';
        fallback = true;
      } else if (portOutcome === 'invalid_output') {
        outcome = 'invalid_output';
        fallback = true;
      } else if (portOutcome === 'provider_error' || portOutcome === 'fallback') {
        outcome = 'provider_error';
        fallback = true;
      } else if (generated.generatedWithoutAi === true) {
        outcome = 'provider_error';
        fallback = true;
      } else {
        const allowedTargets = new Set<string>();
        if (targets !== null) {
          allowedTargets.add(targets.moduleId);
          if (targets.simulationId !== undefined) allowedTargets.add(targets.simulationId);
        }
        if (proposalSetId !== undefined) allowedTargets.add(proposalSetId);
        validatedPayload = normalizeCandidatePayload(
          generated.payload,
          inputRecord,
          items,
          weakTopics,
          weakest,
          allowedTargets,
        );
        if (validatedPayload === null) {
          outcome = 'invalid_output';
          fallback = true;
        } else {
          outcome = 'success';
          fallback = false;
        }
      }
    }
  }

  let promptKey: string | null = null;
  let promptVersion: number | null = null;
  let model: string | null = null;
  let chunkIds: string[] = [];
  if (generated !== null) {
    promptKey = stringValue(generated.promptKey);
    promptVersion =
      typeof generated.promptVersion === 'number' && Number.isInteger(generated.promptVersion)
        ? generated.promptVersion
        : null;
    model = stringValue(generated.model);
    chunkIds = Array.isArray(generated.chunkIds)
      ? generated.chunkIds.filter(
          (id): id is string => typeof id === 'string' && UUID_PATTERN.test(id),
        )
      : [];
  }

  const basePayload =
    fallback || validatedPayload === null
      ? payloadFromFallback(buildFallbackEvaluation(inputRecord))
      : validatedPayload;
  const payload: FeedbackPayload = {
    summary: basePayload.summary,
    misconception_map: basePayload.misconception_map,
    weak_topics: [...weakTopics],
    recommendations: withRemedialRecommendation(
      basePayload.recommendations,
      proposalSetId,
      weakest,
    ),
    remedial_offer: basePayload.remedial_offer,
  };
  const generatedWithoutAi = fallback || outcome !== 'success';
  const now = new Date();

  const saved = await db.transaction(async (tx) => {
    let row: typeof aiEvaluations.$inferSelect | undefined;
    if (existingRow !== null) {
      [row] = await tx
        .update(aiEvaluations)
        .set({
          summary: payload.summary,
          misconception_map: [...payload.misconception_map],
          weak_topics: [...weakTopics],
          recommendations: [...payload.recommendations],
          chunk_ids: chunkIds,
          prompt_key: promptKey,
          prompt_version: promptVersion,
          model,
          generated_without_ai: generatedWithoutAi,
          revision: targetRevision,
          updated_at: now,
        })
        .where(eq(aiEvaluations.id, existingRow.id))
        .returning();
    } else {
      [row] = await tx
        .insert(aiEvaluations)
        .values({
          attempt_id: attempt.attemptId,
          student_id: attempt.studentId,
          summary: payload.summary,
          misconception_map: [...payload.misconception_map],
          weak_topics: [...weakTopics],
          recommendations: [...payload.recommendations],
          chunk_ids: chunkIds,
          prompt_key: promptKey,
          prompt_version: promptVersion,
          model,
          generated_without_ai: generatedWithoutAi,
          revision: targetRevision,
          created_at: now,
          updated_at: now,
        })
        .returning();
    }
    if (row === undefined) throw new AppError('INTERNAL');

    if (weakest !== null && (selectedIds !== null || existingSetId !== undefined)) {
      await proposeRemedialSet(tx, {
        evaluationId: row.id,
        studentId: attempt.studentId,
        classId: attempt.classId,
        topicTag: weakest,
        items: selectedIds ?? [],
        deps,
        ...(proposalSetId !== undefined ? { setId: proposalSetId } : {}),
      });
    }

    await deps.notifications.notifyFeedbackReady(tx, {
      studentId: attempt.studentId,
      attemptId: attempt.attemptId,
    });
    return row;
  });

  return { ...toStoredEvaluation(saved), outcome };
}

/** Pure read (`RD-ASSESS-04` backing): returns `null` when no evaluation exists and never generates. */
export async function getEvaluationForAttempt(
  actor: Actor,
  input: { readonly attemptId: string },
  deps: FeedbackDeps,
): Promise<StoredEvaluation | null> {
  const attemptId = extractAttemptId(input);
  if (attemptId === null) throw new AppError('NOT_FOUND');
  const rawAttempt = await deps.assessment.getAttemptForFeedback(actor, { attemptId });
  const attempt = rawAttempt === null ? null : normalizeAttempt(rawAttempt);
  if (attempt === null || !isAttemptReadable(actor, attempt)) {
    throw new AppError('NOT_FOUND');
  }
  const row = await findExistingEvaluation(attemptId);
  return row === null ? null : toStoredEvaluation(row);
}
