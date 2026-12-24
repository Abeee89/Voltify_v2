/*
 * C08-02 integration coverage: I-805 (heatmap totals equal the stored submitted/expired
 * attempts of the class and window) and I-806 (closure gating end to end: an open assessment's
 * attempt contributes to no cell and no item).
 *
 * The suite self-skips when `DATABASE_URL`/`AUTH_SECRET` are absent (KI-2). The port fake reads
 * the stored assessment rows back as `AttemptFact` rows, so the assertions compare the pure
 * heatmap result against SQL counts from the same branch.
 */

import { eq, sql, type SQL } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  assessmentAttempts,
  assessments,
  questionIndicators,
  questionOptions,
  questions,
  studentAnswers,
} from '@/platform/db/schema';
import type { Db } from '@/platform/db/client';
import type { ClassHeatmapResult } from '@/modules/analytics/heatmap';
import {
  makeRecordingDeps,
  type AnalyticsDeps,
  type AssessmentTypeName,
  type AttemptFact,
  type ItemFact,
} from '@/modules/analytics/ports';
import type { Actor } from '@/modules/identity';
import {
  cleanupAnalyticsFixture,
  seedAnalyticsFixture,
  type AnalyticsFixture,
} from './fixtures';

const configured = Boolean(process.env.DATABASE_URL && process.env.AUTH_SECRET);
const suite = configured ? describe : describe.skip;
const RUN = `${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)
  .toString(36)
  .padStart(3, '0')}h`;

let db: Db;
let fixture: AnalyticsFixture;
let getClassHeatmap: (
  actor: Actor,
  input: unknown,
  deps: AnalyticsDeps,
) => Promise<ClassHeatmapResult>;
async function rows<Row>(query: SQL): Promise<Row[]> {
  const result = await db.execute(query);
  return result.rows as unknown as Row[];
}

beforeAll(async () => {
  const client = await import('@/platform/db/client');
  db = client.db;
  const service = await import('@/modules/analytics/service');
  getClassHeatmap = service.getClassHeatmap;
  fixture = await seedAnalyticsFixture(db, RUN);
});

afterAll(async () => {
  if (!db || !fixture) return;
  await cleanupAnalyticsFixture(db, fixture);
});

function teacherDeps(facts: readonly AttemptFact[]) {
  return makeRecordingDeps({
    getClassScope: async () => ({
      classId: fixture.classId,
      className: 'X M08',
      teacherId: fixture.teacherId,
    }),
    getClassAttemptFacts: async () => ({ attempts: facts }),
  });
}

interface AttemptRow {
  attempt_id: string;
  student_id: string;
  assessment_id: string;
  assessment_type: AssessmentTypeName;
  assessment_title: string;
  assessment_status: string;
  closes_at: Date;
  attempt_number: number;
  status: AttemptFact['status'];
  started_at: Date;
  expires_at: Date;
  submitted_at: Date | null;
}

interface QuestionRow {
  question_id: string;
  assessment_id: string;
  topic_tag: string;
  order_index: number;
  stem_markdown: string;
}

interface OptionRow {
  id: string;
  question_id: string;
  label: string;
  distractor_diagnosis: string | null;
}

interface IndicatorRow {
  question_id: string;
  indicator_code: string;
  indicator_text: string;
}

interface AnswerRow {
  attempt_id: string;
  question_id: string;
  selected_option_id: string | null;
  is_correct: boolean | null;
}

/**
 * Reads the stored class attempts and their questions/answers into port facts, mimicking the
 * production adapter's closure predicate (`isClosed`) and ordering. The fake returns every
 * status; the heatmap builder is what must filter the scope.
 */
async function loadAttemptFacts(classId: string, now: Date): Promise<AttemptFact[]> {
  const attemptRows = await rows<AttemptRow>(sql`
    SELECT a.id AS attempt_id, a.student_id, a.assessment_id,
           asmt.type AS assessment_type, asmt.title AS assessment_title,
           asmt.status AS assessment_status, asmt.closes_at,
           a.attempt_number, a.status, a.started_at, a.expires_at, a.submitted_at
    FROM assessment_attempts a
    JOIN assessments asmt ON asmt.id = a.assessment_id
    WHERE a.class_id = ${classId}::uuid
    ORDER BY a.started_at
  `);
  if (attemptRows.length === 0) return [];

  const attemptIds = [...new Set(attemptRows.map((row) => row.attempt_id))];
  const assessmentIds = [...new Set(attemptRows.map((row) => row.assessment_id))];
  const inAttempts = sql.join(
    attemptIds.map((id) => sql`${id}::uuid`),
    sql`, `,
  );
  const inAssessments = sql.join(
    assessmentIds.map((id) => sql`${id}::uuid`),
    sql`, `,
  );

  const questionRows = await rows<QuestionRow>(sql`
    SELECT q.id AS question_id, q.assessment_id, q.topic_tag, q.order_index, q.stem_markdown
    FROM questions q
    WHERE q.assessment_id IN (${inAssessments})
    ORDER BY q.order_index
  `);
  const questionIds = questionRows.map((row) => row.question_id);
  const optionRows: OptionRow[] =
    questionIds.length === 0
      ? []
      : await rows<OptionRow>(sql`
          SELECT o.id, o.question_id, o.label, o.distractor_diagnosis
          FROM question_options o
          WHERE o.question_id IN (${sql.join(
            questionIds.map((id) => sql`${id}::uuid`),
            sql`, `,
          )})
          ORDER BY o.label
        `);
  const indicatorRows: IndicatorRow[] =
    questionIds.length === 0
      ? []
      : await rows<IndicatorRow>(sql`
          SELECT qi.question_id, qi.indicator_code, qi.indicator_text
          FROM question_indicators qi
          WHERE qi.question_id IN (${sql.join(
            questionIds.map((id) => sql`${id}::uuid`),
            sql`, `,
          )})
          ORDER BY qi.indicator_code
        `);
  const answerRows = await rows<AnswerRow>(sql`
    SELECT sa.attempt_id, sa.question_id, sa.selected_option_id, sa.is_correct
    FROM student_answers sa
    WHERE sa.attempt_id IN (${inAttempts})
  `);

  const questionsByAssessment = new Map<string, QuestionRow[]>();
  for (const row of questionRows) {
    const list = questionsByAssessment.get(row.assessment_id) ?? [];
    list.push(row);
    questionsByAssessment.set(row.assessment_id, list);
  }
  const optionsByQuestion = new Map<string, OptionRow[]>();
  for (const row of optionRows) {
    const list = optionsByQuestion.get(row.question_id) ?? [];
    list.push(row);
    optionsByQuestion.set(row.question_id, list);
  }
  const indicatorsByQuestion = new Map<string, IndicatorRow[]>();
  for (const row of indicatorRows) {
    const list = indicatorsByQuestion.get(row.question_id) ?? [];
    list.push(row);
    indicatorsByQuestion.set(row.question_id, list);
  }
  const answerByKey = new Map<string, AnswerRow>();
  for (const row of answerRows) {
    answerByKey.set(`${row.attempt_id}:${row.question_id}`, row);
  }

  return attemptRows.map((attempt) => {
    const assessmentClosed =
      attempt.assessment_status === 'closed' ||
      attempt.assessment_status === 'archived' ||
      now.getTime() >= new Date(attempt.closes_at).getTime();
    const items: ItemFact[] = (questionsByAssessment.get(attempt.assessment_id) ?? []).map(
      (question) => {
        const answer = answerByKey.get(`${attempt.attempt_id}:${question.question_id}`);
        const options = optionsByQuestion.get(question.question_id) ?? [];
        const selected = answer?.selected_option_id
          ? options.find((option) => option.id === answer.selected_option_id)
          : undefined;
        const indicators = indicatorsByQuestion.get(question.question_id) ?? [];
        return {
          questionId: question.question_id,
          orderIndex: question.order_index,
          topicTag: question.topic_tag,
          indicatorCodes: indicators.map((indicator) => indicator.indicator_code),
          indicatorTexts: indicators.map((indicator) => indicator.indicator_text),
          stemMarkdown: question.stem_markdown,
          selectedLabel: selected?.label ?? null,
          isCorrect: answer?.is_correct ?? null,
          distractorDiagnosis: selected?.distractor_diagnosis ?? null,
          optionLabels: options.map((option) => option.label),
        };
      },
    );
    const correctCount = items.filter((item) => item.isCorrect === true).length;
    const percentage =
      items.length === 0 ? 0 : Math.round((correctCount / items.length) * 10000) / 100;
    return {
      attemptId: attempt.attempt_id,
      studentId: attempt.student_id,
      assessmentId: attempt.assessment_id,
      assessmentType: attempt.assessment_type,
      assessmentTitle: attempt.assessment_title,
      attemptNumber: attempt.attempt_number,
      status: attempt.status,
      startedAt: new Date(attempt.started_at),
      expiresAt: new Date(attempt.expires_at),
      submittedAt: attempt.submitted_at ? new Date(attempt.submitted_at) : null,
      assessmentClosed,
      score: correctCount,
      maxScore: items.length,
      percentage,
      correctCount,
      totalCount: items.length,
      items,
    };
  });
}

suite('C08-02 heatmap integration', () => {
  it('I-805 matches stored class attempts and computes the topic/indicator grid', async () => {
    const now = new Date('2026-12-23T12:00:00.000Z');
    const from = new Date(now.getTime() - 6 * 3_600_000);
    const to = new Date(now.getTime() + 3_600_000);
    let closedId = '';
    let openId = '';

    try {
      const insertedAssessments = await db
        .insert(assessments)
        .values([
          {
            class_id: fixture.classId,
            type: 'quiz',
            title: `Kuis Tertutup M08 ${RUN}`,
            opens_at: new Date(now.getTime() - 48 * 3_600_000),
            closes_at: new Date(now.getTime() - 24 * 3_600_000),
            status: 'closed',
            published_at: new Date(now.getTime() - 48 * 3_600_000),
            created_by: fixture.teacherId,
          },
          {
            class_id: fixture.classId,
            type: 'quiz',
            title: `Kuis Terbuka M08 ${RUN}`,
            opens_at: new Date(now.getTime() - 3_600_000),
            closes_at: new Date(now.getTime() + 3_600_000),
            status: 'published',
            published_at: new Date(now.getTime() - 3_600_000),
            created_by: fixture.teacherId,
          },
        ])
        .returning({ id: assessments.id });
      [closedId, openId] = insertedAssessments.map((row) => row.id) as [string, string];

      const closedQuestions = await db
        .insert(questions)
        .values([
          {
            assessment_id: closedId,
            topic_tag: 'Hukum Ohm',
            cognitive_level: 'c1',
            stem_markdown: 'Soal tertutup 1',
            order_index: 1,
          },
          {
            assessment_id: closedId,
            topic_tag: 'Hukum Ohm',
            cognitive_level: 'c1',
            stem_markdown: 'Soal tertutup 2',
            order_index: 2,
          },
        ])
        .returning({ id: questions.id });
      const closedQ1 = closedQuestions[0]?.id ?? '';
      const closedQ2 = closedQuestions[1]?.id ?? '';
      const [openQuestion] = await db
        .insert(questions)
        .values({
          assessment_id: openId,
          topic_tag: 'Hukum Ohm',
          cognitive_level: 'c1',
          stem_markdown: 'Soal terbuka 1',
          order_index: 1,
        })
        .returning({ id: questions.id });
      const openQ1 = openQuestion?.id ?? '';

      await db.insert(questionIndicators).values([
        {
          question_id: closedQ1,
          indicator_code: 'M1',
          indicator_text: 'Indikator M1',
        },
        {
          question_id: closedQ1,
          indicator_code: 'M2',
          indicator_text: 'Indikator M2',
        },
        {
          question_id: closedQ2,
          indicator_code: 'M2',
          indicator_text: 'Indikator M2',
        },
        {
          question_id: openQ1,
          indicator_code: 'M1',
          indicator_text: 'Indikator M1',
        },
      ]);

      const closedOptions = await db
        .insert(questionOptions)
        .values([
          { question_id: closedQ1, label: 'A', text_markdown: 'Benar', is_correct: true },
          {
            question_id: closedQ1,
            label: 'B',
            text_markdown: 'Salah',
            is_correct: false,
            distractor_diagnosis: 'Salah konsep M1.',
          },
          { question_id: closedQ2, label: 'A', text_markdown: 'Benar', is_correct: true },
          {
            question_id: closedQ2,
            label: 'B',
            text_markdown: 'Salah',
            is_correct: false,
            distractor_diagnosis: 'Salah konsep M2.',
          },
        ])
        .returning({
          id: questionOptions.id,
          question_id: questionOptions.question_id,
          label: questionOptions.label,
        });
      const optionFor = (questionId: string, label: string): string =>
        closedOptions.find((row) => row.question_id === questionId && row.label === label)?.id ??
        '';
      const openOptions = await db
        .insert(questionOptions)
        .values([
          { question_id: openQ1, label: 'A', text_markdown: 'Benar', is_correct: true },
          {
            question_id: openQ1,
            label: 'B',
            text_markdown: 'Salah',
            is_correct: false,
            distractor_diagnosis: 'Salah konsep M1.',
          },
        ])
        .returning({
          id: questionOptions.id,
          question_id: questionOptions.question_id,
          label: questionOptions.label,
        });
      const openOptionFor = (label: string): string =>
        openOptions.find((row) => row.label === label)?.id ?? '';

      const insertedAttempts = await db
        .insert(assessmentAttempts)
        .values([
          {
            assessment_id: closedId,
            class_id: fixture.classId,
            student_id: fixture.studentId,
            attempt_number: 1,
            status: 'submitted',
            started_at: new Date(now.getTime() - 4 * 3_600_000),
            expires_at: new Date(now.getTime() - 3 * 3_600_000),
            submitted_at: new Date(now.getTime() - 3.5 * 3_600_000),
          },
          {
            assessment_id: closedId,
            class_id: fixture.classId,
            student_id: fixture.otherStudentId,
            attempt_number: 1,
            status: 'expired',
            started_at: new Date(now.getTime() - 10 * 24 * 3_600_000),
            expires_at: new Date(now.getTime() - 9 * 24 * 3_600_000),
            submitted_at: null,
          },
          {
            assessment_id: closedId,
            class_id: fixture.classId,
            student_id: fixture.otherStudentId,
            attempt_number: 2,
            status: 'voided',
            started_at: new Date(now.getTime() - 4 * 3_600_000),
            expires_at: new Date(now.getTime() - 3 * 3_600_000),
            submitted_at: new Date(now.getTime() - 3.5 * 3_600_000),
          },
          {
            assessment_id: openId,
            class_id: fixture.classId,
            student_id: fixture.studentId,
            attempt_number: 1,
            status: 'submitted',
            started_at: new Date(now.getTime() - 30 * 60_000),
            expires_at: new Date(now.getTime() + 20 * 60_000),
            submitted_at: new Date(now.getTime() - 10 * 60_000),
          },
        ])
        .returning({ id: assessmentAttempts.id, assessment_id: assessmentAttempts.assessment_id });
      const closedAttemptId = insertedAttempts[0]?.id ?? '';
      const openAttemptId = insertedAttempts[3]?.id ?? '';

      // Closed submitted attempt: q1 wrong (B) on M1+M2, q2 correct (A) on M2.
      // Open attempt: q1 wrong (B) on M1; it must not reach any cell.
      await db.insert(studentAnswers).values([
        {
          attempt_id: closedAttemptId,
          question_id: closedQ1,
          selected_option_id: optionFor(closedQ1, 'B'),
          is_correct: false,
          answered_at: now,
        },
        {
          attempt_id: closedAttemptId,
          question_id: closedQ2,
          selected_option_id: optionFor(closedQ2, 'A'),
          is_correct: true,
          answered_at: now,
        },
        {
          attempt_id: openAttemptId,
          question_id: openQ1,
          selected_option_id: openOptionFor('B'),
          is_correct: false,
          answered_at: now,
        },
      ]);

      const storedWindowCount = await rows<{ count: number }>(sql`
        SELECT count(*)::int AS count
        FROM assessment_attempts a
        JOIN assessments asmt ON asmt.id = a.assessment_id
        WHERE a.class_id = ${fixture.classId}::uuid
          AND a.status IN ('submitted', 'expired')
          AND (asmt.status IN ('closed', 'archived') OR asmt.closes_at <= ${now})
          AND coalesce(a.submitted_at, a.expires_at) BETWEEN ${from} AND ${to}
      `);
      expect(storedWindowCount[0]?.count).toBe(1);

      const allFacts = await loadAttemptFacts(fixture.classId, now);
      expect(allFacts).toHaveLength(4);
      const deps = teacherDeps(allFacts);
      const result = await getClassHeatmap(
        fixture.actors.teacher,
        { classId: fixture.classId, from, to },
        deps,
      );

      expect(deps.calls.attemptFacts[0]).toMatchObject({
        query: {
          classId: fixture.classId,
          statuses: ['submitted', 'expired'],
          closedOnly: true,
          from,
          to,
        },
      });
      expect(result.summary.attempts).toBe(storedWindowCount[0]?.count);
      expect(result.rows).toHaveLength(1);
      const row = result.rows[0];
      expect(row).toMatchObject({
        topicTag: 'Hukum Ohm',
        wrongCount: 1,
        answeredCount: 2,
        unansweredCount: 0,
        attempts: 1,
        wrongShare: 0.5,
      });
      expect(row?.cells).toEqual([
        { indicatorCode: 'M1', wrongCount: 1, answeredCount: 2, wrongShare: 0.5 },
        { indicatorCode: 'M2', wrongCount: 1, answeredCount: 2, wrongShare: 0.5 },
      ]);

      const drilldownQ1 = result.items.find((item) => item.questionId === closedQ1);
      expect(drilldownQ1).toMatchObject({
        topicTag: 'Hukum Ohm',
        indicatorCodes: ['M1', 'M2'],
        answeredCount: 1,
        wrongCount: 1,
      });
      expect(drilldownQ1?.options).toEqual([
        { label: 'A', selectedCount: 0, distractorDiagnosis: null },
        { label: 'B', selectedCount: 1, distractorDiagnosis: 'Salah konsep M1.' },
      ]);
      expect(result.items.some((item) => item.questionId === openQ1)).toBe(false);
    } finally {
      if (closedId !== '') {
        await db
          .delete(assessmentAttempts)
          .where(eq(assessmentAttempts.assessment_id, closedId));
        await db.delete(assessments).where(eq(assessments.id, closedId));
      }
      if (openId !== '') {
        await db
          .delete(assessmentAttempts)
          .where(eq(assessmentAttempts.assessment_id, openId));
        await db.delete(assessments).where(eq(assessments.id, openId));
      }
    }
  });

  it('I-806 excludes an open assessment end to end while including closed attempts', async () => {
    const now = new Date('2026-12-23T12:00:00.000Z');
    let closedId = '';
    let openId = '';

    try {
      const insertedAssessments = await db
        .insert(assessments)
        .values([
          {
            class_id: fixture.classId,
            type: 'pretest',
            title: `Pretest Tertutup M08 ${RUN}`,
            opens_at: new Date(now.getTime() - 72 * 3_600_000),
            closes_at: new Date(now.getTime() - 48 * 3_600_000),
            status: 'closed',
            published_at: new Date(now.getTime() - 72 * 3_600_000),
            created_by: fixture.teacherId,
          },
          {
            class_id: fixture.classId,
            type: 'pretest',
            title: `Pretest Terbuka M08 ${RUN}`,
            opens_at: new Date(now.getTime() - 3_600_000),
            closes_at: new Date(now.getTime() + 3_600_000),
            status: 'published',
            published_at: new Date(now.getTime() - 3_600_000),
            created_by: fixture.teacherId,
          },
        ])
        .returning({ id: assessments.id });
      [closedId, openId] = insertedAssessments.map((row) => row.id) as [string, string];

      const closedQuestions = await db
        .insert(questions)
        .values({
          assessment_id: closedId,
          topic_tag: 'Rangkaian Seri',
          cognitive_level: 'c1',
          stem_markdown: 'Soal tertutup',
          order_index: 1,
        })
        .returning({ id: questions.id });
      const closedQ = closedQuestions[0]?.id ?? '';
      const openQuestions = await db
        .insert(questions)
        .values({
          assessment_id: openId,
          topic_tag: 'Rangkaian Seri',
          cognitive_level: 'c1',
          stem_markdown: 'Soal terbuka',
          order_index: 1,
        })
        .returning({ id: questions.id });
      const openQ = openQuestions[0]?.id ?? '';

      await db.insert(questionIndicators).values([
        { question_id: closedQ, indicator_code: 'M9', indicator_text: 'Indikator M9' },
        { question_id: openQ, indicator_code: 'M9', indicator_text: 'Indikator M9' },
      ]);
      const options = await db
        .insert(questionOptions)
        .values([
          { question_id: closedQ, label: 'A', text_markdown: 'Benar', is_correct: true },
          {
            question_id: closedQ,
            label: 'B',
            text_markdown: 'Salah',
            is_correct: false,
            distractor_diagnosis: 'Salah konsep M9.',
          },
          { question_id: openQ, label: 'A', text_markdown: 'Benar', is_correct: true },
          {
            question_id: openQ,
            label: 'B',
            text_markdown: 'Salah',
            is_correct: false,
            distractor_diagnosis: 'Salah konsep M9.',
          },
        ])
        .returning({
          id: questionOptions.id,
          question_id: questionOptions.question_id,
          label: questionOptions.label,
        });
      const optionFor = (questionId: string, label: string): string =>
        options.find((row) => row.question_id === questionId && row.label === label)?.id ?? '';

      const insertedAttempts = await db
        .insert(assessmentAttempts)
        .values([
          {
            assessment_id: closedId,
            class_id: fixture.classId,
            student_id: fixture.studentId,
            attempt_number: 1,
            status: 'submitted',
            started_at: new Date(now.getTime() - 5 * 3_600_000),
            expires_at: new Date(now.getTime() - 4 * 3_600_000),
            submitted_at: new Date(now.getTime() - 4.5 * 3_600_000),
          },
          {
            assessment_id: openId,
            class_id: fixture.classId,
            student_id: fixture.studentId,
            attempt_number: 1,
            status: 'submitted',
            started_at: new Date(now.getTime() - 30 * 60_000),
            expires_at: new Date(now.getTime() + 30 * 60_000),
            submitted_at: new Date(now.getTime() - 10 * 60_000),
          },
        ])
        .returning({ id: assessmentAttempts.id, assessment_id: assessmentAttempts.assessment_id });
      const closedAttemptId = insertedAttempts.find((row) => row.assessment_id === closedId)?.id ?? '';
      const openAttemptId = insertedAttempts.find((row) => row.assessment_id === openId)?.id ?? '';

      // Both answers are wrong; only the closed attempt may contribute a wrong cell.
      await db.insert(studentAnswers).values([
        {
          attempt_id: closedAttemptId,
          question_id: closedQ,
          selected_option_id: optionFor(closedQ, 'B'),
          is_correct: false,
          answered_at: now,
        },
        {
          attempt_id: openAttemptId,
          question_id: openQ,
          selected_option_id: optionFor(openQ, 'B'),
          is_correct: false,
          answered_at: now,
        },
      ]);

      const allFacts = await loadAttemptFacts(fixture.classId, now);
      const deps = teacherDeps(allFacts);
      const result = await getClassHeatmap(
        fixture.actors.teacher,
        { classId: fixture.classId },
        deps,
      );

      expect(deps.calls.attemptFacts[0]).toMatchObject({
        query: { classId: fixture.classId, statuses: ['submitted', 'expired'], closedOnly: true },
      });
      expect(result.summary.attempts).toBe(1);
      expect(result.rows).toHaveLength(1);
      expect(result.rows[0]).toMatchObject({
        topicTag: 'Rangkaian Seri',
        wrongCount: 1,
        answeredCount: 1,
        attempts: 1,
        wrongShare: 1,
      });
      expect(result.items.map((item) => item.questionId)).toEqual([closedQ]);
      expect(result.items.some((item) => item.questionId === openQ)).toBe(false);
    } finally {
      if (closedId !== '') {
        await db
          .delete(assessmentAttempts)
          .where(eq(assessmentAttempts.assessment_id, closedId));
        await db.delete(assessments).where(eq(assessments.id, closedId));
      }
      if (openId !== '') {
        await db
          .delete(assessmentAttempts)
          .where(eq(assessmentAttempts.assessment_id, openId));
        await db.delete(assessments).where(eq(assessments.id, openId));
      }
    }
  });
});
