// T01-002 capability evidence (`M01 TEST-PLAN` section 1 has no U-row for this; C01-01 records it
// as probe evidence because the M01 row set is frozen and assigns U-103/U-105 to C01-02).
//
// The Better Auth capability check is only useful if the fields the credential flows touch
// resolve to real columns of the M01 schema: a logical field without a mapping fails with
// "field does not exist in the schema", and the M01 tables deliberately rename every snake_case
// column (`username_nisn`, `token_hash`, ...). This test loads the shipped configuration from
// `platform/auth/server.ts` and drives the four adapter operations a sign-in performs.
// `M01 TEST-PLAN` line 56 asks U-101 to restore the environment, which the `beforeAll`/`afterAll`
// pair does.

import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { auth as AuthInstance } from '@/platform/auth/server';

let auth: typeof AuthInstance;

beforeAll(async () => {
  vi.stubEnv('DATABASE_URL', 'postgresql://probe:probe@127.0.0.1:1/probe');
  vi.stubEnv('AUTH_SECRET', 'probe-secret-probe-secret-probe-secret');
  ({ auth } = await import('@/platform/auth/server'));
});

afterAll(() => {
  vi.unstubAllEnvs();
});

/** The driver rejects the call, and the message carries the SQL Drizzle built. */
async function renderSql(run: () => Promise<unknown>): Promise<string> {
  try {
    await run();
  } catch (error) {
    const failure = error as { message?: string };
    return String(failure.message);
  }
  throw new Error('expected the closed port to refuse the connection');
}

describe('U-101: M01 columns satisfy the credential flows', () => {
  it('maps the session token to sessions.token_hash', async () => {
    const ctx = await auth.$context;
    const sql = await renderSql(() => ctx.internalAdapter.findSession('probe-token'));
    expect(sql).toMatch(/"sessions"\."token_hash" = \$\d/);
    expect(sql).not.toMatch(/does not exist in the schema/);
  });

  it('maps the student identifier to users.username_nisn', async () => {
    const ctx = await auth.$context;
    const sql = await renderSql(() =>
      ctx.adapter.findOne({ model: 'user', where: [{ field: 'username', value: 'probe01' }] }),
    );
    expect(sql).toMatch(/"users"\."username_nisn" = \$\d/);
    expect(sql).not.toMatch(/does not exist in the schema/);
  });

  it('maps the credential lookup to accounts.user_id, provider_id and account_id', async () => {
    const ctx = await auth.$context;
    const sql = await renderSql(() =>
      ctx.adapter.findOne({
        model: 'account',
        where: [
          { field: 'userId', value: '00000000-0000-0000-0000-000000000000' },
          { field: 'providerId', value: 'credential' },
          { field: 'accountId', value: '00000000-0000-0000-0000-000000000000' },
        ],
      }),
    );
    expect(sql).toMatch(/"accounts"\."user_id" = \$\d/);
    expect(sql).toMatch(/"accounts"\."provider_id" = \$\d/);
    expect(sql).toMatch(/"accounts"\."account_id" = \$\d/);
    expect(sql).not.toMatch(/does not exist in the schema/);
  });

  it('writes a session with only columns the sessions table has', async () => {
    const ctx = await auth.$context;
    const sql = await renderSql(() =>
      ctx.adapter.create({
        model: 'session',
        data: {
          id: crypto.randomUUID(),
          token: 'probe-token',
          userId: '00000000-0000-0000-0000-000000000000',
          expiresAt: new Date(Date.now() + 60_000),
          ipAddress: 'probe-ip',
          userAgent: 'probe-agent',
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      }),
    );
    expect(sql).toMatch(
      /insert into "sessions" \("id", "user_id", "token_hash", "expires_at", "revoked_at", "ip_hash", "user_agent", "created_at", "updated_at"\)/,
    );
  });
});
