// U-105 (`M01 TEST-PLAN` section 1.1, `AUTH-RBAC.md` sections 2-4): the guard as a pure decision -
// role, revocation, expiry, account status and the forced credential change - plus the home of each
// role. `requireRole` itself is the same decision behind one session read (I-103).
//
// `modules/identity/policy.ts` reaches `platform/auth/server.ts`, which reads the environment while
// it loads, so the two variables it needs are set before the import graph runs and restored after.

import { afterAll, describe, expect, it, vi } from 'vitest';
import {
  CHANGE_CREDENTIAL_PATH,
  ROLE_HOME,
  SIGN_IN_PATH,
  STUDENT_SIGN_IN_PATH,
  actorFromSession,
  decideGuard,
  homePathForRole,
  type GuardDecision,
  type SessionActor,
} from '@/modules/identity/policy';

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

const NOW = new Date('2026-01-01T00:00:00.000Z');
const LATER = new Date('2026-01-01T01:00:00.000Z');
const secondsAfter = (seconds: number): Date => new Date(NOW.getTime() + seconds * 1_000);

interface PayloadOverrides {
  readonly session?: Record<string, unknown>;
  readonly user?: Record<string, unknown>;
}

/** The payload shape `auth.api.getSession` returns for a live session. */
function payload(overrides: PayloadOverrides = {}): Record<string, unknown> {
  return {
    session: { id: 'sid_1', expiresAt: LATER.toISOString(), ...overrides.session },
    user: {
      id: 'usr_1',
      role: 'student',
      status: 'active',
      mustChangeCredential: false,
      ...overrides.user,
    },
  };
}

function actorOf(overrides: PayloadOverrides = {}): SessionActor {
  const resolved = actorFromSession(payload(overrides));
  if (!resolved) throw new Error('the payload did not resolve; the test itself is wrong');
  return resolved;
}

/** The error of a refusal, so the code, the status and the sentence can be asserted together. */
function refusal(decision: GuardDecision): { code: string; status: number; userMessage: string } {
  if (decision.ok) throw new Error('expected a refusal; the test itself is wrong');
  return decision.error;
}

describe('U-105: the role guard', () => {
  it('resolves the actor, the session id, the expiry and both flags from the session payload', () => {
    expect(actorFromSession(payload())).toEqual({
      actor: { userId: 'usr_1', role: 'student', status: 'active' },
      sessionId: 'sid_1',
      expiresAt: LATER,
      revoked: false,
      mustChangeCredential: false,
    });
  });

  it('accepts a timestamp as a Date or as a serialized string', () => {
    expect(actorFromSession(payload({ session: { expiresAt: LATER } }))?.expiresAt).toEqual(LATER);
    expect(actorOf().expiresAt).toEqual(LATER);
  });

  it('resolves nothing at all from an unusable payload, which the caller turns into AUTH_REQUIRED', () => {
    expect(actorFromSession(null)).toBeUndefined();
    expect(actorFromSession(undefined)).toBeUndefined();
    expect(actorFromSession({})).toBeUndefined();
    expect(actorFromSession(payload({ user: { role: 'parent' } }))).toBeUndefined();
    expect(actorFromSession(payload({ user: { id: '' } }))).toBeUndefined();
    expect(actorFromSession(payload({ session: { expiresAt: 'yesterday' } }))).toBeUndefined();
  });

  it('admits the allowed role and hands back the actor', () => {
    const session = actorOf();
    expect(decideGuard(session, ['student'], NOW)).toEqual({
      ok: true,
      actor: { userId: 'usr_1', role: 'student', status: 'active' },
      sessionId: 'sid_1',
    });
  });

  it('refuses every other role with FORBIDDEN (A-01, A-04)', () => {
    const session = actorOf();
    for (const roles of [['admin'], ['teacher'], ['teacher', 'admin']] as const) {
      const decision = decideGuard(session, roles, NOW);
      expect(refusal(decision).code).toBe('FORBIDDEN');
      expect(refusal(decision).status).toBe(403);
    }
  });

  it('refuses a revoked session with the expired-session answer, not the role one', () => {
    const session = actorOf({ session: { revokedAt: secondsAfter(-60).toISOString() } });
    expect(session.revoked).toBe(true);
    const decision = decideGuard(session, ['student'], NOW);
    expect(refusal(decision).code).toBe('AUTH_REQUIRED');
    expect(refusal(decision).status).toBe(401);
  });

  it('refuses a session that expires exactly at the clock reading, and admits it one second earlier', () => {
    const session = actorOf({ session: { expiresAt: NOW } });
    expect(refusal(decideGuard(session, ['student'], NOW)).code).toBe('AUTH_REQUIRED');
    expect(decideGuard(session, ['student'], secondsAfter(-1)).ok).toBe(true);
  });

  it('refuses an inactive account with AUTH_REQUIRED, even when the role is wrong too', () => {
    const inactive = actorOf({ user: { status: 'inactive' } });
    expect(refusal(decideGuard(inactive, ['admin'], NOW)).code).toBe('AUTH_REQUIRED');
  });

  it('closes every operation but the credential change while the change flag is set (A-08)', () => {
    const flagged = actorOf({ user: { mustChangeCredential: true } });
    expect(refusal(decideGuard(flagged, ['student'], NOW)).code).toBe('FORBIDDEN');
    expect(refusal(decideGuard(flagged, ['student'], NOW)).userMessage).not.toHaveLength(0);
    expect(
      decideGuard(flagged, ['student'], NOW, { allowDuringCredentialChange: true }).ok,
    ).toBe(true);
  });

  it('treats a reset_required row as flagged, because the reset flag is guaranteed with it', () => {
    const reset = actorOf({ user: { status: 'reset_required', mustChangeCredential: null } });
    expect(reset.mustChangeCredential).toBe(true);
    expect(refusal(decideGuard(reset, ['student'], NOW)).code).toBe('FORBIDDEN');
  });

  it('keeps the wrong-role answer after a correct credential, so no entry point reveals a role', () => {
    const teacher = actorOf({ user: { id: 'usr_2', role: 'teacher' } });
    expect(decideGuard(teacher, ['teacher'], NOW).ok).toBe(true);
    expect(refusal(decideGuard(teacher, ['student'], NOW)).code).toBe('FORBIDDEN');
  });

  it('gives each role one home and names the three sign-in surfaces', () => {
    expect(ROLE_HOME).toEqual({ admin: '/admin', teacher: '/guru', student: '/siswa' });
    expect(homePathForRole('student')).toBe('/siswa');
    expect(homePathForRole('teacher')).toBe('/guru');
    expect(homePathForRole('admin')).toBe('/admin');
    expect(SIGN_IN_PATH).toBe('/masuk');
    expect(STUDENT_SIGN_IN_PATH).toBe('/siswa/masuk');
    expect(CHANGE_CREDENTIAL_PATH).toBe('/ganti-sandi');
  });
});
