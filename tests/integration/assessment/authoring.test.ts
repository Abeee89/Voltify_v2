/*
 * I-501 and I-502 of M05 C05-01 (`TEST-PLAN.md` §1.2):
 *   1. the draft gate and the atomic four-option replacement, exercised through the operations;
 *   2. every documented database constraint of the assessment schema refusing its violation.
 *
 * BLOCKED without `DATABASE_URL` and `AUTH_SECRET`; the suite self-skips and names the requirement.
 * Fixtures carry a per-run suffix and are deleted in `afterAll`, so a disposable branch is left as
 * it was found.
 */

import { eq, inArray } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { hashCredential } from '@/platform/auth/credential-hash';
import {
  academicYears,
  accounts,
  assessmentAttempts,
  assessmentResults,
  assessments,
  classes,
  questionIndicators,
  questionOptions,
  questions,
  retakeApprovals,
  studentAnswers,
  subjects,
  users,
  type NewAssessment,
  type NewQuestion,
} from '@/platform/db/schema';
import { AppError } from '@/platform/errors/app-error';
import type { Auth } from '@/platform/auth/server';
import type { Db } from '@/platform/db/client';

const configured = Boolean(process.env.DATABASE_URL && process.env.AUTH_SECRET);
const suite = configured ? describe : describe.skip;

const RUN = `${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)
  .toString(36)
  .padStart(3, '0')}`;

const OPENS_AT = '2026-12-20T01:00:00.000Z';
const CLOSES_AT = '2026-12-20T02:00:00.000Z';
const DIAGNOSIS = 'Mengira arus berbanding lurus dengan hambatan.';

type SaveMeta = (headers: Headers, input: unknown) => Promise<{ readonly assessment_id: string }>;
type SaveQuestion = (headers: Headers, input: unknown) => Promise<{ readonly question_id: string }>;
type SaveOptions = (headers: Headers, input: unknown) => Promise<{ readonly ok: true }>;
type DeleteQuestion = (headers: Headers, input: unknown) => Promise<{ readonly ok: true }>;

interface Harness {
  readonly db: Db;
  readonly auth: Auth;
  readonly saveMeta: SaveMeta;
  readonly saveQuestion: SaveQuestion;
  readonly saveOptions: SaveOptions;
  readonly deleteQuestion: DeleteQuestion;
}

let harness: Harness;
let fixtures: {
  readonly teacherEmail: string;
  readonly teacherSecret: string;
  readonly colleagueEmail: string;
  readonly colleagueSecret: string;
  readonly studentEmail: string;
  readonly studentSecret: string;
  readonly teacherId: string;
  readonly colleagueId: string;
  readonly studentId: string;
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

async function refusalOf(run: () => Promise<unknown>): Promise<AppError> {
  try {
    await run();
  } catch (error) {
    if (error instanceof AppError) return error;
    throw error;
  }
  throw new Error('the call was expected to be refused');
}

function failureOf(error: unknown): { code?: string; constraint?: string } {
  let current: unknown = error;
  for (let depth = 0; depth < 5; depth += 1) {
    if (typeof current !== 'object' || current === null) return {};
    const candidate = current as { code?: unknown; constraint?: unknown; cause?: unknown };
    if (typeof candidate.code === 'string') {
      return {
        code: candidate.code,
        constraint: typeof candidate.constraint === 'string' ? candidate.constraint : undefined,
      };
    }
    current = candidate.cause;
  }
  return {};
}

async function violationOf(run: () => Promise<unknown>): Promise<{ code?: string; constraint?: string }> {
  try {
    await run();
  } catch (error) {
    return failureOf(error);
  }
  throw new Error('the statement was expected to violate a constraint');
}

function metaInput(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    class_id: fixtures.classId,
    type: 'quiz',
    title: `Kuis C05-01 ${RUN}`,
    opens_at: OPENS_AT,
    closes_at: CLOSES_AT,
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

function optionSet(overrides: { readonly correct?: 'A' | 'B' | 'C' | 'D' } = {}) {
  const correct = overrides.correct ?? 'A';
  return ['A', 'B', 'C', 'D'].map((label) => ({
    label,
    text_markdown: `Pilihan ${label} ${RUN}`,
    is_correct: label === correct,
    ...(label === correct ? {} : { distractor_diagnosis: `${DIAGNOSIS} (${label})` }),
  }));
}

async function createAssessmentRow(overrides: Partial<NewAssessment> = {}): Promise<string> {
  const [row] = await harness.db
    .insert(assessments)
    .values({
      class_id: fixtures.classId,
      type: 'quiz',
      title: `Asesmen langsung ${assessmentIds.length + 1} ${RUN}`,
      opens_at: new Date(OPENS_AT),
      closes_at: new Date(CLOSES_AT),
      created_by: fixtures.teacherId,
      ...overrides,
    })
    .returning({ id: assessments.id });
  if (row === undefined) throw new Error('assessment fixture insert returned no row');
  assessmentIds.push(row.id);
  return row.id;
}

async function createQuestionRow(
  assessmentId: string,
  overrides: Partial<NewQuestion> = {},
): Promise<string> {
  const [row] = await harness.db
    .insert(questions)
    .values({
      assessment_id: assessmentId,
      topic_tag: 'hukum-ohm',
      cognitive_level: 'c1',
      stem_markdown: 'Soal fixture.',
      points: '1.00',
      order_index: 1,
      ...overrides,
    })
    .returning({ id: questions.id });
  if (row === undefined) throw new Error('question fixture insert returned no row');
  return row.id;
}

suite(
  'Assessment authoring integration: draft gate, option replacement and schema constraints (needs Neon)',
  () => {
    let teacherHeaders: Headers;
    let colleagueHeaders: Headers;
    let assessmentId = '';
    let questionId = '';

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
        deleteQuestion: assessment.deleteQuestion,
      };

      const teacherEmail = `guru-c0501-${RUN}@example.test`;
      const colleagueEmail = `guru-lain-c0501-${RUN}@example.test`;
      const studentEmail = `siswa-c0501-${RUN}@example.test`;
      const teacherSecret = 'rahasia-guru-c0501';
      const colleagueSecret = 'rahasia-kolega-c0501';
      const studentSecret = 'rahasia-siswa-c0501';

      const userRows = await db
        .insert(users)
        .values([
          { name: 'Guru C05-01', email: teacherEmail, role: 'teacher', status: 'active' },
          { name: 'Guru lain C05-01', email: colleagueEmail, role: 'teacher', status: 'active' },
          { name: 'Siswa C05-01', email: studentEmail, role: 'student', status: 'active' },
        ])
        .returning({ id: users.id });
      const [teacherId, colleagueId, studentId] = userRows.map((row) => row.id) as [
        string,
        string,
        string,
      ];
      const hashes = await Promise.all(
        [teacherSecret, colleagueSecret, studentSecret].map((secret) => hashCredential(secret)),
      );
      await db.insert(accounts).values(
        userRows.map((row, index) => ({
          user_id: row.id,
          provider_id: 'credential',
          account_id: row.id,
          password_hash: hashes[index] ?? '',
          password_updated_at: new Date(),
        })),
      );

      const [subject] = await db
        .insert(subjects)
        .values({ code: `C0501${RUN}`.toUpperCase(), name: `Dasar Listrik C05-01 ${RUN}` })
        .returning({ id: subjects.id });
      const [year] = await db
        .insert(academicYears)
        .values({
          name: `TA C05-01 ${RUN}`,
          starts_on: new Date('2026-07-01'),
          ends_on: new Date('2027-06-30'),
        })
        .returning({ id: academicYears.id });
      const [klass] = await db
        .insert(classes)
        .values({
          name: `X C05-01 ${RUN}`,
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
        studentEmail,
        studentSecret,
        teacherId,
        colleagueId,
        studentId,
        subjectId: subject?.id ?? '',
        academicYearId: year?.id ?? '',
        classId: klass?.id ?? '',
      };

      teacherHeaders = await sessionHeaders(teacherEmail, teacherSecret);
      colleagueHeaders = await sessionHeaders(colleagueEmail, colleagueSecret);
    });

    afterAll(async () => {
      if (!harness || !fixtures) return;
      const assessmentIdList = assessmentIds.filter((id) => id !== '');
      const attemptIdList = attemptIds.filter((id) => id !== '');
      if (attemptIdList.length > 0) {
        await harness.db
          .delete(studentAnswers)
          .where(inArray(studentAnswers.attempt_id, attemptIdList));
      }
      if (assessmentIdList.length > 0) {
        await harness.db
          .delete(retakeApprovals)
          .where(inArray(retakeApprovals.assessment_id, assessmentIdList));
      }
      if (attemptIdList.length > 0) {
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
      await harness.db.delete(classes).where(eq(classes.id, fixtures.classId));
      await harness.db.delete(academicYears).where(eq(academicYears.id, fixtures.academicYearId));
      await harness.db.delete(users).where(
        inArray(users.id, [fixtures.teacherId, fixtures.colleagueId, fixtures.studentId]),
      );
      await harness.db.delete(subjects).where(eq(subjects.id, fixtures.subjectId));
    });

    it('I-501: creates a draft assessment and a question whose stem is sanitised', async () => {
      const created = await harness.saveMeta(teacherHeaders, metaInput());
      assessmentId = created.assessment_id;
      assessmentIds.push(assessmentId);
      expect(assessmentId).toMatch(/^[0-9a-f-]{36}$/);

      const [storedAssessment] = await harness.db
        .select({ status: assessments.status, created_by: assessments.created_by })
        .from(assessments)
        .where(eq(assessments.id, assessmentId));
      expect(storedAssessment).toMatchObject({
        status: 'draft',
        created_by: fixtures.teacherId,
      });

      const saved = await harness.saveQuestion(
        teacherHeaders,
        questionInput(assessmentId, {
          stem_markdown: '<script>alert(1)</script>Hitung **arus** listrik.',
        }),
      );
      questionId = saved.question_id;
      expect(questionId).toMatch(/^[0-9a-f-]{36}$/);

      const [storedQuestion] = await harness.db
        .select({ stem: questions.stem_markdown, points: questions.points })
        .from(questions)
        .where(eq(questions.id, questionId));
      expect(storedQuestion?.stem).toBe('Hitung **arus** listrik.');
      expect(storedQuestion?.points).toBe('2.50');
    });

    it('I-501: saves four options and replaces the indicator set without leftovers', async () => {
      await harness.saveOptions(teacherHeaders, {
        question_id: questionId,
        options: optionSet(),
      });

      const options = await harness.db
        .select({
          label: questionOptions.label,
          is_correct: questionOptions.is_correct,
          diagnosis: questionOptions.distractor_diagnosis,
        })
        .from(questionOptions)
        .where(eq(questionOptions.question_id, questionId));
      expect(options).toHaveLength(4);
      expect(options.filter((option) => option.is_correct)).toHaveLength(1);
      expect(options.find((option) => option.is_correct)?.diagnosis).toBeNull();

      await harness.saveQuestion(
        teacherHeaders,
        questionInput(assessmentId, {
          question_id: questionId,
          points: 3.5,
          indicators: [
            { indicator_code: 'IND-02', indicator_text: 'Menerapkan Hukum Ohm.' },
            { indicator_code: 'IND-03', indicator_text: 'Menghitung hambatan.' },
          ],
        }),
      );
      const indicators = await harness.db
        .select({ code: questionIndicators.indicator_code })
        .from(questionIndicators)
        .where(eq(questionIndicators.question_id, questionId));
      expect(indicators.map((row) => row.code).sort()).toEqual(['IND-02', 'IND-03']);
      const [updatedQuestion] = await harness.db
        .select({ points: questions.points })
        .from(questions)
        .where(eq(questions.id, questionId));
      expect(updatedQuestion?.points).toBe('3.50');

      await harness.saveOptions(teacherHeaders, {
        question_id: questionId,
        options: optionSet({ correct: 'C' }).map((option) => ({
          ...option,
          text_markdown: `Pilihan ${option.label} setelah revisi ${RUN}`,
        })),
      });
      const replaced = await harness.db
        .select({
          label: questionOptions.label,
          text: questionOptions.text_markdown,
          is_correct: questionOptions.is_correct,
        })
        .from(questionOptions)
        .where(eq(questionOptions.question_id, questionId));
      expect(replaced).toHaveLength(4);
      expect(replaced.every((option) => option.text.includes('setelah revisi'))).toBe(true);
      expect(replaced.find((option) => option.is_correct)?.label).toBe('C');
    });

    it('I-501: refuses an invalid option set without touching the stored four', async () => {
      const before = await harness.db
        .select({ label: questionOptions.label, text: questionOptions.text_markdown })
        .from(questionOptions)
        .where(eq(questionOptions.question_id, questionId));

      const twoCorrect = optionSet().map((option, index) => ({
        ...option,
        is_correct: index <= 1,
        ...(index <= 1 ? { distractor_diagnosis: undefined } : {}),
      }));
      const refusal = await refusalOf(() =>
        harness.saveOptions(teacherHeaders, { question_id: questionId, options: twoCorrect }),
      );
      expect(refusal.code).toBe('VALIDATION_FAILED');
      expect(Object.keys(refusal.fields)).toContain('options');

      const after = await harness.db
        .select({ label: questionOptions.label, text: questionOptions.text_markdown })
        .from(questionOptions)
        .where(eq(questionOptions.question_id, questionId));
      expect(after).toEqual(before);
    });

    it('I-501: enforces ownership on metadata and item writes', async () => {
      const classRefusal = await refusalOf(() =>
        harness.saveMeta(colleagueHeaders, metaInput()),
      );
      expect(classRefusal.code).toBe('FORBIDDEN');

      const questionRefusal = await refusalOf(() =>
        harness.saveQuestion(colleagueHeaders, questionInput(assessmentId)),
      );
      expect(questionRefusal.code).toBe('NOT_FOUND');

      const optionsRefusal = await refusalOf(() =>
        harness.saveOptions(colleagueHeaders, {
          question_id: questionId,
          options: optionSet(),
        }),
      );
      expect(optionsRefusal.code).toBe('NOT_FOUND');

      const deleteRefusal = await refusalOf(() =>
        harness.deleteQuestion(colleagueHeaders, { question_id: questionId }),
      );
      expect(deleteRefusal.code).toBe('NOT_FOUND');
    });

    it('I-501: refuses a type change after the first attempt and freezes item writes when published', async () => {
      const [attempt] = await harness.db
        .insert(assessmentAttempts)
        .values({
          assessment_id: assessmentId,
          class_id: fixtures.classId,
          student_id: fixtures.studentId,
          expires_at: new Date(Date.now() + 3_600_000),
        })
        .returning({ id: assessmentAttempts.id });
      if (attempt === undefined) throw new Error('attempt fixture insert returned no row');
      attemptIds.push(attempt.id);

      const typeRefusal = await refusalOf(() =>
        harness.saveMeta(teacherHeaders, metaInput({ assessment_id: assessmentId, type: 'posttest' })),
      );
      expect(typeRefusal.code).toBe('CONFLICT');
      expect(Object.keys(typeRefusal.fields)).toEqual(['type']);

      await harness.db
        .update(assessments)
        .set({ status: 'published', published_at: new Date() })
        .where(eq(assessments.id, assessmentId));

      // Metadata stays editable after publication; only item writes are frozen.
      const titleUpdate = await harness.saveMeta(
        teacherHeaders,
        metaInput({ assessment_id: assessmentId, title: `Kuis terbit ${RUN}` }),
      );
      expect(titleUpdate.assessment_id).toBe(assessmentId);

      const questionRefusal = await refusalOf(() =>
        harness.saveQuestion(teacherHeaders, questionInput(assessmentId, { question_id: questionId })),
      );
      expect(questionRefusal.code).toBe('CONFLICT');
      expect(Object.keys(questionRefusal.fields)).toEqual(['assessment_id']);

      const optionsRefusal = await refusalOf(() =>
        harness.saveOptions(teacherHeaders, { question_id: questionId, options: optionSet() }),
      );
      expect(optionsRefusal.code).toBe('CONFLICT');
      expect(Object.keys(optionsRefusal.fields)).toEqual(['question_id']);

      const deleteRefusal = await refusalOf(() =>
        harness.deleteQuestion(teacherHeaders, { question_id: questionId }),
      );
      expect(deleteRefusal.code).toBe('CONFLICT');
      expect(Object.keys(deleteRefusal.fields)).toEqual(['question_id']);
    });

    it('I-501: deletes a draft question and cascades its options and indicators', async () => {
      const draft = await harness.saveMeta(
        teacherHeaders,
        metaInput({ title: `Kuis hapus ${RUN}` }),
      );
      assessmentIds.push(draft.assessment_id);
      const saved = await harness.saveQuestion(teacherHeaders, questionInput(draft.assessment_id));
      await harness.saveOptions(teacherHeaders, {
        question_id: saved.question_id,
        options: optionSet(),
      });

      await harness.deleteQuestion(teacherHeaders, { question_id: saved.question_id });

      const remaining = await harness.db
        .select({ id: questions.id })
        .from(questions)
        .where(eq(questions.id, saved.question_id));
      expect(remaining).toEqual([]);
      const remainingOptions = await harness.db
        .select({ id: questionOptions.id })
        .from(questionOptions)
        .where(eq(questionOptions.question_id, saved.question_id));
      expect(remainingOptions).toEqual([]);
      const remainingIndicators = await harness.db
        .select({ id: questionIndicators.id })
        .from(questionIndicators)
        .where(eq(questionIndicators.question_id, saved.question_id));
      expect(remainingIndicators).toEqual([]);
    });

    it('I-502: the schema refuses every documented violation', async () => {
      expect(
        await violationOf(() =>
          createAssessmentRow({
            opens_at: new Date(CLOSES_AT),
            closes_at: new Date(OPENS_AT),
          }),
        ),
      ).toEqual({ code: '23514', constraint: 'assessments_window_valid' });

      expect(
        await violationOf(() => createAssessmentRow({ time_limit_seconds: 59 })),
      ).toEqual({ code: '23514', constraint: 'assessments_bounded_time_limit' });

      expect(
        await violationOf(() =>
          createAssessmentRow({ status: 'published', published_at: null }),
        ),
      ).toEqual({ code: '23514', constraint: 'assessments_published_has_date' });

      const constraintAssessment = await createAssessmentRow({
        title: `Kuis batasan ${RUN}`,
      });
      const firstQuestion = await createQuestionRow(constraintAssessment, { order_index: 1 });

      expect(
        await violationOf(() =>
          createQuestionRow(constraintAssessment, { order_index: 1 }),
        ),
      ).toEqual({ code: '23505', constraint: 'questions_order_key' });

      expect(
        await violationOf(() =>
          createQuestionRow(constraintAssessment, { order_index: 2, points: '0.00' }),
        ),
      ).toEqual({ code: '23514', constraint: 'questions_positive_weight' });

      expect(
        await violationOf(() =>
          createQuestionRow(constraintAssessment, { order_index: 0 }),
        ),
      ).toEqual({ code: '23514', constraint: 'questions_positive_order' });

      await harness.db.insert(questionIndicators).values({
        question_id: firstQuestion,
        indicator_code: 'IND-X',
        indicator_text: 'Indikator pertama.',
      });
      expect(
        await violationOf(() =>
          harness.db.insert(questionIndicators).values({
            question_id: firstQuestion,
            indicator_code: 'IND-X',
            indicator_text: 'Indikator duplikat.',
          }),
        ),
      ).toEqual({ code: '23505', constraint: 'question_indicators_key' });

      await harness.db.insert(questionOptions).values(
        optionSet().map((option) => ({
          question_id: firstQuestion,
          label: option.label,
          text_markdown: option.text_markdown,
          is_correct: option.is_correct,
          distractor_diagnosis: option.distractor_diagnosis ?? null,
        })),
      );
      expect(
        await violationOf(() =>
          harness.db.insert(questionOptions).values({
            question_id: firstQuestion,
            label: 'A',
            text_markdown: 'Label duplikat.',
            is_correct: false,
            distractor_diagnosis: DIAGNOSIS,
          }),
        ),
      ).toEqual({ code: '23505', constraint: 'question_options_label_key' });
      expect(
        await violationOf(() =>
          harness.db.insert(questionOptions).values({
            question_id: firstQuestion,
            label: 'E',
            text_markdown: 'Label di luar domain.',
            is_correct: false,
            distractor_diagnosis: DIAGNOSIS,
          }),
        ),
      ).toEqual({ code: '23514', constraint: 'question_options_label_domain' });
      expect(
        await violationOf(() =>
          harness.db
            .update(questionOptions)
            .set({ is_correct: true, distractor_diagnosis: null })
            .where(
              eq(questionOptions.question_id, firstQuestion),
            ),
        ),
      ).toEqual({ code: '23505', constraint: 'question_options_one_correct' });

      const diagnosisQuestion = await createQuestionRow(constraintAssessment, { order_index: 2 });
      expect(
        await violationOf(() =>
          harness.db.insert(questionOptions).values({
            question_id: diagnosisQuestion,
            label: 'A',
            text_markdown: 'Kunci dengan diagnosis.',
            is_correct: true,
            distractor_diagnosis: DIAGNOSIS,
          }),
        ),
      ).toEqual({ code: '23514', constraint: 'question_options_diagnosis_rule' });
      expect(
        await violationOf(() =>
          harness.db.insert(questionOptions).values({
            question_id: diagnosisQuestion,
            label: 'B',
            text_markdown: 'Pengecoh tanpa diagnosis.',
            is_correct: false,
            distractor_diagnosis: null,
          }),
        ),
      ).toEqual({ code: '23514', constraint: 'question_options_diagnosis_rule' });

      expect(
        await violationOf(() =>
          harness.db.insert(assessmentAttempts).values({
            assessment_id: constraintAssessment,
            class_id: fixtures.classId,
            student_id: fixtures.studentId,
            attempt_number: 1,
            expires_at: new Date(Date.now() + 3_600_000),
            submit_idempotency_key: 'pendek',
          }),
        ),
      ).toEqual({ code: '23514', constraint: 'assessment_attempts_submit_key_length' });

      expect(
        await violationOf(() =>
          harness.db.insert(assessmentAttempts).values({
            assessment_id: constraintAssessment,
            class_id: fixtures.classId,
            student_id: fixtures.studentId,
            attempt_number: 2,
            status: 'submitted',
            expires_at: new Date(Date.now() + 3_600_000),
          }),
        ),
      ).toEqual({ code: '23514', constraint: 'assessment_attempts_submitted_timestamp' });

      expect(
        await violationOf(() =>
          harness.db.insert(assessmentAttempts).values({
            assessment_id: constraintAssessment,
            class_id: fixtures.classId,
            student_id: fixtures.studentId,
            attempt_number: 3,
            started_at: new Date(Date.now() + 3_600_000),
            expires_at: new Date(Date.now() + 1_800_000),
          }),
        ),
      ).toEqual({ code: '23514', constraint: 'assessment_attempts_positive_window' });

      expect(
        await violationOf(() =>
          harness.db.insert(assessmentAttempts).values({
            assessment_id: constraintAssessment,
            class_id: fixtures.classId,
            student_id: fixtures.studentId,
            attempt_number: 4,
            status: 'submitted',
            started_at: new Date(),
            submitted_at: new Date(Date.now() - 60_000),
            expires_at: new Date(Date.now() + 3_600_000),
          }),
        ),
      ).toEqual({ code: '23514', constraint: 'assessment_attempts_ordered_timeline' });

      const [openAttempt] = await harness.db
        .insert(assessmentAttempts)
        .values({
          assessment_id: constraintAssessment,
          class_id: fixtures.classId,
          student_id: fixtures.studentId,
          attempt_number: 5,
          expires_at: new Date(Date.now() + 3_600_000),
          submit_idempotency_key: 'kunci-idempotensi-c0501',
        })
        .returning({ id: assessmentAttempts.id });
      if (openAttempt === undefined) throw new Error('open attempt insert returned no row');
      attemptIds.push(openAttempt.id);

      expect(
        await violationOf(() =>
          harness.db.insert(assessmentAttempts).values({
            assessment_id: constraintAssessment,
            class_id: fixtures.classId,
            student_id: fixtures.studentId,
            attempt_number: 6,
            expires_at: new Date(Date.now() + 3_600_000),
          }),
        ),
      ).toEqual({ code: '23505', constraint: 'assessment_attempts_one_open' });

      expect(
        await violationOf(() =>
          harness.db.insert(assessmentAttempts).values({
            assessment_id: constraintAssessment,
            class_id: fixtures.classId,
            student_id: fixtures.studentId,
            attempt_number: 5,
            status: 'submitted',
            submitted_at: new Date(),
            expires_at: new Date(Date.now() + 3_600_000),
          }),
        ),
      ).toEqual({ code: '23505', constraint: 'assessment_attempts_number_key' });

      expect(
        await violationOf(() =>
          harness.db.insert(studentAnswers).values({
            attempt_id: openAttempt.id,
            question_id: firstQuestion,
            selected_option_id: null,
            is_correct: true,
          }),
        ),
      ).toEqual({ code: '23514', constraint: 'student_answers_unanswered_no_verdict' });

      expect(
        await violationOf(() =>
          harness.db.insert(assessmentResults).values({
            attempt_id: openAttempt.id,
            score: '0.00',
            max_score: '100.00',
            percentage: '101.00',
            correct_count: 0,
            total_count: 4,
            algorithm_version: 'scoring@1.0.0',
          }),
        ),
      ).toEqual({ code: '23514', constraint: 'assessment_results_bounds' });

      await harness.db.insert(retakeApprovals).values({
        assessment_id: constraintAssessment,
        student_id: fixtures.studentId,
        granted_by: fixtures.teacherId,
      });
      expect(
        await violationOf(() =>
          harness.db.insert(retakeApprovals).values({
            assessment_id: constraintAssessment,
            student_id: fixtures.studentId,
            granted_by: fixtures.teacherId,
          }),
        ),
      ).toEqual({ code: '23505', constraint: 'retake_approvals_pending_key' });
    });
  },
);