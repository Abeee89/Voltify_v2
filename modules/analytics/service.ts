import 'server-only';
import { and, asc, eq } from 'drizzle-orm';
import { db } from '@/platform/db/client';
import { learningEvents, studentProgress } from '@/platform/db/schema';
import { AppError } from '@/platform/errors/app-error';
import { requireRole, type Actor } from '@/modules/identity';
import { getModuleSequence } from '@/modules/learning';
import { buildEventRow, resolveEventClassId } from './events';
import {
  computeWeakTopics,
  type WeakTopicRow,
} from './policy';
import type {
  AnalyticsDeps,
  AttemptFactsQuery,
  AttemptStatusName,
  EnrollmentRef,
} from './ports';
import { applyEventProjection } from './progress';
import { computeClassHeatmap, type ClassHeatmapResult } from './heatmap';
import {
  analyticsFields,
  completeModuleSchema,
  getClassHeatmapSchema,
  getWeakTopicsSchema,
  parseRecordEvent,
  planModuleCompletion,
  type GetWeakTopicsInput,
  type ProgressStatus,
} from './schema';

/*
 * The analytics projection of M02 (`DATA-DICTIONARY.md` §8, `OP-ANALYTICS-01`, T02-005).
 *
 * M02 writes one event type: `module_complete`, fired when the reader reaches the last section of
 * a published module. The write is idempotent by construction:
 * - the existing row is locked with `FOR UPDATE`, so a second call either waits and then sees
 *   `completed`, or finds no row;
 * - the no-row race is decided by `student_progress_key`: one insert wins, the other is a
 *   conflict-do-nothing and reads the winner's timestamp;
 * - only the call whose write landed inserts the `module_complete` event, so a second completion
 *   can neither move `completed_at` nor add a second event.
 *
 * The projection's read side is only "my progress". It is not a teacher or administrator surface;
 * those arrive with M08, which will own the class aggregates and the retention purge.
 */

/** The sentence a stale completion answers when the reader is not on the last section. */
const NOT_LAST_SECTION_MESSAGE = 'Modul diselesaikan dari bagian terakhir, bukan dari bagian ini.';

export interface ModuleProgress {
  readonly module_id: string;
  readonly status: ProgressStatus;
  readonly reading_seconds: number;
  readonly first_opened_at: Date | null;
  readonly completed_at: Date | null;
}

export interface CompleteModuleResult {
  readonly module_id: string;
  /** ISO-8601, so the server action envelope stays serialisable. */
  readonly completed_at: string;
  /** True only when this call landed the transition; false when the module was already complete. */
  readonly first: boolean;
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * The progress rows of the calling student, newest module order first only by identifier so the
 * dashboard can map them without a second sort. A student with no progress gets an empty list.
 */
export async function listModuleProgress(
  headers: Headers,
): Promise<{ readonly items: readonly ModuleProgress[] }> {
  const actor = await requireRole(headers, 'student');
  const rows = await db
    .select({
      module_id: studentProgress.module_id,
      status: studentProgress.status,
      reading_seconds: studentProgress.reading_seconds,
      first_opened_at: studentProgress.first_opened_at,
      completed_at: studentProgress.completed_at,
    })
    .from(studentProgress)
    .where(eq(studentProgress.student_id, actor.userId))
    .orderBy(asc(studentProgress.module_id));
  return { items: rows };
}

/** One module's progress for the calling student, or `null` before the first completion. */
export async function getModuleProgress(
  headers: Headers,
  moduleId: string,
): Promise<ModuleProgress | null> {
  const actor = await requireRole(headers, 'student');
  if (!UUID_PATTERN.test(moduleId)) return null;
  const [row] = await db
    .select({
      module_id: studentProgress.module_id,
      status: studentProgress.status,
      reading_seconds: studentProgress.reading_seconds,
      first_opened_at: studentProgress.first_opened_at,
      completed_at: studentProgress.completed_at,
    })
    .from(studentProgress)
    .where(
      and(
        eq(studentProgress.student_id, actor.userId),
        eq(studentProgress.module_id, moduleId),
      ),
    )
    .limit(1);
  return row ?? null;
}

/**
 * `FR-LEARN-005`: mark one module complete from its last section. The service re-reads the section
 * sequence, so a forged or stale section identifier cannot complete a module early, and the module
 * and section pair must belong together.
 */
export async function completeModule(
  headers: Headers,
  input: unknown,
): Promise<CompleteModuleResult> {
  const actor = await requireRole(headers, 'student');
  const parsed = completeModuleSchema.safeParse(input);
  if (!parsed.success) {
    throw new AppError('VALIDATION_FAILED', { fields: analyticsFields(parsed.error) });
  }
  const { module_id, section_id } = parsed.data;

  const sequence = await getModuleSequence(headers, section_id);
  if (sequence.module_id !== module_id || sequence.position === 0) {
    throw new AppError('NOT_FOUND');
  }
  if (sequence.next !== null) {
    throw new AppError('CONFLICT', { fields: { section_id: NOT_LAST_SECTION_MESSAGE } });
  }

  const now = new Date();
  const outcome = await db.transaction(async (tx) => {
    const [existing] = await tx
      .select({
        id: studentProgress.id,
        status: studentProgress.status,
        first_opened_at: studentProgress.first_opened_at,
        completed_at: studentProgress.completed_at,
      })
      .from(studentProgress)
      .where(
        and(
          eq(studentProgress.student_id, actor.userId),
          eq(studentProgress.module_id, module_id),
        ),
      )
      .for('update')
      .limit(1);

    if (existing?.status === 'completed') {
      return { first: false, completed_at: existing.completed_at ?? now };
    }

    const plan = planModuleCompletion(existing ?? null, now);

    if (existing !== undefined) {
      await tx
        .update(studentProgress)
        .set(plan.values)
        .where(eq(studentProgress.id, existing.id));
    } else {
      const [inserted] = await tx
        .insert(studentProgress)
        .values({
          student_id: actor.userId,
          module_id,
          ...plan.values,
        })
        .onConflictDoNothing({
          target: [studentProgress.student_id, studentProgress.module_id],
        })
        .returning({
          id: studentProgress.id,
          completed_at: studentProgress.completed_at,
        });
      if (inserted === undefined) {
        // Another request inserted the row between the lock and this insert. Its write owns the
        // completion and the event; this call only reports the timestamp it wrote.
        const [winner] = await tx
          .select({ completed_at: studentProgress.completed_at })
          .from(studentProgress)
          .where(
            and(
              eq(studentProgress.student_id, actor.userId),
              eq(studentProgress.module_id, module_id),
            ),
          )
          .limit(1);
        return { first: false, completed_at: winner?.completed_at ?? now };
      }
    }

    if (plan.first) {
      await tx.insert(learningEvents).values({
        student_id: actor.userId,
        module_id,
        event_type: 'module_complete',
        payload: { section_id },
      });
    }
    return { first: plan.first, completed_at: plan.values.completed_at };
  });

  return {
    module_id,
    completed_at: outcome.completed_at.toISOString(),
    first: outcome.first,
  };
}

// ---------------------------------------------------------------------------------------------
// C08-01: event ingestion, progress view and weak topics (M08 T08-001, T08-002)
// ---------------------------------------------------------------------------------------------

/** Decision 7.7 / `API-SPEC.md` §12: event ingestion is 60 per minute per student. */
export const EVENT_INGESTION_LIMIT = 60;
export const EVENT_INGESTION_WINDOW_SECONDS = 60;

function requireStudent(actor: Actor): void {
  if (actor.role !== 'student') throw new AppError('FORBIDDEN');
}

export interface RecordEventResult {
  readonly ok: true;
}

/**
 * `OP-ANALYTICS-01` (`FR-ANALYTICS-003`, decision 9): validate → rate-limit seam → resolve the
 * single live class → insert the event and project it in one transaction. A refusal at any step
 * writes neither the `learning_events` row nor the `student_progress` change.
 */
export async function recordEvent(
  actor: Actor,
  input: unknown,
  deps: AnalyticsDeps,
): Promise<RecordEventResult> {
  requireStudent(actor);
  const parsed = parseRecordEvent(input);
  if (!parsed.ok) {
    throw new AppError('VALIDATION_FAILED', { fields: parsed.fields });
  }
  const event = parsed.value;

  const verdict = await deps.rateLimit.consume(actor, {
    bucket: 'event_ingestion',
    limit: EVENT_INGESTION_LIMIT,
    windowSeconds: EVENT_INGESTION_WINDOW_SECONDS,
  });
  if (!verdict.allowed) {
    throw new AppError('RATE_LIMITED', {
      fields: { retry_after_seconds: String(verdict.retryAfterSeconds) },
    });
  }

  const classId = await resolveEventClassId(actor, event.module_id, deps);
  const now = (deps.now ?? (() => new Date()))();
  const row = buildEventRow(actor.userId, event, classId, now);

  await db.transaction(async (tx) => {
    await tx.insert(learningEvents).values(row);
    if (event.module_id !== undefined) {
      await applyEventProjection(tx, {
        studentId: actor.userId,
        moduleId: event.module_id,
        eventType: event.event_type,
        durationSeconds: event.duration_seconds ?? null,
        now,
      });
    }
  });

  return { ok: true };
}

/** One module row of the decision-11 progress view. */
export interface StudentProgressModule {
  readonly moduleId: string;
  readonly title: string;
  readonly classId: string;
  readonly className: string;
  readonly status: ProgressStatus;
  readonly readingSeconds: number;
  readonly firstOpenedAt: string | null;
  readonly completedAt: string | null;
  readonly simulationInteractions: number;
  readonly tutorQuestions: number;
}

/** One attempt row of the decision-11 progress view. */
export interface StudentProgressAttempt {
  readonly attemptId: string;
  readonly assessmentId: string;
  readonly assessmentTitle: string;
  readonly assessmentType: string;
  readonly attemptNumber: number;
  readonly status: AttemptStatusName;
  readonly submittedAt: string | null;
  readonly score: number;
  readonly maxScore: number;
  readonly percentage: number;
}

export interface StudentProgressTotals {
  readonly modulesCompleted: number;
  readonly readingSeconds: number;
  readonly simulationInteractions: number;
  readonly attemptsSubmitted: number;
  readonly averagePercentage: number;
}

export interface StudentProgressResult {
  readonly modules: readonly StudentProgressModule[];
  readonly attempts: readonly StudentProgressAttempt[];
  readonly totals: StudentProgressTotals;
}

/**
 * `FR-ANALYTICS-001` (decision 11): the calling student's own progress. Every source call is
 * actor-scoped, and a fact row of another student returned by a hostile port fake is filtered
 * defensively before it can appear in the response. `averagePercentage` averages submitted
 * attempts only.
 */
export async function getStudentProgress(
  actor: Actor,
  _input: Record<string, never>,
  deps: AnalyticsDeps,
): Promise<StudentProgressResult> {
  requireStudent(actor);

  const enrollments: readonly EnrollmentRef[] = await deps.classes.getEnrollments(actor);
  const progressRows = await db
    .select({
      module_id: studentProgress.module_id,
      status: studentProgress.status,
      reading_seconds: studentProgress.reading_seconds,
      first_opened_at: studentProgress.first_opened_at,
      completed_at: studentProgress.completed_at,
    })
    .from(studentProgress)
    .where(eq(studentProgress.student_id, actor.userId));
  const progressByModule = new Map(progressRows.map((row) => [row.module_id, row]));

  const simulationRows = await db
    .select({ module_id: learningEvents.module_id })
    .from(learningEvents)
    .where(
      and(
        eq(learningEvents.student_id, actor.userId),
        eq(learningEvents.event_type, 'simulation_interaction'),
      ),
    );
  const simulationByModule = new Map<string, number>();
  for (const row of simulationRows) {
    if (row.module_id === null) continue;
    simulationByModule.set(
      row.module_id,
      (simulationByModule.get(row.module_id) ?? 0) + 1,
    );
  }

  const modules: StudentProgressModule[] = [];
  const attempts: StudentProgressAttempt[] = [];
  const seenModules = new Set<string>();

  for (const enrollment of enrollments) {
    const classModules = await deps.learning.listModulesForStudent(actor, enrollment.classId);
    const consultations = await deps.aiTutor.getConsultationCounts(actor, {
      studentId: actor.userId,
      classId: enrollment.classId,
    });
    const questionsByModule = new Map<string, number>();
    for (const entry of consultations) {
      if (entry.moduleId === null) continue;
      questionsByModule.set(
        entry.moduleId,
        (questionsByModule.get(entry.moduleId) ?? 0) + entry.questions,
      );
    }

    const orderedModules = [...classModules].sort(
      (left, right) =>
        left.orderIndex - right.orderIndex || left.moduleId.localeCompare(right.moduleId),
    );
    for (const moduleFact of orderedModules) {
      if (seenModules.has(moduleFact.moduleId)) continue;
      seenModules.add(moduleFact.moduleId);
      const progress = progressByModule.get(moduleFact.moduleId);
      modules.push({
        moduleId: moduleFact.moduleId,
        title: moduleFact.title,
        classId: enrollment.classId,
        className: enrollment.className,
        status: progress?.status ?? 'not_started',
        readingSeconds: progress?.reading_seconds ?? 0,
        firstOpenedAt: progress?.first_opened_at ? progress.first_opened_at.toISOString() : null,
        completedAt: progress?.completed_at ? progress.completed_at.toISOString() : null,
        simulationInteractions: simulationByModule.get(moduleFact.moduleId) ?? 0,
        tutorQuestions: questionsByModule.get(moduleFact.moduleId) ?? 0,
      });
    }

    const facts = await deps.assessment.getClassAttemptFacts(actor, {
      classId: enrollment.classId,
      studentId: actor.userId,
      statuses: ['submitted', 'expired'],
    });
    for (const fact of facts.attempts) {
      if (fact.studentId !== actor.userId) continue;
      if (fact.status !== 'submitted' && fact.status !== 'expired') continue;
      attempts.push({
        attemptId: fact.attemptId,
        assessmentId: fact.assessmentId,
        assessmentTitle: fact.assessmentTitle,
        assessmentType: fact.assessmentType,
        attemptNumber: fact.attemptNumber,
        status: fact.status,
        submittedAt: fact.submittedAt ? fact.submittedAt.toISOString() : null,
        score: fact.score,
        maxScore: fact.maxScore,
        percentage: fact.percentage,
      });
    }
  }

  attempts.sort((left, right) => {
    const leftDate = left.submittedAt ?? '';
    const rightDate = right.submittedAt ?? '';
    if (leftDate !== rightDate) return leftDate < rightDate ? 1 : -1;
    return left.attemptId.localeCompare(right.attemptId);
  });

  const submittedAttempts = attempts.filter((attempt) => attempt.status === 'submitted');
  const averagePercentage =
    submittedAttempts.length === 0
      ? 0
      : Math.round(
          (submittedAttempts.reduce((sum, attempt) => sum + attempt.percentage, 0) /
            submittedAttempts.length) *
            100,
        ) / 100;

  return {
    modules,
    attempts,
    totals: {
      modulesCompleted: modules.filter((entry) => entry.status === 'completed').length,
      readingSeconds: modules.reduce((sum, entry) => sum + entry.readingSeconds, 0),
      simulationInteractions: modules.reduce(
        (sum, entry) => sum + entry.simulationInteractions,
        0,
      ),
      attemptsSubmitted: submittedAttempts.length,
      averagePercentage,
    },
  };
}

/** Decision 15 output row; matches M07's `ProgressPort` weak-topic shape. */
export type WeakTopic = WeakTopicRow;

/**
 * M07 decision 15's obligation (decision 15): the class-scoped weak topics of one student.
 * Authorized for the student themselves or the owning teacher of `classId`; an admin is
 * refused. `ClassesPort.getClassScope` answers the teacher ownership check with the uniform
 * `FORBIDDEN` for an unknown or foreign class.
 */
export async function getWeakTopics(
  actor: Actor,
  input: GetWeakTopicsInput,
  deps: AnalyticsDeps,
): Promise<readonly WeakTopic[]> {
  if (actor.role === 'admin') throw new AppError('FORBIDDEN');
  const parsed = getWeakTopicsSchema.safeParse(input);
  if (!parsed.success) {
    throw new AppError('VALIDATION_FAILED', { fields: analyticsFields(parsed.error) });
  }
  const { studentId, classId } = parsed.data;

  if (actor.role === 'student') {
    if (actor.userId !== studentId) throw new AppError('FORBIDDEN');
  } else {
    await deps.classes.getClassScope(actor, classId);
  }

  const facts = await deps.assessment.getClassAttemptFacts(actor, {
    classId,
    studentId,
    statuses: ['submitted', 'expired'],
  });
  return computeWeakTopics(facts.attempts, studentId);
}

/** Decision 12 result; the pure `heatmap.ts` owns the cell, row and drill-down shape. */
export type { ClassHeatmapResult } from './heatmap';

/**
 * `RD-AI-01` / `FR-ANALYTICS-002` (decision 12): the teacher's or admin's misconception heatmap
 * for one class. The class scope comes from `ClassesPort.getClassScope` (uniform `FORBIDDEN`
 * for an unknown or foreign class); the attempt facts are requested with the frozen scope
 * (`submitted`/`expired`, closed assessments only, optional assessment type and window), and the
 * pure builder re-applies the scope defensively so a hostile port cannot leak an open assessment.
 */
export async function getClassHeatmap(
  actor: Actor,
  input: unknown,
  deps: AnalyticsDeps,
): Promise<ClassHeatmapResult> {
  if (actor.role !== 'teacher' && actor.role !== 'admin') throw new AppError('FORBIDDEN');
  const parsed = getClassHeatmapSchema.safeParse(input);
  if (!parsed.success) {
    throw new AppError('VALIDATION_FAILED', { fields: analyticsFields(parsed.error) });
  }
  const { classId, assessmentType, from, to } = parsed.data;
  const scope = await deps.classes.getClassScope(actor, classId);
  const query: AttemptFactsQuery = {
    classId: scope.classId,
    statuses: ['submitted', 'expired'],
    closedOnly: true,
    ...(assessmentType !== undefined ? { assessmentType } : {}),
    ...(from !== undefined ? { from } : {}),
    ...(to !== undefined ? { to } : {}),
  };
  const facts = await deps.assessment.getClassAttemptFacts(actor, query);
  return computeClassHeatmap(scope.classId, scope.className, facts.attempts, {
    ...(assessmentType !== undefined ? { assessmentType } : {}),
    ...(from !== undefined ? { from } : {}),
    ...(to !== undefined ? { to } : {}),
  });
}