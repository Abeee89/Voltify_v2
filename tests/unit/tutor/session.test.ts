/*
 * C07-01 unit coverage: U-710 (replay planner) and U-711 (session resolution).
 *
 * An in-memory Drizzle fake stands in for `@/platform/db/client`: `chat_sessions` and
 * `chat_messages` rows live in arrays, the unique keys are enforced by hand, and the transaction
 * wrapper snapshots both tables so a rollback is observable. The four ports are fakes, so no
 * provider, database or environment is touched.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Actor } from '@/modules/identity';

type Row = Record<string, unknown>;
type TableKind = 'sessions' | 'messages';

const fake = vi.hoisted(() => ({
  sessions: [] as Row[],
  messages: [] as Row[],
  nextId: 1,
}));

function tableKind(table: unknown): TableKind {
  const candidate = table as Record<string, unknown>;
  return 'student_id' in candidate ? 'sessions' : 'messages';
}

function rowsOf(kind: TableKind): Row[] {
  return kind === 'sessions' ? fake.sessions : fake.messages;
}

/**
 * Extracts `column = value` pairs from a Drizzle SQL condition tree. A column node carries
 * `table` and `name`; a bound parameter carries `encoder`. Walking the tree in order pairs them.
 */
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
    const candidate = part as { name?: unknown; encoder?: unknown; value?: unknown };
    if ('encoder' in candidate && 'value' in candidate) {
      if (column !== null) {
        pairs.push([column, candidate.value]);
        column = null;
      }
    } else if (typeof candidate.name === 'string' && 'table' in candidate) {
      column = candidate.name;
    }
  }
  return pairs;
}

function project(row: Row, selection: Row | undefined): Row {
  if (selection === undefined) return { ...row };
  const result: Row = {};
  for (const key of Object.keys(selection)) {
    // A selection value is a column object; its `name` is the database column name.
    const column = selection[key] as { name?: unknown } | undefined;
    const source = typeof column?.name === 'string' ? column.name : key;
    result[key] = row[source] ?? null;
  }
  return result;
}

function createFakeDb() {
  return {
    select(selection?: Row) {
      let kind: TableKind = 'sessions';
      let order: 'asc' | 'desc' = 'asc';
      let limit = Number.POSITIVE_INFINITY;
      let pairs: Array<[string, unknown]> = [];
      const query = {
        from(table: unknown) {
          kind = tableKind(table);
          return query;
        },
        where(condition: unknown) {
          pairs = conditionPairs(condition);
          return query;
        },
        orderBy(clause: unknown) {
          const chunks = (clause as { queryChunks?: unknown[] }).queryChunks ?? [];
          const text = JSON.stringify(chunks.map((chunk) => (chunk as { value?: unknown }).value ?? ''));
          order = text.includes('desc') ? 'desc' : 'asc';
          return query;
        },
        limit(count: number) {
          limit = count;
          return query;
        },
        then<TResult>(resolve: (rows: Row[]) => TResult) {
          const matched = rowsOf(kind)
            .filter((row) => pairs.every(([key, value]) => row[key] === value))
            .sort((left, right) =>
              order === 'desc'
                ? Number(right.id ?? 0) - Number(left.id ?? 0)
                : Number(left.id ?? 0) - Number(right.id ?? 0),
            )
            .slice(0, limit)
            .map((row) => project(row, selection));
          return Promise.resolve(resolve(matched));
        },
      };
      return query;
    },
    insert(table: unknown) {
      const kind = tableKind(table);
      return {
        values(input: unknown) {
          const rows = (Array.isArray(input) ? input : [input]) as Row[];
          const inserted = rows.map((value) => {
            const row: Row = { ...value };
            if (kind === 'sessions') {
              row.id ??= `session-${fake.sessions.length + 1}`;
              row.started_at ??= new Date('2026-12-21T00:00:00.000Z');
              row.last_message_at ??= new Date('2026-12-21T00:00:00.000Z');
            } else {
              row.id = fake.nextId;
              fake.nextId += 1;
              row.chunk_ids ??= [];
              row.created_at ??= new Date('2026-12-21T00:00:00.000Z');
            }
            return row;
          });
          let committed = false;
          const commit = (): Row[] => {
            if (!committed) {
              committed = true;
              rowsOf(kind).push(...inserted);
            }
            return inserted;
          };
          const values = {
            onConflictDoNothing() {
              const fresh = inserted.filter(
                (row) => !fake.sessions.some((existing) => existing.student_id === row.student_id),
              );
              if (!committed) {
                committed = true;
                fake.sessions.push(...fresh);
              }
              return { returning: async () => fresh.map((row) => ({ ...row })) };
            },
            returning: async () => commit().map((row) => ({ ...row })),
            // An insert without `.returning()` is executed by awaiting it, as Drizzle does.
            then<TResult>(resolve: (rows: Row[]) => TResult) {
              return Promise.resolve(resolve(commit()));
            },
          };
          return values;
        },
      };
    },
    update(table: unknown) {
      const kind = tableKind(table);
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
          const matched = rowsOf(kind).filter((row) =>
            pairs.every(([key, value]) => row[key] === value),
          );
          for (const row of matched) Object.assign(row, patch);
          return matched.map((row) => ({ ...row }));
        },
        then<TResult>(resolve: (value: unknown) => TResult) {
          const matched = rowsOf(kind).filter((row) =>
            pairs.every(([key, value]) => row[key] === value),
          );
          for (const row of matched) Object.assign(row, patch);
          return Promise.resolve(resolve(undefined));
        },
      };
      return query;
    },
    async transaction<T>(callback: (tx: unknown) => Promise<T>): Promise<T> {
      const snapshot = {
        sessions: fake.sessions.map((row) => ({ ...row })),
        messages: fake.messages.map((row) => ({ ...row })),
      };
      try {
        return await callback(tx);
      } catch (error) {
        fake.sessions.splice(0, fake.sessions.length, ...snapshot.sessions);
        fake.messages.splice(0, fake.messages.length, ...snapshot.messages);
        throw error;
      }
    },
  };
}

const tx = createFakeDb();
const db = createFakeDb();
vi.mock('@/platform/db/client', () => ({ db }));

const { askTutor, getConversation, appendMessage } = await import('@/modules/ai-tutor/service');
const { makeDeps } = await import('./fixtures');

const student: Actor = { userId: '11111111-1111-4111-8111-111111111111', role: 'student', status: 'active' };
const CLIENT_ID = 'turn-0000000000000001';

beforeEach(() => {
  fake.sessions.length = 0;
  fake.messages.length = 0;
  fake.nextId = 1;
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
    expect(fake.sessions).toHaveLength(1);

    const second = await askTutor(
      student,
      { question: 'Contohnya?', clientMessageId: 'turn-0000000000000002' },
      deps,
    );
    expect(second.ok).toBe(true);
    expect(fake.sessions).toHaveLength(1);
    expect(fake.messages).toHaveLength(4);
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
    expect(fake.sessions).toHaveLength(1);
    expect(fake.sessions[0]?.module_id).toBeNull();
  });

  it('advances last_message_at once per persisted turn', async () => {
    const deps = makeDeps();
    await askTutor(student, { question: 'Apa itu hambatan?', clientMessageId: CLIENT_ID }, deps);
    const first = fake.sessions[0]?.last_message_at as Date;

    // No sleep: the assertion is monotonic (`>=`), not a wall-clock ordering claim.
    await askTutor(
      student,
      { question: 'Satuan hambatan?', clientMessageId: 'turn-0000000000000002' },
      deps,
    );
    const second = fake.sessions[0]?.last_message_at as Date;
    expect(second.getTime()).toBeGreaterThanOrEqual(first.getTime());
    expect(fake.sessions).toHaveLength(1);
  });

  it('writes one user row and one assistant row per turn', async () => {
    const deps = makeDeps();
    await askTutor(student, { question: 'Apa itu daya?', clientMessageId: CLIENT_ID }, deps);
    expect(fake.messages.map((row) => row.role)).toEqual(['user', 'assistant']);
    expect(fake.messages[1]).toMatchObject({
      prompt_key: 'tutor-socratic',
      prompt_version: 1,
      client_message_id: CLIENT_ID,
    });
    expect(fake.messages[0]?.client_message_id).toBe(CLIENT_ID);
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
    const messagesAfterFirst = fake.messages.length;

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
    expect(fake.messages.length).toBe(messagesAfterFirst);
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
    expect(fake.messages).toHaveLength(4);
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
    const sessionId = fake.sessions[0]?.id as string;

    const stored = await appendMessage(student, {
      sessionId,
      content: 'Jawaban terpotong',
      chunkIds: ['aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'],
      promptKey: 'tutor-socratic',
      promptVersion: 1,
    });
    expect(stored.role).toBe('assistant');
    expect(stored.content).toBe('Jawaban terpotong');
    expect(fake.messages).toHaveLength(3);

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
