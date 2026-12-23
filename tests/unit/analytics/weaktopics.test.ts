/*
 * C08-01 unit coverage: U-811 (decision-15 weak topics).
 *
 * The pure arithmetic is exercised directly with hand-built attempts, then the
 * `getWeakTopics` authorization legs are exercised through the recording ports: student self,
 * student asking for another student, owning teacher through `getClassScope`, foreign teacher,
 * admin, and malformed input.
 */

import { describe, expect, it, vi } from 'vitest';
import type { Actor } from '@/modules/identity';

vi.mock('@/platform/db/client', async () => await import('./fake-db'));
vi.mock('@/modules/identity', () => ({ requireRole: vi.fn() }));

import { AppError } from '@/platform/errors/app-error';
import {
  computeWeakTopics,
  type WeakTopicAttempt,
  type WeakTopicItem,
} from '@/modules/analytics/policy';
import { makeRecordingDeps, type AttemptFact } from '@/modules/analytics/ports';
import { getWeakTopics } from '@/modules/analytics/service';

const STUDENT_ID = '11111111-1111-4111-8111-111111111111';
const OTHER_STUDENT_ID = '22222222-2222-4222-8222-222222222222';
const TEACHER_ID = '33333333-3333-4333-8333-333333333333';
const CLASS_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const OTHER_CLASS_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

const student: Actor = { userId: STUDENT_ID, role: 'student', status: 'active' };
const teacher: Actor = { userId: TEACHER_ID, role: 'teacher', status: 'active' };
const admin: Actor = { userId: '44444444-4444-4444-8444-444444444444', role: 'admin', status: 'active' };

function item(topicTag: string, selectedLabel: string | null, isCorrect: boolean | null): WeakTopicItem {
  return { topicTag, selectedLabel, isCorrect };
}

function attempt(
  status: string,
  items: readonly WeakTopicItem[],
  studentId: string = STUDENT_ID,
): WeakTopicAttempt {
  return { studentId, status, items };
}

function fact(overrides: Partial<AttemptFact> = {}): AttemptFact {
  return {
    attemptId: 'aaaaaaaa-0000-4000-8000-000000000001',
    studentId: STUDENT_ID,
    assessmentId: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
    assessmentType: 'quiz',
    assessmentTitle: 'Kuis',
    attemptNumber: 1,
    status: 'submitted',
    startedAt: new Date('2026-12-20T08:00:00.000Z'),
    expiresAt: new Date('2026-12-20T08:30:00.000Z'),
    submittedAt: new Date('2026-12-20T08:20:00.000Z'),
    assessmentClosed: true,
    score: 1,
    maxScore: 3,
    percentage: 33,
    correctCount: 1,
    totalCount: 3,
    items: [],
    ...overrides,
  };
}

describe('U-811 weak topics arithmetic', () => {
  it('includes below-threshold topics with three answered and excludes 75% or fewer than three answered', () => {
    const attempts: WeakTopicAttempt[] = [
      attempt('submitted', [
        item('Hukum Ohm', 'A', true),
        item('Hukum Ohm', 'A', true),
        item('Hukum Ohm', 'B', false),
        item('Hukum Ohm', null, null), // unanswered: does not count
        item('Rangkaian Seri', 'A', true),
        item('Rangkaian Seri', 'A', true),
        item('Rangkaian Seri', 'A', true),
        item('Rangkaian Seri', 'B', false), // 3/4 = 75%: not below the threshold
        item('Daya Listrik', 'A', false),
        item('Daya Listrik', 'A', false), // 0% but only two answered
      ]),
    ];
    expect(computeWeakTopics(attempts, STUDENT_ID)).toEqual([
      { tag: 'Hukum Ohm', masteryPercent: 67 },
    ]);
  });

  it('counts expired attempts, ignores in-progress and other-student attempts, and orders by percent then tag', () => {
    const attempts: WeakTopicAttempt[] = [
      attempt('expired', [
        item('Hukum Ohm', 'A', false),
        item('Hukum Ohm', 'A', false),
        item('Hukum Ohm', 'A', true),
        item('Energi', 'A', true),
        item('Energi', 'A', false),
        item('Energi', 'A', false),
      ]),
      attempt('submitted', [
        item('Rangkaian Seri', 'A', true),
        item('Rangkaian Seri', 'A', false),
        item('Rangkaian Seri', 'A', false),
      ]),
      attempt('in_progress', [
        item('Tegangan', 'A', false),
        item('Tegangan', 'A', false),
        item('Tegangan', 'A', false),
      ]),
      attempt(
        'submitted',
        [
          item('Arus', 'A', false),
          item('Arus', 'A', false),
          item('Arus', 'A', false),
        ],
        OTHER_STUDENT_ID,
      ),
    ];
    expect(computeWeakTopics(attempts, STUDENT_ID)).toEqual([
      { tag: 'Energi', masteryPercent: 33 },
      { tag: 'Hukum Ohm', masteryPercent: 33 },
      { tag: 'Rangkaian Seri', masteryPercent: 33 },
    ]);
  });

  it('returns [] when no topic qualifies', () => {
    expect(
      computeWeakTopics(
        [
          attempt('submitted', [
            item('Hukum Ohm', 'A', true),
            item('Hukum Ohm', 'A', true),
            item('Hukum Ohm', 'A', true),
          ]),
        ],
        STUDENT_ID,
      ),
    ).toEqual([]);
  });
});

describe('U-811 getWeakTopics authorization and ports', () => {
  it('lets a student read only their own weak topics', async () => {
    const deps = makeRecordingDeps({
      getClassAttemptFacts: async () => ({
        attempts: [
          fact({
            items: [
              {
                questionId: 'q1',
                orderIndex: 1,
                topicTag: 'Hukum Ohm',
                indicatorCodes: [],
                indicatorTexts: [],
                stemMarkdown: '',
                selectedLabel: 'A',
                isCorrect: true,
                distractorDiagnosis: null,
                optionLabels: ['A', 'B'],
              },
              {
                questionId: 'q2',
                orderIndex: 2,
                topicTag: 'Hukum Ohm',
                indicatorCodes: [],
                indicatorTexts: [],
                stemMarkdown: '',
                selectedLabel: 'A',
                isCorrect: true,
                distractorDiagnosis: null,
                optionLabels: ['A', 'B'],
              },
              {
                questionId: 'q3',
                orderIndex: 3,
                topicTag: 'Hukum Ohm',
                indicatorCodes: [],
                indicatorTexts: [],
                stemMarkdown: '',
                selectedLabel: 'B',
                isCorrect: false,
                distractorDiagnosis: null,
                optionLabels: ['A', 'B'],
              },
            ],
          }),
        ],
      }),
    });
    const result = await getWeakTopics(student, { studentId: STUDENT_ID, classId: CLASS_ID }, deps);
    expect(result).toEqual([{ tag: 'Hukum Ohm', masteryPercent: 67 }]);
    expect(deps.calls.attemptFacts[0]).toMatchObject({
      actor: student,
      query: { classId: CLASS_ID, studentId: STUDENT_ID, statuses: ['submitted', 'expired'] },
    });
    expect(deps.calls.classScope).toHaveLength(0);
  });

  it('refuses a student asking for another student', async () => {
    const deps = makeRecordingDeps();
    await expect(
      getWeakTopics(student, { studentId: OTHER_STUDENT_ID, classId: CLASS_ID }, deps),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' });
    expect(deps.calls.attemptFacts).toHaveLength(0);
  });

  it('lets the owning teacher read through getClassScope and refuses a foreign class', async () => {
    const deps = makeRecordingDeps({
      getClassScope: async (actor, classId) => {
        if (classId !== CLASS_ID) throw new AppError('FORBIDDEN');
        return { classId, className: 'X A', teacherId: actor.userId };
      },
    });
    const result = await getWeakTopics(teacher, { studentId: STUDENT_ID, classId: CLASS_ID }, deps);
    expect(result).toEqual([]);
    expect(deps.calls.classScope[0]).toMatchObject({ actor: teacher, classId: CLASS_ID });

    await expect(
      getWeakTopics(teacher, { studentId: STUDENT_ID, classId: OTHER_CLASS_ID }, deps),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' });
    expect(deps.calls.attemptFacts).toHaveLength(1);
  });

  it('refuses an admin before validation or any port', async () => {
    const deps = makeRecordingDeps();
    await expect(
      getWeakTopics(admin, { studentId: STUDENT_ID, classId: CLASS_ID }, deps),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' });
    expect(deps.calls.classScope).toHaveLength(0);
    expect(deps.calls.attemptFacts).toHaveLength(0);
  });

  it('refuses malformed input with VALIDATION_FAILED', async () => {
    const deps = makeRecordingDeps();
    await expect(
      getWeakTopics(student, { studentId: 'not-a-uuid', classId: CLASS_ID }, deps),
    ).rejects.toMatchObject({
      code: 'VALIDATION_FAILED',
      fields: expect.objectContaining({ studentId: expect.any(String) }),
    });
  });
});
