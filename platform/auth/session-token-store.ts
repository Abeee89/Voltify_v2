import 'server-only';
import type { BetterAuthOptions, DBAdapter, Where } from 'better-auth';
import { digestSessionToken, mintSessionToken, normalizeSessionTokenKey } from './session-token';

/*
 * Session token digest at rest (F-102, `AUTH-RBAC.md` section 2). Better Auth stores whatever
 * token it generates in the session row; the contract stores `SHA-256(token)` and nothing else.
 *
 * The wrapper sits between Better Auth and the Drizzle adapter, so the translation happens at the
 * only place that owns the mapping and no module above it can forget it:
 *
 * - `create` mints the 256-bit token itself (`mintSessionToken`), writes `SHA-256(token)` to
 *   `sessions.token_hash` and hands the *token* back to Better Auth, because Better Auth signs the
 *   cookie from the value `create` returns. The token therefore reaches the cookie and the database
 *   loses it in the same call.
 * - Every read, write and delete applies the digest to a `token` predicate, so a lookup by the
 *   cookie token matches the stored digest. `normalizeSessionTokenKey` keeps that idempotent for a
 *   value that is already a digest and came back out of a row.
 * - A row read from the database keeps the digest in its `token` field. Better Auth's session
 *   output does include `token`, so a session object handed to a caller carries the digest, which
 *   is unusable as a credential: a lookup hashes it again and it is not the cookie value.
 *
 * Only the `session` model is touched. `verification` tokens (C01-03) and account credentials
 * (Argon2id, `credential-hash.ts`) have their own paths.
 *
 * F-112 (`docs/13-reports/C01-02-IDENTITY-REPORT.md`): the in-memory adapter implements
 * transactions by handing the callback a *fresh* adapter over a clone of its store, which the
 * library then puts in async storage, so an outer wrapper like this one is bypassed for every write
 * made inside an API call. The Drizzle adapter declares no transaction implementation, so
 * `createAsIsTransaction` passes the adapter through and this wrapper is in the production path.
 * Consequence for tests: a wrapper invariant must be proven against the real adapter (U-103 calls
 * `auth.$context.adapter` directly, I-105 compares the cookie token with `sessions.token_hash`).
 */
const SESSION_MODEL = 'session';
const TOKEN_FIELD = 'token';

type Row = Record<string, unknown>;

function isRow(value: unknown): value is Row {
  return typeof value === 'object' && value !== null;
}

/** Replaces the value of a `token` predicate with the digest the column holds. */
function digestWhere(where: Where[]): Where[] {
  return where.map((clause) => {
    if (clause.field !== TOKEN_FIELD) return clause;
    return { ...clause, value: digestTokenValue(clause.value) };
  });
}

/**
 * A `token` predicate is an equality or a set membership over strings, so a string is digested and
 * every other value is left alone. The cast keeps the mapped array's element type, which the
 * `Where` union cannot express (`string[] | number[]`).
 */
function digestTokenValue(value: Where['value']): Where['value'] {
  if (typeof value === 'string') return normalizeSessionTokenKey(value);
  if (Array.isArray(value)) {
    return value.map((entry) =>
      typeof entry === 'string' ? normalizeSessionTokenKey(entry) : entry,
    ) as Where['value'];
  }
  return value;
}

function sessionClauses(model: string, where: Where[] | undefined): Where[] | undefined {
  return model === SESSION_MODEL && where ? digestWhere(where) : where;
}

function withToken(
  model: string,
  update: Record<string, unknown> | undefined,
): Record<string, unknown> | undefined {
  if (model !== SESSION_MODEL || !update) return update;
  const token = update[TOKEN_FIELD];
  if (typeof token !== 'string') return update;
  return { ...update, [TOKEN_FIELD]: digestSessionToken(token) };
}

/**
 * Wraps an adapter factory, which is the shape `drizzleAdapter` returns: a function from the
 * resolved options to the adapter the library talks to.
 */
export function withSessionTokenDigest<Options extends BetterAuthOptions>(
  factory: (options: Options) => DBAdapter<Options>,
): (options: Options) => DBAdapter<Options> {
  return (options: Options): DBAdapter<Options> => {
    const adapter = factory(options);
    return {
      ...adapter,

      // The one cast of this wrapper: the adapter's `create` is `<T, R = T>` and its result type is
      // opaque to a wrapper that only rewrites the returned row, so the method is asserted back to
      // the adapter's own signature.
      create: (async (data) => {
        if (data.model !== SESSION_MODEL) return adapter.create(data);
        const row = data.data as unknown as Row;
        // The token is minted here so the size is the contract's 256 bits rather than the library's
        // default alphabet draw, and so the digest is written by the same call that creates the row.
        const token = mintSessionToken();
        const created = await adapter.create({
          ...data,
          data: { ...row, [TOKEN_FIELD]: digestSessionToken(token) },
        });
        if (!isRow(created)) return created;
        // Better Auth signs the cookie from this value, so it must be the token, not the digest.
        return { ...created, [TOKEN_FIELD]: token };
      }) as DBAdapter<Options>['create'],

      findOne: (data) =>
        adapter.findOne({ ...data, where: sessionClauses(data.model, data.where) ?? data.where }),

      findMany: (data) => adapter.findMany({ ...data, where: sessionClauses(data.model, data.where) }),

      update: (data) =>
        adapter.update({
          ...data,
          where: sessionClauses(data.model, data.where) ?? data.where,
          update: withToken(data.model, data.update) ?? data.update,
        }),

      updateMany: (data) =>
        adapter.updateMany({
          ...data,
          where: sessionClauses(data.model, data.where) ?? data.where,
          update: withToken(data.model, data.update) ?? data.update,
        }),

      delete: (data) =>
        adapter.delete({ ...data, where: sessionClauses(data.model, data.where) ?? data.where }),

      deleteMany: (data) =>
        adapter.deleteMany({ ...data, where: sessionClauses(data.model, data.where) ?? data.where }),

      consumeOne: (data) =>
        adapter.consumeOne({ ...data, where: sessionClauses(data.model, data.where) ?? data.where }),

      incrementOne: (data) =>
        adapter.incrementOne({ ...data, where: sessionClauses(data.model, data.where) ?? data.where }),

      count: (data) => adapter.count({ ...data, where: sessionClauses(data.model, data.where) }),
    };
  };
}
