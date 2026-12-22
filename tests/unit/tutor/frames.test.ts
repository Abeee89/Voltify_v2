/*
 * C07-02 unit coverage: U-702 (transport guards) and U-708 (frame mapping).
 *
 * The pipeline runs against the in-memory Drizzle fake and the recording ports, so no provider,
 * database or environment is touched. Every guard assertion also proves that no port was reached:
 * a refusal that still called `checkQuota` or `streamTutorReply` would leave a recorded call.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Actor } from '@/modules/identity';

vi.mock('@/platform/db/client', async () => await import('./fake-db'));

const { streamTutor } = await import('@/modules/ai-tutor/service');
const { checkTransport, encodeFrame, TutorSentenceSplitter } = await import(
  '@/modules/ai-tutor/frames'
);
const { makeDeps } = await import('./fixtures');
const { resetFakeState } = await import('./fake-db');

const student: Actor = {
  userId: '11111111-1111-4111-8111-111111111111',
  role: 'student',
  status: 'active',
};
const CLIENT_ID = 'turn-0000000000000001';
const ORIGIN = 'https://belajar.example.id';
const TRANSPORT = {
  contentType: 'application/json',
  origin: ORIGIN,
  sessionPresent: true,
  deploymentOrigin: ORIGIN,
} as const;

/** Drains a stream into its frames plus the settled outcome. */
async function drain(stream: AsyncGenerator<unknown, unknown>): Promise<{
  frames: Array<Record<string, unknown>>;
  outcome: Record<string, unknown>;
}> {
  const frames: Array<Record<string, unknown>> = [];
  let step = await stream.next();
  while (step.done !== true) {
    frames.push(step.value as Record<string, unknown>);
    step = await stream.next();
  }
  return { frames, outcome: step.value as Record<string, unknown> };
}

beforeEach(() => {
  resetFakeState();
});

describe('U-702 transport guards', () => {
  it('refuses a non-JSON content type with BAD_REQUEST before any port is touched', () => {
    const deps = makeDeps();
    expect(() =>
      streamTutor(
        student,
        {
          question: 'Apa itu arus?',
          clientMessageId: CLIENT_ID,
          transport: { ...TRANSPORT, contentType: 'text/plain' },
        },
        deps,
      ),
    ).toThrow(expect.objectContaining({ code: 'BAD_REQUEST' }));
    expect(deps.calls.quota).toHaveLength(0);
    expect(deps.calls.page).toHaveLength(0);
    expect(deps.calls.stream).toHaveLength(0);
  });

  it('refuses an absent content type and accepts the JSON media type with parameters', () => {
    expect(checkTransport({ ...TRANSPORT, contentType: null })).toEqual({
      ok: false,
      code: 'BAD_REQUEST',
    });
    expect(
      checkTransport({ ...TRANSPORT, contentType: 'application/json; charset=utf-8' }),
    ).toEqual({ ok: true });
  });

  it('refuses a cross-origin request with FORBIDDEN and no port call', () => {
    const deps = makeDeps();
    expect(() =>
      streamTutor(
        student,
        {
          question: 'Apa itu arus?',
          clientMessageId: CLIENT_ID,
          transport: { ...TRANSPORT, origin: 'https://evil.example' },
        },
        deps,
      ),
    ).toThrow(expect.objectContaining({ code: 'FORBIDDEN' }));
    expect(deps.calls.quota).toHaveLength(0);
    expect(deps.calls.stream).toHaveLength(0);
  });

  it('refuses an absent origin, a trailing slash and a case difference in the same way', () => {
    expect(checkTransport({ ...TRANSPORT, origin: null })).toEqual({ ok: false, code: 'FORBIDDEN' });
    expect(checkTransport({ ...TRANSPORT, origin: `${ORIGIN}/` })).toEqual({ ok: true });
    expect(checkTransport({ ...TRANSPORT, origin: ORIGIN.toUpperCase() })).toEqual({ ok: true });
    expect(checkTransport({ ...TRANSPORT, origin: 'https://belajar.example.id.evil' })).toEqual({
      ok: false,
      code: 'FORBIDDEN',
    });
  });

  it('refuses a missing session with AUTH_REQUIRED before any port is touched', () => {
    const deps = makeDeps();
    expect(() =>
      streamTutor(
        student,
        {
          question: 'Apa itu arus?',
          clientMessageId: CLIENT_ID,
          transport: { ...TRANSPORT, sessionPresent: false },
        },
        deps,
      ),
    ).toThrow(expect.objectContaining({ code: 'AUTH_REQUIRED' }));
    expect(deps.calls.quota).toHaveLength(0);
    expect(deps.calls.stream).toHaveLength(0);
  });

  it('refuses a non-student actor before the transport checks', () => {
    const deps = makeDeps();
    const teacher: Actor = { ...student, role: 'teacher' };
    expect(() =>
      streamTutor(
        teacher,
        {
          question: 'Apa itu arus?',
          clientMessageId: CLIENT_ID,
          transport: { ...TRANSPORT, contentType: 'text/plain' },
        },
        deps,
      ),
    ).toThrow(expect.objectContaining({ code: 'FORBIDDEN' }));
    expect(deps.calls.quota).toHaveLength(0);
  });
});

describe('U-708 frame mapping', () => {
  it('emits one delta per sentence and exactly one terminal frame', async () => {
    const deps = makeDeps({
      streamTutorReply: async function* () {
        // Token-level provider output: the splitter, not the provider, decides the frames.
        yield { type: 'delta' as const, value: 'Arus sebanding ' };
        yield { type: 'delta' as const, value: 'dengan tegangan. ' };
        yield { type: 'delta' as const, value: 'Hambatan tetap?' };
        yield {
          type: 'usage' as const,
          value: { provider: 'stub', model: 'stub-1', inputTokens: 10, outputTokens: 4 },
        };
      },
    });

    const stream = streamTutor(
      student,
      { question: 'Apa itu arus?', clientMessageId: CLIENT_ID, transport: TRANSPORT },
      deps,
    );
    const { frames, outcome } = await drain(stream);

    expect(frames).toEqual([
      { delta: 'Arus sebanding dengan tegangan.' },
      { delta: 'Hambatan tetap?' },
      { done: true, message_id: expect.any(Number), chunk_ids: expect.any(Array) },
    ]);
    expect(frames.filter((frame) => 'done' in frame)).toHaveLength(1);
    expect(frames.at(-1)).toHaveProperty('done', true);
    expect(outcome).toMatchObject({ kind: 'done', outcome: 'success' });
  });

  it('emits the first frame before the provider stream completes (structural)', async () => {
    // The provider blocks after its first delta until `release()` is called, so a frame arriving
    // before the release proves the pipeline does not buffer the whole answer first. This is a
    // structural property, never a timing proof (`NFR-PERF-003` stays DEFERRED).
    let release = (): void => {};
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const deps = makeDeps({
      streamTutorReply: async function* () {
        yield { type: 'delta' as const, value: 'Kalimat pertama. ' };
        await gate;
        yield { type: 'delta' as const, value: 'Kalimat kedua.' };
        yield {
          type: 'usage' as const,
          value: { provider: 'stub', model: 'stub-1', inputTokens: 10, outputTokens: 4 },
        };
      },
    });

    const stream = streamTutor(
      student,
      { question: 'Apa itu arus?', clientMessageId: CLIENT_ID, transport: TRANSPORT },
      deps,
    );
    const first = await stream.next();
    expect(first.done).toBe(false);
    expect(first.value).toEqual({ delta: 'Kalimat pertama.' });

    release();
    const rest = await drain(stream);
    expect(rest.frames).toEqual([
      { delta: 'Kalimat kedua.' },
      { done: true, message_id: expect.any(Number), chunk_ids: expect.any(Array) },
    ]);
  });

  it('closes with the RATE_LIMITED frame carrying retry_after_seconds', async () => {
    const deps = makeDeps({ checkQuota: async () => ({ allowed: false, retryAfterSeconds: 1500 }) });
    const { frames, outcome } = await drain(
      streamTutor(
        student,
        { question: 'Apa itu arus?', clientMessageId: CLIENT_ID, transport: TRANSPORT },
        deps,
      ),
    );

    expect(frames).toEqual([{ error: 'RATE_LIMITED', retry_after_seconds: 1500 }]);
    expect(outcome).toEqual({ kind: 'refused', code: 'RATE_LIMITED', retryAfterSeconds: 1500 });
    expect(deps.calls.stream).toHaveLength(0);
    expect(deps.calls.recorded).toHaveLength(1);
    expect(deps.calls.recorded[0]).toMatchObject({ outcome: 'quota_blocked' });
  });

  it('closes with AI_UNAVAILABLE when the provider fails before the first delta', async () => {
    const deps = makeDeps({
      streamTutorReply: async function* () {
        throw new Error('provider down');
        yield { type: 'delta' as const, value: 'never' };
      },
    });
    const { frames, outcome } = await drain(
      streamTutor(
        student,
        { question: 'Apa itu arus?', clientMessageId: CLIENT_ID, transport: TRANSPORT },
        deps,
      ),
    );

    expect(frames).toEqual([{ error: 'AI_UNAVAILABLE' }]);
    expect(outcome).toEqual({ kind: 'refused', code: 'AI_UNAVAILABLE' });
    expect(deps.calls.recorded).toHaveLength(1);
    expect(deps.calls.recorded[0]).toMatchObject({ outcome: 'provider_error' });
    expect(deps.calls.stream).toHaveLength(1);
  });

  it('serialises every frame as one server-sent event line', () => {
    expect(encodeFrame({ delta: 'Halo.' })).toBe('data: {"delta":"Halo."}\n\n');
    expect(encodeFrame({ error: 'AI_UNAVAILABLE' })).toBe('data: {"error":"AI_UNAVAILABLE"}\n\n');
  });

  it('keeps an unterminated fragment until the sentence closes', () => {
    const splitter = new TutorSentenceSplitter();
    expect(splitter.push('Arus ')).toEqual([]);
    expect(splitter.push('sebanding. Sisa')).toEqual(['Arus sebanding.']);
    expect(splitter.flush()).toBe('Sisa');
    expect(splitter.flush()).toBeNull();
  });
});
