/*
 * C08-02 unit coverage: U-805 (cell, row, column and item arithmetic and ordering), U-806
 * (`insufficientData`), U-813 (closure gating) and the `getClassHeatmap` authorization legs.
 *
 * The pure builder is exercised directly with hand-built `AttemptFact` rows; the service
 * authorization/validation legs mock the database client and identity barrel like the other
 * analytics unit suites.
 */

import { describe, expect, it, vi } from 'vitest';
import type { Actor } from '@/modules/identity';

vi.mock('@/platform/db/client', async () => await import('./fake-db'));
vi.mock('@/modules/identity', () => ({ requireRole: vi.fn() }));

import { AppError } from '@/platform/errors/app-error';
import {
  computeClassHeatmap,
  HEATMAP_MIN_ATTEMPTS,
  type ClassHeatmapResult,
} from '@/modules/analytics/heatmap';
import { makeRecordingDeps, throwingDeps, type AttemptFact, type ItemFact } from '@/modules/analytics/ports';
import { getClassHeatmap } from '@/modules/analytics/service';

const CLASS_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const CLASS_NAME = 'X Dasar Listrik';
const TEACHER_ID = '33333333-3333-4333-8333-333333333333';
const STUDENT_ID = '11111111-1111-4111-8111-111111111111';
const OTHER_STUDENT_ID = '22222222-2222-4222-8222-222222222222';
const NOW = new Date('2026-12-23T12:00:00.000Z');

const student: Actor = { userId: STUDENT_ID, role: 'student', status: 'active' };
const teacher: Actor = { userId: TEACHER_ID, role: 'teacher', status: 'active' };
const admin: Actor = { userId: '44444444-4444-4444-8444-444444444444', role: 'admin', status: 'active' };

function itemFact(overrides: Partial<ItemFact> = {}): ItemFact {
  return {
    questionId: 'question-1',
    orderIndex: 1,
    topicTag: 'Hukum Ohm',
    indicatorCodes: ['I1'],
    indicatorTexts: ['Menerapkan Hukum Ohm'],
    stemMarkdown: 'Soal',
    selectedLabel: null,
    isCorrect: null,
    distractorDiagnosis: null,
    optionLabels: ['A', 'B'],
    ...overrides,
  };
}

function attemptFact(overrides: Partial<AttemptFact> = {}): AttemptFact {
  return {
    attemptId: 'attempt-1',
    studentId: STUDENT_ID,
    assessmentId: 'assessment-b',
    assessmentType: 'quiz',
    assessmentTitle: 'Kuis',
    attemptNumber: 1,
    status: 'submitted',
    startedAt: new Date(NOW.getTime() - 3_600_000),
    expiresAt: new Date(NOW.getTime() - 1_800_000),
    submittedAt: new Date(NOW.getTime() - 2_400_000),
    assessmentClosed: true,
    score: 0,
    maxScore: 1,
    percentage: 50,
    correctCount: 0,
    totalCount: 1,
    items: [],
    ...overrides,
  };
}

function arithmeticAttempts(): AttemptFact[] {
  const q1Wrong = itemFact({
    questionId: 'q1',
    orderIndex: 1,
    topicTag: 'Hukum Ohm',
    indicatorCodes: ['I1', 'I2'],
    indicatorTexts: ['Menerapkan Hukum Ohm', 'Menghitung tegangan'],
    selectedLabel: 'B',
    isCorrect: false,
    distractorDiagnosis: 'Arus dianggap berbanding lurus dengan hambatan.',
  });
  const q2Correct = itemFact({
    questionId: 'q2',
    orderIndex: 2,
    topicTag: 'Hukum Ohm',
    indicatorCodes: ['I2'],
    indicatorTexts: ['Menghitung tegangan'],
    selectedLabel: 'A',
    isCorrect: true,
  });
  const q3Unanswered = itemFact({
    questionId: 'q3',
    orderIndex: 3,
    topicTag: 'Hukum Ohm',
    indicatorCodes: ['I1'],
    indicatorTexts: ['Menerapkan Hukum Ohm'],
    selectedLabel: null,
    isCorrect: null,
  });
  const q3Correct = itemFact({
    questionId: 'q3',
    orderIndex: 3,
    topicTag: 'Hukum Ohm',
    indicatorCodes: ['I1'],
    indicatorTexts: ['Menerapkan Hukum Ohm'],
    selectedLabel: 'A',
    isCorrect: true,
  });
  return [
    attemptFact({
      attemptId: 'attempt-1',
      assessmentId: 'assessment-b',
      percentage: 40,
      items: [q1Wrong, q2Correct, q3Unanswered],
    }),
    attemptFact({
      attemptId: 'attempt-2',
      assessmentId: 'assessment-b',
      attemptNumber: 2,
      percentage: 60,
      items: [q1Wrong, q2Correct, q3Correct],
    }),
  ];
}

describe('U-805 heatmap arithmetic', () => {
  it('computes cells, row shares, unanswered counts, option counts and the sum-above-row case', () => {
    const result = computeClassHeatmap(CLASS_ID, CLASS_NAME, arithmeticAttempts());

    expect(result.summary).toEqual({
      attempts: 2,
      averagePercentage: 50,
      insufficientData: true,
      weakestTopic: 'Hukum Ohm',
    });
    expect(result.columns).toEqual([
      { indicatorCode: 'I1', wrongCount: 2 },
      { indicatorCode: 'I2', wrongCount: 2 },
    ]);

    expect(result.rows).toHaveLength(1);
    const row = result.rows[0];
    expect(row).toMatchObject({
      topicTag: 'Hukum Ohm',
      wrongCount: 2,
      answeredCount: 5,
      unansweredCount: 1,
      attempts: 2,
      wrongShare: 0.4,
    });

    const cellI1 = row.cells.find((cell) => cell.indicatorCode === 'I1');
    const cellI2 = row.cells.find((cell) => cell.indicatorCode === 'I2');
    expect(cellI1).toEqual({
      indicatorCode: 'I1',
      wrongCount: 2,
      answeredCount: 5,
      wrongShare: 0.4,
    });
    expect(cellI2).toEqual({
      indicatorCode: 'I2',
      wrongCount: 2,
      answeredCount: 5,
      wrongShare: 0.4,
    });
    // q1 carries two indicators, so its two wrong answers increment both cells: the cell shares
    // sum to 0.8 while the row share stays 0.4.
    const cellShareSum = row.cells.reduce((sum, cell) => sum + (cell.wrongShare ?? 0), 0);
    expect(cellShareSum).toBeGreaterThan(row.wrongShare ?? 0);
    expect(cellShareSum).toBeCloseTo(0.8);

    const drilldown = result.items.find((item) => item.questionId === 'q1');
    expect(drilldown).toMatchObject({
      questionId: 'q1',
      orderIndex: 1,
      topicTag: 'Hukum Ohm',
      indicatorCodes: ['I1', 'I2'],
      indicatorTexts: ['Menerapkan Hukum Ohm', 'Menghitung tegangan'],
      answeredCount: 2,
      wrongCount: 2,
    });
    expect(drilldown?.options).toEqual([
      {
        label: 'A',
        selectedCount: 0,
        distractorDiagnosis: null,
      },
      {
        label: 'B',
        selectedCount: 2,
        distractorDiagnosis: 'Arus dianggap berbanding lurus dengan hambatan.',
      },
    ]);

    const unansweredItem = result.items.find((item) => item.questionId === 'q3');
    expect(unansweredItem).toMatchObject({ answeredCount: 1, wrongCount: 0 });
  });

  it('orders rows by share then tag, columns by wrongCount then code, and items by type/id/order', () => {
    const baseTime = NOW.getTime() - 7_200_000;
    const attempts: AttemptFact[] = [
      attemptFact({
        attemptId: 'a-quiz',
        assessmentId: 'assessment-quiz',
        assessmentType: 'quiz',
        submittedAt: new Date(baseTime),
        items: [
          itemFact({
            questionId: 'q-quiz-2',
            orderIndex: 2,
            topicTag: 'Topik Beta',
            indicatorCodes: ['B'],
            selectedLabel: 'B',
            isCorrect: false,
          }),
          itemFact({
            questionId: 'q-quiz-1',
            orderIndex: 1,
            topicTag: 'Topik Beta',
            indicatorCodes: ['A'],
            selectedLabel: 'B',
            isCorrect: false,
          }),
        ],
      }),
      attemptFact({
        attemptId: 'a-pretest',
        assessmentId: 'assessment-z-pretest',
        assessmentType: 'pretest',
        submittedAt: new Date(baseTime + 1_000),
        items: [
          itemFact({
            questionId: 'q-pretest-1',
            orderIndex: 1,
            topicTag: 'Topik Alfa',
            indicatorCodes: ['A'],
            selectedLabel: 'A',
            isCorrect: true,
          }),
        ],
      }),
      attemptFact({
        attemptId: 'a-posttest',
        assessmentId: 'assessment-a-posttest',
        assessmentType: 'posttest',
        submittedAt: new Date(baseTime + 2_000),
        items: [
          itemFact({
            questionId: 'q-posttest-1',
            orderIndex: 1,
            topicTag: 'Topik Alfa',
            indicatorCodes: ['A'],
            selectedLabel: 'B',
            isCorrect: false,
          }),
        ],
      }),
    ];

    const result = computeClassHeatmap(CLASS_ID, CLASS_NAME, attempts);

    // Topik Beta has 2 wrong of 2 answered (1.0); Topik Alfa has 1 wrong of 2 answered (0.5).
    expect(result.rows.map((row) => row.topicTag)).toEqual(['Topik Beta', 'Topik Alfa']);
    // Column A is wrong twice (quiz + posttest), column B is wrong once (quiz): descending.
    expect(result.columns.map((column) => column.indicatorCode)).toEqual(['A', 'B']);
    expect(
      result.items.map((item) => item.questionId),
    ).toEqual(['q-pretest-1', 'q-quiz-1', 'q-quiz-2', 'q-posttest-1']);
    expect(result.summary.weakestTopic).toBe('Topik Beta');
  });

  it('breaks equal row shares by topic tag ascending', () => {
    const result = computeClassHeatmap(CLASS_ID, CLASS_NAME, [
      attemptFact({
        items: [
          itemFact({
            questionId: 'q-1',
            topicTag: 'Topik Z',
            selectedLabel: 'B',
            isCorrect: false,
          }),
          itemFact({
            questionId: 'q-2',
            topicTag: 'Topik A',
            selectedLabel: 'B',
            isCorrect: false,
          }),
        ],
      }),
    ]);
    expect(result.rows.map((row) => row.topicTag)).toEqual(['Topik A', 'Topik Z']);
  });
});

describe('U-806 insufficientData', () => {
  it('is true for four attempts and false for five', () => {
    const four = Array.from({ length: 4 }, (_, index) =>
      attemptFact({ attemptId: `attempt-${String(index)}`, items: [] }),
    );
    const five = Array.from({ length: 5 }, (_, index) =>
      attemptFact({ attemptId: `attempt-${String(index)}`, items: [] }),
    );
    expect(computeClassHeatmap(CLASS_ID, CLASS_NAME, four).summary.insufficientData).toBe(true);
    expect(computeClassHeatmap(CLASS_ID, CLASS_NAME, five).summary.insufficientData).toBe(false);
    expect(HEATMAP_MIN_ATTEMPTS).toBe(5);
  });

  it('flags an empty class with empty rows and a zeroed summary', () => {
    const result = computeClassHeatmap(CLASS_ID, CLASS_NAME, []);
    expect(result).toEqual({
      classId: CLASS_ID,
      className: CLASS_NAME,
      summary: {
        attempts: 0,
        averagePercentage: 0,
        insufficientData: true,
        weakestTopic: null,
      },
      columns: [],
      rows: [],
      items: [],
    });
  });
});

describe('U-813 closure gating', () => {
  it('excludes an attempt of an open assessment while including the closed twin', () => {
    const openItem = itemFact({
      questionId: 'q-open',
      topicTag: 'Hukum Ohm',
      indicatorCodes: ['I1'],
      selectedLabel: 'B',
      isCorrect: false,
    });
    const closedItem = itemFact({
      questionId: 'q-closed',
      topicTag: 'Hukum Ohm',
      indicatorCodes: ['I1'],
      selectedLabel: 'B',
      isCorrect: false,
    });
    const result = computeClassHeatmap(CLASS_ID, CLASS_NAME, [
      attemptFact({
        attemptId: 'attempt-open',
        assessmentId: 'assessment-open',
        assessmentClosed: false,
        items: [openItem],
      }),
      attemptFact({
        attemptId: 'attempt-closed',
        assessmentId: 'assessment-closed',
        assessmentClosed: true,
        items: [closedItem],
      }),
    ]);

    expect(result.summary.attempts).toBe(1);
    expect(result.rows).toHaveLength(1);
    expect(result.rows[0]?.wrongCount).toBe(1);
    expect(result.items.map((item) => item.questionId)).toEqual(['q-closed']);
    expect(result.items.some((item) => item.questionId === 'q-open')).toBe(false);
  });

  it('excludes non-submitted/expired statuses and out-of-window attempts', () => {
    const inWindow = new Date('2026-12-20T10:00:00.000Z');
    const result = computeClassHeatmap(
      CLASS_ID,
      CLASS_NAME,
      [
        attemptFact({
          attemptId: 'submitted-in',
          submittedAt: inWindow,
          items: [itemFact({ questionId: 'q-in', selectedLabel: 'B', isCorrect: false })],
        }),
        attemptFact({
          attemptId: 'expired-in',
          submittedAt: null,
          expiresAt: inWindow,
          items: [itemFact({ questionId: 'q-expired', selectedLabel: 'B', isCorrect: false })],
        }),
        attemptFact({
          attemptId: 'voided',
          status: 'voided',
          submittedAt: inWindow,
          items: [itemFact({ questionId: 'q-voided', selectedLabel: 'B', isCorrect: false })],
        }),
        attemptFact({
          attemptId: 'in-progress',
          status: 'in_progress',
          submittedAt: null,
          items: [itemFact({ questionId: 'q-open', selectedLabel: 'B', isCorrect: false })],
        }),
        attemptFact({
          attemptId: 'submitted-outside',
          submittedAt: new Date('2026-12-01T10:00:00.000Z'),
          items: [itemFact({ questionId: 'q-old', selectedLabel: 'B', isCorrect: false })],
        }),
      ],
      { from: new Date('2026-12-19T00:00:00.000Z'), to: new Date('2026-12-21T23:59:59.999Z') },
    );
    expect(result.summary.attempts).toBe(2);
    expect(result.items.map((item) => item.questionId).sort()).toEqual(['q-expired', 'q-in']);
  });
});

describe('getClassHeatmap service authorization and scope', () => {
  it('requests submitted/expired closed facts for the class scope and returns the builder result', async () => {
    const openAttempt = attemptFact({
      attemptId: 'attempt-open',
      assessmentClosed: false,
      items: [itemFact({ questionId: 'q-open', selectedLabel: 'B', isCorrect: false })],
    });
    const closedAttempt = attemptFact({
      attemptId: 'attempt-closed',
      assessmentClosed: true,
      items: [itemFact({ questionId: 'q-closed', selectedLabel: 'B', isCorrect: false })],
    });
    const deps = makeRecordingDeps({
      getClassScope: async () => ({
        classId: CLASS_ID,
        className: CLASS_NAME,
        teacherId: TEACHER_ID,
      }),
      getClassAttemptFacts: async () => ({ attempts: [openAttempt, closedAttempt] }),
    });

    const result: ClassHeatmapResult = await getClassHeatmap(teacher, { classId: CLASS_ID }, deps);
    expect(result.summary.attempts).toBe(1);
    expect(result.items.map((item) => item.questionId)).toEqual(['q-closed']);
    expect(deps.calls.classScope).toHaveLength(1);
    expect(deps.calls.attemptFacts).toHaveLength(1);
    expect(deps.calls.attemptFacts[0]).toMatchObject({
      query: {
        classId: CLASS_ID,
        statuses: ['submitted', 'expired'],
        closedOnly: true,
      },
    });
  });

  it('passes the optional assessment type and window through the port query', async () => {
    const from = new Date('2026-12-01T00:00:00.000Z');
    const to = new Date('2026-12-20T23:59:59.999Z');
    const deps = makeRecordingDeps();
    await getClassHeatmap(
      teacher,
      { classId: CLASS_ID, assessmentType: 'pretest', from, to },
      deps,
    );
    expect(deps.calls.attemptFacts[0]).toMatchObject({
      query: {
        classId: CLASS_ID,
        assessmentType: 'pretest',
        from,
        to,
        statuses: ['submitted', 'expired'],
        closedOnly: true,
      },
    });
  });

  it('allows an admin and propagates the uniform FORBIDDEN from getClassScope', async () => {
    const allowed = makeRecordingDeps();
    await expect(getClassHeatmap(admin, { classId: CLASS_ID }, allowed)).resolves.toMatchObject({
      classId: CLASS_ID,
    });

    const denied = makeRecordingDeps({
      getClassScope: async () => {
        throw new AppError('FORBIDDEN');
      },
    });
    await expect(getClassHeatmap(teacher, { classId: CLASS_ID }, denied)).rejects.toMatchObject({
      code: 'FORBIDDEN',
    });
    expect(denied.calls.attemptFacts).toHaveLength(0);
  });

  it('refuses a student before validation or any port', async () => {
    const deps = throwingDeps();
    await expect(getClassHeatmap(student, { classId: 'bogus' }, deps)).rejects.toMatchObject({
      code: 'FORBIDDEN',
    });
  });

  it('validates the class, assessment type and window bounds', async () => {
    const deps = makeRecordingDeps();
    await expect(getClassHeatmap(teacher, {}, deps)).rejects.toMatchObject({
      code: 'VALIDATION_FAILED',
    });
    await expect(
      getClassHeatmap(teacher, { classId: CLASS_ID, assessmentType: 'final' }, deps),
    ).rejects.toMatchObject({ code: 'VALIDATION_FAILED' });
    await expect(
      getClassHeatmap(
        teacher,
        { classId: CLASS_ID, from: new Date('2026-12-01T00:00:00Z') },
        deps,
      ),
    ).rejects.toMatchObject({ code: 'VALIDATION_FAILED' });
    await expect(
      getClassHeatmap(
        teacher,
        {
          classId: CLASS_ID,
          from: new Date('2026-12-01T00:00:00Z'),
          to: new Date('2026-12-01T00:00:00Z'),
        },
        deps,
      ),
    ).rejects.toMatchObject({ code: 'VALIDATION_FAILED' });
    await expect(
      getClassHeatmap(
        teacher,
        {
          classId: CLASS_ID,
          from: new Date('2025-01-01T00:00:00Z'),
          to: new Date('2026-01-03T00:00:00Z'),
        },
        deps,
      ),
    ).rejects.toMatchObject({ code: 'VALIDATION_FAILED' });
    expect(deps.calls.classScope).toHaveLength(0);
    expect(deps.calls.attemptFacts).toHaveLength(0);
  });

  it('accepts a 366-day window and rejects a 367-day window', async () => {
    const deps = makeRecordingDeps();
    const from = new Date('2025-01-01T00:00:00.000Z');
    const acceptedTo = new Date('2026-01-02T00:00:00.000Z');
    await expect(
      getClassHeatmap(teacher, { classId: CLASS_ID, from, to: acceptedTo }, deps),
    ).resolves.toBeDefined();
    await expect(
      getClassHeatmap(
        teacher,
        { classId: CLASS_ID, from, to: new Date('2026-01-03T00:00:00.000Z') },
        deps,
      ),
    ).rejects.toMatchObject({ code: 'VALIDATION_FAILED' });
  });
});

describe('heatmap aggregation across students', () => {
  it('aggregates class-level facts regardless of student while preserving drilldown counts', () => {
    const result = computeClassHeatmap(CLASS_ID, CLASS_NAME, [
      attemptFact({
        attemptId: 'attempt-1',
        studentId: STUDENT_ID,
        items: [itemFact({ questionId: 'q1', selectedLabel: 'B', isCorrect: false })],
      }),
      attemptFact({
        attemptId: 'attempt-2',
        studentId: OTHER_STUDENT_ID,
        items: [itemFact({ questionId: 'q1', selectedLabel: 'A', isCorrect: true })],
      }),
    ]);
    expect(result.summary.attempts).toBe(2);
    expect(result.rows[0]).toMatchObject({ topicTag: 'Hukum Ohm', wrongCount: 1, answeredCount: 2 });
    expect(result.items[0]).toMatchObject({ answeredCount: 2, wrongCount: 1 });
  });
});
