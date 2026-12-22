/*
 * In-memory Drizzle fake for the `tests/unit/tutor` suites (no database, no environment).
 *
 * `chat_sessions` and `chat_messages` rows live in arrays, the unique keys are enforced by hand and
 * the transaction wrapper snapshots both tables so a rollback is observable. The module is mocked
 * into `@/platform/db/client` by a test file's `vi.mock` factory, which imports this file
 * dynamically so the hoisted factory never touches a top-level binding.
 *
 * Drizzle shapes the fake must honour: `SQL` nodes carry `queryChunks`; a column node carries
 * `name` and `table`; a bound parameter carries `encoder` and `value`; `select({a: table.col})`
 * yields column objects whose `.name` is the database column; an `insert().values()` without
 * `.returning()` executes when awaited.
 */

export type Row = Record<string, unknown>;
export type TableKind = 'sessions' | 'messages';

export interface FakeState {
  sessions: Row[];
  messages: Row[];
  nextId: number;
}

export const fakeState: FakeState = { sessions: [], messages: [], nextId: 1 };

export function resetFakeState(): void {
  fakeState.sessions.length = 0;
  fakeState.messages.length = 0;
  fakeState.nextId = 1;
}

function tableKind(table: unknown): TableKind {
  const candidate = table as Record<string, unknown>;
  return 'student_id' in candidate ? 'sessions' : 'messages';
}

function rowsOf(kind: TableKind): Row[] {
  return kind === 'sessions' ? fakeState.sessions : fakeState.messages;
}

/**
 * Extracts `column = value` pairs from a Drizzle SQL condition tree. A column node carries `table`
 * and `name`; a bound parameter carries `encoder`. Walking the tree in order pairs them.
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

export function createFakeDb() {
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
          const text = JSON.stringify(
            chunks.map((chunk) => (chunk as { value?: unknown }).value ?? ''),
          );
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
              row.id ??= `session-${fakeState.sessions.length + 1}`;
              row.started_at ??= new Date('2026-12-21T00:00:00.000Z');
              row.last_message_at ??= new Date('2026-12-21T00:00:00.000Z');
            } else {
              row.id = fakeState.nextId;
              fakeState.nextId += 1;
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
                (row) => !fakeState.sessions.some((existing) => existing.student_id === row.student_id),
              );
              if (!committed) {
                committed = true;
                fakeState.sessions.push(...fresh);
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
        sessions: fakeState.sessions.map((row) => ({ ...row })),
        messages: fakeState.messages.map((row) => ({ ...row })),
      };
      try {
        return await callback(tx);
      } catch (error) {
        fakeState.sessions.splice(0, fakeState.sessions.length, ...snapshot.sessions);
        fakeState.messages.splice(0, fakeState.messages.length, ...snapshot.messages);
        throw error;
      }
    },
  };
}

/** The transaction handle the service receives from `db.transaction`. */
const tx = createFakeDb();

/** The mocked `@/platform/db/client` export. */
export const db = createFakeDb();
