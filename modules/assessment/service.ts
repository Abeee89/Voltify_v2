import 'server-only';
import { and, asc, eq, isNull, sql } from 'drizzle-orm';
import { db, type Db } from '@/platform/db/client';
import {
  assessmentAttempts,
  assessments,
  classes,
  questionIndicators,
  questionOptions,
  questions,
} from '@/platform/db/schema';
import { AppError, isAppError } from '@/platform/errors/app-error';
import { requireRole } from '@/modules/identity';
import {
  assessmentFields,
  parseCloseAssessment,
  parseDeleteQuestion,
  parsePublishAssessment,
  parseSaveMeta,
  parseSaveOptions,
  parseSaveQuestion,
  publicationProblems,
} from './schema';

/*
 * Assessment authoring and publication operations (`FR-ASSESS-001`..`FR-ASSESS-004`,
 * `API-SPEC.md` §7, OP-ASSESS-01..06).
 *
 * The rules this file implements:
 * - the guard runs first (`requireRole(headers, 'teacher')`);
 * - ownership is `assessments.class_id = classes.id AND classes.teacher_id = $actor AND
 *   classes.archived_at IS NULL` (`AUTH-RBAC.md` §5, `DATABASE-CONSTRAINTS.md` §7);
 * - a non-draft assessment refuses item writes with `CONFLICT`; `saveOptions` replaces all four
 *   options in one transaction, and `deleteQuestion` renumbers nothing (`order_index` carries the
 *   order);
 * - the assessment type is immutable once any attempt exists (`FR-ASSESS-003`);
 * - constraints are translated by name: duplicate order/label/correct option and retained answers
 *   never leak a driver error.
 *
 * `audit_logs` does not exist in this repository (F-126), so `deleteQuestion`,
 * `publishAssessment` and `closeAssessment` record the gap instead of fabricating an audit row;
 * the same precedent as `modules/learning/service.ts`.
 *
 * The notification writer is M10's `notifyAssessmentPublished(tx, { assessmentId, classId })`.
 * M10 owns the `notifications` table and has not been built yet, so `publishAssessment` takes an
 * injected dependency. The default throws rather than silently publishing without notifications.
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

export type AssessmentTransaction = Parameters<Parameters<Db['transaction']>[0]>[0];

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
