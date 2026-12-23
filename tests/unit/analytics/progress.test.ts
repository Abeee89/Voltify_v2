/*
 * C08-01 unit coverage: U-804 (the decision-11 progress assembly).
 *
 * The in-memory Drizzle fake backs the module's own two tables (`student_progress` and
 * `learning_events`); the ports are the recording fakes. Assertions cover the assembled modules,
 * attempts and totals, the submitted-only average, and the hostile fake that returns another
 * student's attempt row.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Actor } from '@/modules/identity';

vi.mock('@/platform/db/client', async () => await import('./fake-db'));
vi.mock('@/modules/identity', () => ({ requireRole: vi.fn() }));

import { fakeState, resetFakeState } from './fake-db';
import { makeRecordingDeps, throwingDeps, type AttemptFact } from '@/modules/analytics/ports';
import { getStudentProgress } from '@/modules/analytics/service';

const student: Actor = {
  userId: '11111111-1111-4111-8111-111111111111',
  role: 'student',
  status: 'active',
};
const otherStudentId = '22222222-2222-4222-8222-222222222222';
const teacher: Actor = { ...student, userId: '33333333-3333-4333-8333-333333333333', role: 'teacher' };
const CLASS_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const MODULE_1 = '3f1c8b2e-9d4a-4c1f-8b7e-2a5d6c9e0f13';
const MODULE_2 = '4a2d9c3f-0e5b-4d20-9c8f-3b6e7d0f1a24';
const T1 = new Date('2026-12-20T08:00:00.000Z');
const T2 = new Date('2026-12-21T09:00:00.000Z');
const T3 = new Date('2026-12-22T10:00:00.000Z');

function makeAttempt(overrides: Partial<AttemptFact> = {}): AttemptFact {
  return {
    attemptId: 'aaaaaaaa-0000-4000-8000-000000000001',
    studentId: student.userId,
    assessmentId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
    assessmentType: 'quiz',
    assessmentTitle: 'Kuis Hukum Ohm',
    attemptNumber: 1,
    status: 'submitted',
    startedAt: T1,
    expiresAt: T2,
    submittedAt: T2,
    assessmentClosed: true,
    score: 8,
    maxScore: 10,
    percentage: 80,
    correctCount: 8,
    totalCount: 10,
    items: [],
    ...overrides,
  };
}

beforeEach(() => {
  resetFakeState();
  fakeState.progress.push(
    {
      student_id: student.userId,
      module_id: MODULE_1,
      status: 'completed',
      reading_seconds: 300,
      first_opened_at: T1,
      completed_at: T2,
    },
    {
      student_id: student.userId,
      module_id: MODULE_2,
      status: 'in_progress',
      reading_seconds: 60,
      first_opened_at: T3,
      completed_at: null,
    },
  );
  fakeState.events.push(
    {
      student_id: student.userId,
      module_id: MODULE_1,
      event_type: 'simulation_interaction',
    },
    {
      student_id: student.userId,
      module_id: MODULE_1,
      event_type: 'simulation_interaction',
    },
    {
      student_id: student.userId,
      module_id: MODULE_2,
      event_type: 'simulation_interaction',
    },
    {
      student_id: student.userId,
      module_id: null,
      event_type: 'simulation_interaction',
    },
    {
      student_id: student.userId,
      module_id: MODULE_1,
      event_type: 'section_view',
    },
  );
});

describe('U-804 progress assembly', () => {
  it('assembles modules, attempts and totals; averages submitted attempts only', async () => {
    const ownSubmitted = makeAttempt();
    const ownExpired = makeAttempt({
      attemptId: 'aaaaaaaa-0000-4000-8000-000000000002',
      status: 'expired',
      submittedAt: null,
      score: 4,
      maxScore: 10,
      percentage: 40,
    });
    const hostile = makeAttempt({
      attemptId: 'aaaaaaaa-0000-4000-8000-000000000009',
      studentId: otherStudentId,
      percentage: 10,
      score: 1,
    });

    const deps = makeRecordingDeps({
      getEnrollments: async () => [{ classId: CLASS_ID, className: 'X Dasar Listrik' }],
      listModulesForStudent: async () => [
        { moduleId: MODULE_2, title: 'Rangkaian Seri', orderIndex: 2, status: 'published' },
        { moduleId: MODULE_1, title: 'Hukum Ohm', orderIndex: 1, status: 'published' },
      ],
      getConsultationCounts: async () => [
        { moduleId: MODULE_1, questions: 3 },
        { moduleId: null, questions: 5 },
      ],
      getClassAttemptFacts: async () => ({
        attempts: [ownExpired, hostile, ownSubmitted],
      }),
    });

    const result = await getStudentProgress(student, {}, deps);

    expect(result.modules).toEqual([
      {
        moduleId: MODULE_1,
        title: 'Hukum Ohm',
        classId: CLASS_ID,
        className: 'X Dasar Listrik',
        status: 'completed',
        readingSeconds: 300,
        firstOpenedAt: T1.toISOString(),
        completedAt: T2.toISOString(),
        simulationInteractions: 2,
        tutorQuestions: 3,
      },
      {
        moduleId: MODULE_2,
        title: 'Rangkaian Seri',
        classId: CLASS_ID,
        className: 'X Dasar Listrik',
        status: 'in_progress',
        readingSeconds: 60,
        firstOpenedAt: T3.toISOString(),
        completedAt: null,
        simulationInteractions: 1,
        tutorQuestions: 0,
      },
    ]);

    // The hostile row belonging to another student is filtered out before the view sees it.
    expect(result.attempts.map((attempt) => attempt.attemptId)).toEqual([
      ownSubmitted.attemptId,
      ownExpired.attemptId,
    ]);
    expect(result.attempts[0]).toMatchObject({
      attemptId: ownSubmitted.attemptId,
      assessmentId: ownSubmitted.assessmentId,
      assessmentTitle: 'Kuis Hukum Ohm',
      assessmentType: 'quiz',
      attemptNumber: 1,
      status: 'submitted',
      submittedAt: T2.toISOString(),
      score: 8,
      maxScore: 10,
      percentage: 80,
    });
    expect(result.attempts[1]?.submittedAt).toBeNull();

    expect(result.totals).toEqual({
      modulesCompleted: 1,
      readingSeconds: 360,
      simulationInteractions: 3,
      attemptsSubmitted: 1,
      averagePercentage: 80,
    });

    // Every source read is actor-scoped: the student id is the actor's own.
    expect(deps.calls.enrollments).toEqual([student]);
    expect(deps.calls.attemptFacts[0]).toMatchObject({
      actor: student,
      query: { classId: CLASS_ID, studentId: student.userId, statuses: ['submitted', 'expired'] },
    });
    expect(deps.calls.consultations[0]).toMatchObject({
      actor: student,
      input: { studentId: student.userId, classId: CLASS_ID },
    });
  });

  it('returns empty collections and zero totals for a student with no enrollments', async () => {
    const deps = makeRecordingDeps();
    const result = await getStudentProgress(student, {}, deps);
    expect(result.modules).toEqual([]);
    expect(result.attempts).toEqual([]);
    expect(result.totals).toEqual({
      modulesCompleted: 0,
      readingSeconds: 0,
      simulationInteractions: 0,
      attemptsSubmitted: 0,
      averagePercentage: 0,
    });
  });

  it('refuses a non-student actor before touching any port or table', async () => {
    const deps = throwingDeps();
    await expect(getStudentProgress(teacher, {}, deps)).rejects.toMatchObject({
      code: 'FORBIDDEN',
    });
  });
});
