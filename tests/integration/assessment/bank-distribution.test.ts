/*
 * I-513 (per-item distribution) and I-514 (bank filter and cross-class reuse) of M05 C05-06
 * (`TEST-PLAN.md` §1.3).
 *
 * BLOCKED without `DATABASE_URL` and `AUTH_SECRET`; the suite self-skips and names the requirement.
 * Fixtures carry a per-run suffix and are deleted in `afterAll`. Actor objects are supplied
 * directly, matching the module-level RBAC contract; no session or credential row is needed.
 */

import { asc, eq, inArray } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  academicYears,
  assessmentAttempts,
  assessmentResults,
  assessments,
  classes,
  questionIndicators,
  questionOptions,
  questions,
  studentAnswers,
  subjects,
  users,
  type NewAssessmentAttempt,
  type NewStudentAnswer,
} from '@/platform/db/schema';
import { AppError, type ErrorCode } from '@/platform/errors/app-error';
import type { Db } from '@/platform/db/client';
import type {
  ItemDistributionResult,
  QuestionBankResult,
} from '@/modules/assessment/service';

const configured = Boolean(process.env.DATABASE_URL && process.env.AUTH_SECRET);
const suite = configured ? describe : describe.skip;

const RUN = `${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)
  .toString(36)
  .padStart(3, '0')}`;

const DIAGNOSIS = 'Mengira arus berbanding lurus dengan hambatan.';

type ActorInput = {
  readonly userId: string;
  readonly role: 'teacher' | 'student';
  readonly status: 'active';
};

type ListQuestionBank = (actor: ActorInput, filter?: unknown) => Promise<QuestionBankResult>;
type ReuseQuestion = (
  actor: ActorInput,
  input: { readonly sourceQuestionId: string; readonly targetAssessmentId: string },
) => Promise<{ readonly question_id: string }>;
type GetItemDistribution = (
  actor: ActorInput,
  input: { readonly assessmentId: string },
) => Promise<ItemDistributionResult>;

interface Harness {
  readonly db: Db;
  readonly listQuestionBank: ListQuestionBank;
  readonly reuseQuestion: ReuseQuestion;
  readonly getItemDistribution: GetItemDistribution;
}

let harness: Harness;

let teacherActor: ActorInput;
let colleagueActor: ActorInput;
let studentActor: ActorInput;

let sourceQuestionId: string;
let teacherOtherQuestionId: string;
let colleagueQuestionId: string;
let targetExistingQuestionId: string;
let distributionQuestionOneId: string;
let distributionQuestionTwoId: string;

let targetAssessmentId: string;
let publishedTargetAssessmentId: string;
let distributionAssessmentId: string;

const userIds: string[] = [];
const subjectIds: string[] = [];
const academicYearIds: string[] = [];
const classIds: string[] = [];
const assessmentIds: string[] = [];
const attemptIds: string[] = [];

async function expectAppError(
  run: () => Promise<unknown>,
  code: ErrorCode,
): Promise<AppError> {
  try {
    await run();
  } catch (error) {
    if (error instanceof AppError) {
      expect(error.code).toBe(code);
      return error;
    }
    throw error;
  }
  throw new Error(`the call was expected to fail with ${code}`);
}

async function insertQuestion(
  db: Db,
  input: {
    readonly assessmentId: string;
    readonly topicTag: string;
    readonly cognitiveLevel: 'c1' | 'c2' | 'c3' | 'c4';
    readonly stem: string;
    readonly points: string;
    readonly orderIndex: number;
    readonly indicators?: readonly { readonly code: string; readonly text: string }[];
    readonly withOptions?: boolean;
  },
): Promise<{ readonly id: string; readonly optionIds: Readonly<Record<string, string>> }> {
  const [row] = await db
    .insert(questions)
    .values({
      assessment_id: input.assessmentId,
      topic_tag: input.topicTag,
      cognitive_level: input.cognitiveLevel,
      stem_markdown: input.stem,
      points: input.points,
      order_index: input.orderIndex,
    })
    .returning({ id: questions.id });
  if (row === undefined) throw new Error('question fixture insert returned no row');

  if (input.indicators !== undefined && input.indicators.length > 0) {
    await db.insert(questionIndicators).values(
      input.indicators.map((indicator) => ({
        question_id: row.id,
        indicator_code: indicator.code,
        indicator_text: indicator.text,
      })),
    );
  }

  const optionIds: Record<string, string> = {};
  if (input.withOptions === true) {
    const inserted = await db
      .insert(questionOptions)
      .values(
        ['A', 'B', 'C', 'D'].map((label) => ({
          question_id: row.id,
          label,
          text_markdown: `Pilihan ${label} ${RUN}`,
          is_correct: label === 'A',
          distractor_diagnosis: label === 'A' ? null : `${DIAGNOSIS} (${label})`,
        })),
      )
      .returning({ id: questionOptions.id, label: questionOptions.label });
    for (const option of inserted) optionIds[option.label] = option.id;
  }

  return { id: row.id, optionIds };
}

suite(
  'Assessment bank, reuse and distribution integration (needs Neon)',
  () => {
    let sourceOptionIds: Readonly<Record<string, string>>;
    let distributionOneOptionIds: Readonly<Record<string, string>>;
    let distributionTwoOptionIds: Readonly<Record<string, string>>;

    beforeAll(async () => {
      const [{ db }, assessment] = await Promise.all([
        import('@/platform/db/client'),
        import('@/modules/assessment/service'),
      ]);
      harness = {
        db,
        listQuestionBank: assessment.listQuestionBank,
        reuseQuestion: assessment.reuseQuestion,
        getItemDistribution: assessment.getItemDistribution,
      };

      const [teacher, colleague, studentOne, studentTwo, studentThree, studentFour] = await db
        .insert(users)
        .values([
          {
            name: 'Guru C05-06',
            email: `guru-c0506-${RUN}@example.test`,
            role: 'teacher',
            status: 'active',
          },
          {
            name: 'Guru lain C05-06',
            email: `guru-lain-c0506-${RUN}@example.test`,
            role: 'teacher',
            status: 'active',
          },
          { name: 'Siswa satu C05-06', username_nisn: `S1${RUN}`, role: 'student' },
          { name: 'Siswa dua C05-06', username_nisn: `S2${RUN}`, role: 'student' },
          { name: 'Siswa tiga C05-06', username_nisn: `S3${RUN}`, role: 'student' },
          { name: 'Siswa empat C05-06', username_nisn: `S4${RUN}`, role: 'student' },
        ])
        .returning({ id: users.id });
      if (
        teacher === undefined ||
        colleague === undefined ||
        studentOne === undefined ||
        studentTwo === undefined ||
        studentThree === undefined ||
        studentFour === undefined
      ) {
        throw new Error('user fixture insert returned no row');
      }
      userIds.push(
        teacher.id,
        colleague.id,
        studentOne.id,
        studentTwo.id,
        studentThree.id,
        studentFour.id,
      );
      teacherActor = { userId: teacher.id, role: 'teacher', status: 'active' };
      colleagueActor = { userId: colleague.id, role: 'teacher', status: 'active' };
      studentActor = { userId: studentOne.id, role: 'student', status: 'active' };

      const [subject] = await db
        .insert(subjects)
        .values({ code: `C0506${RUN}`.toUpperCase(), name: `Dasar Listrik C05-06 ${RUN}` })
        .returning({ id: subjects.id });
      const [year] = await db
        .insert(academicYears)
        .values({
          name: `TA C05-06 ${RUN}`,
          starts_on: new Date('2026-07-01'),
          ends_on: new Date('2027-06-30'),
        })
        .returning({ id: academicYears.id });
      if (subject === undefined || year === undefined) {
        throw new Error('subject/year fixture insert returned no row');
      }
      subjectIds.push(subject.id);
      academicYearIds.push(year.id);

      const [classA, classB, classC] = await db
        .insert(classes)
        .values([
          {
            name: `X A ${RUN}`,
            subject_id: subject.id,
            academic_year_id: year.id,
            teacher_id: teacher.id,
          },
          {
            name: `X B ${RUN}`,
            subject_id: subject.id,
            academic_year_id: year.id,
            teacher_id: teacher.id,
          },
          {
            name: `X C ${RUN}`,
            subject_id: subject.id,
            academic_year_id: year.id,
            teacher_id: colleague.id,
          },
        ])
        .returning({ id: classes.id });
      if (classA === undefined || classB === undefined || classC === undefined) {
        throw new Error('class fixture insert returned no row');
      }
      classIds.push(classA.id, classB.id, classC.id);

      const opensAt = new Date(Date.now() - 3_600_000);
      const closesAt = new Date(Date.now() + 86_400_000);
      const publishedAt = new Date(Date.now() - 1_800_000);
      const [sourceAssessment, targetAssessment, publishedTarget, colleagueAssessment, distAssessment] =
        await db
          .insert(assessments)
          .values([
            {
              class_id: classA.id,
              type: 'quiz',
              title: `Sumber C05-06 ${RUN}`,
              opens_at: opensAt,
              closes_at: closesAt,
              status: 'draft',
              created_by: teacher.id,
            },
            {
              class_id: classB.id,
              type: 'quiz',
              title: `Target C05-06 ${RUN}`,
              opens_at: opensAt,
              closes_at: closesAt,
              status: 'draft',
              created_by: teacher.id,
            },
            {
              class_id: classB.id,
              type: 'posttest',
              title: `Target terbit C05-06 ${RUN}`,
              opens_at: opensAt,
              closes_at: closesAt,
              status: 'published',
              published_at: publishedAt,
              created_by: teacher.id,
            },
            {
              class_id: classC.id,
              type: 'quiz',
              title: `Kolega C05-06 ${RUN}`,
              opens_at: opensAt,
              closes_at: closesAt,
              status: 'draft',
              created_by: colleague.id,
            },
            {
              class_id: classA.id,
              type: 'pretest',
              title: `Distribusi C05-06 ${RUN}`,
              opens_at: opensAt,
              closes_at: closesAt,
              status: 'published',
              published_at: publishedAt,
              created_by: teacher.id,
            },
          ])
          .returning({ id: assessments.id });
      if (
        sourceAssessment === undefined ||
        targetAssessment === undefined ||
        publishedTarget === undefined ||
        colleagueAssessment === undefined ||
        distAssessment === undefined
      ) {
        throw new Error('assessment fixture insert returned no row');
      }
      assessmentIds.push(
        sourceAssessment.id,
        targetAssessment.id,
        publishedTarget.id,
        colleagueAssessment.id,
        distAssessment.id,
      );
      targetAssessmentId = targetAssessment.id;
      publishedTargetAssessmentId = publishedTarget.id;
      distributionAssessmentId = distAssessment.id;

      const source = await insertQuestion(db, {
        assessmentId: sourceAssessment.id,
        topicTag: 'hukum-ohm',
        cognitiveLevel: 'c2',
        stem: `Hitung arus pada rangkaian seri C05-06 ${RUN}.`,
        points: '2.50',
        orderIndex: 1,
        indicators: [
          { code: 'IND-01', text: 'Menghitung arus dari tegangan dan hambatan.' },
          { code: 'IND-02', text: 'Menerapkan Hukum Ohm pada rangkaian seri.' },
        ],
        withOptions: true,
      });
      sourceQuestionId = source.id;
      sourceOptionIds = source.optionIds;

      const other = await insertQuestion(db, {
        assessmentId: sourceAssessment.id,
        topicTag: 'rangkaian',
        cognitiveLevel: 'c3',
        stem: `Tentukan arus cabang rangkaian paralel C05-06 ${RUN}.`,
        points: '1.00',
        orderIndex: 2,
      });
      teacherOtherQuestionId = other.id;

      const colleagueQuestion = await insertQuestion(db, {
        assessmentId: colleagueAssessment.id,
        topicTag: 'hukum-ohm',
        cognitiveLevel: 'c2',
        stem: `Soal milik guru lain C05-06 ${RUN}.`,
        points: '1.00',
        orderIndex: 1,
        withOptions: true,
      });
      colleagueQuestionId = colleagueQuestion.id;

      const targetExisting = await insertQuestion(db, {
        assessmentId: targetAssessment.id,
        topicTag: 'instalasi',
        cognitiveLevel: 'c1',
        stem: `Soal yang sudah ada di target C05-06 ${RUN}.`,
        points: '1.00',
        orderIndex: 1,
      });
      targetExistingQuestionId = targetExisting.id;

      const distOne = await insertQuestion(db, {
        assessmentId: distAssessment.id,
        topicTag: 'pengukuran',
        cognitiveLevel: 'c1',
        stem: `Soal distribusi satu C05-06 ${RUN}.`,
        points: '1.00',
        orderIndex: 1,
        withOptions: true,
      });
      const distTwo = await insertQuestion(db, {
        assessmentId: distAssessment.id,
        topicTag: 'pengukuran',
        cognitiveLevel: 'c1',
        stem: `Soal distribusi dua C05-06 ${RUN}.`,
        points: '1.00',
        orderIndex: 2,
        withOptions: true,
      });
      distributionQuestionOneId = distOne.id;
      distributionQuestionTwoId = distTwo.id;
      distributionOneOptionIds = distOne.optionIds;
      distributionTwoOptionIds = distTwo.optionIds;

      // --- I-513 fixture: 8 submitted, 2 in_progress, 2 expired, 1 voided ---
      const startedAt = new Date(Date.now() - 7_200_000);
      const submittedExpiresAt = new Date(Date.now() + 3_600_000);
      const submittedAt = new Date(Date.now() - 3_600_000);
      const openExpiresAt = new Date(Date.now() + 3_600_000);
      const expiredExpiresAt = new Date(Date.now() - 1_800_000);
      const students = [studentOne.id, studentTwo.id, studentThree.id, studentFour.id];

      const attemptValues: NewAssessmentAttempt[] = [];
      for (const studentId of students) {
        attemptValues.push({
          assessment_id: distAssessment.id,
          class_id: classA.id,
          student_id: studentId,
          attempt_number: 1,
          status: 'submitted',
          started_at: startedAt,
          expires_at: submittedExpiresAt,
          submitted_at: submittedAt,
        });
        attemptValues.push({
          assessment_id: distAssessment.id,
          class_id: classA.id,
          student_id: studentId,
          attempt_number: 2,
          status: 'submitted',
          started_at: startedAt,
          expires_at: submittedExpiresAt,
          submitted_at: submittedAt,
        });
      }
      attemptValues.push(
        {
          assessment_id: distAssessment.id,
          class_id: classA.id,
          student_id: students[0] ?? '',
          attempt_number: 3,
          status: 'in_progress',
          started_at: startedAt,
          expires_at: openExpiresAt,
        },
        {
          assessment_id: distAssessment.id,
          class_id: classA.id,
          student_id: students[1] ?? '',
          attempt_number: 3,
          status: 'in_progress',
          started_at: startedAt,
          expires_at: openExpiresAt,
        },
        {
          assessment_id: distAssessment.id,
          class_id: classA.id,
          student_id: students[2] ?? '',
          attempt_number: 3,
          status: 'expired',
          started_at: startedAt,
          expires_at: expiredExpiresAt,
        },
        {
          assessment_id: distAssessment.id,
          class_id: classA.id,
          student_id: students[3] ?? '',
          attempt_number: 3,
          status: 'expired',
          started_at: startedAt,
          expires_at: expiredExpiresAt,
        },
        {
          assessment_id: distAssessment.id,
          class_id: classA.id,
          student_id: students[0] ?? '',
          attempt_number: 4,
          status: 'voided',
          started_at: startedAt,
          expires_at: openExpiresAt,
          submitted_at: submittedAt,
        },
      );

      const insertedAttempts = await db
        .insert(assessmentAttempts)
        .values(attemptValues)
        .returning({
          id: assessmentAttempts.id,
          student_id: assessmentAttempts.student_id,
          attempt_number: assessmentAttempts.attempt_number,
        });
      for (const attempt of insertedAttempts) attemptIds.push(attempt.id);
      const attemptId = (studentId: string, attemptNumber: number): string => {
        const found = insertedAttempts.find(
          (attempt) =>
            attempt.student_id === studentId && attempt.attempt_number === attemptNumber,
        );
        if (found === undefined) throw new Error('attempt fixture lookup failed');
        return found.id;
      };

      const q1A = distributionOneOptionIds.A ?? '';
      const q1B = distributionOneOptionIds.B ?? '';
      const q1C = distributionOneOptionIds.C ?? '';
      const q1D = distributionOneOptionIds.D ?? '';
      const q2B = distributionTwoOptionIds.B ?? '';

      const answerValues: NewStudentAnswer[] = [
        // Q1: A=3, B=1, C=2, null=1, omitted=1.
        { attempt_id: attemptId(students[0] ?? '', 1), question_id: distOne.id, selected_option_id: q1A },
        { attempt_id: attemptId(students[1] ?? '', 1), question_id: distOne.id, selected_option_id: q1A },
        { attempt_id: attemptId(students[2] ?? '', 1), question_id: distOne.id, selected_option_id: q1A },
        { attempt_id: attemptId(students[3] ?? '', 1), question_id: distOne.id, selected_option_id: q1B },
        { attempt_id: attemptId(students[0] ?? '', 2), question_id: distOne.id, selected_option_id: q1C },
        { attempt_id: attemptId(students[1] ?? '', 2), question_id: distOne.id, selected_option_id: q1C },
        { attempt_id: attemptId(students[2] ?? '', 2), question_id: distOne.id, selected_option_id: null },
        // students[3] attempt 2 Q1 intentionally omitted (unanswered).

        // Q2: B=4, null=1, omitted=3.
        { attempt_id: attemptId(students[0] ?? '', 1), question_id: distTwo.id, selected_option_id: q2B },
        { attempt_id: attemptId(students[1] ?? '', 1), question_id: distTwo.id, selected_option_id: q2B },
        { attempt_id: attemptId(students[2] ?? '', 1), question_id: distTwo.id, selected_option_id: q2B },
        { attempt_id: attemptId(students[3] ?? '', 1), question_id: distTwo.id, selected_option_id: q2B },
        { attempt_id: attemptId(students[0] ?? '', 2), question_id: distTwo.id, selected_option_id: null },

        // Non-submitted attempts must never enter the denominator.
        { attempt_id: attemptId(students[0] ?? '', 3), question_id: distOne.id, selected_option_id: q1D },
        { attempt_id: attemptId(students[2] ?? '', 3), question_id: distOne.id, selected_option_id: q1A },
        { attempt_id: attemptId(students[0] ?? '', 4), question_id: distOne.id, selected_option_id: q1B },
      ];
      await db.insert(studentAnswers).values(answerValues);
    });

    afterAll(async () => {
      if (harness === undefined) return;
      const { db } = harness;
      if (attemptIds.length > 0) {
        await db.delete(studentAnswers).where(inArray(studentAnswers.attempt_id, attemptIds));
        await db.delete(assessmentResults).where(inArray(assessmentResults.attempt_id, attemptIds));
        await db.delete(assessmentAttempts).where(inArray(assessmentAttempts.id, attemptIds));
      }
      if (assessmentIds.length > 0) {
        await db.delete(assessments).where(inArray(assessments.id, assessmentIds));
      }
      if (classIds.length > 0) {
        await db.delete(classes).where(inArray(classes.id, classIds));
      }
      if (academicYearIds.length > 0) {
        await db.delete(academicYears).where(inArray(academicYears.id, academicYearIds));
      }
      if (subjectIds.length > 0) {
        await db.delete(subjects).where(inArray(subjects.id, subjectIds));
      }
      if (userIds.length > 0) {
        await db.delete(users).where(inArray(users.id, userIds));
      }
    });

    it('I-514: lists only the owning teacher’s questions for the exact topic and level', async () => {
      const result = await harness.listQuestionBank(teacherActor, {
        topic_tag: 'hukum-ohm',
        cognitive_level: 'c2',
      });
      expect(result.items.map((item) => item.id)).toEqual([sourceQuestionId]);
      expect(result.items[0]?.class_id).toBe(classIds[0]);
      expect(result.items[0]?.topic_tag).toBe('hukum-ohm');
      expect(result.items[0]?.cognitive_level).toBe('c2');
      expect(result.items.map((item) => item.id)).not.toContain(teacherOtherQuestionId);

      const measured = await harness.listQuestionBank(teacherActor, {
        topic_tag: 'pengukuran',
        cognitive_level: 'c1',
      });
      expect(measured.items.map((item) => item.id).sort()).toEqual(
        [distributionQuestionOneId, distributionQuestionTwoId].sort(),
      );

      const colleagueResult = await harness.listQuestionBank(colleagueActor, {
        topic_tag: 'hukum-ohm',
        cognitive_level: 'c2',
      });
      expect(colleagueResult.items.map((item) => item.id)).toEqual([colleagueQuestionId]);
      expect(colleagueResult.items.map((item) => item.id)).not.toContain(sourceQuestionId);

      await expectAppError(
        () => harness.listQuestionBank(studentActor, {}),
        'FORBIDDEN',
      );
      await expectAppError(
        () => harness.listQuestionBank(teacherActor, { cognitive_level: 'c9' }),
        'VALIDATION_FAILED',
      );
    });

    it('I-514: reuses a question into an owned draft with fresh rows and an unchanged source', async () => {
      const db = harness.db;
      const [sourceBefore] = await db
        .select({
          id: questions.id,
          assessment_id: questions.assessment_id,
          topic_tag: questions.topic_tag,
          cognitive_level: questions.cognitive_level,
          stem_markdown: questions.stem_markdown,
          points: questions.points,
          order_index: questions.order_index,
        })
        .from(questions)
        .where(eq(questions.id, sourceQuestionId));
      const indicatorsBefore = await db
        .select({
          id: questionIndicators.id,
          indicator_code: questionIndicators.indicator_code,
          indicator_text: questionIndicators.indicator_text,
        })
        .from(questionIndicators)
        .where(eq(questionIndicators.question_id, sourceQuestionId))
        .orderBy(asc(questionIndicators.indicator_code));
      const optionsBefore = await db
        .select({
          id: questionOptions.id,
          label: questionOptions.label,
          text_markdown: questionOptions.text_markdown,
          is_correct: questionOptions.is_correct,
          distractor_diagnosis: questionOptions.distractor_diagnosis,
        })
        .from(questionOptions)
        .where(eq(questionOptions.question_id, sourceQuestionId))
        .orderBy(asc(questionOptions.label));
      expect(sourceBefore).toBeDefined();
      expect(indicatorsBefore).toHaveLength(2);
      expect(optionsBefore).toHaveLength(4);
      expect(Object.keys(sourceOptionIds)).toEqual(['A', 'B', 'C', 'D']);

      const created = await harness.reuseQuestion(teacherActor, {
        sourceQuestionId,
        targetAssessmentId,
      });
      expect(created.question_id).not.toBe(sourceQuestionId);
      expect(created.question_id).not.toBe(targetExistingQuestionId);

      const [cloned] = await db
        .select({
          id: questions.id,
          assessment_id: questions.assessment_id,
          topic_tag: questions.topic_tag,
          cognitive_level: questions.cognitive_level,
          stem_markdown: questions.stem_markdown,
          points: questions.points,
          order_index: questions.order_index,
        })
        .from(questions)
        .where(eq(questions.id, created.question_id));
      expect(cloned).toMatchObject({
        assessment_id: targetAssessmentId,
        topic_tag: sourceBefore?.topic_tag,
        cognitive_level: sourceBefore?.cognitive_level,
        stem_markdown: sourceBefore?.stem_markdown,
        points: sourceBefore?.points,
        order_index: 2,
      });

      const clonedIndicators = await db
        .select({
          id: questionIndicators.id,
          indicator_code: questionIndicators.indicator_code,
          indicator_text: questionIndicators.indicator_text,
        })
        .from(questionIndicators)
        .where(eq(questionIndicators.question_id, created.question_id))
        .orderBy(asc(questionIndicators.indicator_code));
      const clonedOptions = await db
        .select({
          id: questionOptions.id,
          label: questionOptions.label,
          text_markdown: questionOptions.text_markdown,
          is_correct: questionOptions.is_correct,
          distractor_diagnosis: questionOptions.distractor_diagnosis,
        })
        .from(questionOptions)
        .where(eq(questionOptions.question_id, created.question_id))
        .orderBy(asc(questionOptions.label));

      expect(clonedIndicators.map((indicator) => indicator.indicator_code)).toEqual(
        indicatorsBefore.map((indicator) => indicator.indicator_code),
      );
      expect(clonedIndicators.map((indicator) => indicator.indicator_text)).toEqual(
        indicatorsBefore.map((indicator) => indicator.indicator_text),
      );
      expect(clonedOptions.map((option) => option.label)).toEqual(
        optionsBefore.map((option) => option.label),
      );
      expect(clonedOptions.map((option) => option.text_markdown)).toEqual(
        optionsBefore.map((option) => option.text_markdown),
      );
      expect(clonedOptions.map((option) => option.is_correct)).toEqual(
        optionsBefore.map((option) => option.is_correct),
      );
      expect(clonedOptions.map((option) => option.distractor_diagnosis)).toEqual(
        optionsBefore.map((option) => option.distractor_diagnosis),
      );

      const sourceIndicatorIdSet = new Set(indicatorsBefore.map((indicator) => indicator.id));
      const sourceOptionIdSet = new Set(optionsBefore.map((option) => option.id));
      for (const indicator of clonedIndicators) {
        expect(indicator.id).not.toBe(indicatorsBefore[0]?.id);
        expect(sourceIndicatorIdSet.has(indicator.id)).toBe(false);
      }
      for (const option of clonedOptions) {
        expect(sourceOptionIdSet.has(option.id)).toBe(false);
      }

      const [sourceAfter] = await db
        .select({
          id: questions.id,
          assessment_id: questions.assessment_id,
          topic_tag: questions.topic_tag,
          cognitive_level: questions.cognitive_level,
          stem_markdown: questions.stem_markdown,
          points: questions.points,
          order_index: questions.order_index,
        })
        .from(questions)
        .where(eq(questions.id, sourceQuestionId));
      const indicatorsAfter = await db
        .select({
          id: questionIndicators.id,
          indicator_code: questionIndicators.indicator_code,
          indicator_text: questionIndicators.indicator_text,
        })
        .from(questionIndicators)
        .where(eq(questionIndicators.question_id, sourceQuestionId))
        .orderBy(asc(questionIndicators.indicator_code));
      const optionsAfter = await db
        .select({
          id: questionOptions.id,
          label: questionOptions.label,
          text_markdown: questionOptions.text_markdown,
          is_correct: questionOptions.is_correct,
          distractor_diagnosis: questionOptions.distractor_diagnosis,
        })
        .from(questionOptions)
        .where(eq(questionOptions.question_id, sourceQuestionId))
        .orderBy(asc(questionOptions.label));
      expect(sourceAfter).toEqual(sourceBefore);
      expect(indicatorsAfter).toEqual(indicatorsBefore);
      expect(optionsAfter).toEqual(optionsBefore);
    });

    it('I-514: enforces teacher ownership, draft target and student refusal on reuse', async () => {
      await expectAppError(
        () => harness.reuseQuestion(studentActor, { sourceQuestionId, targetAssessmentId }),
        'FORBIDDEN',
      );
      await expectAppError(
        () =>
          harness.reuseQuestion(colleagueActor, {
            sourceQuestionId,
            targetAssessmentId,
          }),
        'NOT_FOUND',
      );
      await expectAppError(
        () =>
          harness.reuseQuestion(teacherActor, {
            sourceQuestionId: colleagueQuestionId,
            targetAssessmentId,
          }),
        'NOT_FOUND',
      );
      const conflict = await expectAppError(
        () =>
          harness.reuseQuestion(teacherActor, {
            sourceQuestionId,
            targetAssessmentId: publishedTargetAssessmentId,
          }),
        'CONFLICT',
      );
      expect(conflict.fields.target_assessment_id).toBeDefined();
    });

    it('I-513: reports per-item option counts, shares and unanswered over submitted attempts only', async () => {
      const result = await harness.getItemDistribution(teacherActor, {
        assessmentId: distributionAssessmentId,
      });
      expect(result.assessment_id).toBe(distributionAssessmentId);
      expect(result.submitted_attempts).toBe(8);
      expect(result.items.map((item) => item.question_id)).toEqual([
        distributionQuestionOneId,
        distributionQuestionTwoId,
      ]);

      const first = result.items[0];
      const second = result.items[1];
      expect(first?.options.map((option) => option.label)).toEqual(['A', 'B', 'C', 'D']);
      expect(first?.options.map((option) => option.count)).toEqual([3, 1, 2, 0]);
      expect(first?.unanswered.count).toBe(2);
      expect(second?.options.map((option) => option.count)).toEqual([0, 4, 0, 0]);
      expect(second?.unanswered.count).toBe(4);

      for (const item of result.items) {
        const optionCount = item.options.reduce((sum, option) => sum + option.count, 0);
        const shareSum =
          item.options.reduce((sum, option) => sum + option.share, 0) + item.unanswered.share;
        expect(optionCount + item.unanswered.count).toBe(8);
        expect(shareSum).toBeCloseTo(1);
        for (const option of item.options) {
          expect(option.share).toBeCloseTo(option.count / 8);
        }
        expect(item.unanswered.share).toBeCloseTo(item.unanswered.count / 8);
      }

      // The result is a safe pre-closure surface: no answer key or diagnosis leaks.
      expect(JSON.stringify(result)).not.toContain('is_correct');
      expect(JSON.stringify(result)).not.toContain('distractor_diagnosis');

      await expectAppError(
        () => harness.getItemDistribution(colleagueActor, { assessmentId: distributionAssessmentId }),
        'NOT_FOUND',
      );
      await expectAppError(
        () => harness.getItemDistribution(studentActor, { assessmentId: distributionAssessmentId }),
        'FORBIDDEN',
      );
      await expectAppError(
        () => harness.getItemDistribution(teacherActor, { assessmentId: 'not-a-uuid' }),
        'NOT_FOUND',
      );
    });
  },
);
