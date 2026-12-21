/*
 * C06-03 / U-607: remedial lifecycle predicates and the decision/serving service paths with an
 * in-memory Drizzle fake: forward-only transitions, one audit row per decision, the approval
 * notification replay, the key-free quiz projection and completion.
 */

import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Actor } from '@/modules/identity';
import type { FeedbackDeps, RemedialSetTarget } from '@/modules/ai-feedback/ports';
import {
  canComplete,
  canDecide,
  canDecideRemedialSet,
  canViewRemedialQuiz,
} from '@/modules/ai-feedback/policy';

type Row = Record<string, unknown>;

const fake = vi.hoisted(() => ({ sets: [] as Row[] }));

/** Extracts `column = value` pairs from a Drizzle SQL condition tree. */
function conditionPairs(node: unknown): Array<[string, unknown]> {
  const parts: unknown[] = [];
  const walk = (current: unknown): void => {
    if (current === null || typeof current !== 'object') return;
    const chunks = (current as { queryChunks?: unknown[] }).queryChunks;
    if (Array.isArray(chunks)) {
      for (const chunk of chunks) walk(chunk);
      return;
    }
    parts.push(current);
  };
  walk(node);
  const pairs: Array<[string, unknown]> = [];
  let column: string | null = null;
  for (const part of parts) {
    const candidate = part as { name?: unknown; brand?: unknown; value?: unknown };
    if (typeof candidate.brand === 'string' && 'value' in candidate) {
      if (column !== null) {
        pairs.push([column, candidate.value]);
        column = null;
      }
    } else if (typeof candidate.name === 'string' && 'table' in (part as object)) {
      column = candidate.name;
    }
  }
  return pairs;
}

function createFakeDb() {
  return {
    update() {
      let patch: Row = {};
      let pairs: Array<[string, unknown]> = [];
      const query = {
        set(input: Row) {
          patch = input;
          return query;
        },
        where(condition: unknown) {
          pairs = conditionPairs(condition);
          return query;
        },
        async returning() {
          const matched = fake.sets.filter((row) => pairs.every(([key, value]) => row[key] === value));
          for (const row of matched) Object.assign(row, patch);
          return matched.map((row) => ({ ...row }));
        },
      };
      return query;
    },
    async transaction<T>(callback: (tx: unknown) => Promise<T>): Promise<T> {
      const snapshot = fake.sets.map((row) => ({ ...row }));
      try {
        return await callback(tx);
      } catch (error) {
        fake.sets.splice(0, fake.sets.length, ...snapshot);
        throw error;
      }
    },
  };
}

const tx = createFakeDb();
const db = createFakeDb();
vi.mock('@/platform/db/client', () => ({ db }));

const { approveRemedialSet, rejectRemedialSet, getRemedialQuiz, submitRemedialQuiz } =
  await import('@/modules/ai-feedback/service');

const teacherActor: Actor = { userId: randomUUID(), role: 'teacher', status: 'active' };
const otherTeacher: Actor = { userId: randomUUID(), role: 'teacher', status: 'active' };
const studentActor: Actor = { userId: randomUUID(), role: 'student', status: 'active' };
const otherStudent: Actor = { userId: randomUUID(), role: 'student', status: 'active' };
const classId = randomUUID();
const evaluationId = randomUUID();
const attemptId = randomUUID();
const setId = randomUUID();
const questionOneId = randomUUID();
const questionTwoId = randomUUID();

function makeSet(status: RemedialSetTarget['status']): RemedialSetTarget {
  return {
    setId,
    evaluationId,
    attemptId,
    studentId: studentActor.userId,
    classId,
    topicTag: 'hukum-ohm',
    status,
    approvedAt: status === 'proposed' ? null : new Date('2026-12-20T10:00:00.000Z'),
    completedAt: status === 'completed' ? new Date('2026-12-20T11:00:00.000Z') : null,
    teacherId: teacherActor.userId,
  };
}

interface AuditCall {
  readonly actorUserId: string;
  readonly action: string;
  readonly entity: string;
  readonly entityId: string;
  readonly metadata: Record<string, unknown>;
}

function makeDeps(options: {
  readonly status?: RemedialSetTarget['status'];
  readonly auditThrows?: boolean;
  readonly notifyThrows?: boolean;
  readonly quizItems?: unknown;
} = {}) {
  const auditCalls: AuditCall[] = [];
  const notifyCalls: Array<{ studentId: string; attemptId: string }> = [];
  const target = makeSet(options.status ?? 'proposed');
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
      async getRemedialSetForActor(actor) {
        if (actor.role === 'teacher' && actor.userId !== teacherActor.userId) return null;
        if (actor.role === 'student' && actor.userId !== studentActor.userId) return null;
        const row = fake.sets[0];
        if (row === undefined) return null;
        return {
          ...target,
          status: row.status as RemedialSetTarget['status'],
          approvedAt: (row.approved_at as Date | null) ?? null,
          completedAt: (row.completed_at as Date | null) ?? null,
        };
      },
      async getRemedialQuizItems() {
        return (options.quizItems ?? [
          {
            questionId: questionOneId,
            stemMarkdown: 'Sebuah resistor 10 ohm dialiri arus 2 A. Berapa tegangannya?',
            options: [
              { label: 'A', textMarkdown: '5 V' },
              { label: 'B', textMarkdown: '20 V' },
            ],
          },
          {
            questionId: questionTwoId,
            stemMarkdown: 'Hukum Ohm menyatakan hubungan antara ...',
            options: [
              { label: 'A', textMarkdown: 'tegangan, arus, dan hambatan' },
              { label: 'B', textMarkdown: 'daya dan waktu' },
            ],
          },
        ]) as never;
      },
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
        if (options.notifyThrows === true) throw new Error('notification failed');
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
        if (options.auditThrows === true) throw new Error('audit failed');
      },
    },
  };
  return { deps, auditCalls, notifyCalls };
}

beforeEach(() => {
  fake.sets.length = 0;
  fake.sets.push({
    id: setId,
    evaluation_id: evaluationId,
    student_id: studentActor.userId,
    topic_tag: 'hukum-ohm',
    status: 'proposed',
    approved_by: null,
    approved_at: null,
    completed_at: null,
  });
});

describe('U-607 lifecycle predicates', () => {
  it('allows only the forward-only transitions', () => {
    expect(canDecide('proposed')).toBe(true);
    expect(canDecide('approved')).toBe(false);
    expect(canDecide('rejected')).toBe(false);
    expect(canDecide('completed')).toBe(false);
    expect(canComplete('approved')).toBe(true);
    expect(canComplete('proposed')).toBe(false);
    expect(canComplete('rejected')).toBe(false);
    expect(canComplete('completed')).toBe(false);
  });

  it('restricts decisions to the owning teacher and the quiz to the set own student', () => {
    expect(canDecideRemedialSet(teacherActor, { studentId: studentActor.userId, teacherId: teacherActor.userId })).toBe(true);
    expect(canDecideRemedialSet(otherTeacher, { studentId: studentActor.userId, teacherId: teacherActor.userId })).toBe(false);
    expect(canDecideRemedialSet(studentActor, { studentId: studentActor.userId, teacherId: teacherActor.userId })).toBe(false);
    expect(canDecideRemedialSet({ ...teacherActor, status: 'inactive' }, { studentId: studentActor.userId, teacherId: teacherActor.userId })).toBe(false);
    expect(canViewRemedialQuiz(studentActor, studentActor.userId)).toBe(true);
    expect(canViewRemedialQuiz(otherStudent, studentActor.userId)).toBe(false);
    expect(canViewRemedialQuiz(teacherActor, studentActor.userId)).toBe(false);
  });
});

describe('C06-03 approveRemedialSet / rejectRemedialSet', () => {
  it('approves a proposed set with the decision record, one audit row and one notification', async () => {
    const h = makeDeps();
    const result = await approveRemedialSet(teacherActor, { setId }, h.deps);
    expect(result).toEqual({ ok: true, status: 'approved' });
    const row = fake.sets[0] as Row;
    expect(row.status).toBe('approved');
    expect(row.approved_by).toBe(teacherActor.userId);
    expect(row.approved_at).toBeInstanceOf(Date);
    expect(h.auditCalls).toHaveLength(1);
    expect(h.auditCalls[0]).toMatchObject({
      actorUserId: teacherActor.userId,
      action: 'remedial.decide',
      entity: 'remedial_set',
      entityId: setId,
      metadata: { decision: 'approved' },
    });
    expect(h.notifyCalls).toEqual([{ studentId: studentActor.userId, attemptId }]);
  });

  it('rejects a proposed set, keeps the reason out of the row and into the audit metadata', async () => {
    const h = makeDeps();
    const result = await rejectRemedialSet(teacherActor, { setId, reason: '  Terlalu sulit.  ' }, h.deps);
    expect(result).toEqual({ ok: true, status: 'rejected' });
    const row = fake.sets[0] as Row;
    expect(row.status).toBe('rejected');
    expect(row.approved_by).toBe(teacherActor.userId);
    expect(row.approved_at).toBeInstanceOf(Date);
    expect(Object.values(row)).not.toContain('Terlalu sulit.');
    expect(h.auditCalls).toHaveLength(1);
    expect(h.auditCalls[0]?.metadata).toEqual({ decision: 'rejected', reason: 'Terlalu sulit.' });
    expect(h.notifyCalls).toHaveLength(0);
  });

  it('omits a blank reason from the audit metadata', async () => {
    const h = makeDeps();
    await rejectRemedialSet(teacherActor, { setId, reason: '   ' }, h.deps);
    expect(h.auditCalls[0]?.metadata).toEqual({ decision: 'rejected' });
  });

  it('refuses an over-long reason with VALIDATION_FAILED and writes nothing', async () => {
    const h = makeDeps();
    await expect(
      rejectRemedialSet(teacherActor, { setId, reason: 'x'.repeat(301) }, h.deps),
    ).rejects.toMatchObject({ code: 'VALIDATION_FAILED' });
    expect((fake.sets[0] as Row).status).toBe('proposed');
    expect(h.auditCalls).toHaveLength(0);
  });

  it('is CONFLICT on a decided set and writes nothing', async () => {
    for (const status of ['approved', 'rejected', 'completed'] as const) {
      fake.sets[0]!.status = status;
      const h = makeDeps();
      await expect(approveRemedialSet(teacherActor, { setId }, h.deps)).rejects.toMatchObject({ code: 'CONFLICT' });
      await expect(rejectRemedialSet(teacherActor, { setId }, h.deps)).rejects.toMatchObject({ code: 'CONFLICT' });
      expect(fake.sets[0]!.status).toBe(status);
      expect(h.auditCalls).toHaveLength(0);
      expect(h.notifyCalls).toHaveLength(0);
    }
  });

  it('is NOT_FOUND for a foreign teacher, a student or a malformed id', async () => {
    const h = makeDeps();
    await expect(approveRemedialSet(otherTeacher, { setId }, h.deps)).rejects.toMatchObject({ code: 'NOT_FOUND' });
    await expect(approveRemedialSet(studentActor, { setId }, h.deps)).rejects.toMatchObject({ code: 'NOT_FOUND' });
    await expect(approveRemedialSet(teacherActor, { setId: 'not-a-uuid' }, h.deps)).rejects.toMatchObject({ code: 'NOT_FOUND' });
    expect((fake.sets[0] as Row).status).toBe('proposed');
  });

  it('rolls back the decision when the audit writer throws', async () => {
    const h = makeDeps({ auditThrows: true });
    await expect(approveRemedialSet(teacherActor, { setId }, h.deps)).rejects.toThrow('audit failed');
    expect((fake.sets[0] as Row).status).toBe('proposed');
    expect((fake.sets[0] as Row).approved_by).toBeNull();
  });

  it('rolls back the decision when the approval notification throws', async () => {
    const h = makeDeps({ notifyThrows: true });
    await expect(approveRemedialSet(teacherActor, { setId }, h.deps)).rejects.toThrow('notification failed');
    expect((fake.sets[0] as Row).status).toBe('proposed');
  });

  it('refuses a decision when no audit port is injected', async () => {
    const h = makeDeps();
    const withoutAudit: FeedbackDeps = { ...h.deps, audit: undefined };
    await expect(approveRemedialSet(teacherActor, { setId }, withoutAudit)).rejects.toMatchObject({ code: 'INTERNAL' });
    expect((fake.sets[0] as Row).status).toBe('proposed');
  });
});

describe('C06-03 getRemedialQuiz / submitRemedialQuiz', () => {
  it('returns the status and no items while the set is not approved', async () => {
    const h = makeDeps({ status: 'proposed' });
    const quiz = await getRemedialQuiz(studentActor, { setId }, h.deps);
    expect(quiz.set).toMatchObject({ setId, topicTag: 'hukum-ohm', status: 'proposed', approvedAt: null, completedAt: null });
    expect(quiz.items).toEqual([]);
  });

  it('serves exactly the set items key-free after approval', async () => {
    fake.sets[0]!.status = 'approved';
    const h = makeDeps();
    const quiz = await getRemedialQuiz(studentActor, { setId }, h.deps);
    expect(quiz.set.status).toBe('approved');
    expect(quiz.items.map((item) => item.questionId)).toEqual([questionOneId, questionTwoId]);
    for (const item of quiz.items) {
      expect(Object.keys(item).sort()).toEqual(['options', 'questionId', 'stemMarkdown']);
      for (const option of item.options) {
        expect(Object.keys(option).sort()).toEqual(['label', 'textMarkdown']);
      }
    }
    const serialized = JSON.stringify(quiz);
    expect(serialized).not.toContain('is_correct');
    expect(serialized).not.toContain('distractor_diagnosis');
  });

  it('drops any key-like field a wider item row might carry', async () => {
    fake.sets[0]!.status = 'approved';
    const h = makeDeps({
      quizItems: [
        {
          questionId: questionOneId,
          stemMarkdown: 'Soal',
          is_correct: true,
          distractor_diagnosis: 'rahasia',
          options: [{ label: 'A', textMarkdown: 'Pilihan', is_correct: true, distractor_diagnosis: 'rahasia' }],
        },
      ],
    });
    const quiz = await getRemedialQuiz(studentActor, { setId }, h.deps);
    expect(JSON.stringify(quiz)).not.toContain('rahasia');
    expect(JSON.stringify(quiz)).not.toContain('is_correct');
  });

  it('is NOT_FOUND for a foreign student, a teacher or a never-existing set', async () => {
    fake.sets[0]!.status = 'approved';
    const h = makeDeps();
    await expect(getRemedialQuiz(otherStudent, { setId }, h.deps)).rejects.toMatchObject({ code: 'NOT_FOUND' });
    await expect(getRemedialQuiz(teacherActor, { setId }, h.deps)).rejects.toMatchObject({ code: 'NOT_FOUND' });
    fake.sets.length = 0;
    await expect(getRemedialQuiz(studentActor, { setId }, h.deps)).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });

  it('moves approved to completed with completed_at and keeps the items referenced', async () => {
    fake.sets[0]!.status = 'approved';
    const h = makeDeps();
    const result = await submitRemedialQuiz(studentActor, { setId }, h.deps);
    expect(result.ok).toBe(true);
    expect(result.completedAt).toBeInstanceOf(Date);
    const row = fake.sets[0] as Row;
    expect(row.status).toBe('completed');
    expect(row.completed_at).toBeInstanceOf(Date);
    const quiz = await getRemedialQuiz(studentActor, { setId }, h.deps);
    expect(quiz.set.status).toBe('completed');
    expect(quiz.items.map((item) => item.questionId)).toEqual([questionOneId, questionTwoId]);
  });

  it('is CONFLICT to submit a proposed or already completed set and NOT_FOUND for a foreign actor', async () => {
    const h = makeDeps({ status: 'proposed' });
    await expect(submitRemedialQuiz(studentActor, { setId }, h.deps)).rejects.toMatchObject({ code: 'CONFLICT' });
    fake.sets[0]!.status = 'completed';
    await expect(submitRemedialQuiz(studentActor, { setId }, h.deps)).rejects.toMatchObject({ code: 'CONFLICT' });
    fake.sets[0]!.status = 'approved';
    await expect(submitRemedialQuiz(otherStudent, { setId }, h.deps)).rejects.toMatchObject({ code: 'NOT_FOUND' });
    await expect(submitRemedialQuiz(teacherActor, { setId }, h.deps)).rejects.toMatchObject({ code: 'NOT_FOUND' });
    expect((fake.sets[0] as Row).status).toBe('approved');
  });
});
