/*
 * I-504..I-507 and I-509..I-511 of M05 C05-03 (`TEST-PLAN.md` §1.3).
 *
 * Self-skipping: without `DATABASE_URL` and `AUTH_SECRET` the collection still succeeds and every
 * case is reported as skipped. The suite uses a direct fixture so each attempt starts from a known
 * published assessment and a known answer key.
 */

import { and, count, eq, inArray } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { hashCredential } from '@/platform/auth/credential-hash';
import {
  academicYears,
  accounts,
  assessmentAttempts,
  assessmentResults,
  assessments,
  classEnrollments,
  classes,
  questionOptions,
  questions,
  retakeApprovals,
  studentAnswers,
  subjects,
  users,
} from '@/platform/db/schema';
import { AppError } from '@/platform/errors/app-error';
import type { Auth } from '@/platform/auth/server';
import type { Db } from '@/platform/db/client';
import type {
  AttemptReviewProjection,
  AttemptStateResult,
  GrantRetakeResult,
  ReviewAttemptResult,
  StartAttemptResult,
  SubmitAttemptDeps,
  SubmitAttemptResult,
  TeacherResultsProjection,
} from '@/modules/assessment/service';

const configured = Boolean(process.env.DATABASE_URL && process.env.AUTH_SECRET);
const suite = configured ? describe : describe.skip;

const RUN = `${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)
  .toString(36)
  .padStart(3, '0')}`;

const DIAGNOSIS = 'Mengira arus berbanding lurus dengan hambatan.';

type StartAttempt = (headers: Headers, input: unknown) => Promise<StartAttemptResult>;
type SubmitAttempt = (
  headers: Headers,
  input: unknown,
  deps?: SubmitAttemptDeps,
) => Promise<SubmitAttemptResult>;
type GrantRetake = (headers: Headers, input: unknown) => Promise<GrantRetakeResult>;
type VoidAttempt = (headers: Headers, input: unknown) => Promise<{ readonly ok: true }>;
type GetAttemptState = (
  actor: { readonly userId: string; readonly role: 'student'; readonly status: 'active' },
  input: { readonly assessmentId: string },
) => Promise<AttemptStateResult | null>;
type ReviewAttempt = (
  actor: {
    readonly userId: string;
    readonly role: 'student' | 'teacher';
    readonly status: 'active';
  },
  input: { readonly attemptId: string },
) => Promise<ReviewAttemptResult>;

interface Harness {
  readonly db: Db;
  readonly auth: Auth;
  readonly startAttempt: StartAttempt;
  readonly submitAttempt: SubmitAttempt;
  readonly grantRetake: GrantRetake;
  readonly voidAttempt: VoidAttempt;
  readonly getAttemptState: GetAttemptState;
  readonly reviewAttempt: ReviewAttempt;
}

interface Fixtures {
  readonly teacherEmail: string;
  readonly teacherSecret: string;
  readonly colleagueEmail: string;
  readonly colleagueSecret: string;
  readonly studentOneSecret: string;
  readonly studentTwoSecret: string;
  readonly studentThreeSecret: string;
  readonly studentFourSecret: string;
  readonly teacherId: string;
  readonly colleagueId: string;
  readonly studentOneId: string;
  readonly studentTwoId: string;
  readonly studentThreeId: string;
  readonly studentFourId: string;
  readonly subjectId: string;
  readonly academicYearId: string;
  readonly classId: string;
  readonly assessmentId: string;
  readonly questionOneId: string;
  readonly questionTwoId: string;
  readonly questionOneCorrectId: string;
  readonly questionTwoWrongId: string;
}

let harness: Harness;
let fixtures: Fixtures;
let teacherHeaders: Headers;
let colleagueHeaders: Headers;
let studentOneHeaders: Headers;
let studentTwoHeaders: Headers;
let studentThreeHeaders: Headers;
let studentFourHeaders: Headers;
let studentOneAttemptId = '';
let studentTwoAttemptId = '';
let retakeAttemptId = '';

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

async function createAssessment(
  overrides: Record<string, unknown> = {},
): Promise<string> {
  const now = Date.now();
  const [row] = await harness.db
    .insert(assessments)
    .values({
      class_id: fixtures.classId,
      type: 'quiz',
      title: `Kuis C05-03 ${RUN}`,
      opens_at: new Date(now - 3_600_000),
      closes_at: new Date(now + 3_600_000),
      time_limit_seconds: 600,
      status: 'published',
      published_at: new Date(now - 3_600_000),
      created_by: fixtures.teacherId,
      ...overrides,
    })
    .returning({ id: assessments.id });
  if (row === undefined) throw new Error('assessment fixture insert returned no row');
  assessmentIds.push(row.id);
  return row.id;
}

async function createQuestion(
  assessmentId: string,
  orderIndex: number,
  points: string,
): Promise<string> {
  const [row] = await harness.db
    .insert(questions)
    .values({
      assessment_id: assessmentId,
      topic_tag: 'hukum-ohm',
      cognitive_level: 'c2',
      stem_markdown: `Soal ${orderIndex} C05-03 ${RUN}`,
      points,
      order_index: orderIndex,
    })
    .returning({ id: questions.id });
  if (row === undefined) throw new Error('question fixture insert returned no row');
  return row.id;
}

async function createOptions(
  questionId: string,
  correctLabel: string,
): Promise<Map<string, string>> {
  const rows = await harness.db
    .insert(questionOptions)
    .values(
      ['A', 'B', 'C', 'D'].map((label) => ({
        question_id: questionId,
        label,
        text_markdown: `Pilihan ${label} ${RUN}`,
        is_correct: label === correctLabel,
        distractor_diagnosis: label === correctLabel ? null : `${DIAGNOSIS} (${label})`,
      })),
    )
    .returning({ id: questionOptions.id, label: questionOptions.label });
  return new Map(rows.map((row) => [row.label, row.id] as const));
}

async function attemptRow(attemptId: string) {
  const [row] = await harness.db
    .select({
      status: assessmentAttempts.status,
      attempt_number: assessmentAttempts.attempt_number,
      class_id: assessmentAttempts.class_id,
      assessment_id: assessmentAttempts.assessment_id,
      student_id: assessmentAttempts.student_id,
      submit_idempotency_key: assessmentAttempts.submit_idempotency_key,
    })
    .from(assessmentAttempts)
    .where(eq(assessmentAttempts.id, attemptId))
    .limit(1);
  return row;
}

async function answerCount(attemptId: string): Promise<number> {
  const [row] = await harness.db
    .select({ value: count() })
    .from(studentAnswers)
    .where(eq(studentAnswers.attempt_id, attemptId));
  return Number(row?.value ?? 0);
}

async function resultCount(attemptId: string): Promise<number> {
  const [row] = await harness.db
    .select({ value: count() })
    .from(assessmentResults)
    .where(eq(assessmentResults.attempt_id, attemptId));
  return Number(row?.value ?? 0);
}

suite('Assessment attempts integration: lifecycle, submission, retake (needs Neon)', () => {
  beforeAll(async () => {
    const [{ db }, { auth }, assessment] = await Promise.all([
      import('@/platform/db/client'),
      import('@/platform/auth/server'),
      import('@/modules/assessment/service'),
    ]);
    harness = {
      db,
      auth,
      startAttempt: assessment.startAttempt,
      submitAttempt: assessment.submitAttempt,
      grantRetake: assessment.grantRetake,
      voidAttempt: assessment.voidAttempt,
      getAttemptState: assessment.getAttemptState as GetAttemptState,
      reviewAttempt: assessment.reviewAttempt,
    };

    const teacherEmail = `guru-c0503-${RUN}@example.test`;
    const colleagueEmail = `guru-lain-c0503-${RUN}@example.test`;
    const teacherSecret = 'rahasia-guru-c0503';
    const colleagueSecret = 'rahasia-kolega-c0503';
    const studentOneSecret = 'rahasia-siswa-satu-c0503';
    const studentTwoSecret = 'rahasia-siswa-dua-c0503';
    const studentThreeSecret = 'rahasia-siswa-tiga-c0503';
    const studentFourSecret = 'rahasia-siswa-empat-c0503';

    const userRows = await harness.db
      .insert(users)
      .values([
        { name: 'Guru C05-03', email: teacherEmail, role: 'teacher', status: 'active' },
        { name: 'Guru lain C05-03', email: colleagueEmail, role: 'teacher', status: 'active' },
        { name: 'Siswa satu C05-03', username_nisn: `A1${RUN}`, role: 'student' },
        { name: 'Siswa dua C05-03', username_nisn: `A2${RUN}`, role: 'student' },
        { name: 'Siswa tiga C05-03', username_nisn: `A3${RUN}`, role: 'student' },
        { name: 'Siswa empat C05-03', username_nisn: `A4${RUN}`, role: 'student' },
      ])
      .returning({ id: users.id });
    const [teacherId, colleagueId, studentOneId, studentTwoId, studentThreeId, studentFourId] =
      userRows.map((row) => row.id) as [string, string, string, string, string, string];

    const hashes = await Promise.all(
      [
        teacherSecret,
        colleagueSecret,
        studentOneSecret,
        studentTwoSecret,
        studentThreeSecret,
        studentFourSecret,
      ].map((secret) => hashCredential(secret)),
    );
    await harness.db.insert(accounts).values(
      [
        teacherId,
        colleagueId,
        studentOneId,
        studentTwoId,
        studentThreeId,
        studentFourId,
      ].map((userId, index) => ({
        user_id: userId,
        provider_id: 'credential',
        account_id: userId,
        password_hash: hashes[index] ?? '',
        password_updated_at: new Date(),
      })),
    );

    const [subject] = await harness.db
      .insert(subjects)
      .values({ code: `C0503${RUN}`.toUpperCase(), name: `Dasar Listrik C05-03 ${RUN}` })
      .returning({ id: subjects.id });
    const [year] = await harness.db
      .insert(academicYears)
      .values({
        name: `TA C05-03 ${RUN}`,
        starts_on: new Date('2026-07-01'),
        ends_on: new Date('2027-06-30'),
      })
      .returning({ id: academicYears.id });
    const [klass] = await harness.db
      .insert(classes)
      .values({
        name: `X C05-03 ${RUN}`,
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
      studentOneSecret,
      studentTwoSecret,
      studentThreeSecret,
      studentFourSecret,
      teacherId,
      colleagueId,
      studentOneId,
      studentTwoId,
      studentThreeId,
      studentFourId,
      subjectId: subject?.id ?? '',
      academicYearId: year?.id ?? '',
      classId: klass?.id ?? '',
      assessmentId: '',
      questionOneId: '',
      questionTwoId: '',
      questionOneCorrectId: '',
      questionTwoWrongId: '',
    };

    const now = Date.now();
    await harness.db.insert(classEnrollments).values([
      { class_id: fixtures.classId, student_id: studentOneId },
      { class_id: fixtures.classId, student_id: studentTwoId },
      { class_id: fixtures.classId, student_id: studentFourId },
      {
        class_id: fixtures.classId,
        student_id: studentThreeId,
        enrolled_at: new Date(now - 7_200_000),
        removed_at: new Date(now - 3_600_000),
      },
    ]);

    teacherHeaders = await sessionHeaders(teacherEmail, teacherSecret);
    colleagueHeaders = await sessionHeaders(colleagueEmail, colleagueSecret);
    studentOneHeaders = await studentHeaders(`A1${RUN}`, studentOneSecret);
    studentTwoHeaders = await studentHeaders(`A2${RUN}`, studentTwoSecret);
    studentThreeHeaders = await studentHeaders(`A3${RUN}`, studentThreeSecret);
    studentFourHeaders = await studentHeaders(`A4${RUN}`, studentFourSecret);

    const assessmentId = await createAssessment();
    const questionOneId = await createQuestion(assessmentId, 1, '2.50');
    const questionTwoId = await createQuestion(assessmentId, 2, '1.00');
    const questionOneOptions = await createOptions(questionOneId, 'A');
    const questionTwoOptions = await createOptions(questionTwoId, 'C');
    fixtures = {
      ...fixtures,
      assessmentId,
      questionOneId,
      questionTwoId,
      questionOneCorrectId: questionOneOptions.get('A') ?? '',
      questionTwoWrongId: questionTwoOptions.get('B') ?? '',
    };
  });

  afterAll(async () => {
    if (!harness || !fixtures) return;
    const assessmentIdList = assessmentIds.filter((id) => id !== '');
    const attemptIdList = attemptIds.filter((id) => id !== '');
    if (assessmentIdList.length > 0) {
      await harness.db
        .delete(retakeApprovals)
        .where(inArray(retakeApprovals.assessment_id, assessmentIdList));
    }
    if (attemptIdList.length > 0) {
      await harness.db
        .delete(studentAnswers)
        .where(inArray(studentAnswers.attempt_id, attemptIdList));
      await harness.db
        .delete(assessmentResults)
        .where(inArray(assessmentResults.attempt_id, attemptIdList));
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
        fixtures.studentFourId,
      ]),
    );
    await harness.db.delete(subjects).where(eq(subjects.id, fixtures.subjectId));
  });

  it('I-504: starts with a computed expiry, snapshotted class and key-free items', async () => {
    const started = await harness.startAttempt(studentOneHeaders, {
      assessment_id: fixtures.assessmentId,
    });
    attemptIds.push(started.attempt_id);
    studentOneAttemptId = started.attempt_id;
    expect(started.outcome).toBe('started');
    const remaining = started.expires_at.getTime() - Date.now();
    expect(remaining).toBeGreaterThan(590_000);
    expect(remaining).toBeLessThan(610_000);

    const row = await attemptRow(started.attempt_id);
    expect(row?.class_id).toBe(fixtures.classId);
    expect(row?.attempt_number).toBe(1);
    expect(row?.status).toBe('in_progress');

    expect(started.items.map((item) => item.order_index)).toEqual([1, 2]);
    expect(started.items[0]?.options.map((option) => option.label)).toEqual(['A', 'B', 'C', 'D']);
    const serialized = JSON.stringify(started.items);
    expect(serialized).not.toContain('is_correct');
    expect(serialized).not.toContain('distractor_diagnosis');

    const resumed = await harness.startAttempt(studentOneHeaders, {
      assessment_id: fixtures.assessmentId,
    });
    expect(resumed.outcome).toBe('existing');
    expect(resumed.attempt_id).toBe(started.attempt_id);

    const notEnrolled = await refusalOf(() =>
      harness.startAttempt(studentThreeHeaders, { assessment_id: fixtures.assessmentId }),
    );
    expect(notEnrolled.code).toBe('NOT_FOUND');

    const draftId = await createAssessment({ status: 'draft', published_at: null });
    const draft = await refusalOf(() =>
      harness.startAttempt(studentOneHeaders, { assessment_id: draftId }),
    );
    expect(draft.code).toBe('NOT_FOUND');

    const later = Date.now() + 3_600_000;
    const futureId = await createAssessment({
      opens_at: new Date(later),
      closes_at: new Date(later + 3_600_000),
      published_at: new Date(),
    });
    const closed = await refusalOf(() =>
      harness.startAttempt(studentOneHeaders, { assessment_id: futureId }),
    );
    expect(closed.code).toBe('ASSESSMENT_CLOSED');
  });

  it('I-505: two concurrent starts produce one attempt and return it twice', async () => {
    const [first, second] = await Promise.all([
      harness.startAttempt(studentTwoHeaders, { assessment_id: fixtures.assessmentId }),
      harness.startAttempt(studentTwoHeaders, { assessment_id: fixtures.assessmentId }),
    ]);
    attemptIds.push(first.attempt_id);
    expect(second.attempt_id).toBe(first.attempt_id);
    studentTwoAttemptId = first.attempt_id;
    const [row] = await harness.db
      .select({ value: count() })
      .from(assessmentAttempts)
      .where(
        and(
          eq(assessmentAttempts.assessment_id, fixtures.assessmentId),
          eq(assessmentAttempts.student_id, fixtures.studentTwoId),
        ),
      );
    expect(Number(row?.value ?? 0)).toBe(1);
  });

  it('I-506: sweeps an expired attempt and refuses a retake without an approval', async () => {
    const now = Date.now();
    await harness.db
      .update(assessmentAttempts)
      .set({
        started_at: new Date(now - 7_200_000),
        expires_at: new Date(now - 3_600_000),
      })
      .where(eq(assessmentAttempts.id, studentOneAttemptId));

    const refusal = await refusalOf(() =>
      harness.startAttempt(studentOneHeaders, { assessment_id: fixtures.assessmentId }),
    );
    expect(refusal.code).toBe('CONFLICT');
    expect((await attemptRow(studentOneAttemptId))?.status).toBe('expired');

    const forged = await refusalOf(() =>
      harness.startAttempt(studentOneHeaders, {
        assessment_id: fixtures.assessmentId,
        now: new Date('2020-01-01T00:00:00.000Z'),
        expires_at: new Date('2030-01-01T00:00:00.000Z'),
      }),
    );
    expect(forged.code).toBe('CONFLICT');
  });

  it('I-509: a retake needs enrollment, an attempt and no pending approval', async () => {
    const notEnrolled = await refusalOf(() =>
      harness.grantRetake(teacherHeaders, {
        assessment_id: fixtures.assessmentId,
        student_id: fixtures.studentThreeId,
      }),
    );
    expect(notEnrolled.code).toBe('NOT_FOUND');

    const noAttempt = await refusalOf(() =>
      harness.grantRetake(teacherHeaders, {
        assessment_id: fixtures.assessmentId,
        student_id: fixtures.studentFourId,
      }),
    );
    expect(noAttempt.code).toBe('NOT_FOUND');

    const granted = await harness.grantRetake(teacherHeaders, {
      assessment_id: fixtures.assessmentId,
      student_id: fixtures.studentOneId,
    });
    expect(granted.approval_id).not.toBe('');

    const pending = await refusalOf(() =>
      harness.grantRetake(teacherHeaders, {
        assessment_id: fixtures.assessmentId,
        student_id: fixtures.studentOneId,
      }),
    );
    expect(pending.code).toBe('CONFLICT');

    const retake = await harness.startAttempt(studentOneHeaders, {
      assessment_id: fixtures.assessmentId,
    });
    attemptIds.push(retake.attempt_id);
    retakeAttemptId = retake.attempt_id;
    expect(retake.outcome).toBe('started');
    expect((await attemptRow(retake.attempt_id))?.attempt_number).toBe(2);

    const [approval] = await harness.db
      .select({ used_by_attempt_id: retakeApprovals.used_by_attempt_id })
      .from(retakeApprovals)
      .where(
        and(
          eq(retakeApprovals.assessment_id, fixtures.assessmentId),
          eq(retakeApprovals.student_id, fixtures.studentOneId),
        ),
      );
    expect(approval?.used_by_attempt_id).toBe(retake.attempt_id);

    const existing = await harness.startAttempt(studentOneHeaders, {
      assessment_id: fixtures.assessmentId,
    });
    expect(existing.outcome).toBe('existing');
    expect(existing.attempt_id).toBe(retake.attempt_id);
  });

  it('I-507: writes answers and one result atomically, replays it and refuses another key', async () => {
    const key = `submit-${RUN}-0001`;
    const submitted = await harness.submitAttempt(studentTwoHeaders, {
      attempt_id: studentTwoAttemptId,
      answers: [
        {
          question_id: fixtures.questionOneId,
          selected_option_id: fixtures.questionOneCorrectId,
        },
        {
          question_id: fixtures.questionTwoId,
          selected_option_id: fixtures.questionTwoWrongId,
        },
      ],
      idempotency_key: key,
    });

    expect(submitted.result.score).toBe('2.50');
    expect(submitted.result.max_score).toBe('3.50');
    expect(submitted.result.percentage).toBe('71.43');
    expect(submitted.result.correct_count).toBe(1);
    expect(submitted.result.total_count).toBe(2);
    expect(submitted.result.algorithm_version).toBe('scoring@1.0.0');

    const attempt = await attemptRow(studentTwoAttemptId);
    expect(attempt?.status).toBe('submitted');
    expect(attempt?.submit_idempotency_key).toBe(key);
    expect(await answerCount(studentTwoAttemptId)).toBe(2);
    expect(await resultCount(studentTwoAttemptId)).toBe(1);

    const replay = await harness.submitAttempt(studentTwoHeaders, {
      attempt_id: studentTwoAttemptId,
      answers: [],
      idempotency_key: key,
    });
    expect(replay.result.score).toBe(submitted.result.score);
    expect(replay.result.max_score).toBe(submitted.result.max_score);
    expect(replay.result.percentage).toBe(submitted.result.percentage);
    expect(replay.result.correct_count).toBe(submitted.result.correct_count);
    expect(replay.result.total_count).toBe(submitted.result.total_count);
    expect(replay.result.algorithm_version).toBe(submitted.result.algorithm_version);
    expect(await resultCount(studentTwoAttemptId)).toBe(1);

    const differentKey = await refusalOf(() =>
      harness.submitAttempt(studentTwoHeaders, {
        attempt_id: studentTwoAttemptId,
        answers: [],
        idempotency_key: `submit-${RUN}-0002`,
      }),
    );
    expect(differentKey.code).toBe('CONFLICT');
    expect(
      (differentKey as AppError & { readonly result?: { readonly score?: string } }).result
        ?.score,
    ).toBe('2.50');
  });

  it('I-507: rolls back a failed scorer and closes an expiry with no saved answers', async () => {
    const throwingDeps: SubmitAttemptDeps = {
      scoreAttempt: async () => {
        throw new Error('forced scorer failure');
      },
    };
    await expect(
      harness.submitAttempt(
        studentOneHeaders,
        {
          attempt_id: retakeAttemptId,
          answers: [],
          idempotency_key: `submit-${RUN}-0003`,
        },
        throwingDeps,
      ),
    ).rejects.toThrow('forced scorer failure');

    expect((await attemptRow(retakeAttemptId))?.status).toBe('in_progress');
    expect(await answerCount(retakeAttemptId)).toBe(0);
    expect(await resultCount(retakeAttemptId)).toBe(0);

    const now = Date.now();
    await harness.db
      .update(assessmentAttempts)
      .set({
        started_at: new Date(now - 7_200_000),
        expires_at: new Date(now - 3_600_000),
      })
      .where(eq(assessmentAttempts.id, retakeAttemptId));

    const closed = await refusalOf(() =>
      harness.submitAttempt(studentOneHeaders, {
        attempt_id: retakeAttemptId,
        answers: [],
        idempotency_key: `submit-${RUN}-0004`,
      }),
    );
    expect(closed.code).toBe('ASSESSMENT_CLOSED');
    expect((await attemptRow(retakeAttemptId))?.status).toBe('expired');
    expect(await resultCount(retakeAttemptId)).toBe(0);
  });

  it('I-508: ignores forged score fields and isolates a fresh read from a mutated response', async () => {
    const started = await harness.startAttempt(studentFourHeaders, {
      assessment_id: fixtures.assessmentId,
    });
    attemptIds.push(started.attempt_id);

    const submitted = await harness.submitAttempt(studentFourHeaders, {
      attempt_id: started.attempt_id,
      score: '999.99',
      percentage: '100.00',
      answers: [
        {
          question_id: fixtures.questionOneId,
          selected_option_id: fixtures.questionOneCorrectId,
          is_correct: true,
          points: '999.00',
        },
        {
          question_id: fixtures.questionTwoId,
          selected_option_id: fixtures.questionTwoWrongId,
          is_correct: true,
          points: '999.00',
        },
      ],
      idempotency_key: `submit-${RUN}-tamper`,
    });

    expect(submitted.result.score).toBe('2.50');
    expect(submitted.result.max_score).toBe('3.50');
    expect(submitted.result.percentage).toBe('71.43');
    expect(submitted.result.correct_count).toBe(1);
    expect(submitted.result.total_count).toBe(2);

    const scoring = await import('@/modules/assessment/scoring');
    const recomputed = await harness.db.transaction((tx) =>
      scoring.scoreStoredAttempt(tx, started.attempt_id),
    );
    const [storedRow] = await harness.db
      .select({
        score: assessmentResults.score,
        max_score: assessmentResults.max_score,
        percentage: assessmentResults.percentage,
        correct_count: assessmentResults.correct_count,
        total_count: assessmentResults.total_count,
        algorithm_version: assessmentResults.algorithm_version,
      })
      .from(assessmentResults)
      .where(eq(assessmentResults.attempt_id, started.attempt_id))
      .limit(1);
    expect(storedRow?.score).toBe(recomputed.score);
    expect(storedRow?.max_score).toBe(recomputed.max_score);
    expect(storedRow?.percentage).toBe(recomputed.percentage);
    expect(storedRow?.correct_count).toBe(recomputed.correct_count);
    expect(storedRow?.total_count).toBe(recomputed.total_count);
    expect(storedRow?.algorithm_version).toBe(recomputed.algorithm_version);

    const storedAnswers = await harness.db
      .select({
        question_id: studentAnswers.question_id,
        is_correct: studentAnswers.is_correct,
      })
      .from(studentAnswers)
      .where(eq(studentAnswers.attempt_id, started.attempt_id));
    const verdictByQuestion = new Map(
      storedAnswers.map((answer) => [answer.question_id, answer.is_correct] as const),
    );
    expect(verdictByQuestion.get(fixtures.questionOneId)).toBe(true);
    expect(verdictByQuestion.get(fixtures.questionTwoId)).toBe(false);

    const mutable = submitted.result as unknown as {
      score: string;
      percentage: string;
    };
    mutable.score = '0.00';
    mutable.percentage = '0.00';

    const fresh = await harness.reviewAttempt(
      { userId: fixtures.studentFourId, role: 'student', status: 'active' },
      { attemptId: started.attempt_id },
    );
    expect(fresh.result?.score).toBe('2.50');
    expect(fresh.result?.percentage).toBe('71.43');
    expect((fresh as AttemptReviewProjection).items[0]?.selected_option_id).toBe(
      fixtures.questionOneCorrectId,
    );
  });

  it('I-510: bounds the void reason, enforces ownership and retains the result', async () => {
    const shortReason = await refusalOf(() =>
      harness.voidAttempt(teacherHeaders, {
        attempt_id: studentTwoAttemptId,
        reason: 'pendek',
      }),
    );
    expect(shortReason.code).toBe('VALIDATION_FAILED');

    const foreign = await refusalOf(() =>
      harness.voidAttempt(colleagueHeaders, {
        attempt_id: studentTwoAttemptId,
        reason: 'Percobaan ini perlu dibatalkan karena kesalahan teknis.',
      }),
    );
    expect(foreign.code).toBe('NOT_FOUND');

    const voided = await harness.voidAttempt(teacherHeaders, {
      attempt_id: studentTwoAttemptId,
      reason: 'Percobaan ini perlu dibatalkan karena kesalahan teknis.',
    });
    expect(voided.ok).toBe(true);
    expect((await attemptRow(studentTwoAttemptId))?.status).toBe('voided');
    expect(await resultCount(studentTwoAttemptId)).toBe(1);

    expect(
      (
        await harness.voidAttempt(teacherHeaders, {
          attempt_id: studentTwoAttemptId,
          reason: 'Percobaan ini sudah dibatalkan sebelumnya.',
        })
      ).ok,
    ).toBe(true);

    const state = await harness.getAttemptState(
      { userId: fixtures.studentTwoId, role: 'student', status: 'active' },
      { assessmentId: fixtures.assessmentId },
    );
    expect(state?.status).toBe('voided');
    const foreignState = await harness.getAttemptState(
      { userId: fixtures.studentThreeId, role: 'student', status: 'active' },
      { assessmentId: fixtures.assessmentId },
    );
    expect(foreignState).toBeNull();
  });

  it('I-511: foreign actors and a forced credential change are refused', async () => {
    const foreignSubmit = await refusalOf(() =>
      harness.submitAttempt(studentThreeHeaders, {
        attempt_id: studentTwoAttemptId,
        answers: [],
        idempotency_key: `submit-${RUN}-0005`,
      }),
    );
    expect(foreignSubmit.code).toBe('NOT_FOUND');

    const teacherStart = await refusalOf(() =>
      harness.startAttempt(teacherHeaders, { assessment_id: fixtures.assessmentId }),
    );
    expect(teacherStart.code).toBe('FORBIDDEN');

    const foreignGrant = await refusalOf(() =>
      harness.grantRetake(colleagueHeaders, {
        assessment_id: fixtures.assessmentId,
        student_id: fixtures.studentOneId,
      }),
    );
    expect(foreignGrant.code).toBe('NOT_FOUND');

    await harness.db
      .update(users)
      .set({ must_change_credential: true })
      .where(eq(users.id, fixtures.studentFourId));
    try {
      const forced = await refusalOf(() =>
        harness.startAttempt(studentFourHeaders, { assessment_id: fixtures.assessmentId }),
      );
      expect(forced.code).toBe('FORBIDDEN');
    } finally {
      await harness.db
        .update(users)
        .set({ must_change_credential: false })
        .where(eq(users.id, fixtures.studentFourId));
    }
  });

  it('I-512: gates review keys on closure and non-open attempts, and scans serialized payloads', async () => {
    const assessmentId = await createAssessment();
    const questionId = await createQuestion(assessmentId, 1, '2.00');
    const options = await createOptions(questionId, 'A');
    const correctId = options.get('A') ?? '';
    const wrongId = options.get('B') ?? '';

    const submittedAttempt = await harness.startAttempt(studentFourHeaders, {
      assessment_id: assessmentId,
    });
    attemptIds.push(submittedAttempt.attempt_id);
    await harness.submitAttempt(studentFourHeaders, {
      attempt_id: submittedAttempt.attempt_id,
      answers: [{ question_id: questionId, selected_option_id: wrongId }],
      idempotency_key: `submit-${RUN}-review-1`,
    });

    const openAttempt = await harness.startAttempt(studentOneHeaders, {
      assessment_id: assessmentId,
    });
    attemptIds.push(openAttempt.attempt_id);

    const studentFour = {
      userId: fixtures.studentFourId,
      role: 'student' as const,
      status: 'active' as const,
    };
    const studentOne = {
      userId: fixtures.studentOneId,
      role: 'student' as const,
      status: 'active' as const,
    };
    const teacher = {
      userId: fixtures.teacherId,
      role: 'teacher' as const,
      status: 'active' as const,
    };
    const foreignTeacher = {
      userId: fixtures.colleagueId,
      role: 'teacher' as const,
      status: 'active' as const,
    };

    const openReview = (await harness.reviewAttempt(studentFour, {
      attemptId: submittedAttempt.attempt_id,
    })) as AttemptReviewProjection;
    expect(openReview.keys_revealed).toBe(false);
    expect(openReview.items[0]?.selected_option_id).toBe(wrongId);
    expect('correct_option_id' in (openReview.items[0] ?? {})).toBe(false);
    const openSerialized = JSON.stringify(openReview);
    expect(openSerialized).not.toContain('is_correct');
    expect(openSerialized).not.toContain('distractor_diagnosis');
    expect(openSerialized).not.toContain(DIAGNOSIS);

    const openTeacherReview = (await harness.reviewAttempt(teacher, {
      attemptId: submittedAttempt.attempt_id,
    })) as TeacherResultsProjection;
    expect(openTeacherReview.keys_revealed).toBe(false);
    const openTeacherSerialized = JSON.stringify(openTeacherReview);
    expect(openTeacherSerialized).not.toContain('is_correct');
    expect(openTeacherSerialized).not.toContain('distractor_diagnosis');
    expect(openTeacherSerialized).not.toContain(DIAGNOSIS);

    const foreign = await refusalOf(() =>
      harness.reviewAttempt(foreignTeacher, { attemptId: submittedAttempt.attempt_id }),
    );
    expect(foreign.code).toBe('NOT_FOUND');
    const foreignStudent = await refusalOf(() =>
      harness.reviewAttempt(studentOne, { attemptId: submittedAttempt.attempt_id }),
    );
    expect(foreignStudent.code).toBe('NOT_FOUND');

    await harness.db
      .update(assessments)
      .set({ status: 'closed' })
      .where(eq(assessments.id, assessmentId));

    const closedReview = (await harness.reviewAttempt(studentFour, {
      attemptId: submittedAttempt.attempt_id,
    })) as AttemptReviewProjection;
    expect(closedReview.keys_revealed).toBe(true);
    expect(closedReview.items[0]?.correct_option_id).toBe(correctId);
    const closedOptions = new Map(
      (closedReview.items[0]?.options ?? []).map((option) => [option.id, option] as const),
    );
    expect(closedOptions.get(wrongId)?.distractor_diagnosis).toContain(DIAGNOSIS);
    expect('distractor_diagnosis' in (closedOptions.get(correctId) ?? {})).toBe(false);
    expect(JSON.stringify(closedReview)).not.toContain('is_correct');

    const inProgressReview = (await harness.reviewAttempt(studentOne, {
      attemptId: openAttempt.attempt_id,
    })) as AttemptReviewProjection;
    expect(inProgressReview.keys_revealed).toBe(false);
    expect('correct_option_id' in (inProgressReview.items[0] ?? {})).toBe(false);
    const inProgressSerialized = JSON.stringify(inProgressReview);
    expect(inProgressSerialized).not.toContain('is_correct');
    expect(inProgressSerialized).not.toContain('distractor_diagnosis');
    expect(inProgressSerialized).not.toContain(DIAGNOSIS);

    const closedTeacherReview = (await harness.reviewAttempt(teacher, {
      attemptId: submittedAttempt.attempt_id,
    })) as TeacherResultsProjection;
    expect(closedTeacherReview.keys_revealed).toBe(true);
    const closedTeacherOptions = new Map(
      (closedTeacherReview.items[0]?.options ?? []).map(
        (option) => [option.id, option] as const,
      ),
    );
    expect(closedTeacherOptions.get(correctId)?.is_correct).toBe(true);
    expect(closedTeacherOptions.get(wrongId)?.is_correct).toBe(false);
    expect(closedTeacherOptions.get(wrongId)?.distractor_diagnosis).toContain(DIAGNOSIS);
  });
});