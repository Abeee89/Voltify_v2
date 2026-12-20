/*
 * I-503 of M05 C05-02 (`TEST-PLAN.md` §1.2):
 *   1. S-07 refuses an empty assessment, names every failing question and refuses a past close time;
 *   2. a successful publication calls the injected M10 notification contract inside the
 *      transaction, returns the actively enrolled recipient count, and a repeat call is a no-op;
 *   3. a throwing notification implementation rolls the publication back;
 *   4. `closeAssessment` closes the row and leaves every attempt `expires_at` untouched.
 *
 * I-515 (`assessment.publish` / `assessment.close` audit rows) stays BLOCKED by F-126: the
 * `audit_logs` table does not exist in this repository.
 *
 * BLOCKED without `DATABASE_URL` and `AUTH_SECRET`; the suite self-skips and names the requirement.
 * Fixtures carry a per-run suffix and are deleted in `afterAll`.
 */

import { and, eq, inArray, isNull } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { hashCredential } from '@/platform/auth/credential-hash';
import {
  academicYears,
  accounts,
  assessmentAttempts,
  assessments,
  classEnrollments,
  classes,
  questionOptions,
  questions,
  subjects,
  users,
} from '@/platform/db/schema';
import { AppError } from '@/platform/errors/app-error';
import type { Auth } from '@/platform/auth/server';
import type { Db } from '@/platform/db/client';
import type {
  PublishAssessmentDeps,
  PublishAssessmentResult,
} from '@/modules/assessment/service';

const configured = Boolean(process.env.DATABASE_URL && process.env.AUTH_SECRET);
const suite = configured ? describe : describe.skip;

const RUN = `${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)
  .toString(36)
  .padStart(3, '0')}`;

const DIAGNOSIS = 'Mengira arus berbanding lurus dengan hambatan.';

type SaveMeta = (headers: Headers, input: unknown) => Promise<{ readonly assessment_id: string }>;
type SaveQuestion = (headers: Headers, input: unknown) => Promise<{ readonly question_id: string }>;
type SaveOptions = (headers: Headers, input: unknown) => Promise<{ readonly ok: true }>;
type PublishAssessment = (
  headers: Headers,
  input: unknown,
  deps?: PublishAssessmentDeps,
) => Promise<PublishAssessmentResult>;
type CloseAssessment = (headers: Headers, input: unknown) => Promise<{ readonly ok: true }>;

interface Harness {
  readonly db: Db;
  readonly auth: Auth;
  readonly saveMeta: SaveMeta;
  readonly saveQuestion: SaveQuestion;
  readonly saveOptions: SaveOptions;
  readonly publishAssessment: PublishAssessment;
  readonly closeAssessment: CloseAssessment;
}

interface NotificationRecord {
  calls: number;
  assessmentId?: string;
  classId?: string;
  recipients?: number;
}

let harness: Harness;
let fixtures: {
  readonly teacherEmail: string;
  readonly teacherSecret: string;
  readonly colleagueEmail: string;
  readonly colleagueSecret: string;
  readonly studentUsername: string;
  readonly studentSecret: string;
  readonly teacherId: string;
  readonly colleagueId: string;
  readonly studentOneId: string;
  readonly studentTwoId: string;
  readonly studentThreeId: string;
  readonly subjectId: string;
  readonly academicYearId: string;
  readonly classId: string;
};

const assessmentIds: string[] = [];
const attemptIds: string[] = [];

async function sessionHeaders(email: string, secret: string): Promise<Headers> {
  const signedIn = await harness.auth.api.signInEmail({
    body: { email, password: secret },
    returnHeaders: true,
  });
  const raw = signedIn.headers?.get('set-cookie');
  if (!raw) throw new Error('the sign-in returned no session cookie');
  return new Headers({ cookie: raw.split(';')[0] ?? '' });
}

async function studentHeaders(username: string, secret: string): Promise<Headers> {
  const signedIn = await harness.auth.api.signInUsername({
    body: { username, password: secret },
    returnHeaders: true,
  });
  const raw = signedIn.headers?.get('set-cookie');
  if (!raw) throw new Error('the student sign-in returned no session cookie');
  return new Headers({ cookie: raw.split(';')[0] ?? '' });
}

async function refusalOf(run: () => Promise<unknown>): Promise<AppError> {
  try {
    await run();
  } catch (error) {
    if (error instanceof AppError) return error;
    throw error;
  }
  throw new Error('the call was expected to be refused');
}

function metaInput(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  const now = Date.now();
  return {
    class_id: fixtures.classId,
    type: 'quiz',
    title: `Kuis C05-02 ${RUN}`,
    opens_at: new Date(now - 3_600_000),
    closes_at: new Date(now + 86_400_000),
    time_limit_seconds: 600,
    ...overrides,
  };
}

function questionInput(
  assessmentId: string,
  overrides: Record<string, unknown> = {},
): Record<string, unknown> {
  return {
    assessment_id: assessmentId,
    topic_tag: 'hukum-ohm',
    cognitive_level: 'c2',
    stem_markdown: 'Hitung arus listrik pada rangkaian.',
    points: 2.5,
    order_index: 1,
    indicators: [
      { indicator_code: 'IND-01', indicator_text: 'Menghitung arus dari tegangan dan hambatan.' },
    ],
    ...overrides,
  };
}

function optionSet() {
  return ['A', 'B', 'C', 'D'].map((label) => ({
    label,
    text_markdown: `Pilihan ${label} ${RUN}`,
    is_correct: label === 'A',
    ...(label === 'A' ? {} : { distractor_diagnosis: `${DIAGNOSIS} (${label})` }),
  }));
}

function countingDeps(record: NotificationRecord): PublishAssessmentDeps {
  return {
    notifyAssessmentPublished: async (tx, input) => {
      record.calls += 1;
      record.assessmentId = input.assessmentId;
      record.classId = input.classId;
      const rows = await tx
        .select({ id: classEnrollments.id })
        .from(classEnrollments)
        .where(
          and(
            eq(classEnrollments.class_id, input.classId),
            isNull(classEnrollments.removed_at),
          ),
        );
      record.recipients = rows.length;
      return rows.length;
    },
  };
}

async function createQuestionRow(assessmentId: string, orderIndex: number): Promise<string> {
  const [row] = await harness.db
    .insert(questions)
    .values({
      assessment_id: assessmentId,
      topic_tag: 'hukum-ohm',
      cognitive_level: 'c1',
      stem_markdown: `Soal fixture ${orderIndex} ${RUN}`,
      points: '1.00',
      order_index: orderIndex,
    })
    .returning({ id: questions.id });
  if (row === undefined) throw new Error('question fixture insert returned no row');
  return row.id;
}

async function insertOptions(
  questionId: string,
  labels: readonly string[],
  correctLabel: string | null,
): Promise<void> {
  await harness.db.insert(questionOptions).values(
    labels.map((label) => ({
      question_id: questionId,
      label,
      text_markdown: `Pilihan ${label} ${RUN}`,
      is_correct: label === correctLabel,
      distractor_diagnosis: label === correctLabel ? null : `${DIAGNOSIS} (${label})`,
    })),
  );
}

suite(
  'Assessment publication integration: S-07, notification contract and closure (needs Neon)',
  () => {
    let teacherHeaders: Headers;
    let colleagueHeaders: Headers;
    let studentRequestHeaders: Headers;

    beforeAll(async () => {
      const [{ db }, { auth }, assessment] = await Promise.all([
        import('@/platform/db/client'),
        import('@/platform/auth/server'),
        import('@/modules/assessment/service'),
      ]);
      harness = {
        db,
        auth,
        saveMeta: assessment.saveMeta,
        saveQuestion: assessment.saveQuestion,
        saveOptions: assessment.saveOptions,
        publishAssessment: assessment.publishAssessment,
        closeAssessment: assessment.closeAssessment,
      };

      const teacherEmail = `guru-c0502-${RUN}@example.test`;
      const colleagueEmail = `guru-lain-c0502-${RUN}@example.test`;
      const studentUsername = `S1${RUN}`;
      const teacherSecret = 'rahasia-guru-c0502';
      const colleagueSecret = 'rahasia-kolega-c0502';
      const studentSecret = 'rahasia-siswa-c0502';

      const userRows = await db
        .insert(users)
        .values([
          { name: 'Guru C05-02', email: teacherEmail, role: 'teacher', status: 'active' },
          { name: 'Guru lain C05-02', email: colleagueEmail, role: 'teacher', status: 'active' },
          { name: 'Siswa satu C05-02', username_nisn: studentUsername, role: 'student' },
          { name: 'Siswa dua C05-02', username_nisn: `S2${RUN}`, role: 'student' },
          { name: 'Siswa keluar C05-02', username_nisn: `S3${RUN}`, role: 'student' },
        ])
        .returning({ id: users.id });
      const [teacherId, colleagueId, studentOneId, studentTwoId, studentThreeId] = userRows.map(
        (row) => row.id,
      ) as [string, string, string, string, string];

      const hashes = await Promise.all(
        [teacherSecret, colleagueSecret, studentSecret].map((secret) => hashCredential(secret)),
      );
      await db.insert(accounts).values(
        [teacherId, colleagueId, studentOneId].map((userId, index) => ({
          user_id: userId,
          provider_id: 'credential',
          account_id: userId,
          password_hash: hashes[index] ?? '',
          password_updated_at: new Date(),
        })),
      );

      const [subject] = await db
        .insert(subjects)
        .values({ code: `C0502${RUN}`.toUpperCase(), name: `Dasar Listrik C05-02 ${RUN}` })
        .returning({ id: subjects.id });
      const [year] = await db
        .insert(academicYears)
        .values({
          name: `TA C05-02 ${RUN}`,
          starts_on: new Date('2026-07-01'),
          ends_on: new Date('2027-06-30'),
        })
        .returning({ id: academicYears.id });
      const [klass] = await db
        .insert(classes)
        .values({
          name: `X C05-02 ${RUN}`,
          subject_id: subject?.id ?? '',
          academic_year_id: year?.id ?? '',
          teacher_id: teacherId,
        })
        .returning({ id: classes.id });

      fixtures = {
        teacherEmail,
        teacherSecret,
        colleagueEmail,
        colleagueSecret,
        studentUsername,
        studentSecret,
        teacherId,
        colleagueId,
        studentOneId,
        studentTwoId,
        studentThreeId,
        subjectId: subject?.id ?? '',
        academicYearId: year?.id ?? '',
        classId: klass?.id ?? '',
      };

      const now = Date.now();
      await db.insert(classEnrollments).values([
        { class_id: fixtures.classId, student_id: studentOneId },
        { class_id: fixtures.classId, student_id: studentTwoId },
        {
          class_id: fixtures.classId,
          student_id: studentThreeId,
          enrolled_at: new Date(now - 7_200_000),
          removed_at: new Date(now - 3_600_000),
        },
      ]);

      teacherHeaders = await sessionHeaders(teacherEmail, teacherSecret);
      colleagueHeaders = await sessionHeaders(colleagueEmail, colleagueSecret);
      studentRequestHeaders = await studentHeaders(studentUsername, studentSecret);
    });

    afterAll(async () => {
      if (!harness || !fixtures) return;
      const assessmentIdList = assessmentIds.filter((id) => id !== '');
      const attemptIdList = attemptIds.filter((id) => id !== '');
      if (attemptIdList.length > 0) {
        await harness.db
          .delete(assessmentAttempts)
          .where(inArray(assessmentAttempts.id, attemptIdList));
      }
      if (assessmentIdList.length > 0) {
        await harness.db.delete(assessments).where(inArray(assessments.id, assessmentIdList));
      }
      await harness.db
        .delete(classEnrollments)
        .where(eq(classEnrollments.class_id, fixtures.classId));
      await harness.db.delete(classes).where(eq(classes.id, fixtures.classId));
      await harness.db.delete(academicYears).where(eq(academicYears.id, fixtures.academicYearId));
      await harness.db.delete(users).where(
        inArray(users.id, [
          fixtures.teacherId,
          fixtures.colleagueId,
          fixtures.studentOneId,
          fixtures.studentTwoId,
          fixtures.studentThreeId,
        ]),
      );
      await harness.db.delete(subjects).where(eq(subjects.id, fixtures.subjectId));
    });

    it('I-503: refuses an empty assessment and names the questions field', async () => {
      const created = await harness.saveMeta(teacherHeaders, metaInput());
      assessmentIds.push(created.assessment_id);
      const record: NotificationRecord = { calls: 0 };

      const refusal = await refusalOf(() =>
        harness.publishAssessment(
          teacherHeaders,
          { assessment_id: created.assessment_id },
          countingDeps(record),
        ),
      );
      expect(refusal.code).toBe('VALIDATION_FAILED');
      expect(Object.keys(refusal.fields)).toEqual(['questions']);
      expect(record.calls).toBe(0);
    });

    it('I-503: lists every failing question id and refuses a past close time', async () => {
      const created = await harness.saveMeta(teacherHeaders, metaInput());
      assessmentIds.push(created.assessment_id);

      const valid = await harness.saveQuestion(
        teacherHeaders,
        questionInput(created.assessment_id, { order_index: 1 }),
      );
      await harness.saveOptions(teacherHeaders, {
        question_id: valid.question_id,
        options: optionSet(),
      });

      const threeOptions = await createQuestionRow(created.assessment_id, 2);
      await insertOptions(threeOptions, ['A', 'B', 'C'], 'A');

      const noCorrect = await createQuestionRow(created.assessment_id, 3);
      await insertOptions(noCorrect, ['A', 'B', 'C', 'D'], null);

      const record: NotificationRecord = { calls: 0 };
      const refusal = await refusalOf(() =>
        harness.publishAssessment(
          teacherHeaders,
          { assessment_id: created.assessment_id },
          countingDeps(record),
        ),
      );
      expect(refusal.code).toBe('VALIDATION_FAILED');
      expect(Object.keys(refusal.fields).sort()).toEqual([threeOptions, noCorrect].sort());
      expect(refusal.fields[valid.question_id]).toBeUndefined();
      expect(record.calls).toBe(0);

      const now = Date.now();
      const past = await harness.saveMeta(
        teacherHeaders,
        metaInput({
          title: `Kuis lewat ${RUN}`,
          opens_at: new Date(now - 7_200_000),
          closes_at: new Date(now - 3_600_000),
        }),
      );
      assessmentIds.push(past.assessment_id);
      const pastQuestion = await harness.saveQuestion(
        teacherHeaders,
        questionInput(past.assessment_id),
      );
      await harness.saveOptions(teacherHeaders, {
        question_id: pastQuestion.question_id,
        options: optionSet(),
      });

      const pastRefusal = await refusalOf(() =>
        harness.publishAssessment(
          teacherHeaders,
          { assessment_id: past.assessment_id },
          countingDeps(record),
        ),
      );
      expect(pastRefusal.code).toBe('VALIDATION_FAILED');
      expect(Object.keys(pastRefusal.fields)).toEqual(['closes_at']);
      expect(record.calls).toBe(0);
    });

    it('I-503: publishes once, notifies inside the transaction and repeats without notifying', async () => {
      const created = await harness.saveMeta(
        teacherHeaders,
        metaInput({ title: `Kuis terbit ${RUN}` }),
      );
      assessmentIds.push(created.assessment_id);
      const question = await harness.saveQuestion(
        teacherHeaders,
        questionInput(created.assessment_id),
      );
      await harness.saveOptions(teacherHeaders, {
        question_id: question.question_id,
        options: optionSet(),
      });

      const record: NotificationRecord = { calls: 0 };
      const first = await harness.publishAssessment(
        teacherHeaders,
        { assessment_id: created.assessment_id },
        countingDeps(record),
      );
      expect(first.assessment_id).toBe(created.assessment_id);
      expect(first.published_at).toBeInstanceOf(Date);
      expect(first.notified).toBe(2);
      expect(record).toMatchObject({
        calls: 1,
        assessmentId: created.assessment_id,
        classId: fixtures.classId,
        recipients: 2,
      });

      const [stored] = await harness.db
        .select({ status: assessments.status, published_at: assessments.published_at })
        .from(assessments)
        .where(eq(assessments.id, created.assessment_id));
      expect(stored?.status).toBe('published');
      expect(stored?.published_at?.getTime()).toBe(first.published_at.getTime());

      const second = await harness.publishAssessment(
        teacherHeaders,
        { assessment_id: created.assessment_id },
        countingDeps(record),
      );
      expect(second.published_at.getTime()).toBe(first.published_at.getTime());
      expect(second.notified).toBe(0);
      expect(record.calls).toBe(1);
    });

    it('I-503: rolls the publication back when the notification contract throws', async () => {
      const created = await harness.saveMeta(
        teacherHeaders,
        metaInput({ title: `Kuis gagal notifikasi ${RUN}` }),
      );
      assessmentIds.push(created.assessment_id);
      const question = await harness.saveQuestion(
        teacherHeaders,
        questionInput(created.assessment_id),
      );
      await harness.saveOptions(teacherHeaders, {
        question_id: question.question_id,
        options: optionSet(),
      });

      await expect(
        harness.publishAssessment(
          teacherHeaders,
          { assessment_id: created.assessment_id },
          {
            notifyAssessmentPublished: async () => {
              throw new Error('notifikasi gagal');
            },
          },
        ),
      ).rejects.toThrow('notifikasi gagal');

      const [stored] = await harness.db
        .select({ status: assessments.status, published_at: assessments.published_at })
        .from(assessments)
        .where(eq(assessments.id, created.assessment_id));
      expect(stored).toMatchObject({ status: 'draft', published_at: null });
    });

    it('I-503: enforces teacher ownership and the publication/closure state machine', async () => {
      const created = await harness.saveMeta(
        teacherHeaders,
        metaInput({ title: `Kuis milik ${RUN}` }),
      );
      assessmentIds.push(created.assessment_id);
      const question = await harness.saveQuestion(
        teacherHeaders,
        questionInput(created.assessment_id),
      );
      await harness.saveOptions(teacherHeaders, {
        question_id: question.question_id,
        options: optionSet(),
      });

      const record: NotificationRecord = { calls: 0 };
      const foreignPublish = await refusalOf(() =>
        harness.publishAssessment(
          colleagueHeaders,
          { assessment_id: created.assessment_id },
          countingDeps(record),
        ),
      );
      expect(foreignPublish.code).toBe('NOT_FOUND');
      expect(record.calls).toBe(0);

      const studentPublish = await refusalOf(() =>
        harness.publishAssessment(
          studentRequestHeaders,
          { assessment_id: created.assessment_id },
          countingDeps(record),
        ),
      );
      expect(studentPublish.code).toBe('FORBIDDEN');

      const foreignClose = await refusalOf(() =>
        harness.closeAssessment(colleagueHeaders, { assessment_id: created.assessment_id }),
      );
      expect(foreignClose.code).toBe('NOT_FOUND');

      const draftClose = await refusalOf(() =>
        harness.closeAssessment(teacherHeaders, { assessment_id: created.assessment_id }),
      );
      expect(draftClose.code).toBe('CONFLICT');
      expect(Object.keys(draftClose.fields)).toEqual(['assessment_id']);
    });

    it('I-503: closes a published assessment without touching attempt expiry', async () => {
      const created = await harness.saveMeta(
        teacherHeaders,
        metaInput({ title: `Kuis tutup ${RUN}` }),
      );
      assessmentIds.push(created.assessment_id);
      const question = await harness.saveQuestion(
        teacherHeaders,
        questionInput(created.assessment_id),
      );
      await harness.saveOptions(teacherHeaders, {
        question_id: question.question_id,
        options: optionSet(),
      });

      await harness.publishAssessment(
        teacherHeaders,
        { assessment_id: created.assessment_id },
        countingDeps({ calls: 0 }),
      );

      const expiresAt = new Date(Date.now() + 3_600_000);
      const [attempt] = await harness.db
        .insert(assessmentAttempts)
        .values({
          assessment_id: created.assessment_id,
          class_id: fixtures.classId,
          student_id: fixtures.studentOneId,
          expires_at: expiresAt,
        })
        .returning({ id: assessmentAttempts.id });
      if (attempt === undefined) throw new Error('attempt fixture insert returned no row');
      attemptIds.push(attempt.id);

      expect(
        await harness.closeAssessment(teacherHeaders, { assessment_id: created.assessment_id }),
      ).toEqual({ ok: true });

      const [storedAssessment] = await harness.db
        .select({ status: assessments.status })
        .from(assessments)
        .where(eq(assessments.id, created.assessment_id));
      expect(storedAssessment?.status).toBe('closed');

      const [storedAttempt] = await harness.db
        .select({ expires_at: assessmentAttempts.expires_at, status: assessmentAttempts.status })
        .from(assessmentAttempts)
        .where(eq(assessmentAttempts.id, attempt.id));
      expect(storedAttempt?.expires_at.getTime()).toBe(expiresAt.getTime());
      expect(storedAttempt?.status).toBe('in_progress');

      expect(
        await harness.closeAssessment(teacherHeaders, { assessment_id: created.assessment_id }),
      ).toEqual({ ok: true });
    });
  },
);