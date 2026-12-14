// U-103 (`M01 TEST-PLAN` section 1.1, `AUTH-RBAC.md` section 2, F-102): the session token is 256
// bits of randomness and the stored row holds only its SHA-256 digest.
//
// The check drives the library's own adapter core (`auth.$context.adapter`) over the in-memory
// adapter wrapped by the shipped `withSessionTokenDigest`, so what is asserted is the real write
// path - field mapping, transforms and all - and not a re-implementation of it. That is the path
// every session write takes in production.
//
// It deliberately does not go through an API call such as `auth.api.signUpEmail`: the memory
// adapter implements transactions by handing the callback a *fresh* adapter built over a clone of
// its store (`@better-auth/memory-adapter`), which drops any adapter wrapped around it. The
// deployed adapter (Drizzle) declares no transaction implementation, so the library's own
// transaction wrapper is the identity function (`createAsIsTransaction`) and this wrapper stays in
// the write path - which is what I-102 asserts against the real database, through a sign-in.
//
// `modules/identity/policy.ts` (used for the revocation link) reaches `platform/auth/server.ts`,
// which reads the environment while it loads, so the two variables it needs are set before the
// import graph runs and restored after.
import type { BetterAuthOptions, DBAdapter } from 'better-auth';
import { memoryAdapter } from 'better-auth/adapters/memory';
import { betterAuth } from 'better-auth/minimal';
import { afterAll, describe, expect, it, vi } from 'vitest';
import {
  SESSION_TOKEN_BYTES,
  digestSessionToken,
  isSessionTokenDigest,
  mintSessionToken,
  normalizeSessionTokenKey,
} from '@/platform/auth/session-token';
import { withSessionTokenDigest } from '@/platform/auth/session-token-store';
import { actorFromSession, decideGuard } from '@/modules/identity/policy';

const previousEnvironment = vi.hoisted(() => {
  const saved = {
    DATABASE_URL: process.env.DATABASE_URL,
    AUTH_SECRET: process.env.AUTH_SECRET,
  };
  process.env.DATABASE_URL = 'postgresql://probe:probe@127.0.0.1:1/probe';
  process.env.AUTH_SECRET = 'probe-secret-probe-secret-probe-secret';
  return saved;
});

afterAll(() => {
  for (const [key, value] of Object.entries(previousEnvironment)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

type Row = Record<string, unknown>;

/** The in-memory tables of the adapter, one array per model. */
interface MemoryStore {
  readonly [model: string]: Row[];
  readonly user: Row[];
  readonly session: Row[];
  readonly account: Row[];
  readonly verification: Row[];
}

/** The production field map of `platform/auth/server.ts`. */
const SESSION_FIELDS = {
  token: 'token_hash',
  userId: 'user_id',
  expiresAt: 'expires_at',
  ipAddress: 'ip_hash',
  userAgent: 'user_agent',
  createdAt: 'created_at',
  updatedAt: 'updated_at',
};

function harness() {
  const store: MemoryStore = { user: [], session: [], account: [], verification: [] };
  const auth = betterAuth({
    appName: 'C01-02 session token check',
    secret: 'unit-test-secret-unit-test-secret',
    baseURL: 'http://localhost:3000',
    database: withSessionTokenDigest(memoryAdapter(store)),
    advanced: {
      database: { generateId: () => crypto.randomUUID(), validateSchema: false },
    },
    user: {
      fields: { createdAt: 'created_at', updatedAt: 'updated_at' },
      additionalFields: {
        role: { type: 'string', required: false, input: false },
        status: { type: 'string', required: false, input: false },
        mustChangeCredential: {
          type: 'boolean',
          required: false,
          input: false,
          fieldName: 'must_change_credential',
        },
      },
    },
    session: {
      expiresIn: 60 * 60,
      disableSessionRefresh: true,
      fields: SESSION_FIELDS,
      additionalFields: {
        revokedAt: { type: 'date', required: false, input: false, fieldName: 'revoked_at' },
      },
    },
  });
  return { auth, store };
}

const USER_ID = '00000000-0000-0000-0000-000000000001';
async function writeSession<Options extends BetterAuthOptions>(
  adapter: DBAdapter<Options>,
  store: MemoryStore,
): Promise<string> {
  const created = await adapter.create({
    model: 'session',
    data: {
      // The library draws this value itself (`generateId(32)`); the wrapper replaces it.
      token: 'library-draw-ignored',
      userId: USER_ID,
      expiresAt: new Date(Date.now() + 60 * 60 * 1_000),
      ipAddress: '203.0.113.7',
      userAgent: 'vitest',
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  });
  const row = created as Row | null;
  const token = row?.token;
  if (typeof token !== 'string') throw new Error('the session write returned no token');
  expect(store.session).toHaveLength(1);
  return token;
}

/** Reads one session row back through the library's adapter core, by raw token. */
async function findSession<Options extends BetterAuthOptions>(
  adapter: DBAdapter<Options>,
  token: string,
): Promise<Row | null> {
  return (await adapter.findOne({
    model: 'session',
    where: [{ field: 'token', value: token }],
  })) as Row | null;
}

describe('U-103: the session token is digested at rest', () => {
  it('mints 256 bits of randomness, and two tokens differ', () => {
    const token = mintSessionToken();
    expect(Buffer.from(token, 'base64url')).toHaveLength(SESSION_TOKEN_BYTES);
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(mintSessionToken()).not.toBe(token);
  });

  it('maps a token to a SHA-256 digest, and passes a digest through unchanged', () => {
    const token = mintSessionToken();
    const digest = digestSessionToken(token);
    expect(digest).toMatch(/^[0-9a-f]{64}$/);
    expect(digest).not.toBe(token);
    expect(isSessionTokenDigest(digest)).toBe(true);
    expect(isSessionTokenDigest(token)).toBe(false);
    expect(normalizeSessionTokenKey(token)).toBe(digest);
    expect(normalizeSessionTokenKey(digest)).toBe(digest);
  });

  it('stores the digest of its own 256-bit token, and the token nowhere in the row', async () => {
    const { auth, store } = harness();
    const token = await writeSession((await auth.$context).adapter, store);
    const row = store.session[0] ?? {};

    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(token).not.toBe('library-draw-ignored');
    expect(row.token_hash).toBe(digestSessionToken(token));
    expect(row.token).toBeUndefined();
    expect(JSON.stringify(row)).not.toContain(token);
  });

  it('finds, updates and deletes the row from the raw token, because the predicate is digested', async () => {
    const { auth, store } = harness();
    const ctx = await auth.$context;
    const token = await writeSession(ctx.adapter, store);
    const id = store.session[0]?.id;

    const found = await findSession(ctx.adapter, token);
    expect(found?.id).toBe(id);
    // The same value twice stays the same value: a row read back carries the digest.
    expect((await findSession(ctx.adapter, digestSessionToken(token)))?.id).toBe(id);
    expect(await findSession(ctx.adapter, mintSessionToken())).toBeNull();

    await ctx.adapter.update({
      model: 'session',
      where: [{ field: 'token', value: token }],
      update: { userAgent: 'updated-agent' },
    });
    expect(store.session[0]?.user_agent).toBe('updated-agent');

    await ctx.adapter.delete({ model: 'session', where: [{ field: 'token', value: token }] });
    expect(store.session).toHaveLength(0);
  });

  it('leaves other models alone', async () => {
    const { auth, store } = harness();
    const ctx = await auth.$context;

    await ctx.adapter.create({
      model: 'verification',
      data: { identifier: 'guru@example.test', value: 'token-value', expiresAt: new Date(Date.now() + 60_000) },
    });
    expect(store.verification).toHaveLength(1);
    expect(store.verification[0]?.value).toBe('token-value');
  });

  it('hands the guard the platform revocation marker the library does not know (F-106)', async () => {
    const { auth, store } = harness();
    const ctx = await auth.$context;
    const token = await writeSession(ctx.adapter, store);

    const live = await findSession(ctx.adapter, token);
    expect(live?.revokedAt).toBeUndefined();

    const revokedAt = new Date();
    await ctx.adapter.update({
      model: 'session',
      where: [{ field: 'token', value: token }],
      update: { revokedAt },
    });
    const revoked = await findSession(ctx.adapter, token);
    expect(revoked?.revokedAt).toBeInstanceOf(Date);

    // The row the guard gets is the payload `getSession` composes: session plus user.
    const resolved = actorFromSession({
      session: revoked,
      user: { id: USER_ID, role: 'student', status: 'active', mustChangeCredential: false },
    });
    expect(resolved?.revoked).toBe(true);
    const decision = decideGuard(resolved!, ['student'], new Date());
    expect(decision.ok).toBe(false);
    if (!decision.ok) expect(decision.error.code).toBe('AUTH_REQUIRED');
  });
});
