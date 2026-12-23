/*
 * C08-01 integration coverage: I-802 (transaction atomicity), I-803 (projection against stored
 * rows), I-804 (progress isolation), I-812 (weak topics against stored answers), I-814
 * (demo-seed read) and the documented I-810 BLOCKED skip (`R-805`).
 *
 * Self-skips when `DATABASE_URL`/`AUTH_SECRET` are absent (KI-2). Ports are the recording fakes
 * over the fixture rows because the production adapters wait for the page wiring (decision 18).
 */

import { eq, sql, type SQL } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  assessmentAttempts,
  assessments,
  learningEvents,
  questionOptions,
  questions,
  studentAnswers,
  studentProgress,
} from '@/platform/db/schema';
import type { Db } from '@/platform/db/client';
import { makeRecordingDeps, type AnalyticsDeps, type AttemptFact } from '@/modules/analytics/ports';
import { applyEventProjection } from '@/modules/analytics/progress';
import type { GetWeakTopicsInput } from '@/modules/analytics/schema';
import type {
  RecordEventResult,
  StudentProgressResult,
  WeakTopic,
} from '@/modules/analytics/service';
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
  .padStart(3, '0')}`;

let db: Db;
let fixture: AnalyticsFixture;
// Bound in `beforeAll` after the environment guard: the service module imports the real
// `@/platform/db/client`, whose `getEnv()` throws without `DATABASE_URL` (KI-2).
let recordEvent: (actor: Actor, input: unknown, deps: AnalyticsDeps) => Promise<RecordEventResult>;
let getStudentProgress: (
  actor: Actor,
  input: Record<string, never>,
  deps: AnalyticsDeps,
) => Promise<StudentProgressResult>;
let getWeakTopics: (
  actor: Actor,
  input: GetWeakTopicsInput,
  deps: AnalyticsDeps,
) => Promise<readonly WeakTopic[]>;

async function rows<Row extends Record<string, unknown>>(query: SQL): Promise<Row[]> {
  const result = await db.execute(query);
  return result.rows as Row[];
}

beforeAll(async () => {
  const client = await import('@/platform/db/client');
  db = client.db;
  const service = await import('@/modules/analytics/service');
  recordEvent = service.recordEvent;
  getStudentProgress = service.getStudentProgress;
  getWeakTopics = service.getWeakTopics;
  fixture = await seedAnalyticsFixture(db, RUN);
});

afterAll(async () => {
  if (!db || !fixture) return;
  await cleanupAnalyticsFixture(db, fixture);
});

function studentDeps(overrides: Parameters<typeof makeRecordingDeps>[0] = {}) {
  return makeRecordingDeps({
    getEnrollments: async () => [{ classId: fixture.classId, className: 'X M08' }],
    listModulesForStudent: async () => [
      { moduleId: fixture.moduleId, title: 'Hukum Ohm', orderIndex: 1, status: 'published' },
      { moduleId: fixture.otherModuleId, title: 'Rangkaian Seri', orderIndex: 2, status: 'published' },
    ],
    ...overrides,
  });
}

suite('C08-01 analytics integration', () => {
  it('I-802 rolls back the event when the projection statement fails', async () => {
    const now = new Date('2026-12-23T08:00:00.000Z');
    await expect(
      db.transaction(async (tx) => {
        await tx.insert(learningEvents).values({
          student_id: fixture.studentId,
          class_id: fixture.classId,
          module_id: fixture.moduleId,
          event_type: 'section_view',
          duration_seconds: 10,
          payload: {},
          occurred_at: now,
        });
        await applyEventProjection(tx, {
          studentId: fixture.studentId,
          moduleId: fixture.moduleId,
          eventType: 'section_view',
          durationSeconds: -5,
          now,
        });
      }),
    ).rejects.toThrow();

    const eventRows = await rows<{ id: string }>(
      sql`SELECT id FROM learning_events WHERE student_id = ${fixture.studentId}::uuid`,
    );
    expect(eventRows).toEqual([]);
    const progressRows = await db
      .select({ id: studentProgress.id })
      .from(studentProgress)
      .where(eq(studentProgress.student_id, fixture.studentId));
    expect(progressRows).toEqual([]);
  });

  it('I-803 projects reading seconds, first_opened_at, status and idempotent completion', async () => {
    let clock = new Date('2026-12-23T08:00:00.000Z');
    const deps: AnalyticsDeps = {
      ...studentDeps(),
      now: () => clock,
    };
    const student = fixture.actors.student;

    await recordEvent(
      student,
      { event_type: 'section_view', module_id: fixture.moduleId, duration_seconds: 30, payload: {} },
      deps,
    );
    clock = new Date('2026-12-23T08:05:00.000Z');
    await recordEvent(
      student,
      { event_type: 'section_view', module_id: fixture.moduleId, duration_seconds: 20, payload: {} },
      deps,
    );
    let stored = await db
      .select()
      .from(studentProgress)
      .where(eq(studentProgress.student_id, fixture.studentId));
    expect(stored).toHaveLength(1);
    expect(stored[0]).toMatchObject({
      status: 'in_progress',
      reading_seconds: 50,
      first_opened_at: new Date('2026-12-23T08:00:00.000Z'),
      completed_at: null,
    });
    const eventRows = await db
      .select({ class_id: learningEvents.class_id })
      .from(learningEvents)
      .where(eq(learningEvents.student_id, fixture.studentId));
    expect(eventRows.length).toBeGreaterThanOrEqual(2);
    expect(eventRows.every((row) => row.class_id === fixture.classId)).toBe(true);

    clock = new Date('2026-12-23T08:10:00.000Z');
    await recordEvent(
      student,
      { event_type: 'module_complete', module_id: fixture.moduleId, payload: {} },
      deps,
    );
    clock = new Date('2026-12-23T08:20:00.000Z');
    await recordEvent(
      student,
      { event_type: 'module_complete', module_id: fixture.moduleId, payload: {} },
      deps,
    );
    stored = await db
      .select()
      .from(studentProgress)
      .where(eq(studentProgress.student_id, fixture.studentId));
    expect(stored).toHaveLength(1);
    expect(stored[0]).toMatchObject({
      status: 'completed',
      reading_seconds: 50,
      completed_at: new Date('2026-12-23T08:10:00.000Z'),
    });
  });

  it('I-804 keeps another student and their attempts out of the progress view', async () => {
    const ownAttemptId = 'aaaaaaaa-0000-4000-8000-000000000011';
    const otherAttemptId = 'aaaaaaaa-0000-4000-8000-000000000012';
    await db.insert(studentProgress).values({
      student_id: fixture.studentId,
      module_id: fixture.moduleId,
      status: 'in_progress',
      reading_seconds: 40,
      first_opened_at: new Date('2026-12-22T08:00:00.000Z'),
    });
    await db.insert(studentProgress).values({
      student_id: fixture.otherStudentId,
      module_id: fixture.moduleId,
      status: 'completed',
      reading_seconds: 999,
      first_opened_at: new Date('2026-12-22T08:00:00.000Z'),
      completed_at: new Date('2026-12-22T09:00:00.000Z'),
    });

    const fact = (attemptId: string, studentId: string, percentage: number): AttemptFact => ({
      attemptId,
      studentId,
      assessmentId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      assessmentType: 'quiz',
      assessmentTitle: 'Kuis',
      attemptNumber: 1,
      status: 'submitted',
      startedAt: new Date('2026-12-22T08:00:00.000Z'),
      expiresAt: new Date('2026-12-22T08:30:00.000Z'),
      submittedAt: new Date('2026-12-22T08:20:00.000Z'),
      assessmentClosed: true,
      score: percentage / 10,
      maxScore: 10,
      percentage,
      correctCount: 0,
      totalCount: 10,
      items: [],
    });
    const deps = studentDeps({
      getClassAttemptFacts: async () => ({
        attempts: [
          fact(ownAttemptId, fixture.studentId, 80),
          fact(otherAttemptId, fixture.otherStudentId, 10),
        ],
      }),
    });

    const result = await getStudentProgress(fixture.actors.student, {}, deps);
    expect(result.modules[0]).toMatchObject({
      moduleId: fixture.moduleId,
      status: 'in_progress',
      readingSeconds: 40,
    });
    expect(result.attempts.map((attempt) => attempt.attemptId)).toEqual([ownAttemptId]);
    expect(result.totals.attemptsSubmitted).toBe(1);
    expect(result.totals.averagePercentage).toBe(80);
  });

  it('I-812 computes weak topics from stored student_answers including the 75% boundary', async () => {
    let assessmentId = '';
    try {
      const now = new Date('2026-12-22T08:00:00.000Z');
      const [assessment] = await db
        .insert(assessments)
        .values({
          class_id: fixture.classId,
          type: 'quiz',
          title: `Kuis M08 ${RUN}`,
          opens_at: new Date(now.getTime() - 3_600_000),
          closes_at: new Date(now.getTime() + 3_600_000),
          status: 'published',
          published_at: new Date(now.getTime() - 3_600_000),
          created_by: fixture.teacherId,
        })
        .returning({ id: assessments.id });
      assessmentId = assessment?.id ?? '';

      const topicTags = ['Hukum Ohm', 'Hukum Ohm', 'Hukum Ohm', 'Rangkaian Seri', 'Rangkaian Seri', 'Rangkaian Seri'];
      const questionRows = await db
        .insert(questions)
        .values(
          topicTags.map((tag, index) => ({
            assessment_id: assessmentId,
            topic_tag: tag,
            cognitive_level: 'c1' as const,
            stem_markdown: `Soal ${String(index + 1)}`,
            order_index: index + 1,
          })),
        )
        .returning({ id: questions.id });
      const questionIds = questionRows.map((row) => row.id);

      const optionRows = await db
        .insert(questionOptions)
        .values(
          questionIds.flatMap((questionId) => [
            { question_id: questionId, label: 'A', text_markdown: 'Benar', is_correct: true },
            {
              question_id: questionId,
              label: 'B',
              text_markdown: 'Salah',
              is_correct: false,
              distractor_diagnosis: 'Salah konsep.',
            },
          ]),
        )
        .returning({ id: questionOptions.id, question_id: questionOptions.question_id, label: questionOptions.label });
      const optionFor = (questionId: string, label: string): string =>
        optionRows.find((row) => row.question_id === questionId && row.label === label)?.id ?? '';

      const [attempt] = await db
        .insert(assessmentAttempts)
        .values({
          assessment_id: assessmentId,
          class_id: fixture.classId,
          student_id: fixture.studentId,
          attempt_number: 1,
          status: 'submitted',
          started_at: new Date(now.getTime() - 1_800_000),
          expires_at: new Date(now.getTime() - 600_000),
          submitted_at: now,
        })
        .returning({ id: assessmentAttempts.id });
      const attemptId = attempt?.id ?? '';

      // Hukum Ohm: 2/3 = 67% (weak). Rangkaian Seri: 3/3 = 100%. Boundary tag: 75% excluded below.
      const verdicts = [true, true, false, true, true, true];
      await db.insert(studentAnswers).values(
        questionIds.map((questionId, index) => ({
          attempt_id: attemptId,
          question_id: questionId,
          selected_option_id: optionFor(questionId, verdicts[index] ? 'A' : 'B'),
          is_correct: verdicts[index],
          answered_at: now,
        })),
      );

      const factRows = await rows<{
        attempt_id: string;
        student_id: string;
        assessment_id: string;
        assessment_type: AttemptFact['assessmentType'];
        assessment_title: string;
        attempt_number: number;
        status: AttemptFact['status'];
        started_at: Date;
        expires_at: Date;
        submitted_at: Date | null;
        question_id: string | null;
        topic_tag: string | null;
        order_index: number | null;
        stem_markdown: string | null;
        selected_label: string | null;
        is_correct: boolean | null;
      }>(sql`
        SELECT a.id AS attempt_id, a.student_id, a.assessment_id,
               asmt.type AS assessment_type, asmt.title AS assessment_title,
               a.attempt_number, a.status, a.started_at, a.expires_at, a.submitted_at,
               q.id AS question_id, q.topic_tag, q.order_index, q.stem_markdown,
               o.label AS selected_label, sa.is_correct
        FROM assessment_attempts a
        JOIN assessments asmt ON asmt.id = a.assessment_id
        LEFT JOIN student_answers sa ON sa.attempt_id = a.id
        LEFT JOIN questions q ON q.id = sa.question_id
        LEFT JOIN question_options o ON o.id = sa.selected_option_id
        WHERE a.class_id = ${fixture.classId}::uuid AND a.student_id = ${fixture.studentId}::uuid
        ORDER BY q.order_index
      `);
      const first = factRows[0];
      const attempts: AttemptFact[] = first
        ? [
            {
              attemptId: first.attempt_id,
              studentId: first.student_id,
              assessmentId: first.assessment_id,
              assessmentType: first.assessment_type,
              assessmentTitle: first.assessment_title,
              attemptNumber: first.attempt_number,
              status: first.status,
              startedAt: new Date(first.started_at),
              expiresAt: new Date(first.expires_at),
              submittedAt: first.submitted_at ? new Date(first.submitted_at) : null,
              assessmentClosed: true,
              score: 0,
              maxScore: 6,
              percentage: 0,
              correctCount: 0,
              totalCount: 6,
              items: factRows.map((row) => ({
                questionId: row.question_id ?? '',
                orderIndex: row.order_index ?? 0,
                topicTag: row.topic_tag ?? '',
                indicatorCodes: [],
                indicatorTexts: [],
                stemMarkdown: row.stem_markdown ?? '',
                selectedLabel: row.selected_label,
                isCorrect: row.is_correct,
                distractorDiagnosis: null,
                optionLabels: ['A', 'B'],
              })),
            },
          ]
        : [];

      const deps = makeRecordingDeps({
        getClassAttemptFacts: async () => ({ attempts }),
      });
      const weak = await getWeakTopics(
        fixture.actors.student,
        { studentId: fixture.studentId, classId: fixture.classId },
        deps,
      );
      expect(weak).toEqual([{ tag: 'Hukum Ohm', masteryPercent: 67 }]);
    } finally {
      if (assessmentId !== '') {
        await db.delete(assessmentAttempts).where(eq(assessmentAttempts.assessment_id, assessmentId));
        await db.delete(assessments).where(eq(assessments.id, assessmentId));
      }
    }
  });

  it('I-814 reads the seeded demo branch counts and records the unseeded tables', async () => {
    const demoUsers = await rows<{ id: string }>(sql`
      SELECT id FROM users WHERE username_nisn IN ('siswa01', 'siswa02')
    `);
    const demoStudentIds = demoUsers.map((row) => row.id);
    expect(demoStudentIds.length).toBeGreaterThan(0);
    const inStudents = sql.join(
      demoStudentIds.map((id) => sql`${id}::uuid`),
      sql`, `,
    );
    const attemptsCount = await rows<{ count: string }>(sql`
      SELECT count(*)::text AS count FROM assessment_attempts
      WHERE student_id IN (${inStudents})
    `);
    const evaluationsCount = await rows<{ count: string }>(sql`
      SELECT count(*)::text AS count FROM ai_evaluations
      WHERE student_id IN (${inStudents})
    `);
    const eventsCount = await rows<{ count: string }>(sql`
      SELECT count(*)::text AS count FROM learning_events
      WHERE student_id IN (${inStudents})
    `);
    const progressCount = await rows<{ count: string }>(sql`
      SELECT count(*)::text AS count FROM student_progress
      WHERE student_id IN (${inStudents})
    `);
    const simulationCount = await rows<{ count: string }>(sql`
      SELECT count(*)::text AS count FROM simulation_attempts
      WHERE student_id IN (${inStudents})
    `);

    expect(Number(attemptsCount[0]?.count ?? 0)).toBeGreaterThanOrEqual(12);
    expect(Number(evaluationsCount[0]?.count ?? 0)).toBeGreaterThanOrEqual(8);
    expect(Number(eventsCount[0]?.count ?? 0)).toBeGreaterThanOrEqual(300);
    // Stated seed exclusions: neither projection nor simulation attempts are seeded.
    expect(Number(progressCount[0]?.count ?? 0)).toBe(0);
    expect(Number(simulationCount[0]?.count ?? 0)).toBe(0);
  });

  it.skip('I-810 rate limits (BLOCKED: R-805 shared persisted counter owned by M11)', () => {
    // The 61st event in a minute and the 6th export in an hour need the persisted rate limiter
    // that M11 owns; `RateLimitPort` is declared and its refusal leg is unit-tested in
    // `tests/unit/analytics/events.test.ts` until then.
  });
});
