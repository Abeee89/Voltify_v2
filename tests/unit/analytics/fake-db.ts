/*
 * In-memory Drizzle fake for the `tests/unit/analytics` suites (no database, no environment).
 *
 * The two queries C08-01's read paths issue are `select` over `student_progress` and
 * `learning_events` with an equality `where`; the fake filters the arrays by the
 * `column = value` pairs of the Drizzle condition tree, mirroring `tests/unit/tutor/fake-db.ts`.
 * It is mocked into `@/platform/db/client` by a test file's `vi.mock` factory.
 */

import { learningEvents, studentProgress } from '@/platform/db/schema';

export type Row = Record<string, unknown>;
type TableKind = 'progress' | 'events';

export interface AnalyticsFakeState {
  progress: Row[];
  events: Row[];
}

export const fakeState: AnalyticsFakeState = { progress: [], events: [] };

export function resetFakeState(): void {
  fakeState.progress.length = 0;
  fakeState.events.length = 0;
}

function tableKind(table: unknown): TableKind {
  if (table === studentProgress) return 'progress';
  if (table === learningEvents) return 'events';
  throw new Error('unexpected table in analytics unit fake');
}

function rowsOf(kind: TableKind): Row[] {
  return kind === 'progress' ? fakeState.progress : fakeState.events;
}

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
    const column = selection[key] as { name?: unknown } | undefined;
    const source = typeof column?.name === 'string' ? column.name : key;
    result[key] = row[source] ?? null;
  }
  return result;
}

export function createFakeDb() {
  return {
    select(selection?: Row) {
      let kind: TableKind = 'progress';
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
        orderBy() {
          return query;
        },
        limit() {
          return query;
        },
        then<TResult>(resolve: (rows: Row[]) => TResult) {
          const matched = rowsOf(kind)
            .filter((row) => pairs.every(([key, value]) => row[key] === value))
            .map((row) => project(row, selection));
          return Promise.resolve(resolve(matched));
        },
      };
      return query;
    },
  };
}

/** The mocked `@/platform/db/client` export. */
export const db = createFakeDb();
