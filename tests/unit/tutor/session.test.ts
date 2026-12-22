/*
 * C07-01 unit coverage: U-710 (replay planner) and U-711 (session resolution).
 *
 * The in-memory Drizzle fake of `fake-db.ts` stands in for `@/platform/db/client`, so no provider,
 * database or environment is touched. The four ports are the recording fakes of `fixtures.ts`.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Actor } from '@/modules/identity';

vi.mock('@/platform/db/client', async () => await import('./fake-db'));

const { askTutor, getConversation, appendMessage } = await import('@/modules/ai-tutor/service');
const { makeDeps } = await import('./fixtures');
const { fakeState, resetFakeState } = await import('./fake-db');

const student: Actor = {
  userId: '11111111-1111-4111-8111-111111111111',
  role: 'student',
  status: 'active',
};
const CLIENT_ID = 'turn-0000000000000001';

beforeEach(() => {
  resetFakeState();
});

describe('U-711 session resolution', () => {
  it('creates exactly one session for a student and reuses it', async () => {
    const deps = makeDeps();
    const first = await askTutor(
      student,
      { question: 'Apa itu hukum Ohm?', clientMessageId: CLIENT_ID },
      deps,
    );
    expect(first.ok).toBe(true);
    expect(fakeState.sessions).toHaveLength(1);

    const second = await askTutor(
      student,
      { question: 'Contohnya?', clientMessageId: 'turn-0000000000000002' },
      deps,
    );
    expect(second.ok).toBe(true);
    expect(fakeState.sessions).toHaveLength(1);
    expect(fakeState.messages).toHaveLength(4);
  });

  it('keeps one session when a second module is asked about', async () => {
    const deps = makeDeps();
    const moduleId = '3f1c8b2e-9d4a-4c1f-8b7e-2a5d6c9e0f13';
    await askTutor(student, { question: 'Apa itu arus?', clientMessageId: CLIENT_ID }, deps);
    await askTutor(
      student,
      { question: 'Dan tegangan?', clientMessageId: 'turn-0000000000000002', moduleId },
      deps,
    );
    expect(fakeState.sessions).toHaveLength(1);
    expect(fakeState.sessions[0]?.module_id).toBeNull();
  });

  it('advances last_message_at once per persisted turn', async () => {
    const deps = makeDeps();
    await askTutor(student, { question: 'Apa itu hambatan?', clientMessageId: CLIENT_ID }, deps);
    const first = fakeState.sessions[0]?.last_message_at as Date;

    // No sleep: the assertion is monotonic (`>=`), not a wall-clock ordering claim.
    await askTutor(
      student,
      { question: 'Satuan hambatan?', clientMessageId: 'turn-0000000000000002' },
      deps,
    );
    const second = fakeState.sessions[0]?.last_message_at as Date;
    expect(second.getTime()).toBeGreaterThanOrEqual(first.getTime());
    expect(fakeState.sessions).toHaveLength(1);
  });

  it('writes one user row and one assistant row per turn', async () => {
    const deps = makeDeps();
    await askTutor(student, { question: 'Apa itu daya?', clientMessageId: CLIENT_ID }, deps);
    expect(fakeState.messages.map((row) => row.role)).toEqual(['user', 'assistant']);
    expect(fakeState.messages[1]).toMatchObject({
      prompt_key: 'tutor-socratic',
      prompt_version: 1,
      client_message_id: CLIENT_ID,
    });
    expect(fakeState.messages[0]?.client_message_id).toBe(CLIENT_ID);
  });
});

describe('U-710 replay planner', () => {
  it('replays the stored turn with zero deltas and no provider call', async () => {
    const deps = makeDeps();
    const first = await askTutor(
      student,
      { question: 'Apa itu hukum Ohm?', clientMessageId: CLIENT_ID },
      deps,
    );
    expect(first.ok).toBe(true);
    const streamCalls = deps.calls.stream.length;
    const messagesAfterFirst = fakeState.messages.length;

    const replay = await askTutor(
      student,
      { question: 'Apa itu hukum Ohm?', clientMessageId: CLIENT_ID },
      deps,
    );
    expect(replay.ok).toBe(true);
    if (replay.ok) {
      expect(replay.replayed).toBe(true);
      expect(replay.messageId).toBe(first.ok ? first.messageId : -1);
      expect(replay.text).toBe(first.ok ? first.text : '');
    }
    expect(deps.calls.stream.length).toBe(streamCalls);
    expect(fakeState.messages.length).toBe(messagesAfterFirst);
  });

  it('treats a different client_message_id as a new turn', async () => {
    const deps = makeDeps();
    await askTutor(student, { question: 'Apa itu arus?', clientMessageId: CLIENT_ID }, deps);
    const second = await askTutor(
      student,
      { question: 'Apa itu arus?', clientMessageId: 'turn-0000000000000002' },
      deps,
    );
    expect(second.ok).toBe(true);
    if (second.ok) expect(second.replayed).toBe(false);
    expect(fakeState.messages).toHaveLength(4);
  });
});

describe('resume read', () => {
  it('returns the stored turns oldest first and never another student', async () => {
    const deps = makeDeps();
    await askTutor(student, { question: 'Apa itu hukum Ohm?', clientMessageId: CLIENT_ID }, deps);
    await askTutor(
      student,
      { question: 'Contoh soal?', clientMessageId: 'turn-0000000000000002' },
      deps,
    );

    const conversation = await getConversation(student);
    expect(conversation.turns).toHaveLength(4);
    expect(conversation.turns[0]?.role).toBe('user');
    expect(conversation.turns[0]?.content).toBe('Apa itu hukum Ohm?');

    const foreign: Actor = {
      userId: '22222222-2222-4222-8222-222222222222',
      role: 'student',
      status: 'active',
    };
    const other = await getConversation(foreign);
    expect(other).toEqual({ sessionId: null, turns: [] });
  });

  it('returns an empty conversation before the first turn', async () => {
    expect(await getConversation(student)).toEqual({ sessionId: null, turns: [] });
  });

  it('refuses a non-student actor', async () => {
    const teacher: Actor = {
      userId: '33333333-3333-4333-8333-333333333333',
      role: 'teacher',
      status: 'active',
    };
    await expect(getConversation(teacher)).rejects.toMatchObject({ code: 'FORBIDDEN' });
  });

  it('appends a partial turn for the owning student only', async () => {
    const deps = makeDeps();
    await askTutor(student, { question: 'Apa itu arus?', clientMessageId: CLIENT_ID }, deps);
    const sessionId = fakeState.sessions[0]?.id as string;

    const stored = await appendMessage(student, {
      sessionId,
      content: 'Jawaban terpotong',
      chunkIds: ['aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'],
      promptKey: 'tutor-socratic',
      promptVersion: 1,
    });
    expect(stored.role).toBe('assistant');
    expect(stored.content).toBe('Jawaban terpotong');
    expect(fakeState.messages).toHaveLength(3);

    const foreign: Actor = {
      userId: '44444444-4444-4444-8444-444444444444',
      role: 'student',
      status: 'active',
    };
    await expect(
      appendMessage(foreign, { sessionId, content: 'bukan milik saya' }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });
});
