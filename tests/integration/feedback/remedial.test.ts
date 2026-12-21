/*
 * C06-03 integration coverage (I-608, I-609, I-610, I-613, I-614) against a disposable Neon
 * branch. Self-skips when `DATABASE_URL`/`AUTH_SECRET` are not configured. The assessment port is
 * a fake over the fixture rows (the same seam M06 injects), so the real writes, constraints and
 * the key-free projection are exercised end to end.
 */

import { asc, eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  academicYears,
  aiEvaluations,
  assessmentAttempts,
  assessmentResults,
  assessments,
  classes,
  questionOptions,
  questions,
  remedialItems,
  remedialSets,
  subjects,
  users,
} from '@/platform/db/schema';
import type { Actor } from '@/modules/identity';
import type { Db } from '@/platform/db/client';
import type {
  FeedbackDeps,
  QuizQuestion,
  RemedialSetTarget,
} from '@/modules/ai-feedback/ports';
import type {
  approveRemedialSet as ApproveRemedialSet,
  getRemedialQuiz as GetRemedialQuiz,
  proposeRemedialSet as ProposeRemedialSet,
  rejectRemedialSet as RejectRemedialSet,
  submitRemedialQuiz as SubmitRemedialQuiz,
} from '@/modules/ai-feedback/service';

const configured = Boolean(process.env.DATABASE_URL && process.env.AUTH_SECRET);
const suite = configured ? describe : describe.skip;

const RUN = `${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)
  .toString(36)
  .padStart(3, '0')}`;
const DIAGNOSIS = 'Tertukar antara tegangan dan arus.';
const optionTexts = ['5 V', '20 V', '10 V', '2 V'];

interface AuditEntry {
  readonly actorUserId: string;
  readonly action: string;
  readonly entity: string;
  readonly entityId: string;
  readonly metadata: Record<string, unknown>;
}

interface Harness {
  readonly db: Db;
  readonly approveRemedialSet: typeof ApproveRemedialSet;
  readonly rejectRemedialSet: typeof RejectRemedialSet;
  readonly getRemedialQuiz: typeof GetRemedialQuiz;
  readonly submitRemedialQuiz: typeof SubmitRemedialQuiz;
  readonly proposeRemedialSet: typeof ProposeRemedialSet;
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
let questionIds: string[] = [];
let evaluationId = '';
let attemptId = '';
let setId = '';

const studentActor: Actor = { userId: '', role: 'student', status: 'active' };
const otherStudentActor: Actor = { userId: '', role: 'student', status: 'active' };
const teacherActor: Actor = { userId: '', role: 'teacher', status: 'active' };
const otherTeacherActor: Actor = { userId: '', role: 'teacher', status: 'active' };

async function readSetForActor(actor: Actor, input: { setId: string }): Promise<RemedialSetTarget | null> {
  const [row] = await harness.db
    .select({
      setId: remedialSets.id,
      evaluationId: remedialSets.evaluation_id,
      attemptId: aiEvaluations.attempt_id,
      studentId: remedialSets.student_id,
      classId: assessmentAttempts.class_id,
      topicTag: remedialSets.topic_tag,
      status: remedialSets.status,
      approvedAt: remedialSets.approved_at,
      completedAt: remedialSets.completed_at,
      teacherId: classes.teacher_id,
    })
    .from(remedialSets)
    .innerJoin(aiEvaluations, eq(remedialSets.evaluation_id, aiEvaluations.id))
    .innerJoin(assessmentAttempts, eq(aiEvaluations.attempt_id, assessmentAttempts.id))
    .innerJoin(classes, eq(assessmentAttempts.class_id, classes.id))
    .where(eq(remedialSets.id, input.setId))
    .limit(1);
  if (row === undefined) return null;
  if (actor.role === 'student' && actor.userId !== row.studentId) return null;
  if (actor.role === 'teacher' && actor.userId !== row.teacherId) return null;
  return {
    ...row,
    approvedAt: row.approvedAt ?? null,
    completedAt: row.completedAt ?? null,
    teacherId: row.teacherId ?? undefined,
  };
}

async function readQuizItems(input: { setId: string }): Promise<readonly QuizQuestion[]> {
  const rows = await harness.db
    .select({
      questionId: questions.id,
      stemMarkdown: questions.stem_markdown,
      label: questionOptions.label,
      textMarkdown: questionOptions.text_markdown,
    })
    .from(remedialItems)
    .innerJoin(questions, eq(remedialItems.question_id, questions.id))
    .innerJoin(questionOptions, eq(questionOptions.question_id, questions.id))
    .where(eq(remedialItems.set_id, input.setId))
    .orderBy(asc(remedialItems.order_index), asc(questionOptions.label));
  const byQuestion = new Map<string, { questionId: string; stemMarkdown: string; options: Array<{ label: string; textMarkdown: string }> }>();
  for (const row of rows) {
    let item = byQuestion.get(row.questionId);
    if (item === undefined) {
      item = { questionId: row.questionId, stemMarkdown: row.stemMarkdown, options: [] };
      byQuestion.set(row.questionId, item);
    }
    item.options.push({ label: row.label, textMarkdown: row.textMarkdown });
  }
  return [...byQuestion.values()];
}

function makeDeps() {
  const auditCalls: AuditEntry[] = [];
  const notifyCalls: Array<{ studentId: string; attemptId: string }> = [];
  const deps: FeedbackDeps = {
    assessment: {
      async getAttemptForFeedback() {
        return null;
      },
      async getResultForAttempt() {
        return null;
      },
      async getItemOutcomes() {
        return [];
      },
      async listTopicBankQuestions() {
        return [];
      },
      getRemedialSetForActor: (actor, input) => readSetForActor(actor, input),
      getRemedialQuizItems: (input) => readQuizItems(input),
    },
    aiCore: {
      async checkQuota() {
        return { allowed: true };
      },
      async generateFeedback() {
        throw new Error('not used');
      },
    },
    notifications: {
      async notifyFeedbackReady(_tx, input) {
        notifyCalls.push({ studentId: input.studentId, attemptId: input.attemptId });
      },
    },
    audit: {
      async record(_tx, input) {
        auditCalls.push({
          actorUserId: input.actorUserId,
          action: input.action,
          entity: input.entity,
          entityId: input.entityId,
          metadata: input.metadata,
        });
      },
    },
  };
  return { deps, auditCalls, notifyCalls };
}

async function createProposedSet(): Promise<string> {
  const [set] = await harness.db
    .insert(remedialSets)
    .values({
      evaluation_id: evaluationId,
      student_id: studentId,
      topic_tag: 'hukum-ohm',
      status: 'proposed',
    })
    .returning({ id: remedialSets.id });
  if (set === undefined) throw new Error('set fixture insert returned no row');
  await harness.db.insert(remedialItems).values(
    questionIds.slice(0, 3).map((questionId, index) => ({
      set_id: set.id,
      question_id: questionId,
      order_index: index + 1,
    })),
  );
  return set.id;
}

beforeAll(async () => {
  const [{ db }, service] = await Promise.all([
    import('@/platform/db/client'),
    import('@/modules/ai-feedback/service'),
  ]);
  harness = {
    db,
    approveRemedialSet: service.approveRemedialSet,
    rejectRemedialSet: service.rejectRemedialSet,
    getRemedialQuiz: service.getRemedialQuiz,
    submitRemedialQuiz: service.submitRemedialQuiz,
    proposeRemedialSet: service.proposeRemedialSet,
  };

  const userRows = await harness.db
    .insert(users)
    .values([
      { name: 'Guru C06-03', email: `guru-c0603-${RUN}@example.test`, role: 'teacher' },
      { name: 'Guru lain C06-03', email: `guru-lain-c0603-${RUN}@example.test`, role: 'teacher' },
      { name: 'Siswa C06-03', username_nisn: `S3${RUN}`.slice(0, 20), role: 'student' },
      { name: 'Siswa lain C06-03', username_nisn: `S4${RUN}`.slice(0, 20), role: 'student' },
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
    .values({ code: `C0603${RUN}`.toUpperCase(), name: `Dasar Listrik ${RUN}` })
    .returning({ id: subjects.id });
  const [year] = await harness.db
    .insert(academicYears)
    .values({
      name: `TA C06-03 ${RUN}`,
      starts_on: new Date('2026-07-01'),
      ends_on: new Date('2027-06-30'),
    })
    .returning({ id: academicYears.id });
  const [klass] = await harness.db
    .insert(classes)
    .values({
      name: `X C06-03 ${RUN}`,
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
      title: `Kuis C06-03 ${RUN}`,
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
    .values(
      [1, 2, 3].map((order) => ({
        assessment_id: assessmentId,
        topic_tag: 'hukum-ohm',
        cognitive_level: 'c2' as const,
        stem_markdown: `Soal remedial ${order} ${RUN}`,
        points: '0.50',
        order_index: order,
      })),
    )
    .returning({ id: questions.id });
  questionIds = questionRows.map((row) => row.id);
  await harness.db.insert(questionOptions).values(
    questionIds.flatMap((questionId) => [
      { question_id: questionId, label: 'A', text_markdown: optionTexts[0]!, is_correct: true },
      {
        question_id: questionId,
        label: 'B',
        text_markdown: optionTexts[1]!,
        is_correct: false,
        distractor_diagnosis: DIAGNOSIS,
      },
    ]),
  );

  const [attempt] = await harness.db
    .insert(assessmentAttempts)
    .values({
      assessment_id: assessmentId,
      class_id: classId,
      student_id: studentId,
      attempt_number: 1,
      status: 'submitted',
      started_at: new Date(now - 3_600_000),
      expires_at: new Date(now + 3_600_000),
      submitted_at: new Date(now - 1_800_000),
    })
    .returning({ id: assessmentAttempts.id });
  attemptId = attempt?.id ?? '';
  await harness.db.insert(assessmentResults).values({
    attempt_id: attemptId,
    score: '50.00',
    max_score: '100.00',
    percentage: '50.00',
    correct_count: 1,
    total_count: 2,
    algorithm_version: 'integration-v1',
  });
  const [evaluation] = await harness.db
    .insert(aiEvaluations)
    .values({
      attempt_id: attemptId,
      student_id: studentId,
      summary: 'Skor kamu 50 dari 100.',
    })
    .returning({ id: aiEvaluations.id });
  evaluationId = evaluation?.id ?? '';
});

afterAll(async () => {
  if (!harness) return;
  if (setId) await harness.db.delete(remedialSets).where(eq(remedialSets.id, setId));
  if (attemptId) await harness.db.delete(assessmentAttempts).where(eq(assessmentAttempts.id, attemptId));
  if (assessmentId) await harness.db.delete(assessments).where(eq(assessments.id, assessmentId));
  if (classId) await harness.db.delete(classes).where(eq(classes.id, classId));
  if (yearId) await harness.db.delete(academicYears).where(eq(academicYears.id, yearId));
  if (subjectId) await harness.db.delete(subjects).where(eq(subjects.id, subjectId));
  if (teacherId) {
    await harness.db.delete(users).where(eq(users.id, teacherId));
    await harness.db.delete(users).where(eq(users.id, otherTeacherId));
    await harness.db.delete(users).where(eq(users.id, studentId));
    await harness.db.delete(users).where(eq(users.id, otherStudentId));
  }
});

suite('C06-03 remedial set lifecycle integration', () => {
  it('I-608 approves a proposed set for the owning teacher, notifies once and refuses foreign/decided sets', async () => {
    setId = await createProposedSet();
    const h = makeDeps();
    await expect(
      harness.approveRemedialSet(otherTeacherActor, { setId }, h.deps),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });
    const result = await harness.approveRemedialSet(teacherActor, { setId }, h.deps);
    expect(result).toEqual({ ok: true, status: 'approved' });
    const [row] = await harness.db.select().from(remedialSets).where(eq(remedialSets.id, setId));
    expect(row?.status).toBe('approved');
    expect(row?.approved_by).toBe(teacherId);
    expect(row?.approved_at).toBeInstanceOf(Date);
    expect(h.notifyCalls).toEqual([{ studentId, attemptId }]);

    await expect(
      harness.approveRemedialSet(teacherActor, { setId }, h.deps),
    ).rejects.toMatchObject({ code: 'CONFLICT' });
    expect(h.notifyCalls).toHaveLength(1);
    expect(h.auditCalls).toHaveLength(1);
  });

  it('I-609 rejects a proposed set, keeps the reason out of remedial_sets and never re-proposes', async () => {
    const firstSetId = setId;
    await harness.db.delete(remedialSets).where(eq(remedialSets.id, firstSetId));
    setId = await createProposedSet();
    const h = makeDeps();
    const result = await harness.rejectRemedialSet(teacherActor, { setId, reason: 'Terlalu sulit.' }, h.deps);
    expect(result).toEqual({ ok: true, status: 'rejected' });
    const [row] = await harness.db.select().from(remedialSets).where(eq(remedialSets.id, setId));
    expect(row?.status).toBe('rejected');
    expect(row?.approved_by).toBe(teacherId);
    expect(row?.approved_at).toBeInstanceOf(Date);
    expect(JSON.stringify(row)).not.toContain('Terlalu sulit.');
    expect(h.notifyCalls).toHaveLength(0);

    const reproposed = await harness.db.transaction((tx) =>
      harness.proposeRemedialSet(tx, {
        evaluationId,
        studentId,
        classId,
        topicTag: 'hukum-ohm',
        items: questionIds,
      }),
    );
    expect(reproposed).toEqual({ setId, created: false });
    const sets = await harness.db
      .select()
      .from(remedialSets)
      .where(eq(remedialSets.evaluation_id, evaluationId));
    expect(sets).toHaveLength(1);
  });

  it('I-610 writes exactly one remediation.decide audit row per decision with no option text, key or diagnosis', async () => {
    await harness.db.delete(remedialSets).where(eq(remedialSets.id, setId));
    setId = await createProposedSet();
    const h = makeDeps();
    await harness.rejectRemedialSet(teacherActor, { setId, reason: 'Terlalu sulit.' }, h.deps);
    expect(h.auditCalls).toEqual([
      {
        actorUserId: teacherId,
        action: 'remedial.decide',
        entity: 'remedial_set',
        entityId: setId,
        metadata: { decision: 'rejected', reason: 'Terlalu sulit.' },
      },
    ]);
    const serialized = JSON.stringify(h.auditCalls);
    expect(serialized).not.toContain(DIAGNOSIS);
    for (const text of optionTexts) expect(serialized).not.toContain(text);
    expect(serialized).not.toContain('is_correct');
  });

  it('I-613 serves no items while proposed, the ordered key-free items after approval, and completes with completed_at', async () => {
    await harness.db.delete(remedialSets).where(eq(remedialSets.id, setId));
    setId = await createProposedSet();
    const h = makeDeps();

    const before = await harness.getRemedialQuiz(studentActor, { setId }, h.deps);
    expect(before.set.status).toBe('proposed');
    expect(before.items).toEqual([]);

    await harness.approveRemedialSet(teacherActor, { setId }, h.deps);
    const after = await harness.getRemedialQuiz(studentActor, { setId }, h.deps);
    expect(after.set.status).toBe('approved');
    expect(after.set.approvedAt).toBeInstanceOf(Date);
    expect(after.items.map((item) => item.questionId)).toEqual(questionIds);
    for (const item of after.items) {
      expect(Object.keys(item).sort()).toEqual(['options', 'questionId', 'stemMarkdown']);
      expect(item.options.map((option) => option.label)).toEqual(['A', 'B']);
      for (const option of item.options) {
        expect(Object.keys(option).sort()).toEqual(['label', 'textMarkdown']);
      }
    }
    const serialized = JSON.stringify(after);
    expect(serialized).not.toContain('is_correct');
    expect(serialized).not.toContain('distractor_diagnosis');
    expect(serialized).not.toContain(DIAGNOSIS);

    const completed = await harness.submitRemedialQuiz(studentActor, { setId }, h.deps);
    expect(completed.ok).toBe(true);
    const [row] = await harness.db.select().from(remedialSets).where(eq(remedialSets.id, setId));
    expect(row?.status).toBe('completed');
    expect(row?.completed_at).toBeInstanceOf(Date);
    const afterCompletion = await harness.getRemedialQuiz(studentActor, { setId }, h.deps);
    expect(afterCompletion.set.status).toBe('completed');
    expect(afterCompletion.items.map((item) => item.questionId)).toEqual(questionIds);
    const items = await harness.db.select().from(remedialItems).where(eq(remedialItems.set_id, setId));
    expect(items).toHaveLength(3);
  });

  it('I-614 gives foreign students and teachers the same NOT_FOUND shape as a never-existing set', async () => {
    const [existing] = await harness.db.select().from(remedialSets).where(eq(remedialSets.id, setId));
    expect(existing).toBeDefined();
    const h = makeDeps();
    const never = '00000000-0000-4000-8000-000000000000';

    async function errorOf(run: () => Promise<unknown>) {
      try {
        await run();
        return null;
      } catch (error) {
        const appError = error as { code?: string; status?: number; userMessage?: string; fields?: unknown };
        return { code: appError.code, status: appError.status, userMessage: appError.userMessage, fields: appError.fields };
      }
    }

    const foreignRead = await errorOf(() => harness.getRemedialQuiz(otherStudentActor, { setId }, h.deps));
    const teacherRead = await errorOf(() => harness.getRemedialQuiz(teacherActor, { setId }, h.deps));
    const missingRead = await errorOf(() => harness.getRemedialQuiz(studentActor, { setId: never }, h.deps));
    expect(foreignRead).toEqual({ code: 'NOT_FOUND', status: 404, userMessage: 'Data yang Anda cari tidak ditemukan atau bukan milik Anda.', fields: {} });
    expect(teacherRead).toEqual(foreignRead);
    expect(missingRead).toEqual(foreignRead);

    const foreignSubmit = await errorOf(() => harness.submitRemedialQuiz(otherStudentActor, { setId }, h.deps));
    expect(foreignSubmit).toEqual(foreignRead);
  });
});
