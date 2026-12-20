/*
 * Contract tests at the ai-core seam: quota refusal sends no provider call (I-406 shape),
 * provider failure retries once then falls back with matching call rows (I-408 shape), and a
 * rejected output never reaches persistence. The DB-backed I-406/I-408 suites remain
 * BLOCKED without `DATABASE_URL`; this file proves the ordering and accounting with fakes.
 *
 * No DB, env or prompt-registry import: the service takes `AiCoreDeps` explicitly.
 *
 * @see docs/10-tasks/milestones/M04/TEST-PLAN.md §1.2
 * @see docs/06-ai/AI-EVALUATION-PLAN.md §6
 */

import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { ProviderError, ProviderErrorCode } from '@/platform/ai/errors';
import type {
  EmbedResult,
  ObjectRequest,
  ObjectResult,
  TextDelta,
} from '@/platform/ai/types';
import { Provider } from '@/platform/ai/types';
import type { CallLogInput } from '@/platform/ai/call-log';
import {
  generateFeedback,
  streamTutorReply,
  type AiCoreDeps,
} from '@/modules/ai-core/service';
import type { AiActor } from '@/modules/ai-core/types';

const ACTOR: AiActor = {
  userId: '11111111-1111-4111-8111-111111111111',
  role: 'student',
};

const MODULE_ID = '33333333-3333-4333-8333-333333333333';

const VALID_PAYLOAD = {
  summary: 'Skor kamu 60 dari 100. Kamu menjawab benar 3 dari 5 soal.',
  misconception_map: [],
  weak_topics: [],
  recommendations: [],
  remedial_offer: { topic_tag: 'umum', item_count: 2 },
};

type ProviderMode = 'success' | 'provider_error' | 'invalid_output' | 'stream_success';

class ProgrammableProvider extends Provider {
  generateCalls: string[] = [];
  streamCalls = 0;

  constructor(private readonly mode: ProviderMode) {
    super({ name: 'fake', model: 'fake-model', apiKey: 'test-key' });
  }

  async generateObject<T extends z.ZodTypeAny>(
    request: ObjectRequest<T>,
  ): Promise<ObjectResult<T>> {
    this.generateCalls.push(request.prompt.text);
    if (this.mode === 'provider_error') {
      throw new ProviderError(ProviderErrorCode.TIMEOUT, 'timeout');
    }
    const data: unknown =
      this.mode === 'success' ? VALID_PAYLOAD : { summary: 'rusak' };
    // The contract guarantees conformance; the programmable fake deliberately violates it
    // in `invalid_output` mode so the validator can reject it.
    return { data: data as z.infer<T>, usage: { inputTokens: 120, outputTokens: 30 } };
  }

  async *streamText(): AsyncIterable<TextDelta> {
    this.streamCalls += 1;
    if (this.mode === 'stream_success') {
      yield { type: 'chunk', value: 'Materi listrik dasar perlu dipahami. ' };
      yield { type: 'chunk', value: 'Perhatikan hubungan tegangan dan arus.' };
    }
    yield { type: 'done' };
  }

  async embed(): Promise<EmbedResult> {
    return [];
  }
}

interface Harness {
  readonly deps: AiCoreDeps;
  readonly calls: CallLogInput[];
  readonly accounted: Array<Parameters<AiCoreDeps['accountTokens']>[1]>;
}

function harness(
  provider: ProgrammableProvider,
  overrides: Partial<AiCoreDeps> = {},
): Harness {
  const calls: CallLogInput[] = [];
  const accounted: Array<Parameters<AiCoreDeps['accountTokens']>[1]> = [];
  const deps: AiCoreDeps = {
    provider,
    providerName: 'fake',
    model: 'fake-model',
    now: () => new Date('2026-12-20T10:00:00.000Z'),
    getPrompt: async (key) => ({
      key,
      version: 1,
      template:
        'Gunakan Bahasa Indonesia. Bantu siswa memahami materi listrik dasar.',
    }),
    retrieveChunks: async () => [],
    checkQuota: async () => ({ allowed: true, periodStart: '2026-12-20' }),
    accountTokens: async (_actor, input) => {
      accounted.push(input);
    },
    recordCall: async (input) => {
      calls.push(input);
    },
    ...overrides,
  };
  return { deps, calls, accounted };
}

const feedbackInput = {
  studentId: ACTOR.userId,
  classId: '22222222-2222-4222-8222-222222222222',
  score: 60,
  maxScore: 100,
  perItemCorrectness: [true, true, true, false, false],
  diagnoses: [],
  moduleIds: [MODULE_ID],
};

describe('I-406 shape: quota refusal', () => {
  it('returns RATE_LIMITED before any provider or retrieval call', async () => {
    const provider = new ProgrammableProvider('success');
    const { deps, calls } = harness(provider, {
      checkQuota: async () => ({
        allowed: false,
        code: 'RATE_LIMITED',
        scope: 'student',
        retryAfterSeconds: 3600,
        periodStart: '2026-12-20',
      }),
    });

    const result = await generateFeedback(ACTOR, feedbackInput, deps);

    expect(result).toMatchObject({
      ok: false,
      code: 'RATE_LIMITED',
      scope: 'student',
      retryAfterSeconds: 3600,
    });
    expect(provider.generateCalls).toHaveLength(0);
    expect(calls).toHaveLength(0);
  });

  it('closes a tutor stream with RATE_LIMITED before streaming', async () => {
    const provider = new ProgrammableProvider('stream_success');
    const { deps } = harness(provider, {
      checkQuota: async () => ({
        allowed: false,
        code: 'RATE_LIMITED',
        scope: 'class',
        retryAfterSeconds: 120,
        periodStart: '2026-12-20',
      }),
    });

    const frames = [];
    for await (const frame of streamTutorReply(
      ACTOR,
      {
        studentId: ACTOR.userId,
        classId: '22222222-2222-4222-8222-222222222222',
        queryText: 'Apa itu arus listrik?',
        moduleIds: [MODULE_ID],
      },
      deps,
    )) {
      frames.push(frame);
    }

    expect(frames).toEqual([
      { type: 'rate_limited', value: '', retryAfterSeconds: 120, scope: 'class' },
    ]);
    expect(provider.streamCalls).toBe(0);
  });
});

describe('feedback pipeline outcomes', () => {
  it('records one success row and accounts the provider usage', async () => {
    const provider = new ProgrammableProvider('success');
    const { deps, calls, accounted } = harness(provider);

    const result = await generateFeedback(ACTOR, feedbackInput, deps);

    expect(result).toMatchObject({
      ok: true,
      generatedWithoutAi: false,
      promptKey: 'diagnostic-feedback',
      promptVersion: 1,
    });
    expect(calls.map((call) => call.outcome)).toEqual(['success']);
    expect(accounted).toEqual([
      {
        studentId: ACTOR.userId,
        classId: feedbackInput.classId,
        periodStart: '2026-12-20',
        inputTokens: 120,
        outputTokens: 30,
      },
    ]);
  });

  it('retries once, then falls back and writes provider_error + fallback rows', async () => {
    const provider = new ProgrammableProvider('provider_error');
    const { deps, calls } = harness(provider);

    const result = await generateFeedback(ACTOR, feedbackInput, deps);

    expect(result).toMatchObject({
      ok: true,
      generatedWithoutAi: true,
      fallbackReason: 'TIMEOUT',
    });
    expect(provider.generateCalls).toHaveLength(2);
    expect(calls.map((call) => call.outcome)).toEqual([
      'provider_error',
      'fallback',
    ]);
    expect(calls[0]?.errorCode).toBe('TIMEOUT');
    if (result.ok) {
      expect(result.feedback.summary).toContain('Skor kamu 60 dari 100.');
    }
  });

  it('discards an invalid output, records invalid_output + fallback, and stores no output', async () => {
    const provider = new ProgrammableProvider('invalid_output');
    const { deps, calls } = harness(provider);

    const result = await generateFeedback(ACTOR, feedbackInput, deps);

    expect(result).toMatchObject({
      ok: true,
      generatedWithoutAi: true,
      fallbackReason: 'validation_schema',
    });
    expect(provider.generateCalls).toHaveLength(1);
    expect(calls.map((call) => call.outcome)).toEqual([
      'invalid_output',
      'fallback',
    ]);
    expect(calls[0]?.errorCode).toBe('validation_schema');
  });
});

describe('tutor stream outcomes', () => {
  it('refuses with the fixed no-retrieval phrase and writes one fallback row', async () => {
    const provider = new ProgrammableProvider('stream_success');
    const { deps, calls } = harness(provider);

    const frames = [];
    for await (const frame of streamTutorReply(
      ACTOR,
      {
        studentId: ACTOR.userId,
        classId: '22222222-2222-4222-8222-222222222222',
        queryText: 'Apa itu arus listrik?',
        moduleIds: [MODULE_ID],
      },
      deps,
    )) {
      frames.push(frame);
    }

    expect(frames).toEqual([
      {
        type: 'chunk',
        value:
          'Saya hanya dapat menjawab dari materi yang sudah tersedia di halaman ini.',
      },
      { type: 'done', value: '' },
    ]);
    expect(provider.streamCalls).toBe(0);
    expect(calls.map((call) => call.outcome)).toEqual(['fallback']);
    expect(calls[0]?.errorCode).toBe('no_retrieval');
  });

  it('streams validated chunks and records a success row', async () => {
    const provider = new ProgrammableProvider('stream_success');
    const { deps, calls, accounted } = harness(provider, {
      retrieveChunks: async () => [
        {
          id: '44444444-4444-4444-8444-444444444444',
          moduleId: MODULE_ID,
          sectionId: '55555555-5555-4555-8555-555555555555',
          headingPath: 'Arus Listrik',
          topicTag: 'arus',
          content: 'Arus listrik adalah aliran muatan listrik.',
        },
      ],
    });

    const frames = [];
    for await (const frame of streamTutorReply(
      ACTOR,
      {
        studentId: ACTOR.userId,
        classId: '22222222-2222-4222-8222-222222222222',
        queryText: 'Apa itu arus listrik?',
        moduleIds: [MODULE_ID],
      },
      deps,
    )) {
      frames.push(frame);
    }

    expect(frames.slice(0, 2)).toEqual([
      { type: 'chunk', value: 'Materi listrik dasar perlu dipahami. ' },
      { type: 'chunk', value: 'Perhatikan hubungan tegangan dan arus.' },
    ]);
    expect(frames.at(-1)).toEqual({ type: 'done', value: '' });
    expect(calls.map((call) => call.outcome)).toEqual(['success']);
    expect(accounted).toHaveLength(1);
    expect(accounted[0]?.outputTokens).toBeGreaterThan(0);
  });
});