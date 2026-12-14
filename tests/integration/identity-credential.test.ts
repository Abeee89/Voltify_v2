// I-104, I-105 and I-106 of `M01 TEST-PLAN` section 1.2, with the OP-AUTH-04..06 halves that
// `TASK-BREAKDOWN.md` T01-006 owns (acceptance: A-06, A-07, A-08 green; "double confirm of one
// token fails the second time; other devices are revoked; flag clears on change").
//
// BLOCKED in this checkout without a database: `TEST-PLAN.md` section 2 runs integration against a
// disposable Neon branch. The suite self-skips and says so in its name; with `DATABASE_URL` and
// `AUTH_SECRET` set, `npm run test:integration` executes every scenario below against that branch.
// Fixtures carry a per-run suffix and are deleted afterwards, so the branch is left as it was found.
//
// Two notes on how the scenarios reach the operations:
// - A verification row is issued by the test, not by `requestReset`: M01 approves no mail provider,
//   so the token a real request mints has no delivery channel and only its digest exists (F-118).
//   The helper below stands in for the delivery channel a later notification chapter adds, and the
//   OP-AUTH-04 scenario checks the row `requestReset` itself writes.
// - A-08's guarded operation is `action:assessment.startAttempt`, which belongs to M05. What M01 can
//   assert is the gate itself: `requireRole` on the same session returns `FORBIDDEN` until the
//   credential change succeeds. The assessment half is recorded NOT RUN (owning milestone).
//
// The clock of a window is overridden by writing the row's own timestamp and asserting the override
// before the call (`TEST-PLAN.md` section 2), the way I-103 expires its lock.

import { eq, inArray } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { hashCredential, verifyCredential } from '@/platform/auth/credential-hash';
import { sha256Hex } from '@/platform/auth/digest';
import { digestOpaqueToken, mintOpaqueToken } from '@/platform/auth/opaque-token';
import { limits } from '@/platform/config/limits';
import { accounts, loginAttempts, sessions, users, verifications } from '@/platform/db/schema';
import { AppError } from '@/platform/errors/app-error';
import type { Db } from '@/platform/db/client';
import type { Auth } from '@/platform/auth/server';
import type { Role } from '@/modules/identity/policy';

const configured = Boolean(process.env.DATABASE_URL && process.env.AUTH_SECRET);
const suite = configured ? describe : describe.skip;

type SignIn = (headers: Headers, input: unknown) => Promise<{
  readonly redirect: string;
  readonly mustChangeCredential: boolean;
}>;
type RequestReset = (input: unknown) => Promise<{ readonly accepted: true }>;
type ConfirmReset = (input: unknown) => Promise<{ readonly redirect: string }>;
type ChangeCredential = (headers: Headers, input: unknown) => Promise<{ readonly ok: true }>;
type RequireRole = (headers: Headers, ...roles: readonly Role[]) => Promise<{ userId: string; role: Role }>;

interface Harness {
  readonly db: Db;
  readonly auth: Auth;
  readonly signInStudent: SignIn;
  readonly requestReset: RequestReset;
  readonly confirmReset: ConfirmReset;
  readonly changeCredential: ChangeCredential;
  readonly requireRole: RequireRole;
}

let harness: Harness;
let fixtures: {
  readonly studentUsername: string;
  readonly studentPin: string;
  readonly secondUsername: string;
  readonly secondPin: string;
  readonly teacherEmail: string;
  readonly teacherPassword: string;
  readonly unknownIdentifier: string;
  readonly userIds: string[];
  readonly identifierHashes: string[];
};

const RUN = Math.random().toString(36).slice(2, 8);
const MINUTE_MS = 60_000;
const CLIENT_IP = '203.0.113.30';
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

/**
 * The `Cookie` request header of a fresh session, taken from the library's own sign-in: a student
 * identifier goes through the username path (OP-AUTH-01), a staff email through the email path
 * (OP-AUTH-02).
 */
async function sessionCookie(
  body: { username: string; password: string } | { email: string; password: string },
): Promise<string> {
  const signedIn =
    'email' in body
      ? await harness.auth.api.signInEmail({ body, returnHeaders: true })
      : await harness.auth.api.signInUsername({ body, returnHeaders: true });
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

/**
 * Issues the row a reset link would carry: a fresh token, its digest, a lifetime and a creation
 * stamp. Returns the plaintext token, which is the only place it exists.
 */
async function issueResetToken(
  identifier: string,
  lifetimeMs: number,
): Promise<{ readonly token: string; readonly id: string }> {
  const token = mintOpaqueToken();
  const createdAt = new Date(Date.now() - (limits.resetTokenMinutes * MINUTE_MS - lifetimeMs));
  const [row] = await harness.db
    .insert(verifications)
    .values({
      identifier,
      token_hash: digestOpaqueToken(token),
      purpose: 'credential_reset',
      created_at: createdAt,
      expires_at: new Date(createdAt.getTime() + limits.resetTokenMinutes * MINUTE_MS),
      updated_at: createdAt,
    })
    .returning({ id: verifications.id });
  return { token, id: row?.id ?? '' };
}

/** The one verification row of a token, for the state assertions. */
async function verificationOf(token: string) {
  const [row] = await harness.db
    .select()
    .from(verifications)
    .where(eq(verifications.token_hash, digestOpaqueToken(token)));
  return row;
}

/** The single credential row of an account. */
async function credentialOf(userId: string) {
  const [row] = await harness.db
    .select()
    .from(accounts)
    .where(eq(accounts.user_id, userId));
  return row;
}

/** The live or revoked session rows of an account. */
async function sessionsOf(userId: string) {
  return harness.db.select().from(sessions).where(eq(sessions.user_id, userId));
}

/** The user row of an account. */
async function userOf(userId: string) {
  const [row] = await harness.db.select().from(users).where(eq(users.id, userId));
  return row;
}

suite('identity integration: reset, change and the credential flag (needs a disposable Neon DATABASE_URL)', () => {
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
      requestReset: service.requestReset,
      confirmReset: service.confirmReset,
      changeCredential: service.changeCredential,
      requireRole: policy.requireRole,
    };

    const studentUsername = `c0301${RUN}`;
    const secondUsername = `c0302${RUN}`;
    const teacherEmail = `c0103-${RUN}@example.test`;
    const unknownIdentifier = `lupa${RUN}`;
    const [studentPin, secondPin, teacherPassword] = ['246810', '135791', 'rahasia-guru-2026'];

    const inserted = await db
      .insert(users)
      .values([
        { name: 'Siswa C01-03', username_nisn: studentUsername, role: 'student', status: 'active' },
        { name: 'Siswa Kedua C01-03', username_nisn: secondUsername, role: 'student', status: 'active' },
        { name: 'Guru C01-03', email: teacherEmail, role: 'teacher', status: 'active' },
      ])
      .returning({ id: users.id });

    const ids = inserted.map((row) => row.id);
    const secrets = [studentPin, secondPin, teacherPassword];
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

    fixtures = {
      studentUsername,
      studentPin,
      secondUsername,
      secondPin,
      teacherEmail,
      teacherPassword,
      unknownIdentifier,
      userIds: ids,
      identifierHashes: [studentUsername, secondUsername, teacherEmail].map(identifierHashOf),
    };
  });

  afterAll(async () => {
    if (!configured) return;
    await harness.db.delete(users).where(inArray(users.id, fixtures.userIds));
    await harness.db.delete(loginAttempts).where(inArray(loginAttempts.identifier_hash, fixtures.identifierHashes));
    // `verifications` has no foreign key to `users`, so its rows go by identifier.
    await harness.db
      .delete(verifications)
      .where(inArray(verifications.identifier, [fixtures.studentUsername, fixtures.secondUsername, fixtures.teacherEmail, fixtures.unknownIdentifier]));
  });

  it('OP-AUTH-04: three requests per identifier per hour, answered alike for a known and an unknown one', async () => {
    const known = { identifier: fixtures.studentUsername };
    const unknown = { identifier: fixtures.unknownIdentifier };
    const studentsBefore = await harness.db.select().from(users).where(eq(users.username_nisn, fixtures.unknownIdentifier));
    expect(studentsBefore).toHaveLength(0);

    // The schema's own floor and ceiling, before any row is written.
    const tooShort = await refusalOf(() => harness.requestReset({ identifier: 'abcde' }));
    expect(tooShort.code).toBe('VALIDATION_FAILED');
    expect(tooShort.fields.identifier).toBeDefined();

    const acceptedKnown = await harness.requestReset(known);
    expect(acceptedKnown).toEqual({ accepted: true });

    // Three accepted requests for an identifier that resolves to no account, then the fourth refused.
    for (let request = 1; request <= 3; request += 1) {
      expect(await harness.requestReset(unknown)).toEqual({ accepted: true });
    }
    const refused = await refusalOf(() => harness.requestReset(unknown));
    expect(refused.code).toBe('RATE_LIMITED');
    expect(refused.status).toBe(429);
    const retryAfter = Number(refused.fields.retry_after_seconds);
    expect(Number.isInteger(retryAfter)).toBe(true);
    expect(retryAfter).toBeGreaterThan(0);
    expect(retryAfter).toBeLessThanOrEqual(60 * 60);
    // A refused request writes no row, so the count stays at the limit.
    expect(await rowsFor(fixtures.unknownIdentifier)).toHaveLength(3);

    // The rows exist for both identifiers, hold only a digest, are unused and expire in fifteen
    // minutes: nothing distinguishes the identifier that has an account.
    const rows = await rowsFor(fixtures.unknownIdentifier);
    const all = [...rows, ...(await rowsFor(fixtures.studentUsername))];
    expect(all.length).toBeGreaterThanOrEqual(4);
    for (const row of all) {
      expect(row.token_hash).toMatch(/^[0-9a-f]{64}$/);
      expect(row.used_at).toBeNull();
      expect(row.purpose).toBe('credential_reset');
      const lifetime = row.expires_at.getTime() - row.created_at.getTime();
      expect(lifetime).toBe(limits.resetTokenMinutes * MINUTE_MS);
    }
  }, 60_000);
  it('I-104 (A-06): the first confirmation revokes every session, the second fails and changes nothing', async () => {
    const studentId = fixtures.userIds[0] ?? '';
    const firstDevice = await sessionCookie({
      username: fixtures.studentUsername,
      password: fixtures.studentPin,
    });
    const secondDevice = await sessionCookie({
      username: fixtures.studentUsername,
      password: fixtures.studentPin,
    });
    expect(await sessionsOf(studentId)).toHaveLength(2);

    const live = await issueResetToken(fixtures.studentUsername, limits.resetTokenMinutes * MINUTE_MS);
    expect((await verificationOf(live.token))?.used_at).toBeNull();

    const nextPin = '975310';
    expect(await harness.confirmReset({ token: live.token, secret: nextPin })).toEqual({
      redirect: '/masuk',
    });

    // The row is consumed by the confirmation itself, the secret is the new one, and the flag is set
    // without entering `reset_required`: only an administrative reset does that (C01-05).
    expect((await verificationOf(live.token))?.used_at).not.toBeNull();
    const credential = await credentialOf(studentId);
    expect(await verifyCredential(credential?.password_hash, nextPin)).toBe(true);
    expect(await verifyCredential(credential?.password_hash, fixtures.studentPin)).toBe(false);
    const flagged = await userOf(studentId);
    expect(flagged?.must_change_credential).toBe(true);
    expect(flagged?.status).toBe('active');

    // Every session of the account is revoked, so both devices are inert on their next request.
    const revoked = await sessionsOf(studentId);
    expect(revoked).toHaveLength(2);
    expect(revoked.every((row) => row.revoked_at !== null)).toBe(true);
    for (const cookie of [firstDevice, secondDevice]) {
      expect((await refusalOf(() => harness.requireRole(cookieHeader(cookie), 'student'))).code).toBe(
        'AUTH_REQUIRED',
      );
    }

    // The second submission of one token: refused, with the hash the first submission left.
    const second = await refusalOf(() => harness.confirmReset({ token: live.token, secret: '864209' }));
    expect(second.code).toBe('VALIDATION_FAILED');
    expect(second.status).toBe(422);
    expect(second.fields.token).toBeDefined();
    expect((await credentialOf(studentId))?.password_hash).toBe(credential?.password_hash);
    expect(await verifyCredential((await credentialOf(studentId))?.password_hash, '864209')).toBe(false);
    expect((await userOf(studentId))?.must_change_credential).toBe(true);

    // An expired row is refused and stays unused: a reload of the link does not burn it
    // (`USER-FLOW.md` UF-13 step 2). The override is the row's own timestamp, asserted here.
    const expired = await issueResetToken(fixtures.studentUsername, -MINUTE_MS);
    expect((await verificationOf(expired.token))?.expires_at.getTime() ?? 0).toBeLessThan(Date.now());
    expect(
      (await refusalOf(() => harness.confirmReset({ token: expired.token, secret: '864209' }))).code,
    ).toBe('VALIDATION_FAILED');
    expect((await verificationOf(expired.token))?.used_at).toBeNull();

    // A token that was never issued is refused the same way the two above are.
    expect(
      (await refusalOf(() => harness.confirmReset({ token: mintOpaqueToken(), secret: '864209' }))).code,
    ).toBe('VALIDATION_FAILED');

    // A student's next secret is a PIN of six digits or a password of eight characters
    // (`AUTH-RBAC.md` section 1) and the refused secret does not consume the link.
    const policyToken = await issueResetToken(fixtures.studentUsername, limits.resetTokenMinutes * MINUTE_MS);
    const alpha = await refusalOf(() => harness.confirmReset({ token: policyToken.token, secret: 'abcdef' }));
    expect(alpha.code).toBe('VALIDATION_FAILED');
    expect(alpha.fields.secret).toBeDefined();
    expect((await verificationOf(policyToken.token))?.used_at).toBeNull();
  }, 60_000);

  it('I-105 (A-07): the change ends the other device and keeps the caller signed in', async () => {
    const teacherId = fixtures.userIds[2] ?? '';
    const firstDevice = await sessionCookie({
      email: fixtures.teacherEmail,
      password: fixtures.teacherPassword,
    });
    const secondDevice = await sessionCookie({
      email: fixtures.teacherEmail,
      password: fixtures.teacherPassword,
    });

    const next = 'rahasia-baru-2026';
    expect(
      await harness.changeCredential(cookieHeader(firstDevice), {
        current: fixtures.teacherPassword,
        next,
      }),
    ).toEqual({ ok: true });

    const rows = await sessionsOf(teacherId);
    const other = rows.find((row) => row.token_hash === sha256Hex(tokenOf(secondDevice)));
    const own = rows.find((row) => row.token_hash === sha256Hex(tokenOf(firstDevice)));
    expect(other?.revoked_at).not.toBeNull();
    expect(own?.revoked_at).toBeNull();
    expect((await refusalOf(() => harness.requireRole(cookieHeader(secondDevice), 'teacher'))).code).toBe(
      'AUTH_REQUIRED',
    );
    expect((await harness.requireRole(cookieHeader(firstDevice), 'teacher')).userId).toBe(teacherId);

    const credential = await credentialOf(teacherId);
    expect(await verifyCredential(credential?.password_hash, next)).toBe(true);
    expect(await verifyCredential(credential?.password_hash, fixtures.teacherPassword)).toBe(false);

    // The refusals of this operation, none of which may touch the stored hash or a session.
    expect((await refusalOf(() => harness.changeCredential(new Headers(), { current: next, next: 'rahasia-baru-2027' }))).code).toBe('AUTH_REQUIRED');
    const tooShort = await refusalOf(() =>
      harness.changeCredential(cookieHeader(firstDevice), { current: next, next: 'pendek1' }),
    );
    expect(tooShort.code).toBe('VALIDATION_FAILED');
    expect(tooShort.fields.next).toBeDefined();
    const repeated = await refusalOf(() =>
      harness.changeCredential(cookieHeader(firstDevice), { current: next, next }),
    );
    expect(repeated.fields.next).toBeDefined();
    const wrongCurrent = await refusalOf(() =>
      harness.changeCredential(cookieHeader(firstDevice), { current: fixtures.teacherPassword, next: 'rahasia-lain-2026' }),
    );
    expect(wrongCurrent.code).toBe('VALIDATION_FAILED');
    expect(wrongCurrent.fields.current).toBeDefined();
    expect(await verifyCredential((await credentialOf(teacherId))?.password_hash, next)).toBe(true);
    expect((await harness.requireRole(cookieHeader(firstDevice), 'teacher')).userId).toBe(teacherId);
  }, 60_000);
  it('I-106 (A-08): the flag blocks every operation until the change succeeds, then clears', async () => {
    const secondId = fixtures.userIds[1] ?? '';
    const reset = await issueResetToken(fixtures.secondUsername, limits.resetTokenMinutes * MINUTE_MS);
    const temporary = '246802';
    expect(await harness.confirmReset({ token: reset.token, secret: temporary })).toEqual({
      redirect: '/masuk',
    });

    const flagged = await userOf(secondId);
    expect(flagged?.must_change_credential).toBe(true);
    expect(await sessionsOf(secondId)).toHaveLength(0);

    // Signing in with the secret the reset installed lands on the change-credential screen
    // (`settleSignIn`, `USER-FLOW.md` UF-13 step 4).
    expect(
      await harness.signInStudent(STUDENT_HEADERS, {
        identifier: fixtures.secondUsername,
        secret: temporary,
      }),
    ).toEqual({ redirect: '/ganti-sandi', mustChangeCredential: true });

    const cookie = await sessionCookie({ username: fixtures.secondUsername, password: temporary });
    const blocked = await refusalOf(() => harness.requireRole(cookieHeader(cookie), 'student'));
    expect(blocked.code).toBe('FORBIDDEN');
    expect(blocked.status).toBe(403);

    // The refusals of the change itself: below the transport floor, not a PIN and shorter than a
    // password, the secret in use, and a secret that is not the current one.
    const belowFloor = await refusalOf(() =>
      harness.changeCredential(cookieHeader(cookie), { current: temporary, next: 'abcde' }),
    );
    expect(belowFloor.fields.next).toBeDefined();
    const notAPin = await refusalOf(() =>
      harness.changeCredential(cookieHeader(cookie), { current: temporary, next: 'abcdef' }),
    );
    expect(notAPin.fields.next).toBeDefined();
    const repeated = await refusalOf(() =>
      harness.changeCredential(cookieHeader(cookie), { current: temporary, next: temporary }),
    );
    expect(repeated.fields.next).toBeDefined();
    const wrongCurrent = await refusalOf(() =>
      harness.changeCredential(cookieHeader(cookie), { current: '000000', next: '864209' }),
    );
    expect(wrongCurrent.code).toBe('VALIDATION_FAILED');
    expect(wrongCurrent.fields.current).toBeDefined();

    // A student's six digit PIN is a valid next secret, and the change clears the flag.
    const pin = '864209';
    expect(
      await harness.changeCredential(cookieHeader(cookie), { current: temporary, next: pin }),
    ).toEqual({ ok: true });
    const cleared = await userOf(secondId);
    expect(cleared?.must_change_credential).toBe(false);
    expect(cleared?.status).toBe('active');
    expect(await verifyCredential((await credentialOf(secondId))?.password_hash, pin)).toBe(true);
    expect(await verifyCredential((await credentialOf(secondId))?.password_hash, temporary)).toBe(false);

    // The gate is open, the caller keeps its own session and the other one ended.
    expect((await harness.requireRole(cookieHeader(cookie), 'student')).userId).toBe(secondId);
    const rows = await sessionsOf(secondId);
    expect(rows).toHaveLength(2);
    expect(rows.find((row) => row.token_hash === sha256Hex(tokenOf(cookie)))?.revoked_at).toBeNull();
    expect(rows.filter((row) => row.revoked_at === null)).toHaveLength(1);
  }, 60_000);
});

/** The verification rows of one identifier, in insertion order. */
async function rowsFor(identifier: string) {
  return harness.db.select().from(verifications).where(eq(verifications.identifier, identifier));
}
