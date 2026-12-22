/*
 * C07-02 integration coverage: I-707 (transport refusals end to end) and I-708 (quota refusal),
 * with I-705/I-706 (guardrail mode), I-711 (interruption), I-712 (mid-stream validation failure),
 * I-713 (provider failure) and I-716 (retrieval-empty vs grounded) on the real rows.
 *
 * Self-skips when `DATABASE_URL`/`AUTH_SECRET` are absent (KI-2). The four ports are fakes over the
 * fixture rows, so the real writes and the real constraints are exercised while no provider is
 * reached.
 */

import { and, desc, eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { assessmentAttempts, chatMessages, chatSessions } from '@/platform/db/schema';
import type { Db } from '@/platform/db/client';
import {
  ANSWER,
  deleteTutorFixture,
  makeTutorDeps,
  openAttempt,
  seedTutorFixture,
  type TutorFixture,
  type TutorHarness,
} from './fixtures';

const configured = Boolean(process.env.DATABASE_URL && process.env.AUTH_SECRET);
const suite = configured ? describe : describe.skip;

const RUN = `${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)
  .toString(36)
  .padStart(3, '0')}`;

const ORIGIN = 'https://belajar.example.id';
const TRANSPORT = {
  contentType: 'application/json',
  origin: ORIGIN,
  sessionPresent: true,
  deploymentOrigin: ORIGIN,
} as const;

let db: Db;
let fixture: TutorFixture;
let service: typeof import('@/modules/ai-tutor/service');

function clientId(index: number): string {
  return `stream-${RUN}-${String(index).padStart(8, '0')}`;
}

async function reset(): Promise<void> {
  await db.delete(chatSessions).where(eq(chatSessions.student_id, fixture.studentId));
  await db.delete(chatSessions).where(eq(chatSessions.student_id, fixture.otherStudentId));
}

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

async function rows(): Promise<Array<typeof chatMessages.$inferSelect>> {
  return db
    .select()
    .from(chatMessages)
    .where(eq(chatMessages.session_id, await sessionId()))
    .orderBy(chatMessages.id);
}

async function sessionId(): Promise<string> {
  const [row] = await db
    .select({ id: chatSessions.id })
    .from(chatSessions)
    .where(eq(chatSessions.student_id, fixture.studentId))
    .limit(1);
  return row?.id ?? '';
}

function stream(
  harness: TutorHarness,
  index: number,
  extra: Record<string, unknown> = {},
  transport: Record<string, unknown> = {},
) {
  return service.streamTutor(
    fixture.actors.student,
    {
      question: 'Mengapa arus sebanding dengan tegangan?',
      clientMessageId: clientId(index),
      moduleId: fixture.moduleId,
      transport: { ...TRANSPORT, ...transport },
      ...extra,
    },
    harness.deps,
  );
}

beforeAll(async () => {
  const [client, loaded] = await Promise.all([
    import('@/platform/db/client'),
    import('@/modules/ai-tutor/service'),
  ]);
  db = client.db;
  service = loaded;
  fixture = await seedTutorFixture(db, RUN);
});

afterAll(async () => {
  if (!db || !fixture) return;
  await reset();
  await deleteTutorFixture(db, fixture);
});

suite('C07-02 tutor transport integration', () => {
  it('I-707 refuses a bad content type, a foreign origin and a missing session before any port', async () => {
    await reset();

    for (const [transport, code] of [
      [{ contentType: 'text/plain' }, 'BAD_REQUEST'],
      [{ origin: 'https://evil.example' }, 'FORBIDDEN'],
      [{ sessionPresent: false }, 'AUTH_REQUIRED'],
    ] as const) {
      const harness = makeTutorDeps(db, fixture);
      expect(() => stream(harness, 1, {}, transport)).toThrow(
        expect.objectContaining({ code }),
      );
      expect(harness.calls.quota).toHaveLength(0);
      expect(harness.calls.page).toHaveLength(0);
      expect(harness.calls.stream).toHaveLength(0);
      expect(harness.calls.recorded).toHaveLength(0);
    }

    // A refused request writes no session and no message row.
    const [sessions] = await db
      .select({ id: chatSessions.id })
      .from(chatSessions)
      .where(eq(chatSessions.student_id, fixture.studentId));
    expect(sessions).toBeUndefined();
  });

  it('I-708 closes the stream with RATE_LIMITED, records quota_blocked and writes no row', async () => {
    await reset();
    const harness = makeTutorDeps(db, fixture, { quotaRefused: true });
    const { frames, outcome } = await drain(stream(harness, 2));

    expect(frames).toEqual([{ error: 'RATE_LIMITED', retry_after_seconds: 1500 }]);
    expect(outcome).toMatchObject({ kind: 'refused', code: 'RATE_LIMITED' });
    expect(harness.calls.stream).toHaveLength(0);
    expect(harness.calls.retrieved).toHaveLength(0);
    expect(harness.calls.recorded).toHaveLength(1);
    expect(harness.calls.recorded[0]).toMatchObject({ outcome: 'quota_blocked' });
    expect(await rows()).toHaveLength(0);
  });

  it('I-705 and I-706 store the guardrail mode on the turn and flip it after submission', async () => {
    await reset();
    const attemptId = await openAttempt(db, fixture);

    const guarded = makeTutorDeps(db, fixture, { openAttemptId: attemptId });
    const first = await drain(stream(guarded, 3));
    expect(first.frames.at(-1)).toHaveProperty('done', true);
    const [assistant] = (await rows()).filter((row) => row.role === 'assistant');
    expect(assistant).toMatchObject({
      prompt_key: 'tutor-guarded',
      guarded_attempt_id: attemptId,
    });
    expect(guarded.calls.stream[0]?.promptKey).toBe('tutor-guarded');

    // Submitting the attempt closes it, so the next turn is Socratic with no attempt id.
    await db
      .update(assessmentAttempts)
      .set({ status: 'submitted', submitted_at: new Date() })
      .where(eq(assessmentAttempts.id, attemptId));

    const socratic = makeTutorDeps(db, fixture);
    await drain(stream(socratic, 4));
    const stored = (await rows()).filter((row) => row.role === 'assistant');
    const last = stored.at(-1);
    expect(last).toMatchObject({ prompt_key: 'tutor-socratic', guarded_attempt_id: null });
    expect(socratic.calls.stream[0]?.promptKey).toBe('tutor-socratic');
  });

  it('I-711 persists the partial text with its chunk ids when the student interrupts', async () => {
    await reset();
    const controller = new AbortController();
    const harness = makeTutorDeps(db, fixture, { hangAfterDeltas: true });

    const streamed = stream(harness, 5, { signal: controller.signal });
    const first = await streamed.next();
    expect(first.done).toBe(false);
    expect(first.value).toEqual({ delta: expect.stringContaining('Tegangan') });

    controller.abort();
    const { frames, outcome } = await drain(streamed);
    expect(frames.at(-1)).toHaveProperty('done', true);
    expect(outcome).toMatchObject({ kind: 'done', outcome: 'success' });

    const stored = await rows();
    expect(stored).toHaveLength(2);
    const assistant = stored[1];
    expect(assistant).toMatchObject({ prompt_key: 'tutor-socratic', prompt_version: 1 });
    expect(assistant?.content.length).toBeGreaterThan(0);
    expect(assistant?.chunk_ids.length).toBeGreaterThan(0);
    expect(harness.calls.recorded).toHaveLength(1);
  });

  it('I-712 stops on an invalid delta, keeps the text received and records invalid_output', async () => {
    await reset();
    const harness = makeTutorDeps(db, fixture, {
      // A raw HTML tag is disallowed markup, so the incremental validator rejects that sentence.
      deltas: ['Tegangan dan arus berbanding lurus. ', '<script>alert(1)</script>'],
    });
    const { frames, outcome } = await drain(stream(harness, 6));

    expect(frames.filter((frame) => 'delta' in frame)).toHaveLength(1);
    expect(frames.at(-1)).toHaveProperty('done', true);
    expect(outcome).toMatchObject({ kind: 'done', outcome: 'invalid_output' });

    const assistant = (await rows())[1];
    expect(assistant?.content).toBe('Tegangan dan arus berbanding lurus.');
    expect(harness.calls.recorded[0]).toMatchObject({ outcome: 'invalid_output' });
  });

  it('I-713 keeps the partial pair after a mid-stream provider failure and writes nothing before it', async () => {
    await reset();

    const early = makeTutorDeps(db, fixture, { providerFails: true });
    const before = await drain(stream(early, 7));
    expect(before.frames).toEqual([{ error: 'AI_UNAVAILABLE' }]);
    expect(await rows()).toHaveLength(0);
    expect(early.calls.recorded[0]).toMatchObject({ outcome: 'provider_error' });
    expect(early.calls.stream).toHaveLength(1);

    const late = makeTutorDeps(db, fixture, {
      deltas: ['Kalimat pertama. ', 'Kalimat kedua.'],
      failAfterDeltas: 1,
    });
    const after = await drain(stream(late, 8));
    expect(after.frames).toEqual([
      { delta: 'Kalimat pertama.' },
      { done: true, message_id: expect.any(Number), chunk_ids: expect.any(Array) },
    ]);
    expect(after.outcome).toMatchObject({ kind: 'done', outcome: 'provider_error' });
    const stored = await rows();
    expect(stored).toHaveLength(2);
    expect(stored[1]?.content).toBe('Kalimat pertama.');
    expect(late.calls.recorded[0]).toMatchObject({ outcome: 'provider_error' });
  });

  it('I-716 stores an empty chunk set for a retrieval-empty turn and ids otherwise', async () => {
    await reset();

    const empty = makeTutorDeps(db, fixture, { chunks: [] });
    const first = await drain(stream(empty, 9));
    expect(first.frames.at(-1)).toHaveProperty('done', true);
    const withoutChunks = (await rows()).filter((row) => row.role === 'assistant');
    expect(withoutChunks[0]?.chunk_ids).toEqual([]);

    const grounded = makeTutorDeps(db, fixture);
    await drain(stream(grounded, 10));
    const withChunks = (await rows()).filter((row) => row.role === 'assistant');
    expect(withChunks.at(-1)?.chunk_ids.length).toBeGreaterThan(0);
  });

  it('I-703 replays the stored turn with a single terminal frame and no provider call', async () => {
    await reset();
    const first = makeTutorDeps(db, fixture);
    const initial = await drain(stream(first, 11));
    expect(initial.frames.at(-1)).toHaveProperty('done', true);
    expect(initial.frames.filter((frame) => 'delta' in frame).length).toBeGreaterThan(0);

    const second = makeTutorDeps(db, fixture);
    const replay = await drain(stream(second, 11));
    expect(replay.frames).toEqual([
      { done: true, message_id: expect.any(Number), chunk_ids: expect.any(Array) },
    ]);
    expect(replay.outcome).toMatchObject({ kind: 'done', replayed: true, text: ANSWER });
    expect(second.calls.stream).toHaveLength(0);
    expect(second.calls.recorded).toHaveLength(0);
    expect(await rows()).toHaveLength(2);

    // The stored terminal frame carries the same message id the first turn returned.
    const stored = await db
      .select({ id: chatMessages.id })
      .from(chatMessages)
      .where(
        and(eq(chatMessages.session_id, await sessionId()), eq(chatMessages.role, 'assistant')),
      )
      .orderBy(desc(chatMessages.id))
      .limit(1);
    expect(replay.frames[0]).toMatchObject({ message_id: stored[0]?.id });
  });
});
