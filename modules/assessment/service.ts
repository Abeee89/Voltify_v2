import 'server-only';
import { and, asc, desc, eq, inArray, isNull, lte, sql } from 'drizzle-orm';
import { db, type Db } from '@/platform/db/client';
import {
  assessmentAttempts,
  assessmentResults,
  assessments,
  classEnrollments,
  classes,
  questionIndicators,
  questionOptions,
  questions,
  retakeApprovals,
  studentAnswers,
} from '@/platform/db/schema';
import { AppError, isAppError } from '@/platform/errors/app-error';
import { requireRole, type Actor } from '@/modules/identity';
import {
  assessmentFields,
  parseBankFilter,
  parseCloseAssessment,
  parseDeleteQuestion,
  parseGetItemDistribution,
  parseGrantRetake,
  parsePublishAssessment,
  parseReviewAttempt,
  parseReuseQuestion,
  parseSaveMeta,
  parseSaveOptions,
  parseSaveQuestion,
  parseStartAttempt,
  parseSubmitAttempt,
  parseVoidAttempt,
  publicationProblems,
} from './schema';
import {
  canTransition,
  computeExpiresAt,
  isClosed,
  isWithinWindow,
  keysRevealed,
  type AssessmentClosure,
  type AttemptStateSnapshot,
  type AttemptStatus,
} from './policy';
import {
  scoreStoredAttempt,
  writeAttemptResult,
  type AssessmentTransaction,
  type AttemptResultView,
  type AttemptScore,
} from './scoring';
import {
  projectAttemptItems,
  projectReview,
  projectStoredResult,
  projectTeacherResults,
  type AttemptItemView,
  type AttemptReviewProjection,
  type ProjectionRow,
  type TeacherResultsProjection,
} from './projection';
import { buildQuestionClone, filterQuestionBank, type QuestionBankItem } from './bank';
import {
  aggregateItemDistribution,
  type ItemDistribution,
} from './distribution';

export type { QuestionBankItem } from './bank';
export type {
  DistributionBucket,
  DistributionItemView,
  DistributionOptionView,
  ItemDistribution,
} from './distribution';

export type {
  AttemptItemView,
  AttemptOptionView,
  AttemptReviewProjection,
  ProjectionRow,
  ReviewItemView,
  ReviewOptionView,
  StoredResultRow,
  TeacherResultItemView,
  TeacherResultOptionView,
  TeacherResultsProjection,
} from './projection';


/*
 * Assessment authoring, publication and attempt operations (`FR-ASSESS-001`..`FR-ASSESS-006`,
 * `FR-ASSESS-009`, `API-SPEC.md` §7, OP-ASSESS-01..10).
 *
 * The rules this file implements:
 * - the guard runs first (`requireRole(headers, 'teacher' | 'student')`);
 * - ownership is `assessments.class_id = classes.id AND classes.teacher_id = $actor AND
 *   classes.archived_at IS NULL` for authoring and teacher attempt operations, and a live
 *   `class_enrollments` row for a student start (`AUTH-RBAC.md` §5,
 *   `DATABASE_CONSTRAINTS.md` §7);
 * - a non-draft assessment refuses item writes with `CONFLICT`; `saveOptions` replaces all four
 *   options in one transaction, and `deleteQuestion` renumbers nothing (`order_index` carries the
 *   order);
 * - the assessment type is immutable once any attempt exists (`FR-ASSESS-003`);
 * - constraints are translated by name: duplicate order/label/correct option and retained answers
 *   never leak a driver error;
 * - attempt timing is pure (`policy.ts`) and server-clocked (`R-501`); a retake exists only after
 *   an approval and consumes it in the starting transaction (S-10); submission reads stored rows
 *   under `FOR UPDATE` and writes its result once (`assessment_results_attempt_key`).
 *
 * `audit_logs` does not exist in this repository (F-126), so `deleteQuestion`,
 * `publishAssessment`, `closeAssessment`, `voidAttempt` and `grantRetake` record the gap instead
 * of fabricating an audit row; the same precedent as `modules/learning/service.ts`.
 *
 * The notification writer is M10's `notifyAssessmentPublished(tx, { assessmentId, classId })`.
 * M10 owns the `notifications` table and has not been built yet, so `publishAssessment` takes an
 * injected dependency. The default throws rather than silently publishing without notifications.
 *
 * `submitAttempt` calls the deterministic scorer from `scoring.ts` over its stored answer rows
 * and writes the single result row through `writeAttemptResult`.
 */

const DRAFT_ONLY_MESSAGE = 'Asesmen yang bukan draf tidak dapat diubah.';
const IMMUTABLE_TYPE_MESSAGE =
  'Jenis asesmen tidak dapat diubah setelah ada peserta yang mencoba.';
const DUPLICATE_ORDER_MESSAGE = 'Urutan soal sudah dipakai di asesmen ini.';
const RETAINED_ANSWER_MESSAGE = 'Soal atau pilihan ini sudah dipakai pada percobaan siswa.';

interface PostgresError {
  readonly code?: string;
  readonly constraint?: string;
}

function postgresError(error: unknown): PostgresError | undefined {
  if (isAppError(error)) return undefined;
  let current: unknown = error;
  for (let depth = 0; depth < 5; depth += 1) {
    if (typeof current !== 'object' || current === null) return undefined;
    const candidate = current as { code?: unknown; constraint?: unknown; cause?: unknown };
    if (typeof candidate.code === 'string') {
      return {
        code: candidate.code,
        constraint: typeof candidate.constraint === 'string' ? candidate.constraint : undefined,
      };
    }
    current = candidate.cause;
  }
  return undefined;
}

function isUniqueViolation(error: unknown, constraint: string): boolean {
  const failure = postgresError(error);
  return failure?.code === '23505' && failure.constraint === constraint;
}

function isForeignKeyViolation(error: unknown, constraint: string): boolean {
  const failure = postgresError(error);
  return failure?.code === '23503' && failure.constraint === constraint;
}

export interface OkResult {
  readonly ok: true;
}

export interface AssessmentIdResult {
  readonly assessment_id: string;
}

export interface QuestionIdResult {
  readonly question_id: string;
}

export type { AssessmentTransaction, AttemptResultView, AttemptScore } from './scoring';

export interface AssessmentPublishedNotification {
  readonly assessmentId: string;
  readonly classId: string;
}

export type NotifyAssessmentPublished = (
  tx: AssessmentTransaction,
  input: AssessmentPublishedNotification,
) => Promise<number>;

export interface PublishAssessmentDeps {
  readonly notifyAssessmentPublished: NotifyAssessmentPublished;
}

export interface PublishAssessmentResult {
  readonly assessment_id: string;
  readonly published_at: Date;
  readonly notified: number;
}

const CLOSE_TIME_PAST_MESSAGE = 'Waktu tutup asesmen harus di masa depan.';
const NOT_PUBLISHED_CLOSE_MESSAGE = 'Asesmen yang belum terbit tidak dapat ditutup.';
const ALREADY_PUBLISHED_CONFLICT_MESSAGE = 'Asesmen sudah ditutup atau diarsipkan.';

const unavailableNotifier: NotifyAssessmentPublished = async () => {
  throw new AppError('INTERNAL', {
    cause: new Error('M10 notifyAssessmentPublished is not wired yet'),
  });
};

const defaultPublishDeps: PublishAssessmentDeps = {
  notifyAssessmentPublished: unavailableNotifier,
};

function validationError(errors: Parameters<typeof assessmentFields>[0]): AppError {
  return new AppError('VALIDATION_FAILED', { fields: assessmentFields(errors) });
}

function translateAssessmentWrite(error: unknown): never {
  if (isForeignKeyViolation(error, 'assessments_module_id_fkey')) {
    throw new AppError('VALIDATION_FAILED', {
      fields: { module_id: 'Modul tidak ditemukan.' },
    });
  }
  if (isForeignKeyViolation(error, 'assessments_class_id_fkey')) {
    throw new AppError('FORBIDDEN');
  }
  throw error;
}

function translateQuestionWrite(error: unknown): never {
  if (isUniqueViolation(error, 'questions_order_key')) {
    throw new AppError('CONFLICT', { fields: { order_index: DUPLICATE_ORDER_MESSAGE } });
  }
  if (isUniqueViolation(error, 'question_indicators_key')) {
    throw new AppError('VALIDATION_FAILED', {
      fields: { indicators: 'Kode indikator tidak boleh berulang pada soal yang sama.' },
    });
  }
  throw error;
}

function translateOptionWrite(error: unknown): never {
  if (
    isUniqueViolation(error, 'question_options_label_key') ||
    isUniqueViolation(error, 'question_options_one_correct')
  ) {
    throw new AppError('VALIDATION_FAILED', {
      fields: { options: 'Pilihan jawaban melanggar aturan label atau kunci jawaban.' },
    });
  }
  if (isForeignKeyViolation(error, 'student_answers_selected_option_id_fkey')) {
    throw new AppError('CONFLICT', { fields: { options: RETAINED_ANSWER_MESSAGE } });
  }
  throw error;
}

/**
 * OP-ASSESS-01: create or update assessment metadata. Ownership of the target class is required
 * (`FORBIDDEN`), and the type cannot change once any attempt exists (`FR-ASSESS-003`).
 */
export async function saveMeta(headers: Headers, input: unknown): Promise<AssessmentIdResult> {
  const actor = await requireRole(headers, 'teacher');
  const parsed = parseSaveMeta(input);
  if (!parsed.ok) throw validationError(parsed.errors);
  const data = parsed.value;

  try {
    return await db.transaction(async (tx) => {
      const [targetClass] = await tx
        .select({ id: classes.id })
        .from(classes)
        .where(
          and(
            eq(classes.id, data.class_id),
            eq(classes.teacher_id, actor.userId),
            isNull(classes.archived_at),
          ),
        )
        .limit(1);
      if (!targetClass) throw new AppError('FORBIDDEN');

      const values = {
        class_id: data.class_id,
        module_id: data.module_id ?? null,
        type: data.type,
        title: data.title,
        instructions:
          data.instructions !== undefined && data.instructions !== null && data.instructions.length > 0
            ? data.instructions
            : null,
        opens_at: data.opens_at,
        closes_at: data.closes_at,
        time_limit_seconds: data.time_limit_seconds ?? null,
      };

      if (data.assessment_id === undefined) {
        const [created] = await tx
          .insert(assessments)
          .values({ ...values, status: 'draft', created_by: actor.userId })
          .returning({ id: assessments.id });
        if (created === undefined) throw new AppError('INTERNAL');
        return { assessment_id: created.id };
      }

      const [owned] = await tx
        .select({ id: assessments.id, type: assessments.type })
        .from(assessments)
        .innerJoin(classes, eq(assessments.class_id, classes.id))
        .where(
          and(
            eq(assessments.id, data.assessment_id),
            eq(classes.teacher_id, actor.userId),
            isNull(classes.archived_at),
          ),
        )
        .for('update')
        .limit(1);
      if (owned === undefined) throw new AppError('NOT_FOUND');

      if (owned.type !== data.type) {
        const [attempt] = await tx
          .select({ id: assessmentAttempts.id })
          .from(assessmentAttempts)
          .where(eq(assessmentAttempts.assessment_id, owned.id))
          .limit(1);
        if (attempt !== undefined) {
          throw new AppError('CONFLICT', { fields: { type: IMMUTABLE_TYPE_MESSAGE } });
        }
      }

      await tx
        .update(assessments)
        .set({ ...values, updated_at: new Date() })
        .where(eq(assessments.id, owned.id));
      return { assessment_id: owned.id };
    });
  } catch (error) {
    translateAssessmentWrite(error);
  }
}

/**
 * OP-ASSESS-02: create or update one question and replace its indicator set. The owning
 * assessment row is locked so a concurrent publication cannot slip between the draft check and
 * the write.
 */
export async function saveQuestion(headers: Headers, input: unknown): Promise<QuestionIdResult> {
  const actor = await requireRole(headers, 'teacher');
  const parsed = parseSaveQuestion(input);
  if (!parsed.ok) throw validationError(parsed.errors);
  const data = parsed.value;

  try {
    return await db.transaction(async (tx) => {
      const [owned] = await tx
        .select({ id: assessments.id, status: assessments.status })
        .from(assessments)
        .innerJoin(classes, eq(assessments.class_id, classes.id))
        .where(
          and(
            eq(assessments.id, data.assessment_id),
            eq(classes.teacher_id, actor.userId),
            isNull(classes.archived_at),
          ),
        )
        .for('update')
        .limit(1);
      if (owned === undefined) throw new AppError('NOT_FOUND');
      if (owned.status !== 'draft') {
        throw new AppError('CONFLICT', { fields: { assessment_id: DRAFT_ONLY_MESSAGE } });
      }

      const values = {
        topic_tag: data.topic_tag,
        cognitive_level: data.cognitive_level,
        stem_markdown: data.stem_markdown,
        points: data.points.toFixed(2),
        order_index: data.order_index,
      };

      let questionId: string;
      if (data.question_id === undefined) {
        const [created] = await tx
          .insert(questions)
          .values({ ...values, assessment_id: owned.id })
          .returning({ id: questions.id });
        if (created === undefined) throw new AppError('INTERNAL');
        questionId = created.id;
      } else {
        const [existing] = await tx
          .select({ id: questions.id })
          .from(questions)
          .where(and(eq(questions.id, data.question_id), eq(questions.assessment_id, owned.id)))
          .limit(1);
        if (existing === undefined) throw new AppError('NOT_FOUND');
        await tx.update(questions).set(values).where(eq(questions.id, existing.id));
        await tx.delete(questionIndicators).where(eq(questionIndicators.question_id, existing.id));
        questionId = existing.id;
      }

      await tx.insert(questionIndicators).values(
        data.indicators.map((indicator) => ({
          question_id: questionId,
          indicator_code: indicator.indicator_code,
          indicator_text: indicator.indicator_text,
        })),
      );
      return { question_id: questionId };
    });
  } catch (error) {
    translateQuestionWrite(error);
  }
}

/**
 * OP-ASSESS-03: replace all four options of a draft question in one transaction. The schema has
 * already enforced labels A–D, exactly one correct option and the 10–200 character diagnosis on
 * every wrong option; the database constraints repeat the same rule.
 */
export async function saveOptions(headers: Headers, input: unknown): Promise<OkResult> {
  const actor = await requireRole(headers, 'teacher');
  const parsed = parseSaveOptions(input);
  if (!parsed.ok) throw validationError(parsed.errors);
  const data = parsed.value;

  try {
    return await db.transaction(async (tx) => {
      const [row] = await tx
        .select({ question_id: questions.id, status: assessments.status })
        .from(questions)
        .innerJoin(assessments, eq(questions.assessment_id, assessments.id))
        .innerJoin(classes, eq(assessments.class_id, classes.id))
        .where(
          and(
            eq(questions.id, data.question_id),
            eq(classes.teacher_id, actor.userId),
            isNull(classes.archived_at),
          ),
        )
        .for('update')
        .limit(1);
      if (row === undefined) throw new AppError('NOT_FOUND');
      if (row.status !== 'draft') {
        throw new AppError('CONFLICT', { fields: { question_id: DRAFT_ONLY_MESSAGE } });
      }

      await tx.delete(questionOptions).where(eq(questionOptions.question_id, row.question_id));
      await tx.insert(questionOptions).values(
        data.options.map((option) => ({
          question_id: row.question_id,
          label: option.label,
          text_markdown: option.text_markdown,
          is_correct: option.is_correct,
          distractor_diagnosis: option.is_correct
            ? null
            : (option.distractor_diagnosis ?? '').trim(),
        })),
      );
      return { ok: true } as const;
    });
  } catch (error) {
    translateOptionWrite(error);
  }
}

/**
 * OP-ASSESS-04: delete a question from a draft assessment. The order index is not renumbered;
 * `order_index` carries the order and gaps are permitted. The audit row waits on F-126.
 */
export async function deleteQuestion(headers: Headers, input: unknown): Promise<OkResult> {
  const actor = await requireRole(headers, 'teacher');
  const parsed = parseDeleteQuestion(input);
  if (!parsed.ok) throw validationError(parsed.errors);
  const { question_id } = parsed.value;

  try {
    return await db.transaction(async (tx) => {
      const [row] = await tx
        .select({ question_id: questions.id, status: assessments.status })
        .from(questions)
        .innerJoin(assessments, eq(questions.assessment_id, assessments.id))
        .innerJoin(classes, eq(assessments.class_id, classes.id))
        .where(
          and(
            eq(questions.id, question_id),
            eq(classes.teacher_id, actor.userId),
            isNull(classes.archived_at),
          ),
        )
        .for('update')
        .limit(1);
      if (row === undefined) throw new AppError('NOT_FOUND');
      if (row.status !== 'draft') {
        throw new AppError('CONFLICT', { fields: { question_id: DRAFT_ONLY_MESSAGE } });
      }

      await tx.delete(questions).where(eq(questions.id, row.question_id));
      return { ok: true } as const;
    });
  } catch (error) {
    if (
      isForeignKeyViolation(error, 'student_answers_question_id_fkey') ||
      isForeignKeyViolation(error, 'student_answers_selected_option_id_fkey')
    ) {
      throw new AppError('CONFLICT', { fields: { question_id: RETAINED_ANSWER_MESSAGE } });
    }
    throw error;
  }
}

/**
 * OP-ASSESS-05: publish a draft assessment to its class. S-07 runs inside the transaction and
 * names every failing question. The M10 notification writer is called in the same transaction,
 * so a throwing implementation rolls the status change back. A repeat call returns the stored
 * `published_at` with `notified = 0` and does not notify again. The audit row waits on F-126.
 */
export async function publishAssessment(
  headers: Headers,
  input: unknown,
  deps: PublishAssessmentDeps = defaultPublishDeps,
): Promise<PublishAssessmentResult> {
  const actor = await requireRole(headers, 'teacher');
  const parsed = parsePublishAssessment(input);
  if (!parsed.ok) throw validationError(parsed.errors);
  const { assessment_id } = parsed.value;

  return db.transaction(async (tx) => {
    const [owned] = await tx
      .select({
        id: assessments.id,
        class_id: assessments.class_id,
        status: assessments.status,
        published_at: assessments.published_at,
        closes_at: assessments.closes_at,
      })
      .from(assessments)
      .innerJoin(classes, eq(assessments.class_id, classes.id))
      .where(
        and(
          eq(assessments.id, assessment_id),
          eq(classes.teacher_id, actor.userId),
          isNull(classes.archived_at),
        ),
      )
      .for('update')
      .limit(1);
    if (owned === undefined) throw new AppError('NOT_FOUND');

    if (owned.status === 'published' && owned.published_at !== null) {
      return {
        assessment_id: owned.id,
        published_at: owned.published_at,
        notified: 0,
      };
    }
    if (owned.status !== 'draft') {
      throw new AppError('CONFLICT', {
        fields: { assessment_id: ALREADY_PUBLISHED_CONFLICT_MESSAGE },
      });
    }

    const now = new Date();
    if (owned.closes_at.getTime() <= now.getTime()) {
      throw new AppError('VALIDATION_FAILED', {
        fields: { closes_at: CLOSE_TIME_PAST_MESSAGE },
      });
    }

    const items = await tx
      .select({
        question_id: questions.id,
        option_count: sql<number>`count(${questionOptions.id})::int`,
        correct_count: sql<number>`(count(${questionOptions.id}) FILTER (WHERE ${questionOptions.is_correct}))::int`,
      })
      .from(questions)
      .leftJoin(questionOptions, eq(questionOptions.question_id, questions.id))
      .where(eq(questions.assessment_id, owned.id))
      .groupBy(questions.id, questions.order_index)
      .orderBy(asc(questions.order_index));

    const problems = publicationProblems(items);
    if (problems.length > 0) {
      const fields: Record<string, string> = {};
      for (const problem of problems) fields[problem.field] = problem.message;
      throw new AppError('VALIDATION_FAILED', { fields });
    }

    const notified = await deps.notifyAssessmentPublished(tx, {
      assessmentId: owned.id,
      classId: owned.class_id,
    });
    if (!Number.isInteger(notified) || notified < 0) throw new AppError('INTERNAL');

    await tx
      .update(assessments)
      .set({ status: 'published', published_at: now, updated_at: now })
      .where(eq(assessments.id, owned.id));
    return { assessment_id: owned.id, published_at: now, notified };
  });
}

/**
 * OP-ASSESS-06: close a published assessment. In-progress attempts keep their own `expires_at`
 * (no write to `assessment_attempts` happens here). A draft cannot be closed; closing an already
 * closed or archived assessment is a no-op. The audit row waits on F-126.
 */
export async function closeAssessment(headers: Headers, input: unknown): Promise<OkResult> {
  const actor = await requireRole(headers, 'teacher');
  const parsed = parseCloseAssessment(input);
  if (!parsed.ok) throw validationError(parsed.errors);
  const { assessment_id } = parsed.value;

  return db.transaction(async (tx) => {
    const [owned] = await tx
      .select({ id: assessments.id, status: assessments.status })
      .from(assessments)
      .innerJoin(classes, eq(assessments.class_id, classes.id))
      .where(
        and(
          eq(assessments.id, assessment_id),
          eq(classes.teacher_id, actor.userId),
          isNull(classes.archived_at),
        ),
      )
      .for('update')
      .limit(1);
    if (owned === undefined) throw new AppError('NOT_FOUND');

    if (owned.status === 'closed' || owned.status === 'archived') {
      return { ok: true } as const;
    }
    if (owned.status !== 'published') {
      throw new AppError('CONFLICT', {
        fields: { assessment_id: NOT_PUBLISHED_CLOSE_MESSAGE },
      });
    }

    await tx
      .update(assessments)
      .set({ status: 'closed', updated_at: new Date() })
      .where(eq(assessments.id, owned.id));
    return { ok: true } as const;
  });
}

// --- OP-ASSESS-07..10: attempt lifecycle -------------------------------------

export interface SavedAnswerView {
  readonly question_id: string;
  readonly selected_option_id: string | null;
}

export interface StartAttemptResult {
  readonly attempt_id: string;
  readonly assessment_id: string;
  readonly expires_at: Date;
  readonly items: readonly AttemptItemView[];
  readonly saved_answers: readonly SavedAnswerView[];
  readonly outcome: 'started' | 'existing';
}

export interface AttemptStateResult {
  readonly attempt_id: string;
  readonly assessment_id: string;
  readonly status: AttemptStatus;
  readonly expires_at: Date;
}


export interface SubmitAttemptResult {
  readonly result: AttemptResultView;
}

export interface GrantRetakeResult {
  readonly approval_id: string;
}

/**
 * The submission transaction injects the stored-row scorer. The default reads the stored rows and
 * returns the pure `AttemptScore`; `writeAttemptResult` then writes the one result row.
 */
export type ScoreAttempt = (
  tx: AssessmentTransaction,
  input: { readonly attemptId: string },
) => Promise<AttemptScore>;

export interface SubmitAttemptDeps {
  readonly scoreAttempt: ScoreAttempt;
}

const defaultScorer: ScoreAttempt = (tx, input) => scoreStoredAttempt(tx, input.attemptId);

export const defaultSubmitDeps: SubmitAttemptDeps = {
  scoreAttempt: defaultScorer,
};

const IDEMPOTENCY_CONFLICT_MESSAGE =
  'Percobaan ini sudah dikumpulkan dengan kunci idempotensi yang berbeda.';
const VOIDED_ATTEMPT_MESSAGE = 'Percobaan yang dibatalkan tidak dapat dikumpulkan.';
const RETAKE_NOT_ALLOWED_MESSAGE =
  'Siswa sudah menyelesaikan percobaan ini dan belum memiliki izin mengulang.';
const RETAKE_PENDING_MESSAGE = 'Izin mengulang untuk siswa ini masih menunggu dipakai.';

/** A different idempotency key on an already stored submission carries the stored result. */
export class SubmitAttemptConflictError extends AppError {
  readonly result: AttemptResultView;

  constructor(result: AttemptResultView) {
    super('CONFLICT', { fields: { idempotency_key: IDEMPOTENCY_CONFLICT_MESSAGE } });
    this.name = 'SubmitAttemptConflictError';
    this.result = result;
  }
}

async function loadAttemptPayload(
  tx: AssessmentTransaction,
  attempt: { readonly id: string; readonly assessment_id: string },
): Promise<{
  readonly items: readonly AttemptItemView[];
  readonly saved_answers: readonly SavedAnswerView[];
}> {
  const rows = await tx
    .select({
      question_id: questions.id,
      order_index: questions.order_index,
      stem_markdown: questions.stem_markdown,
      points: questions.points,
      option_id: questionOptions.id,
      label: questionOptions.label,
      text_markdown: questionOptions.text_markdown,
    })
    .from(questions)
    .innerJoin(questionOptions, eq(questionOptions.question_id, questions.id))
    .where(eq(questions.assessment_id, attempt.assessment_id))
    .orderBy(asc(questions.order_index), asc(questionOptions.label));
  const items = projectAttemptItems(rows);

  const saved = await tx
    .select({
      question_id: studentAnswers.question_id,
      selected_option_id: studentAnswers.selected_option_id,
    })
    .from(studentAnswers)
    .innerJoin(questions, eq(questions.id, studentAnswers.question_id))
    .where(eq(studentAnswers.attempt_id, attempt.id))
    .orderBy(asc(questions.order_index));

  return { items, saved_answers: saved };
}

async function loadStoredResult(
  tx: AssessmentTransaction,
  attemptId: string,
): Promise<AttemptResultView | null> {
  const [row] = await tx
    .select({
      score: assessmentResults.score,
      max_score: assessmentResults.max_score,
      percentage: assessmentResults.percentage,
      correct_count: assessmentResults.correct_count,
      total_count: assessmentResults.total_count,
      algorithm_version: assessmentResults.algorithm_version,
      computed_at: assessmentResults.computed_at,
    })
    .from(assessmentResults)
    .where(eq(assessmentResults.attempt_id, attemptId))
    .limit(1);
  return row === undefined ? null : projectStoredResult(row);
}

interface QuestionContext {
  readonly questionIds: readonly string[];
  readonly optionIdsByQuestion: ReadonlyMap<string, ReadonlySet<string>>;
  readonly correctByQuestion: ReadonlyMap<string, string>;
}

async function loadQuestionContext(
  tx: AssessmentTransaction,
  assessmentId: string,
): Promise<QuestionContext> {
  const rows = await tx
    .select({
      question_id: questions.id,
      option_id: questionOptions.id,
      is_correct: questionOptions.is_correct,
    })
    .from(questions)
    .leftJoin(questionOptions, eq(questionOptions.question_id, questions.id))
    .where(eq(questions.assessment_id, assessmentId))
    .orderBy(asc(questions.order_index), asc(questionOptions.label));

  const questionIds: string[] = [];
  const optionIdsByQuestion = new Map<string, Set<string>>();
  const correctByQuestion = new Map<string, string>();
  for (const row of rows) {
    let optionIds = optionIdsByQuestion.get(row.question_id);
    if (optionIds === undefined) {
      questionIds.push(row.question_id);
      optionIds = new Set<string>();
      optionIdsByQuestion.set(row.question_id, optionIds);
    }
    if (row.option_id !== null) {
      optionIds.add(row.option_id);
      if (row.is_correct === true) correctByQuestion.set(row.question_id, row.option_id);
    }
  }
  return { questionIds, optionIdsByQuestion, correctByQuestion };
}

async function writeAnswerRows(
  tx: AssessmentTransaction,
  attemptId: string,
  now: Date,
  answers: readonly {
    readonly question_id: string;
    readonly selected_option_id?: string | null;
  }[],
  context: QuestionContext,
): Promise<void> {
  const selectedByQuestion = new Map(
    answers.map((answer) => [answer.question_id, answer.selected_option_id ?? null] as const),
  );
  const rows = context.questionIds.map((questionId) => {
    const selected = selectedByQuestion.get(questionId) ?? null;
    return {
      attempt_id: attemptId,
      question_id: questionId,
      selected_option_id: selected,
      is_correct:
        selected === null ? null : context.correctByQuestion.get(questionId) === selected,
      answered_at: selected === null ? null : now,
    };
  });
  if (rows.length > 0) await tx.insert(studentAnswers).values(rows);
}

async function countAnswers(tx: AssessmentTransaction, attemptId: string): Promise<number> {
  const [row] = await tx
    .select({ count: sql<number>`count(*)::int` })
    .from(studentAnswers)
    .where(eq(studentAnswers.attempt_id, attemptId));
  return row?.count ?? 0;
}


/**
 * OP-ASSESS-08: start or resume the caller's attempt. The assessment is resolved through the
 * caller's live enrollment, so a foreign class is `NOT_FOUND` rather than `FORBIDDEN`
 * (`AUTH-RBAC.md` §5). Expired attempts of this assessment are swept before the open-attempt
 * check; the server clock is the only time source (`R-501`). A retake is inserted only when a
 * pending approval exists, and that approval is consumed in the same transaction (S-10).
 */
export async function startAttempt(
  headers: Headers,
  input: unknown,
): Promise<StartAttemptResult> {
  const actor = await requireRole(headers, 'student');
  const parsed = parseStartAttempt(input);
  if (!parsed.ok) throw validationError(parsed.errors);
  const { assessment_id } = parsed.value;

  return db.transaction(async (tx) => {
    const now = new Date();
    const [assessment] = await tx
      .select({
        id: assessments.id,
        class_id: assessments.class_id,
        opens_at: assessments.opens_at,
        closes_at: assessments.closes_at,
        time_limit_seconds: assessments.time_limit_seconds,
      })
      .from(assessments)
      .innerJoin(classes, eq(assessments.class_id, classes.id))
      .innerJoin(
        classEnrollments,
        and(
          eq(classEnrollments.class_id, assessments.class_id),
          eq(classEnrollments.student_id, actor.userId),
          isNull(classEnrollments.removed_at),
        ),
      )
      .where(
        and(
          eq(assessments.id, assessment_id),
          eq(assessments.status, 'published'),
          isNull(classes.archived_at),
        ),
      )
      .limit(1);
    if (assessment === undefined) throw new AppError('NOT_FOUND');
    if (!isWithinWindow(assessment, now)) throw new AppError('ASSESSMENT_CLOSED');

    await tx
      .update(assessmentAttempts)
      .set({ status: 'expired' })
      .where(
        and(
          eq(assessmentAttempts.assessment_id, assessment.id),
          eq(assessmentAttempts.student_id, actor.userId),
          eq(assessmentAttempts.status, 'in_progress'),
          lte(assessmentAttempts.expires_at, now),
        ),
      );

    const [open] = await tx
      .select({
        id: assessmentAttempts.id,
        assessment_id: assessmentAttempts.assessment_id,
        expires_at: assessmentAttempts.expires_at,
      })
      .from(assessmentAttempts)
      .where(
        and(
          eq(assessmentAttempts.assessment_id, assessment.id),
          eq(assessmentAttempts.student_id, actor.userId),
          eq(assessmentAttempts.status, 'in_progress'),
        ),
      )
      .for('update')
      .limit(1);
    if (open !== undefined) {
      const payload = await loadAttemptPayload(tx, open);
      return {
        attempt_id: open.id,
        assessment_id: open.assessment_id,
        expires_at: open.expires_at,
        ...payload,
        outcome: 'existing' as const,
      };
    }

    const [last] = await tx
      .select({ attempt_number: assessmentAttempts.attempt_number })
      .from(assessmentAttempts)
      .where(
        and(
          eq(assessmentAttempts.assessment_id, assessment.id),
          eq(assessmentAttempts.student_id, actor.userId),
        ),
      )
      .orderBy(desc(assessmentAttempts.attempt_number))
      .limit(1);

    const [approval] = await tx
      .select({ id: retakeApprovals.id })
      .from(retakeApprovals)
      .where(
        and(
          eq(retakeApprovals.assessment_id, assessment.id),
          eq(retakeApprovals.student_id, actor.userId),
          isNull(retakeApprovals.used_by_attempt_id),
        ),
      )
      .for('update')
      .limit(1);
    if (last !== undefined && approval === undefined) {
      throw new AppError('CONFLICT', {
        fields: { assessment_id: RETAKE_NOT_ALLOWED_MESSAGE },
      });
    }

    const [created] = await tx
      .insert(assessmentAttempts)
      .values({
        assessment_id: assessment.id,
        class_id: assessment.class_id,
        student_id: actor.userId,
        attempt_number: (last?.attempt_number ?? 0) + 1,
        status: 'in_progress',
        started_at: now,
        expires_at: computeExpiresAt(now, assessment, now),
      })
      .onConflictDoNothing()
      .returning({
        id: assessmentAttempts.id,
        assessment_id: assessmentAttempts.assessment_id,
        expires_at: assessmentAttempts.expires_at,
      });
    if (created === undefined) {
      const [raced] = await tx
        .select({
          id: assessmentAttempts.id,
          assessment_id: assessmentAttempts.assessment_id,
          expires_at: assessmentAttempts.expires_at,
        })
        .from(assessmentAttempts)
        .where(
          and(
            eq(assessmentAttempts.assessment_id, assessment.id),
            eq(assessmentAttempts.student_id, actor.userId),
            eq(assessmentAttempts.status, 'in_progress'),
          ),
        )
        .for('update')
        .limit(1);
      if (raced === undefined) throw new AppError('CONFLICT');
      const payload = await loadAttemptPayload(tx, raced);
      return {
        attempt_id: raced.id,
        assessment_id: raced.assessment_id,
        expires_at: raced.expires_at,
        ...payload,
        outcome: 'existing' as const,
      };
    }

    if (approval !== undefined) {
      await tx
        .update(retakeApprovals)
        .set({ used_by_attempt_id: created.id })
        .where(eq(retakeApprovals.id, approval.id));
    }

    const payload = await loadAttemptPayload(tx, created);
    return {
      attempt_id: created.id,
      assessment_id: created.assessment_id,
      expires_at: created.expires_at,
      ...payload,
      outcome: 'started' as const,
    };
  });
}

/**
 * The single state source M07's tutor guardrail consumes. It is actor-based because the caller
 * already holds a guarded actor; the latest attempt is the one the attempt page shows. An attempt
 * whose expiry passed but whose sweep has not run yet is reported as `expired`, never open.
 */
export async function getAttemptState(
  actor: Actor,
  input: { readonly assessmentId: string },
): Promise<AttemptStateResult | null> {
  if (actor.role !== 'student') throw new AppError('FORBIDDEN');
  const parsed = parseStartAttempt({ assessment_id: input.assessmentId });
  if (!parsed.ok) throw new AppError('NOT_FOUND');

  const [latest] = await db
    .select({
      attempt_id: assessmentAttempts.id,
      assessment_id: assessmentAttempts.assessment_id,
      status: assessmentAttempts.status,
      expires_at: assessmentAttempts.expires_at,
    })
    .from(assessmentAttempts)
    .where(
      and(
        eq(assessmentAttempts.assessment_id, parsed.value.assessment_id),
        eq(assessmentAttempts.student_id, actor.userId),
      ),
    )
    .orderBy(desc(assessmentAttempts.started_at), desc(assessmentAttempts.attempt_number))
    .limit(1);
  if (latest === undefined) return null;

  const now = new Date();
  const status: AttemptStatus =
    latest.status === 'in_progress' && latest.expires_at.getTime() <= now.getTime()
      ? 'expired'
      : latest.status;
  return { ...latest, status };
}

async function loadReviewRows(
  executor: Db,
  attemptId: string,
  assessmentId: string,
  reveal: boolean,
): Promise<ProjectionRow[]> {
  const safeColumns = {
    question_id: questions.id,
    order_index: questions.order_index,
    stem_markdown: questions.stem_markdown,
    points: questions.points,
    option_id: questionOptions.id,
    label: questionOptions.label,
    text_markdown: questionOptions.text_markdown,
    selected_option_id: studentAnswers.selected_option_id,
  } as const;
  const answerJoin = and(
    eq(studentAnswers.attempt_id, attemptId),
    eq(studentAnswers.question_id, questions.id),
  );
  if (!reveal) {
    return executor
      .select(safeColumns)
      .from(questions)
      .innerJoin(questionOptions, eq(questionOptions.question_id, questions.id))
      .leftJoin(studentAnswers, answerJoin)
      .where(eq(questions.assessment_id, assessmentId))
      .orderBy(asc(questions.order_index), asc(questionOptions.label));
  }
  return executor
    .select({
      ...safeColumns,
      is_correct: questionOptions.is_correct,
      distractor_diagnosis: questionOptions.distractor_diagnosis,
    })
    .from(questions)
    .innerJoin(questionOptions, eq(questionOptions.question_id, questions.id))
    .leftJoin(studentAnswers, answerJoin)
    .where(eq(questions.assessment_id, assessmentId))
    .orderBy(asc(questions.order_index), asc(questionOptions.label));
}

async function loadStoredResultForReview(
  executor: Db,
  attemptId: string,
): Promise<AttemptResultView | null> {
  const [row] = await executor
    .select({
      score: assessmentResults.score,
      max_score: assessmentResults.max_score,
      percentage: assessmentResults.percentage,
      correct_count: assessmentResults.correct_count,
      total_count: assessmentResults.total_count,
      algorithm_version: assessmentResults.algorithm_version,
      computed_at: assessmentResults.computed_at,
    })
    .from(assessmentResults)
    .where(eq(assessmentResults.attempt_id, attemptId))
    .limit(1);
  return row === undefined ? null : projectStoredResult(row);
}

export interface StudentReviewAttemptResult extends AttemptReviewProjection {
  readonly attempt_id: string;
  readonly assessment_id: string;
  readonly status: AttemptStatus;
  readonly result: AttemptResultView | null;
}

export interface TeacherReviewAttemptResult extends TeacherResultsProjection {
  readonly attempt_id: string;
  readonly assessment_id: string;
  readonly status: AttemptStatus;
  readonly result: AttemptResultView | null;
}

export type ReviewAttemptResult = StudentReviewAttemptResult | TeacherReviewAttemptResult;

/**
 * C05-05: read one attempt for review (`RD-ASSESS-02`/`RD-ASSESS-03`).
 *
 * - a student reaches only their own attempt (`assessment_attempts.student_id = $actor`);
 * - a teacher reaches only an attempt of a class they own and that is not archived;
 * - the key columns are selected only after `keysRevealed` (closed assessment and the student's
 *   own attempt not `in_progress`) or, for the teacher, after `isClosed`;
 * - the stored result is returned verbatim, never recomputed here.
 */
export async function reviewAttempt(
  actor: Actor,
  input: { readonly attemptId: string },
): Promise<ReviewAttemptResult> {
  if (actor.role !== 'student' && actor.role !== 'teacher') throw new AppError('FORBIDDEN');
  const parsed = parseReviewAttempt({ attempt_id: input.attemptId });
  if (!parsed.ok) throw new AppError('NOT_FOUND');
  const attemptId = parsed.value.attempt_id;

  const [record] = await db
    .select({
      attempt_id: assessmentAttempts.id,
      assessment_id: assessments.id,
      attempt_status: assessmentAttempts.status,
      assessment_status: assessments.status,
      closes_at: assessments.closes_at,
    })
    .from(assessmentAttempts)
    .innerJoin(assessments, eq(assessments.id, assessmentAttempts.assessment_id))
    .innerJoin(classes, eq(classes.id, assessmentAttempts.class_id))
    .where(
      actor.role === 'student'
        ? and(
            eq(assessmentAttempts.id, attemptId),
            eq(assessmentAttempts.student_id, actor.userId),
          )
        : and(
            eq(assessmentAttempts.id, attemptId),
            eq(classes.teacher_id, actor.userId),
            isNull(classes.archived_at),
          ),
    )
    .limit(1);
  if (record === undefined) throw new AppError('NOT_FOUND');

  const assessment: AssessmentClosure = {
    status: record.assessment_status,
    closes_at: record.closes_at,
  };
  const attempt: AttemptStateSnapshot = { status: record.attempt_status };
  const now = new Date();
  const result = await loadStoredResultForReview(db, record.attempt_id);

  if (actor.role === 'student') {
    const reveal = keysRevealed(assessment, attempt, now);
    const rows = await loadReviewRows(db, record.attempt_id, record.assessment_id, reveal);
    return {
      attempt_id: record.attempt_id,
      assessment_id: record.assessment_id,
      status: record.attempt_status,
      result,
      ...projectReview(rows, assessment, attempt, now),
    };
  }

  const reveal = isClosed(assessment, now);
  const rows = await loadReviewRows(db, record.attempt_id, record.assessment_id, reveal);
  return {
    attempt_id: record.attempt_id,
    assessment_id: record.assessment_id,
    status: record.attempt_status,
    result,
    ...projectTeacherResults(rows, assessment, now),
  };
}

/**
 * OP-ASSESS-09: submit one attempt. The attempt row is locked for the whole transaction
 * (`DATA-FLOW.md` §5). A stored result is returned for the same idempotency key and refused with a
 * carried result for a different one. Expiry is decided by the server clock only; an attempt that
 * expired before any answer row was saved becomes `expired` and answers `ASSESSMENT_CLOSED`.
 *
 * The transaction writes answer rows, sets the key, calls the injected C05-04 scorer over those
 * stored rows, inserts the one result row (`assessment_results_attempt_key`), and only then moves
 * the attempt to `submitted`.
 */
export async function submitAttempt(
  headers: Headers,
  input: unknown,
  deps: SubmitAttemptDeps = defaultSubmitDeps,
): Promise<SubmitAttemptResult> {
  const actor = await requireRole(headers, 'student');
  const parsed = parseSubmitAttempt(input);
  if (!parsed.ok) throw validationError(parsed.errors);
  const { attempt_id, idempotency_key } = parsed.value;

  const outcome = await db.transaction(async (tx) => {
    const now = new Date();
    const [attempt] = await tx
      .select({
        id: assessmentAttempts.id,
        assessment_id: assessmentAttempts.assessment_id,
        status: assessmentAttempts.status,
        expires_at: assessmentAttempts.expires_at,
        submit_idempotency_key: assessmentAttempts.submit_idempotency_key,
      })
      .from(assessmentAttempts)
      .where(
        and(
          eq(assessmentAttempts.id, attempt_id),
          eq(assessmentAttempts.student_id, actor.userId),
        ),
      )
      .for('update')
      .limit(1);
    if (attempt === undefined) throw new AppError('NOT_FOUND');

    if (attempt.status === 'voided') {
      throw new AppError('CONFLICT', { fields: { attempt_id: VOIDED_ATTEMPT_MESSAGE } });
    }

    const stored = await loadStoredResult(tx, attempt.id);
    if (stored !== null) {
      if (attempt.submit_idempotency_key === idempotency_key) {
        return { result: stored } as const;
      }
      throw new SubmitAttemptConflictError(stored);
    }
    if (attempt.status === 'submitted') throw new AppError('INTERNAL');

    const expired = attempt.expires_at.getTime() <= now.getTime();
    if (attempt.status === 'expired' || expired) {
      if ((await countAnswers(tx, attempt.id)) === 0) {
        if (attempt.status === 'in_progress') {
          await tx
            .update(assessmentAttempts)
            .set({ status: 'expired' })
            .where(eq(assessmentAttempts.id, attempt.id));
        }
        return { closed: true } as const;
      }

      const scored = await deps.scoreAttempt(tx, { attemptId: attempt.id });
      const result = await writeAttemptResult(tx, attempt.id, scored);
      await tx
        .update(assessmentAttempts)
        .set({ status: 'expired', submit_idempotency_key: idempotency_key })
        .where(eq(assessmentAttempts.id, attempt.id));
      return { result } as const;
    }

    const context = await loadQuestionContext(tx, attempt.assessment_id);
    const contextual = parseSubmitAttempt(input, {
      optionIdsByQuestion: context.optionIdsByQuestion,
    });
    if (!contextual.ok) throw validationError(contextual.errors);

    await writeAnswerRows(tx, attempt.id, now, contextual.value.answers, context);
    const scored = await deps.scoreAttempt(tx, { attemptId: attempt.id });
    const result = await writeAttemptResult(tx, attempt.id, scored);
    await tx
      .update(assessmentAttempts)
      .set({
        status: 'submitted',
        submitted_at: now,
        submit_idempotency_key: idempotency_key,
      })
      .where(eq(assessmentAttempts.id, attempt.id));
    return { result } as const;
  });

  if ('closed' in outcome) throw new AppError('ASSESSMENT_CLOSED');
  return { result: outcome.result };
}

const VOID_NOT_ALLOWED_MESSAGE = 'Percobaan dengan status ini tidak dapat dibatalkan.';

/**
 * OP-ASSESS-10: void an attempt of the caller's class. The result row is retained and only the
 * status becomes `voided`, so review and statistics can exclude it without losing evidence. The
 * audit row `assessment.void` waits on `audit_logs` (F-126), the same gap C05-02 records.
 */
export async function voidAttempt(headers: Headers, input: unknown): Promise<OkResult> {
  const actor = await requireRole(headers, 'teacher');
  const parsed = parseVoidAttempt(input);
  if (!parsed.ok) throw validationError(parsed.errors);
  const { attempt_id } = parsed.value;

  return db.transaction(async (tx) => {
    const [owned] = await tx
      .select({ id: assessmentAttempts.id, status: assessmentAttempts.status })
      .from(assessmentAttempts)
      .innerJoin(classes, eq(classes.id, assessmentAttempts.class_id))
      .where(
        and(
          eq(assessmentAttempts.id, attempt_id),
          eq(classes.teacher_id, actor.userId),
          isNull(classes.archived_at),
        ),
      )
      .for('update')
      .limit(1);
    if (owned === undefined) throw new AppError('NOT_FOUND');
    if (owned.status === 'voided') return { ok: true } as const;
    if (!canTransition(owned.status, 'voided')) {
      throw new AppError('CONFLICT', { fields: { attempt_id: VOID_NOT_ALLOWED_MESSAGE } });
    }

    await tx
      .update(assessmentAttempts)
      .set({ status: 'voided' })
      .where(eq(assessmentAttempts.id, owned.id));
    return { ok: true } as const;
  });
}

/**
 * OP-ASSESS-07: grant one retake approval. The student must be live-enrolled in the assessment's
 * class and must already have an attempt; a pending approval is refused by
 * `retake_approvals_pending_key`. `startAttempt` consumes the row and computes the next attempt
 * number, so a grant by itself never opens an attempt (S-10). The audit row `retake.grant` waits on
 * F-126.
 */
export async function grantRetake(
  headers: Headers,
  input: unknown,
): Promise<GrantRetakeResult> {
  const actor = await requireRole(headers, 'teacher');
  const parsed = parseGrantRetake(input);
  if (!parsed.ok) throw validationError(parsed.errors);
  const { assessment_id, student_id } = parsed.value;

  return db.transaction(async (tx) => {
    const [owned] = await tx
      .select({ id: assessments.id, class_id: assessments.class_id })
      .from(assessments)
      .innerJoin(classes, eq(classes.id, assessments.class_id))
      .where(
        and(
          eq(assessments.id, assessment_id),
          eq(classes.teacher_id, actor.userId),
          isNull(classes.archived_at),
        ),
      )
      .for('update')
      .limit(1);
    if (owned === undefined) throw new AppError('NOT_FOUND');

    const [enrollment] = await tx
      .select({ id: classEnrollments.id })
      .from(classEnrollments)
      .where(
        and(
          eq(classEnrollments.class_id, owned.class_id),
          eq(classEnrollments.student_id, student_id),
          isNull(classEnrollments.removed_at),
        ),
      )
      .limit(1);
    if (enrollment === undefined) throw new AppError('NOT_FOUND');

    const [attempt] = await tx
      .select({ id: assessmentAttempts.id })
      .from(assessmentAttempts)
      .where(
        and(
          eq(assessmentAttempts.assessment_id, owned.id),
          eq(assessmentAttempts.student_id, student_id),
        ),
      )
      .limit(1);
    if (attempt === undefined) throw new AppError('NOT_FOUND');

    const [pending] = await tx
      .select({ id: retakeApprovals.id })
      .from(retakeApprovals)
      .where(
        and(
          eq(retakeApprovals.assessment_id, owned.id),
          eq(retakeApprovals.student_id, student_id),
          isNull(retakeApprovals.used_by_attempt_id),
        ),
      )
      .for('update')
      .limit(1);
    if (pending !== undefined) {
      throw new AppError('CONFLICT', { fields: { student_id: RETAKE_PENDING_MESSAGE } });
    }

    try {
      const [created] = await tx
        .insert(retakeApprovals)
        .values({
          assessment_id: owned.id,
          student_id,
          granted_by: actor.userId,
        })
        .returning({ id: retakeApprovals.id });
      if (created === undefined) throw new AppError('INTERNAL');
      return { approval_id: created.id };
    } catch (error) {
      if (isUniqueViolation(error, 'retake_approvals_pending_key')) {
        throw new AppError('CONFLICT', { fields: { student_id: RETAKE_PENDING_MESSAGE } });
      }
      throw error;
    }
  });
}

// --- C05-06: question bank, reuse and distribution ---------------------------

export interface QuestionBankResult {
  readonly items: readonly QuestionBankItem[];
}

export interface ItemDistributionResult extends ItemDistribution {
  readonly assessment_id: string;
}

export interface ReuseQuestionInput {
  readonly sourceQuestionId: string;
  readonly targetAssessmentId: string;
}

export interface ItemDistributionInput {
  readonly assessmentId: string;
}

/**
 * T05-008 / FR-ASSESS-008: list the calling teacher's own questions, optionally narrowed by one
 * topic tag and one cognitive level. The two equality predicates match `questions_topic_idx`;
 * archived classes are outside the teacher's ownership scope.
 */
export async function listQuestionBank(
  actor: Actor,
  filter: unknown = {},
): Promise<QuestionBankResult> {
  if (actor.role !== 'teacher') throw new AppError('FORBIDDEN');
  const parsed = parseBankFilter(filter);
  if (!parsed.ok) throw validationError(parsed.errors);
  const data = parsed.value;

  const rows = await db
    .select({
      id: questions.id,
      assessment_id: questions.assessment_id,
      class_id: assessments.class_id,
      topic_tag: questions.topic_tag,
      cognitive_level: questions.cognitive_level,
      stem_markdown: questions.stem_markdown,
      points: questions.points,
      order_index: questions.order_index,
    })
    .from(questions)
    .innerJoin(assessments, eq(questions.assessment_id, assessments.id))
    .innerJoin(classes, eq(assessments.class_id, classes.id))
    .where(
      and(
        eq(classes.teacher_id, actor.userId),
        isNull(classes.archived_at),
        data.topic_tag === undefined ? undefined : eq(questions.topic_tag, data.topic_tag),
        data.cognitive_level === undefined
          ? undefined
          : eq(questions.cognitive_level, data.cognitive_level),
      ),
    )
    .orderBy(
      asc(questions.topic_tag),
      asc(questions.cognitive_level),
      asc(questions.order_index),
      asc(questions.id),
    );
  return { items: filterQuestionBank(rows, data) };
}

/**
 * T05-008 / FR-ASSESS-008: copy one owned source question into a draft assessment of the same
 * teacher. The source row is never shared: the clone receives new question, indicator and option
 * ids, and its `order_index` is appended after the target assessment's current maximum.
 */
export async function reuseQuestion(
  actor: Actor,
  input: ReuseQuestionInput,
): Promise<QuestionIdResult> {
  if (actor.role !== 'teacher') throw new AppError('FORBIDDEN');
  const raw = (input ?? {}) as Partial<ReuseQuestionInput>;
  const parsed = parseReuseQuestion({
    source_question_id: raw.sourceQuestionId,
    target_assessment_id: raw.targetAssessmentId,
  });
  if (!parsed.ok) throw validationError(parsed.errors);
  const { source_question_id, target_assessment_id } = parsed.value;

  try {
    return await db.transaction(async (tx) => {
      const [target] = await tx
        .select({ id: assessments.id, status: assessments.status })
        .from(assessments)
        .innerJoin(classes, eq(assessments.class_id, classes.id))
        .where(
          and(
            eq(assessments.id, target_assessment_id),
            eq(classes.teacher_id, actor.userId),
            isNull(classes.archived_at),
          ),
        )
        .for('update')
        .limit(1);
      if (target === undefined) throw new AppError('NOT_FOUND');
      if (target.status !== 'draft') {
        throw new AppError('CONFLICT', {
          fields: { target_assessment_id: DRAFT_ONLY_MESSAGE },
        });
      }

      const [source] = await tx
        .select({
          id: questions.id,
          topic_tag: questions.topic_tag,
          cognitive_level: questions.cognitive_level,
          stem_markdown: questions.stem_markdown,
          points: questions.points,
        })
        .from(questions)
        .innerJoin(assessments, eq(questions.assessment_id, assessments.id))
        .innerJoin(classes, eq(assessments.class_id, classes.id))
        .where(
          and(
            eq(questions.id, source_question_id),
            eq(classes.teacher_id, actor.userId),
            isNull(classes.archived_at),
          ),
        )
        .limit(1);
      if (source === undefined) throw new AppError('NOT_FOUND');

      const indicators = await tx
        .select({
          indicator_code: questionIndicators.indicator_code,
          indicator_text: questionIndicators.indicator_text,
        })
        .from(questionIndicators)
        .where(eq(questionIndicators.question_id, source.id))
        .orderBy(asc(questionIndicators.indicator_code));
      const options = await tx
        .select({
          label: questionOptions.label,
          text_markdown: questionOptions.text_markdown,
          is_correct: questionOptions.is_correct,
          distractor_diagnosis: questionOptions.distractor_diagnosis,
        })
        .from(questionOptions)
        .where(eq(questionOptions.question_id, source.id))
        .orderBy(asc(questionOptions.label));

      const [orderRow] = await tx
        .select({ max: sql<number>`coalesce(max(${questions.order_index}), 0)::int` })
        .from(questions)
        .where(eq(questions.assessment_id, target.id));
      const orderIndex = Number(orderRow?.max ?? 0) + 1;

      const clone = buildQuestionClone(source, indicators, options);
      const [created] = await tx
        .insert(questions)
        .values({
          assessment_id: target.id,
          topic_tag: clone.topic_tag,
          cognitive_level: clone.cognitive_level,
          stem_markdown: clone.stem_markdown,
          points: clone.points,
          order_index: orderIndex,
        })
        .returning({ id: questions.id });
      if (created === undefined) throw new AppError('INTERNAL');

      if (clone.indicators.length > 0) {
        await tx.insert(questionIndicators).values(
          clone.indicators.map((indicator) => ({
            question_id: created.id,
            indicator_code: indicator.indicator_code,
            indicator_text: indicator.indicator_text,
          })),
        );
      }
      if (clone.options.length > 0) {
        await tx.insert(questionOptions).values(
          clone.options.map((option) => ({
            question_id: created.id,
            label: option.label,
            text_markdown: option.text_markdown,
            is_correct: option.is_correct,
            distractor_diagnosis: option.distractor_diagnosis,
          })),
        );
      }
      return { question_id: created.id };
    });
  } catch (error) {
    translateQuestionWrite(error);
  }
}

/**
 * T05-009 / FR-ASSESS-010: per-item option counts and shares over the assessment's submitted
 * (not voided) attempts, plus an explicit unanswered bucket. In-progress, expired and voided
 * attempts never enter the denominator. No answer key is included, so the result is safe to
 * compute before closure; the teacher result projection remains the key-gated surface.
 */
export async function getItemDistribution(
  actor: Actor,
  input: ItemDistributionInput,
): Promise<ItemDistributionResult> {
  if (actor.role !== 'teacher') throw new AppError('FORBIDDEN');
  const raw = (input ?? {}) as Partial<ItemDistributionInput>;
  const parsed = parseGetItemDistribution({ assessment_id: raw.assessmentId });
  if (!parsed.ok) throw new AppError('NOT_FOUND');
  const assessmentId = parsed.value.assessment_id;

  const [owned] = await db
    .select({ id: assessments.id, class_id: assessments.class_id })
    .from(assessments)
    .innerJoin(classes, eq(assessments.class_id, classes.id))
    .where(
      and(
        eq(assessments.id, assessmentId),
        eq(classes.teacher_id, actor.userId),
        isNull(classes.archived_at),
      ),
    )
    .limit(1);
  if (owned === undefined) throw new AppError('NOT_FOUND');

  const itemRows = await db
    .select({
      question_id: questions.id,
      order_index: questions.order_index,
      stem_markdown: questions.stem_markdown,
      option_id: questionOptions.id,
      label: questionOptions.label,
      text_markdown: questionOptions.text_markdown,
    })
    .from(questions)
    .leftJoin(questionOptions, eq(questionOptions.question_id, questions.id))
    .where(eq(questions.assessment_id, owned.id))
    .orderBy(asc(questions.order_index), asc(questionOptions.label));

  const attemptRows = await db
    .select({
      attempt_id: assessmentAttempts.id,
      status: assessmentAttempts.status,
    })
    .from(assessmentAttempts)
    .where(
      and(
        eq(assessmentAttempts.class_id, owned.class_id),
        eq(assessmentAttempts.assessment_id, owned.id),
      ),
    );

  const submittedIds = attemptRows
    .filter((attempt) => attempt.status === 'submitted')
    .map((attempt) => attempt.attempt_id);
  const answerRows =
    submittedIds.length === 0
      ? []
      : await db
          .select({
            attempt_id: studentAnswers.attempt_id,
            question_id: studentAnswers.question_id,
            selected_option_id: studentAnswers.selected_option_id,
          })
          .from(studentAnswers)
          .where(inArray(studentAnswers.attempt_id, submittedIds));

  const aggregate = aggregateItemDistribution(itemRows, attemptRows, answerRows);
  return {
    assessment_id: owned.id,
    submitted_attempts: aggregate.submitted_attempts,
    items: aggregate.items,
  };
}
