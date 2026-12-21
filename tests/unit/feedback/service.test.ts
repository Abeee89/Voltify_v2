/*
 * C06-01 service orchestration with an in-memory Drizzle fake: idempotency, outcomes,
 * fallback storage, regeneration cap, visibility and transaction rollback.
 */

import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Actor } from '@/modules/identity';
import type { FeedbackDeps, FeedbackEvaluationInput } from '@/modules/ai-feedback/ports';

type Deps = FeedbackDeps;
type EvalInput = FeedbackEvaluationInput;

type Row = Record<string, unknown>;
type TableKind = 'evaluations' | 'sets' | 'items';

const fake = vi.hoisted(() => ({
  evaluations: [] as Row[],
  sets: [] as Row[],
  items: [] as Row[],
  calls: [] as string[],
}));

function tableKind(table: unknown): TableKind {
  const candidate = table as Record<string, unknown>;
  if ('attempt_id' in candidate) return 'evaluations';
  if ('evaluation_id' in candidate) return 'sets';
  return 'items';
}

function rowsOf(kind: TableKind): Row[] {
  if (kind === 'evaluations') return fake.evaluations;
  if (kind === 'sets') return fake.sets;
  return fake.items;
}

function project(row: Row, selection: Row | undefined): Row {
  if (selection === undefined) return { ...row };
  const result: Row = {};
  for (const key of Object.keys(selection)) result[key] = row[key] ?? null;
  return result;
}

function createFakeDb() {
  return {
    select(selection?: Row) {
      let kind: TableKind = 'evaluations';
      const query = {
        from(table: unknown) {
          kind = tableKind(table);
          return query;
        },
        where() {
          return query;
        },
        orderBy() {
          return query;
        },
        limit(count: number) {
          return Promise.resolve(rowsOf(kind).slice(0, count).map((row) => project(row, selection)));
        },
      };
      return query;
    },
    insert(table: unknown) {
      const kind = tableKind(table);
      return {
        values(input: unknown) {
          const values = (Array.isArray(input) ? input : [input]) as Row[];
          const inserted = values.map((value) => {
            const row: Row = { ...value };
            row.id ??= randomUUID();
            if (kind === 'evaluations') {
              row.misconception_map ??= [];
              row.weak_topics ??= [];
              row.recommendations ??= [];
              row.chunk_ids ??= [];
              row.generated_without_ai ??= false;
              row.revision ??= 1;
              row.created_at ??= new Date();
              row.updated_at ??= new Date();
            } else if (kind === 'sets') {
              row.status ??= 'proposed';
            }
            return row;
          });
          rowsOf(kind).push(...inserted);
          return { returning: async () => inserted.map((row) => ({ ...row })) };
        },
      };
    },
    update(table: unknown) {
      const kind = tableKind(table);
      let patch: Row = {};
      const query = {
        set(input: Row) {
          patch = input;
          return query;
        },
        where() {
          return query;
        },
        async returning() {
          const row = rowsOf(kind)[0];
          if (row === undefined) return [];
          Object.assign(row, patch);
          return [{ ...row }];
        },
      };
      return query;
    },
    async transaction<T>(callback: (tx: unknown) => Promise<T>): Promise<T> {
      const snapshot = {
        evaluations: fake.evaluations.map((row) => ({ ...row })),
        sets: fake.sets.map((row) => ({ ...row })),
        items: fake.items.map((row) => ({ ...row })),
      };
      try {
        return await callback(tx);
      } catch (error) {
        fake.evaluations.splice(0, fake.evaluations.length, ...snapshot.evaluations);
        fake.sets.splice(0, fake.sets.length, ...snapshot.sets);
        fake.items.splice(0, fake.items.length, ...snapshot.items);
        throw error;
      }
    },
  };
}

const tx = createFakeDb();
const db = createFakeDb();
vi.mock('@/platform/db/client', () => ({ db }));

const {
  evaluateAttempt,
  getEvaluationForAttempt,
} = await import('@/modules/ai-feedback/service');
const { buildFallbackEvaluation, FALLBACK_NOTICE } = await import(
  '@/modules/ai-feedback/fallback'
);

const teacherActor: Actor = { userId: randomUUID(), role: 'teacher', status: 'active' };
const otherTeacher: Actor = { userId: randomUUID(), role: 'teacher', status: 'active' };
const studentActor: Actor = { userId: randomUUID(), role: 'student', status: 'active' };
const otherStudent: Actor = { userId: randomUUID(), role: 'student', status: 'active' };
const classId = randomUUID();
const assessmentId = randomUUID();
const attemptId = randomUUID();
const moduleId = randomUUID();
const simulationId = randomUUID();
const chunkId = randomUUID();
const wrongQuestionId = randomUUID();
const correctQuestionId = randomUUID();
const diagnosis = 'Tertukar antara tegangan dan arus.';

const attempt = {
  attemptId,
  studentId: studentActor.userId,
  classId,
  assessmentId,
  assessmentTitle: 'Listrik Dasar',
  status: 'submitted' as const,
  submittedAt: new Date('2026-12-20T10:00:00.000Z'),
  teacherId: teacherActor.userId,
};

const figures = { score: 50, maxScore: 100, percentage: 50, correctCount: 1, totalCount: 2 };
const items = [
  {
    questionId: wrongQuestionId,
    orderIndex: 1,
    topicTag: 'hukum-ohm',
    isCorrect: false,
    selectedOptionLabel: 'B',
    diagnosis,
  },
  {
    questionId: correctQuestionId,
    orderIndex: 2,
    topicTag: 'hukum-ohm',
    isCorrect: true,
  },
];

function validPayload() {
  return {
    summary:
      'Skor kamu 50 dari 100. Kamu menjawab benar 1 dari 2 soal. Topik yang perlu diperkuat: hukum-ohm.',
    misconception_map: [
      {
        topic_tag: 'hukum-ohm',
        misconception: diagnosis,
        evidence: `Diagnosis tercatat untuk soal nomor 1: ${diagnosis}`,
      },
    ],
    weak_topics: ['hukum-ohm'],
    recommendations: [
      {
        kind: 'module',
        target_id: moduleId,
        reason: 'Materi ini membahas topik hukum-ohm.',
      },
      {
        kind: 'simulation',
        target_id: simulationId,
        reason: 'Simulasi ini membantu memahami topik hukum-ohm.',
      },
    ],
    remedial_offer: { topic_tag: 'hukum-ohm', item_count: 2 },
  };
}

interface DepsOptions {
  readonly attemptOverride?: typeof attempt | null;
  readonly quotaAllowed?: boolean;
  readonly generate?: (input: EvalInput) => Promise<unknown>;
  readonly notify?: () => Promise<void>;
  readonly actorForAttempt?: Actor;
}

function makeDeps(options: DepsOptions = {}): {
  deps: Deps;
  generatedInputs: EvalInput[];
  generateCalls: number[];
  resolveCalls: number[];
} {
  const generatedInputs: EvalInput[] = [];
  const generateCalls: number[] = [];
  const resolveCalls: number[] = [];
  const deps: Deps = {
    assessment: {
      async getAttemptForFeedback(actor) {
        if (
          options.attemptOverride === null ||
          (options.attemptOverride === undefined && actor.userId === otherStudent.userId)
        ) {
          return null;
        }
        const visible = options.attemptOverride ?? attempt;
        if (actor.role === 'teacher' && actor.userId !== visible.teacherId) return null;
        if (actor.role === 'student' && actor.userId !== visible.studentId) return null;
        return visible;
      },
      async getResultForAttempt() {
        return figures;
      },
      async getItemOutcomes() {
        return items;
      },
      async listTopicBankQuestions() {
        return [
          { questionId: randomUUID(), topicTag: 'hukum-ohm' },
          { questionId: randomUUID(), topicTag: 'hukum-ohm' },
        ];
      },
      async getRemedialSetForActor() {
        return null;
      },
      async getRemedialQuizItems() {
        return [];
      },
    },
    aiCore: {
      async checkQuota() {
        return { allowed: options.quotaAllowed ?? true };
      },
      async generateFeedback(_actor, input) {
        generateCalls.push(1);
        generatedInputs.push(input.input);
        if (options.generate !== undefined) {
          return (await options.generate(input.input)) as never;
        }
        return {
          payload: validPayload(),
          generatedWithoutAi: false,
          promptKey: 'diagnostic-feedback',
          promptVersion: 1,
          model: 'stub-model',
          chunkIds: [chunkId],
          retrievedModules: [],
          outcome: 'success',
        };
      },
    },
    learning: {
      async resolveTopicTargets() {
        resolveCalls.push(1);
        return { moduleId, simulationId };
      },
      async getModuleForStudent() {
        return { id: moduleId };
      },
    },
    notifications: {
      async notifyFeedbackReady() {
        if (options.notify !== undefined) await options.notify();
      },
    },
  };
  return { deps, generatedInputs, generateCalls, resolveCalls };
}

beforeEach(() => {
  fake.evaluations.length = 0;
  fake.sets.length = 0;
  fake.items.length = 0;
  fake.calls.length = 0;
});

describe('C06-01 evaluateAttempt orchestration', () => {
  it('stores a successful evaluation with traceability and is idempotent', async () => {
    const h = makeDeps();
    const first = await evaluateAttempt(studentActor, { attemptId }, h.deps);
    expect(first.outcome).toBe('success');
    expect(first.generated_without_ai).toBe(false);
    expect(first.revision).toBe(1);
    expect(first.chunk_ids).toEqual([chunkId]);
    expect(first.prompt_key).toBe('diagnostic-feedback');
    expect(first.prompt_version).toBe(1);
    expect(first.model).toBe('stub-model');
    expect(first.recommendations.filter((row) => row.kind === 'remedial')).toHaveLength(1);
    expect(fake.evaluations).toHaveLength(1);
    expect(fake.sets).toHaveLength(1);
    expect(fake.items).toHaveLength(2);

    const second = await evaluateAttempt(studentActor, { attemptId }, h.deps);
    expect(second.outcome).toBeNull();
    expect(second.summary).toBe(first.summary);
    expect(h.generateCalls).toHaveLength(1);
    expect(fake.evaluations).toHaveLength(1);
  });

  it('stores a deterministic fallback with quota_blocked and never calls the provider', async () => {
    const h = makeDeps({ quotaAllowed: false });
    const result = await evaluateAttempt(studentActor, { attemptId }, h.deps);
    expect(result.outcome).toBe('quota_blocked');
    expect(result.generated_without_ai).toBe(true);
    expect(h.generateCalls).toHaveLength(0);
    expect(result.summary.startsWith(FALLBACK_NOTICE)).toBe(true);
    expect(result.weak_topics).toEqual(['hukum-ohm']);
  });

  it('stores a fallback with provider_error when generation fails', async () => {
    const h = makeDeps({
      generate: async () => ({
        payload: null,
        generatedWithoutAi: true,
        promptKey: 'diagnostic-feedback',
        promptVersion: 1,
        model: 'stub-model',
        chunkIds: [chunkId],
        retrievedModules: [],
        outcome: 'provider_error',
      }),
    });
    const result = await evaluateAttempt(studentActor, { attemptId }, h.deps);
    expect(result.outcome).toBe('provider_error');
    expect(result.generated_without_ai).toBe(true);
    expect(result.summary.startsWith(FALLBACK_NOTICE)).toBe(true);
  });

  it('rejects an invented score and stores the exact fallback payload', async () => {
    let captured: EvalInput | undefined;
    const h = makeDeps({
      generate: async (input) => {
        captured = input;
        const payload = validPayload();
        payload.summary = 'Skor kamu 99 dari 100.';
        return {
          payload,
          generatedWithoutAi: false,
          promptKey: 'diagnostic-feedback',
          promptVersion: 1,
          model: 'stub-model',
          chunkIds: [chunkId],
          retrievedModules: [],
          outcome: 'success',
        };
      },
    });
    const result = await evaluateAttempt(studentActor, { attemptId }, h.deps);
    expect(result.outcome).toBe('invalid_output');
    expect(result.generated_without_ai).toBe(true);
    const expected = buildFallbackEvaluation(captured as EvalInput);
    expect(result.summary).toBe(expected.summary);
    expect(result.misconception_map).toEqual(expected.misconception_map);
    expect(result.weak_topics).toEqual(expected.weak_topics);
    expect(result.recommendations).toEqual(expected.recommendations);
  });

  it('rolls back the evaluation and proposal when the notification leg throws', async () => {
    const h = makeDeps({
      notify: async () => {
        throw new Error('notification unavailable');
      },
    });
    await expect(evaluateAttempt(studentActor, { attemptId }, h.deps)).rejects.toThrow(
      'notification unavailable',
    );
    expect(fake.evaluations).toHaveLength(0);
    expect(fake.sets).toHaveLength(0);
    expect(fake.items).toHaveLength(0);
  });

  it('regenerates for the owning teacher, increments revision and clears fallback', async () => {
    const h = makeDeps({ quotaAllowed: false });
    const first = await evaluateAttempt(studentActor, { attemptId }, h.deps);
    expect(first.generated_without_ai).toBe(true);
    const next = makeDeps();
    const regenerated = await evaluateAttempt(
      teacherActor,
      { attemptId, regenerate: true },
      next.deps,
    );
    expect(regenerated.outcome).toBe('success');
    expect(regenerated.revision).toBe(2);
    expect(regenerated.generated_without_ai).toBe(false);
    expect(next.generateCalls).toHaveLength(1);
    expect(fake.sets).toHaveLength(1);
  });

  it('refuses the fourth regenerate with RATE_LIMITED before any provider call', async () => {
    const initial = makeDeps();
    await evaluateAttempt(studentActor, { attemptId }, initial.deps);
    fake.evaluations[0].revision = 4;
    const h = makeDeps();
    await expect(
      evaluateAttempt(teacherActor, { attemptId, regenerate: true }, h.deps),
    ).rejects.toMatchObject({ code: 'RATE_LIMITED', fields: { retry_after_seconds: '0' } });
    expect(h.generateCalls).toHaveLength(0);
    expect(fake.evaluations[0].revision).toBe(4);
  });

  it('returns NOT_FOUND for a non-owner regenerate and for foreign reads', async () => {
    const initial = makeDeps();
    await evaluateAttempt(studentActor, { attemptId }, initial.deps);
    const h = makeDeps();
    await expect(
      evaluateAttempt(studentActor, { attemptId, regenerate: true }, h.deps),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });
    await expect(
      evaluateAttempt(otherTeacher, { attemptId, regenerate: true }, h.deps),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });
    await expect(
      evaluateAttempt(otherStudent, { attemptId }, h.deps),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });
    expect(h.generateCalls).toHaveLength(0);
  });

  it('getEvaluationForAttempt returns null before generation and never calls the provider', async () => {
    const h = makeDeps();
    expect(await getEvaluationForAttempt(studentActor, { attemptId }, h.deps)).toBeNull();
    expect(h.generateCalls).toHaveLength(0);
    await evaluateAttempt(studentActor, { attemptId }, h.deps);
    const stored = await getEvaluationForAttempt(studentActor, { attemptId }, h.deps);
    expect(stored?.summary).toContain('Skor kamu 50 dari 100.');
    expect(h.generateCalls).toHaveLength(1);
  });

  it('stores the derived weak topics when the model echoes a different list', async () => {
    const h = makeDeps({
      generate: async () => ({
        payload: { ...validPayload(), weak_topics: ['daya-listrik'] },
        generatedWithoutAi: false,
        promptKey: 'diagnostic-feedback',
        promptVersion: 1,
        model: 'stub-model',
        chunkIds: [chunkId],
        retrievedModules: [],
        outcome: 'success',
      }),
    });
    const result = await evaluateAttempt(studentActor, { attemptId }, h.deps);
    expect(result.outcome).toBe('invalid_output');
    expect(result.generated_without_ai).toBe(true);
    expect(result.weak_topics).toEqual(['hukum-ohm']);
    expect(fake.evaluations[0].weak_topics).toEqual(['hukum-ohm']);
  });

  it('falls back when the candidate summary carries an external link', async () => {
    const h = makeDeps({
      generate: async () => ({
        payload: {
          ...validPayload(),
          summary: 'Skor kamu 50 dari 100. Lihat https://contoh.test/materi.',
        },
        generatedWithoutAi: false,
        promptKey: 'diagnostic-feedback',
        promptVersion: 1,
        model: 'stub-model',
        chunkIds: [chunkId],
        retrievedModules: [],
        outcome: 'success',
      }),
    });
    const result = await evaluateAttempt(studentActor, { attemptId }, h.deps);
    expect(result.outcome).toBe('invalid_output');
    expect(result.generated_without_ai).toBe(true);
    expect(result.summary.startsWith(FALLBACK_NOTICE)).toBe(true);
  });
});
