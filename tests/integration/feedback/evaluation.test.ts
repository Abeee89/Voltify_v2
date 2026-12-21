/*
 * C06-01 integration coverage (I-601, I-602, I-603, I-604, I-605, I-606, I-607, I-611, I-612,
 * I-615) against a disposable Neon branch. Self-skips when `DATABASE_URL`/`AUTH_SECRET` are not
 * configured; the suite exercises the real transaction and the S-05 trigger.
 */

import { randomUUID } from 'node:crypto';
import { eq, inArray } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  academicYears,
  aiEvaluations,
  assessmentAttempts,
  assessmentResults,
  assessments,
  classes,
  questions,
  remedialItems,
  remedialSets,
  subjects,
  users,
} from '@/platform/db/schema';
import type { Actor } from '@/modules/identity';
import type { Db } from '@/platform/db/client';
import type {
  AttemptResultFigures,
  FeedbackAttempt,
  FeedbackDeps,
  FeedbackEvaluationInput,
  ItemOutcome,
} from '@/modules/ai-feedback/ports';
import type {
  evaluateAttempt as EvaluateAttempt,
  getEvaluationForAttempt as GetEvaluationForAttempt,
} from '@/modules/ai-feedback/service';
import type { buildFallbackEvaluation as BuildFallbackEvaluation } from '@/modules/ai-feedback/fallback';

const configured = Boolean(process.env.DATABASE_URL && process.env.AUTH_SECRET);
const suite = configured ? describe : describe.skip;

const RUN = `${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)
  .toString(36)
  .padStart(3, '0')}`;
const DIAGNOSIS = 'Tertukar antara tegangan dan arus.';

interface Harness {
  readonly db: Db;
  readonly evaluateAttempt: typeof EvaluateAttempt;
  readonly getEvaluationForAttempt: typeof GetEvaluationForAttempt;
  readonly buildFallbackEvaluation: typeof BuildFallbackEvaluation;
}

let harness: Harness;
let teacherId = '';
let otherTeacherId = '';
let studentId = '';
let otherStudentId = '';
let subjectId = '';
let yearId = '';
let classId = '';
let assessmentId = '';
let questionOneId = '';
let questionTwoId = '';
const attemptIds: string[] = [];
const attemptNumbers = new Map<string, number>();
const moduleId = randomUUID();
const simulationId = randomUUID();
const chunkId = randomUUID();

const studentActor: Actor = { userId: '', role: 'student', status: 'active' };
const otherStudentActor: Actor = { userId: '', role: 'student', status: 'active' };
const teacherActor: Actor = { userId: '', role: 'teacher', status: 'active' };
const otherTeacherActor: Actor = { userId: '', role: 'teacher', status: 'active' };

interface AttemptFixture {
  readonly attempt: FeedbackAttempt;
  readonly items: ItemOutcome[];
  readonly figures: AttemptResultFigures;
}

async function createAttempt(student: string, status: 'submitted' | 'expired' = 'submitted'): Promise<AttemptFixture> {
  const now = Date.now();
  const attemptNumber = (attemptNumbers.get(student) ?? 0) + 1;
  attemptNumbers.set(student, attemptNumber);
  const [row] = await harness.db
    .insert(assessmentAttempts)
    .values({
      assessment_id: assessmentId,
      class_id: classId,
      student_id: student,
      attempt_number: attemptNumber,
      status,
      started_at: new Date(now - 3_600_000),
      expires_at: new Date(now + 3_600_000),
      submitted_at: status === 'submitted' ? new Date(now - 1_800_000) : null,
    })
    .returning({ id: assessmentAttempts.id });
  if (row === undefined) throw new Error('attempt fixture insert returned no row');
  attemptIds.push(row.id);
  const figures = { score: 50, maxScore: 100, percentage: 50, correctCount: 1, totalCount: 2 };
  await harness.db.insert(assessmentResults).values({
    attempt_id: row.id,
    score: '50.00',
    max_score: '100.00',
    percentage: '50.00',
    correct_count: figures.correctCount,
    total_count: figures.totalCount,
    algorithm_version: 'integration-v1',
  });
  return {
    attempt: {
      attemptId: row.id,
      studentId: student,
      classId,
      assessmentId,
      assessmentTitle: 'Listrik Dasar',
      status,
      submittedAt: status === 'submitted' ? new Date(now - 1_800_000) : null,
      teacherId,
    },
    figures,
    items: [
      {
        questionId: questionOneId,
        orderIndex: 1,
        topicTag: 'hukum-ohm',
        isCorrect: false,
        selectedOptionLabel: 'B',
        diagnosis: DIAGNOSIS,
      },
      { questionId: questionTwoId, orderIndex: 2, topicTag: 'hukum-ohm', isCorrect: true },
    ],
  };
}

function validPayload() {
  return {
    summary:
      'Skor kamu 50 dari 100. Kamu menjawab benar 1 dari 2 soal. Topik yang perlu diperkuat: hukum-ohm.',
    misconception_map: [
      {
        topic_tag: 'hukum-ohm',
        misconception: DIAGNOSIS,
        evidence: `Diagnosis tercatat untuk soal nomor 1: ${DIAGNOSIS}`,
      },
    ],
    weak_topics: ['hukum-ohm'],
    recommendations: [
      { kind: 'module', target_id: moduleId, reason: 'Materi ini membahas topik hukum-ohm.' },
      { kind: 'simulation', target_id: simulationId, reason: 'Simulasi membantu topik hukum-ohm.' },
    ],
    remedial_offer: { topic_tag: 'hukum-ohm', item_count: 2 },
  };
}

interface DepsOptions {
  readonly quotaAllowed?: boolean;
  readonly generate?: (input: FeedbackEvaluationInput) => Promise<unknown>;
  readonly notify?: () => Promise<void>;
}

function makeDeps(fixture: AttemptFixture, options: DepsOptions = {}) {
  const calls = { generate: 0, resolve: 0, notify: 0 };
  const deps: FeedbackDeps = {
    assessment: {
      async getAttemptForFeedback(actor) {
        if (actor.role === 'student' && actor.userId !== fixture.attempt.studentId) return null;
        if (actor.role === 'teacher' && actor.userId !== teacherId) return null;
        return fixture.attempt;
      },
      async getResultForAttempt() {
        return fixture.figures;
      },
      async getItemOutcomes() {
        return fixture.items;
      },
      async listTopicBankQuestions() {
        return [
          { questionId: questionOneId, topicTag: 'hukum-ohm' },
          { questionId: questionTwoId, topicTag: 'hukum-ohm' },
        ];
      },
      async getRemedialSetForActor() {
        return null;
      },
      async getRemedialQuizItems() {
        return [];
      },
    },
    aiCore: {
      async checkQuota() {
        return { allowed: options.quotaAllowed ?? true };
      },
      async generateFeedback(_actor, input) {
        calls.generate += 1;
        if (options.generate !== undefined) return (await options.generate(input.input)) as never;
        return {
          payload: validPayload(),
          generatedWithoutAi: false,
          promptKey: 'diagnostic-feedback',
          promptVersion: 1,
          model: 'stub-model',
          chunkIds: [chunkId],
          retrievedModules: [],
          outcome: 'success',
        };
      },
    },
    learning: {
      async resolveTopicTargets() {
        calls.resolve += 1;
        return { moduleId, simulationId };
      },
      async getModuleForStudent() {
        return { id: moduleId };
      },
    },
    notifications: {
      async notifyFeedbackReady() {
        calls.notify += 1;
        if (options.notify !== undefined) await options.notify();
      },
    },
  };
  return { deps, calls };
}

beforeAll(async () => {
  const [{ db }, service, fallback] = await Promise.all([
    import('@/platform/db/client'),
    import('@/modules/ai-feedback/service'),
    import('@/modules/ai-feedback/fallback'),
  ]);
  harness = {
    db,
    evaluateAttempt: service.evaluateAttempt,
    getEvaluationForAttempt: service.getEvaluationForAttempt,
    buildFallbackEvaluation: fallback.buildFallbackEvaluation,
  };

  const userRows = await harness.db
    .insert(users)
    .values([
      { name: 'Guru C06-01', email: `guru-c0601-${RUN}@example.test`, role: 'teacher' },
      { name: 'Guru lain C06-01', email: `guru-lain-c0601-${RUN}@example.test`, role: 'teacher' },
      { name: 'Siswa C06-01', username_nisn: `S1${RUN}`.slice(0, 20), role: 'student' },
      { name: 'Siswa lain C06-01', username_nisn: `S2${RUN}`.slice(0, 20), role: 'student' },
    ])
    .returning({ id: users.id });
  const [t, ot, s1, s2] = userRows.map((row) => row.id) as [string, string, string, string];
  teacherId = t;
  otherTeacherId = ot;
  studentId = s1;
  otherStudentId = s2;
  Object.assign(studentActor, { userId: studentId });
  Object.assign(otherStudentActor, { userId: otherStudentId });
  Object.assign(teacherActor, { userId: teacherId });
  Object.assign(otherTeacherActor, { userId: otherTeacherId });

  const [subject] = await harness.db
    .insert(subjects)
    .values({ code: `C0601${RUN}`.toUpperCase(), name: `Dasar Listrik ${RUN}` })
    .returning({ id: subjects.id });
  const [year] = await harness.db
    .insert(academicYears)
    .values({
      name: `TA C06-01 ${RUN}`,
      starts_on: new Date('2026-07-01'),
      ends_on: new Date('2027-06-30'),
    })
    .returning({ id: academicYears.id });
  const [klass] = await harness.db
    .insert(classes)
    .values({
      name: `X C06-01 ${RUN}`,
      subject_id: subject?.id ?? '',
      academic_year_id: year?.id ?? '',
      teacher_id: teacherId,
    })
    .returning({ id: classes.id });
  subjectId = subject?.id ?? '';
  yearId = year?.id ?? '';
  classId = klass?.id ?? '';

  const now = Date.now();
  const [assessment] = await harness.db
    .insert(assessments)
    .values({
      class_id: classId,
      type: 'quiz',
      title: `Kuis C06-01 ${RUN}`,
      opens_at: new Date(now - 3_600_000),
      closes_at: new Date(now + 3_600_000),
      status: 'published',
      published_at: new Date(now - 3_600_000),
      created_by: teacherId,
    })
    .returning({ id: assessments.id });
  assessmentId = assessment?.id ?? '';
  const questionRows = await harness.db
    .insert(questions)
    .values([
      {
        assessment_id: assessmentId,
        topic_tag: 'hukum-ohm',
        cognitive_level: 'c2',
        stem_markdown: `Soal satu ${RUN}`,
        points: '0.50',
        order_index: 1,
      },
      {
        assessment_id: assessmentId,
        topic_tag: 'hukum-ohm',
        cognitive_level: 'c2',
        stem_markdown: `Soal dua ${RUN}`,
        points: '0.50',
        order_index: 2,
      },
    ])
    .returning({ id: questions.id });
  questionOneId = questionRows[0]?.id ?? '';
  questionTwoId = questionRows[1]?.id ?? '';
});

afterAll(async () => {
  if (!harness) return;
  if (attemptIds.length > 0) {
    await harness.db
      .delete(assessmentAttempts)
      .where(inArray(assessmentAttempts.id, attemptIds));
  }
  if (assessmentId) {
    await harness.db.delete(assessments).where(eq(assessments.id, assessmentId));
  }
  if (classId) await harness.db.delete(classes).where(eq(classes.id, classId));
  if (yearId) await harness.db.delete(academicYears).where(eq(academicYears.id, yearId));
  if (subjectId) await harness.db.delete(subjects).where(eq(subjects.id, subjectId));
  if (teacherId) {
    await harness.db.delete(users).where(inArray(users.id, [teacherId, otherTeacherId, studentId, otherStudentId]));
  }
});

suite('C06-01 feedback evaluation integration', () => {
  it('I-602 enforces the S-05 student/attempt trigger', async () => {
    const fx = await createAttempt(studentId);
    await expect(
      harness.db.insert(aiEvaluations).values({
        attempt_id: fx.attempt.attemptId,
        student_id: otherStudentId,
        summary: 'Pemeriksaan trigger',
      }),
    ).rejects.toThrow();
    const rows = await harness.db
      .select()
      .from(aiEvaluations)
      .where(eq(aiEvaluations.attempt_id, fx.attempt.attemptId));
    expect(rows).toHaveLength(0);
  });

  it('I-601 enforces the revision floor check', async () => {
    const fx = await createAttempt(studentId);
    await expect(
      harness.db.insert(aiEvaluations).values({
        attempt_id: fx.attempt.attemptId,
        student_id: studentId,
        summary: 'Pemeriksaan revision',
        revision: 0,
      }),
    ).rejects.toThrow();
  });

  it('I-603/I-604 stores one evaluation with traceability and proposal idempotently', async () => {
    const fx = await createAttempt(studentId);
    const h = makeDeps(fx);
    const first = await harness.evaluateAttempt(studentActor, { attemptId: fx.attempt.attemptId }, h.deps);
    expect(first.outcome).toBe('success');
    expect(first.generated_without_ai).toBe(false);
    expect(first.revision).toBe(1);
    expect(first.chunk_ids).toEqual([chunkId]);
    expect(first.recommendations.some((row) => row.kind === 'remedial')).toBe(true);
    expect(h.calls.notify).toBe(1);

    const rows = await harness.db
      .select()
      .from(aiEvaluations)
      .where(eq(aiEvaluations.attempt_id, fx.attempt.attemptId));
    expect(rows).toHaveLength(1);
    expect(rows[0]?.prompt_key).toBe('diagnostic-feedback');
    expect(rows[0]?.prompt_version).toBe(1);
    expect(rows[0]?.model).toBe('stub-model');
    expect(rows[0]?.chunk_ids).toEqual([chunkId]);

    const sets = rows[0]
      ? await harness.db
          .select()
          .from(remedialSets)
          .where(eq(remedialSets.evaluation_id, rows[0].id))
      : [];
    expect(sets).toHaveLength(1);
    const items = sets[0]
      ? await harness.db.select().from(remedialItems).where(eq(remedialItems.set_id, sets[0].id))
      : [];
    expect(items).toHaveLength(2);

    const second = await harness.evaluateAttempt(studentActor, { attemptId: fx.attempt.attemptId }, h.deps);
    expect(second.outcome).toBeNull();
    expect(second.summary).toBe(first.summary);
    expect(h.calls.generate).toBe(1);
    const afterSecond = await harness.db
      .select()
      .from(aiEvaluations)
      .where(eq(aiEvaluations.attempt_id, fx.attempt.attemptId));
    expect(afterSecond).toHaveLength(1);
  });

  it('I-605 rejects an invented score and stores the exact deterministic fallback', async () => {
    const fx = await createAttempt(studentId);
    let captured: FeedbackEvaluationInput | undefined;
    const h = makeDeps(fx, {
      generate: async (input) => {
        captured = input;
        const payload = validPayload();
        payload.summary = 'Skor kamu 99 dari 100.';
        return {
          payload,
          generatedWithoutAi: false,
          promptKey: 'diagnostic-feedback',
          promptVersion: 1,
          model: 'stub-model',
          chunkIds: [chunkId],
          retrievedModules: [],
          outcome: 'success',
        };
      },
    });
    const result = await harness.evaluateAttempt(studentActor, { attemptId: fx.attempt.attemptId }, h.deps);
    expect(result.outcome).toBe('invalid_output');
    expect(result.generated_without_ai).toBe(true);
    const expected = harness.buildFallbackEvaluation(captured as FeedbackEvaluationInput);
    expect(result.summary).toBe(expected.summary);
    expect(result.misconception_map).toEqual(expected.misconception_map);
    expect(result.recommendations).toEqual(expected.recommendations);
    expect(result.weak_topics).toEqual(expected.weak_topics);
  });

  it('I-606 stores deterministic fallbacks for quota refusal and provider failure', async () => {
    const quotaFx = await createAttempt(studentId);
    const quotaDeps = makeDeps(quotaFx, { quotaAllowed: false });
    const quota = await harness.evaluateAttempt(
      studentActor,
      { attemptId: quotaFx.attempt.attemptId },
      quotaDeps.deps,
    );
    expect(quota.outcome).toBe('quota_blocked');
    expect(quota.generated_without_ai).toBe(true);
    expect(quotaDeps.calls.generate).toBe(0);

    const providerFx = await createAttempt(studentId);
    const providerDeps = makeDeps(providerFx, {
      generate: async () => ({
        payload: null,
        generatedWithoutAi: true,
        promptKey: 'diagnostic-feedback',
        promptVersion: 1,
        model: 'stub-model',
        chunkIds: [chunkId],
        retrievedModules: [],
        outcome: 'provider_error',
      }),
    });
    const provider = await harness.evaluateAttempt(
      studentActor,
      { attemptId: providerFx.attempt.attemptId },
      providerDeps.deps,
    );
    expect(provider.outcome).toBe('provider_error');
    expect(provider.generated_without_ai).toBe(true);
  });

  it('I-607 rolls back evaluation and proposal when notification fails', async () => {
    const fx = await createAttempt(otherStudentId);
    const h = makeDeps(fx, {
      notify: async () => {
        throw new Error('notification failed');
      },
    });
    await expect(
      harness.evaluateAttempt(otherStudentActor, { attemptId: fx.attempt.attemptId }, h.deps),
    ).rejects.toThrow('notification failed');
    const rows = await harness.db
      .select()
      .from(aiEvaluations)
      .where(eq(aiEvaluations.attempt_id, fx.attempt.attemptId));
    expect(rows).toHaveLength(0);
    const sets = await harness.db
      .select()
      .from(remedialSets)
      .where(eq(remedialSets.student_id, otherStudentId));
    expect(sets).toHaveLength(0);
  });

  it('I-611/I-612 regenerates for the owning teacher, clears fallback and enforces the cap', async () => {
    const fx = await createAttempt(studentId);
    const fallbackDeps = makeDeps(fx, { quotaAllowed: false });
    const first = await harness.evaluateAttempt(
      studentActor,
      { attemptId: fx.attempt.attemptId },
      fallbackDeps.deps,
    );
    expect(first.generated_without_ai).toBe(true);

    const regenerateDeps = makeDeps(fx);
    await expect(
      harness.evaluateAttempt(
        otherTeacherActor,
        { attemptId: fx.attempt.attemptId, regenerate: true },
        regenerateDeps.deps,
      ),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });
    const second = await harness.evaluateAttempt(
      teacherActor,
      { attemptId: fx.attempt.attemptId, regenerate: true },
      regenerateDeps.deps,
    );
    expect(second.outcome).toBe('success');
    expect(second.revision).toBe(2);
    expect(second.generated_without_ai).toBe(false);
    expect(regenerateDeps.calls.generate).toBe(1);
    const rows = await harness.db
      .select()
      .from(aiEvaluations)
      .where(eq(aiEvaluations.attempt_id, fx.attempt.attemptId));
    expect(rows).toHaveLength(1);
    expect(rows[0]?.generated_without_ai).toBe(false);
    expect(rows[0]?.revision).toBe(2);

    await harness.db
      .update(aiEvaluations)
      .set({ revision: 4 })
      .where(eq(aiEvaluations.attempt_id, fx.attempt.attemptId));
    const capDeps = makeDeps(fx);
    await expect(
      harness.evaluateAttempt(
        teacherActor,
        { attemptId: fx.attempt.attemptId, regenerate: true },
        capDeps.deps,
      ),
    ).rejects.toMatchObject({ code: 'RATE_LIMITED', fields: { retry_after_seconds: '0' } });
    expect(capDeps.calls.generate).toBe(0);
    const capped = await harness.db
      .select()
      .from(aiEvaluations)
      .where(eq(aiEvaluations.attempt_id, fx.attempt.attemptId));
    expect(capped[0]?.revision).toBe(4);
  });

  it('I-615 getEvaluationForAttempt is a pure read and hides foreign attempts', async () => {
    const fx = await createAttempt(studentId);
    const h = makeDeps(fx);
    expect(
      await harness.getEvaluationForAttempt(studentActor, { attemptId: fx.attempt.attemptId }, h.deps),
    ).toBeNull();
    expect(h.calls.generate).toBe(0);
    await expect(
      harness.getEvaluationForAttempt(
        otherStudentActor,
        { attemptId: fx.attempt.attemptId },
        h.deps,
      ),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });
    await harness.evaluateAttempt(studentActor, { attemptId: fx.attempt.attemptId }, h.deps);
    const stored = await harness.getEvaluationForAttempt(
      studentActor,
      { attemptId: fx.attempt.attemptId },
      h.deps,
    );
    expect(stored?.summary).toContain('Skor kamu 50 dari 100.');
    expect(h.calls.generate).toBe(1);
  });
});
