// I-101 (guard half), I-102 (guard half), I-103, I-105 of `M01 TEST-PLAN` section 1.2, plus the
// OP-AUTH-01..03 halves C01-02 owns.
//
// BLOCKED in this checkout: `TEST-PLAN.md` section 2 runs integration against a disposable Neon
// branch, and no `DATABASE_URL` is configured here (`.env.example` only). The suite self-skips and
// says so in its name; with `DATABASE_URL` and `AUTH_SECRET` set, `npm run test:integration`
// executes every scenario below against that branch. Fixtures carry a per-run suffix and are
// deleted afterwards, so the branch is left as it was found.
//
// Scope: what C01-02 owns is the refusal and the state behind it. A-01's "the class row is
// unchanged and no audit row is written" belongs to C01-04 (no class writes exist yet) and A-04's
// redirect to the page chapter, so both are asserted here as the guard's half.

import { eq, inArray, sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { hashCredential } from '@/platform/auth/credential-hash';
import { sha256Hex } from '@/platform/auth/digest';
import { accounts, loginAttempts, sessions, users } from '@/platform/db/schema';
import { AppError } from '@/platform/errors/app-error';
import type { Db } from '@/platform/db/client';
import type { Auth } from '@/platform/auth/server';
import type { Actor, Role } from '@/modules/identity/policy';
import type { SignInResult } from '@/modules/identity/service';

const configured = Boolean(process.env.DATABASE_URL && process.env.AUTH_SECRET);
const suite = configured ? describe : describe.skip;

type SignIn = (headers: Headers, input: unknown) => Promise<SignInResult>;
type SignOut = (headers: Headers) => Promise<{ redirect: string }>;
type RequireRole = (headers: Headers, ...roles: readonly Role[]) => Promise<Actor>;
type RequireSession = (headers: Headers) => Promise<Actor>;

interface Harness {
  readonly db: Db;
  readonly auth: Auth;
  readonly signInStudent: SignIn;
  readonly signInStaff: SignIn;
  readonly signOut: SignOut;
  readonly requireRole: RequireRole;
  readonly requireSession: RequireSession;
}

let harness: Harness;
let identifiers: {
  readonly studentUsername: string;
  readonly studentPin: string;
  readonly inactiveUsername: string;
  readonly inactivePin: string;
  readonly teacherEmail: string;
  readonly teacherPassword: string;
  readonly userIds: string[];
};

const RUN = Math.random().toString(36).slice(2, 8);
const WRONG_PIN = '999999';
const MINUTE_MS = 60_000;
const DAY_MS = 24 * 60 * MINUTE_MS;
/** The address of every request in this file: `clientIp` reads the first hop. */
const CLIENT_IP = '203.0.113.20';
const STUDENT_HEADERS = new Headers({ 'x-forwarded-for': CLIENT_IP });

const identifierHashOf = (identifier: string): string => sha256Hex(identifier.trim().toLowerCase());

/** The refusal of a call that must fail: the code, the status and the fields come as one value. */
async function refusalOf(call: () => Promise<unknown>): Promise<AppError> {
  try {
    await call();
  } catch (error) {
    if (error instanceof AppError) return error;
    throw error;
  }
  throw new Error('the call did not fail');
}

/** The `Cookie` request header of a fresh session, taken from the library's own sign-in. */
async function sessionCookie(body: { username: string; password: string }): Promise<string> {
  const signedIn = await harness.auth.api.signInUsername({ body, returnHeaders: true });
  const raw = signedIn.headers?.get('set-cookie');
  if (!raw) throw new Error('the sign-in returned no cookie');
  return raw.split(';')[0] ?? '';
}

/** The raw session token inside a signed cookie value (`token.signature`). */
function tokenOf(cookie: string): string {
  const value = cookie.slice(cookie.indexOf('=') + 1);
  const token = value.split('.')[0];
  if (!token) throw new Error('the cookie carries no token');
  return token;
}

const cookieHeader = (cookie: string): Headers => new Headers({ cookie });

suite('identity integration: sign-in, sessions, revocation, throttle (needs a disposable Neon DATABASE_URL)', () => {
  beforeAll(async () => {
    const [{ db }, { auth }, service] = await Promise.all([
      import('@/platform/db/client'),
      import('@/platform/auth/server'),
      import('@/modules/identity/service'),
    ]);
    const policy = await import('@/modules/identity/policy');
    harness = {
      db,
      auth,
      signInStudent: service.signInStudent,
      signInStaff: service.signInStaff,
      signOut: service.signOut,
      requireRole: policy.requireRole,
      requireSession: policy.requireSession,
    };

    const studentUsername = `c0202${RUN}`;
    const inactiveUsername = `c0203${RUN}`;
    const teacherEmail = `c0202-${RUN}@example.test`;
    const [studentPin, inactivePin, teacherPassword] = ['246810', '135791', 'rahasia-guru-2026'];

    const inserted = await db
      .insert(users)
      .values([
        { name: 'Siswa C01-02', username_nisn: studentUsername, role: 'student', status: 'active' },
        { name: 'Siswa Nonaktif C01-02', username_nisn: inactiveUsername, role: 'student', status: 'inactive' },
        { name: 'Guru C01-02', email: teacherEmail, role: 'teacher', status: 'active' },
      ])
      .returning({ id: users.id, username_nisn: users.username_nisn, email: users.email });

    const ids = inserted.map((row) => row.id);
    const secrets = [studentPin, inactivePin, teacherPassword];
    const hashes = await Promise.all(secrets.map((secret) => hashCredential(secret)));
    await db.insert(accounts).values(
      inserted.map((row, index) => ({
        user_id: row.id,
        provider_id: 'credential',
        account_id: row.id,
        password_hash: hashes[index] ?? '',
        password_updated_at: new Date(),
      })),
    );

    identifiers = {
      studentUsername,
      studentPin,
      inactiveUsername,
      inactivePin,
      teacherEmail,
      teacherPassword,
      userIds: ids,
    };
  });

  afterAll(async () => {
    if (!configured) return;
    await harness.db.delete(users).where(inArray(users.id, identifiers.userIds));
    await harness.db
      .delete(loginAttempts)
      .where(
        inArray(loginAttempts.identifier_hash, [
          identifierHashOf(identifiers.studentUsername),
          identifierHashOf(identifiers.inactiveUsername),
          identifierHashOf(identifiers.teacherEmail),
        ]),
      );
  });

  it('I-103 (A-05): five failures lock the identifier, the sixth correct secret is refused, the window releases it', async () => {
    const identifier = identifiers.studentUsername;
    const credentials = { identifier, secret: identifiers.studentPin };

    for (let attempt = 1; attempt <= 5; attempt += 1) {
      const refusal = await refusalOf(() => harness.signInStudent(STUDENT_HEADERS, { ...credentials, secret: WRONG_PIN }));
      expect(refusal.code).toBe('AUTH_REQUIRED');
      expect(refusal.status).toBe(401);
    }

    // The attempted identifier is stored as its case-folded digest, and the address as a truncated
    // hash: the rows are the counter, and they hold nothing that identifies the person directly.
    const failed = await harness.db
      .select()
      .from(loginAttempts)
      .where(eq(loginAttempts.identifier_hash, identifierHashOf(identifier)));
    expect(failed).toHaveLength(5);
    expect(failed.every((row) => row.succeeded === false)).toBe(true);
    expect(failed.every((row) => row.ip_hash === sha256Hex(CLIENT_IP).slice(0, 16))).toBe(true);
    expect(JSON.stringify(failed)).not.toContain(identifier);

    // The throttle is read before the secret is verified, so the sixth attempt is refused although
    // it carries the right PIN, and no session row is written for it.
    const locked = await refusalOf(() => harness.signInStudent(STUDENT_HEADERS, credentials));
    expect(locked.code).toBe('RATE_LIMITED');
    expect(locked.status).toBe(429);
    const retryAfter = Number(locked.fields.retry_after_seconds);
    expect(Number.isInteger(retryAfter)).toBe(true);
    expect(retryAfter).toBeGreaterThan(0);
    expect(retryAfter).toBeLessThanOrEqual(10 * 60);

    const studentId = identifiers.userIds[0] ?? '';
    expect(await harness.db.select().from(sessions).where(eq(sessions.user_id, studentId))).toHaveLength(0);

    // The window is ten minutes long: moving the counted failures back eleven releases the lock.
    await harness.db
      .update(loginAttempts)
      .set({ attempted_at: sql`${loginAttempts.attempted_at} - interval '11 minutes'` })
      .where(eq(loginAttempts.identifier_hash, identifierHashOf(identifier)));

    const signedIn = await harness.signInStudent(STUDENT_HEADERS, credentials);
    expect(signedIn).toEqual({ redirect: '/siswa', mustChangeCredential: false });

    const created = await harness.db.select().from(sessions).where(eq(sessions.user_id, studentId));
    expect(created).toHaveLength(1);
    // Only the digest is stored: the library's own draw is 32 alphanumerics and could never be 64 hex.
    expect(created[0]?.token_hash).toMatch(/^[0-9a-f]{64}$/);
    const lifetime = (created[0]?.expires_at.getTime() ?? 0) - Date.now();
    expect(Math.abs(lifetime - 30 * DAY_MS)).toBeLessThan(MINUTE_MS);

    const [studentRow] = await harness.db.select().from(users).where(eq(users.id, studentId));
    expect(studentRow?.last_login_at).not.toBeNull();

    // The retained rows are the history: five failures and one success.
    const attempts = await harness.db
      .select()
      .from(loginAttempts)
      .where(eq(loginAttempts.identifier_hash, identifierHashOf(identifier)));
    expect(attempts.filter((row) => row.succeeded)).toHaveLength(1);
    expect(attempts.filter((row) => !row.succeeded)).toHaveLength(5);
  }, 60_000);

  it('I-101, I-102 (guard halves): a missing cookie is AUTH_REQUIRED and a student is FORBIDDEN on the staff surface', async () => {
    expect((await refusalOf(() => harness.requireSession(new Headers()))).code).toBe('AUTH_REQUIRED');
    expect((await refusalOf(() => harness.requireRole(new Headers(), 'student'))).code).toBe('AUTH_REQUIRED');
    expect(
      (await refusalOf(() => harness.requireRole(cookieHeader('__Host-sid=nonsense'), 'student'))).code,
    ).toBe('AUTH_REQUIRED');

    const cookie = await sessionCookie({
      username: identifiers.studentUsername,
      password: identifiers.studentPin,
    });
    const actor = await harness.requireRole(cookieHeader(cookie), 'student');
    expect(actor.role).toBe('student');
    expect(actor.userId).toBe(identifiers.userIds[0]);
    expect(actor.status).toBe('active');

    const refusal = await refusalOf(() => harness.requireRole(cookieHeader(cookie), 'teacher', 'admin'));
    expect(refusal.code).toBe('FORBIDDEN');
    expect(refusal.status).toBe(403);
  }, 60_000);

  it('I-101: an inactive account is refused at sign-in with FORBIDDEN and by the guard with AUTH_REQUIRED (A-12)', async () => {
    const credentials = { identifier: identifiers.inactiveUsername, secret: identifiers.inactivePin };
    const refusal = await refusalOf(() => harness.signInStudent(STUDENT_HEADERS, credentials));
    expect(refusal.code).toBe('FORBIDDEN');
    expect(refusal.status).toBe(403);

    const inactiveId = identifiers.userIds[1] ?? '';
    expect(await harness.db.select().from(sessions).where(eq(sessions.user_id, inactiveId))).toHaveLength(0);

    // The authentication library knows nothing about `users.status`, so it hands this account a
    // session; the guard is the boundary that refuses it, which is why the refusal is not on the
    // sign-in screen alone.
    const cookie = await sessionCookie({ username: identifiers.inactiveUsername, password: identifiers.inactivePin });
    expect((await refusalOf(() => harness.requireRole(cookieHeader(cookie), 'student'))).code).toBe(
      'AUTH_REQUIRED',
    );
  }, 60_000);

  it('I-105 (A-07): the row holds the digest of the cookie token, revocation ends one device, sign-out ends the other', async () => {
    const credentials = { username: identifiers.studentUsername, password: identifiers.studentPin };
    const firstDevice = await sessionCookie(credentials);
    const secondDevice = await sessionCookie(credentials);
    const studentId = identifiers.userIds[0] ?? '';

    const rows = await harness.db.select().from(sessions).where(eq(sessions.user_id, studentId));
    expect(rows.length).toBeGreaterThanOrEqual(2);
    // F-102: the stored value is the SHA-256 of the token inside the cookie, never the token.
    const secondRow = rows.find((row) => row.token_hash === sha256Hex(tokenOf(secondDevice)));
    expect(secondRow).toBeDefined();
    expect(rows.some((row) => row.token_hash === tokenOf(firstDevice))).toBe(false);

    await harness.db.update(sessions).set({ revoked_at: new Date() }).where(eq(sessions.id, secondRow?.id ?? ''));
    expect(
      (await refusalOf(() => harness.requireRole(cookieHeader(secondDevice), 'student'))).code,
    ).toBe('AUTH_REQUIRED');
    expect((await harness.requireRole(cookieHeader(firstDevice), 'student')).userId).toBe(studentId);

    expect(await harness.signOut(cookieHeader(firstDevice))).toEqual({ redirect: '/masuk' });
    expect(
      (await refusalOf(() => harness.requireRole(cookieHeader(firstDevice), 'student'))).code,
    ).toBe('AUTH_REQUIRED');
    const remaining = await harness.db.select().from(sessions).where(eq(sessions.user_id, studentId));
    expect(remaining.some((row) => row.token_hash === sha256Hex(tokenOf(firstDevice)))).toBe(false);
    expect(remaining.some((row) => row.id === (secondRow?.id ?? ''))).toBe(true);
  }, 60_000);

  it('OP-AUTH-02: a teacher signs in to the teacher home with the teacher session lifetime', async () => {
    const signedIn = await harness.signInStaff(STUDENT_HEADERS, {
      email: identifiers.teacherEmail,
      secret: identifiers.teacherPassword,
    });
    expect(signedIn).toEqual({ redirect: '/guru', mustChangeCredential: false });

    const teacherId = identifiers.userIds[2] ?? '';
    const [row] = await harness.db.select().from(sessions).where(eq(sessions.user_id, teacherId));
    expect(row?.token_hash).toMatch(/^[0-9a-f]{64}$/);
    const lifetime = (row?.expires_at.getTime() ?? 0) - Date.now();
    expect(Math.abs(lifetime - 7 * DAY_MS)).toBeLessThan(MINUTE_MS);
  }, 60_000);
});
