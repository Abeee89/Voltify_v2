// U-104 (`M01 TEST-PLAN` section 1.1, `AUTH-RBAC.md` section 7): the sign-in throttle as a rule -
// the sliding window, the lock, the exact `retry_after_seconds` a client waits, and the key that is
// stored instead of the identifier. The half that reads the rows lives in I-105.
//
// C01-03 adds the second persisted rule of `API-SPEC.md` section 12 to the file: the reset request
// limit, three per identifier per hour, on the same pure verdict (`RESET_REQUEST_THROTTLE`). The
// read half of both rules lives in the integration suite.
//
// The rule is pure and the clock is an argument, so this test needs no database and no fake timers.
// `modules/identity/throttle.ts` reaches `platform/db/client.ts`, which reads the environment while
// it loads, so the two variables it needs are set before the import graph runs and restored after.

import { afterAll, describe, expect, it, vi } from 'vitest';
import {
  RESET_REQUEST_THROTTLE,
  SIGN_IN_IP_THROTTLE,
  SIGN_IN_THROTTLE,
  clientIp,
  digestIdentifier,
  hashIpAddress,
  throttleVerdict,
  windowStart,
} from '@/modules/identity/throttle';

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

/** The identifier rule of `limits.ts`: five failures inside ten minutes, a ten minute lock. */
const RULE = { maxFailures: 5, windowMinutes: 10, lockMinutes: 10 };
const NOW = new Date('2026-01-01T00:00:10.000Z');
const secondsBefore = (seconds: number): Date => new Date(NOW.getTime() - seconds * 1_000);

describe('U-104: the sign-in throttle rule', () => {
  it('reads its numbers from the approved limits', () => {
    expect(SIGN_IN_THROTTLE).toEqual({ maxFailures: 5, windowMinutes: 10, lockMinutes: 10 });
    expect(SIGN_IN_IP_THROTTLE.maxFailures).toBe(20);
  });

  it('bounds the window at the ten minutes that end at the clock reading', () => {
    expect(windowStart(NOW, 10).toISOString()).toBe('2025-12-31T23:50:10.000Z');
  });

  it('does not lock below the limit', () => {
    expect(throttleVerdict({ failures: 4, oldestFailureAt: secondsBefore(60) }, NOW, RULE)).toEqual({
      locked: false,
      retryAfterSeconds: 0,
      countedFailures: 4,
    });
  });

  it('locks on the fifth failure for the rest of the oldest one\u2019s ten minutes (A-05)', () => {
    const verdict = throttleVerdict({ failures: 5, oldestFailureAt: secondsBefore(60) }, NOW, RULE);
    expect(verdict.locked).toBe(true);
    // 600 seconds of lock, 60 of them already spent.
    expect(verdict.retryAfterSeconds).toBe(540);
  });

  it('keeps the same release second for every further failure, because the oldest row governs', () => {
    const oldestFailureAt = secondsBefore(60);
    expect(throttleVerdict({ failures: 6, oldestFailureAt }, NOW, RULE).retryAfterSeconds).toBe(540);
    expect(throttleVerdict({ failures: 99, oldestFailureAt }, NOW, RULE)).toMatchObject({
      locked: true,
      retryAfterSeconds: 540,
      countedFailures: 99,
    });
  });

  it('releases the lock when the oldest counted failure leaves the window', () => {
    expect(throttleVerdict({ failures: 5, oldestFailureAt: secondsBefore(600) }, NOW, RULE)).toEqual({
      locked: false,
      retryAfterSeconds: 0,
      countedFailures: 5,
    });
    // One second short of the release, the lock is still on.
    expect(throttleVerdict({ failures: 5, oldestFailureAt: secondsBefore(599) }, NOW, RULE).locked).toBe(
      true,
    );
  });

  it('rounds the retry up, so a client that waits exactly as told is not refused twice', () => {
    expect(
      throttleVerdict({ failures: 5, oldestFailureAt: secondsBefore(60.5) }, NOW, RULE).retryAfterSeconds,
    ).toBe(540);
  });

  it('cannot lock a window without counted failures', () => {
    expect(throttleVerdict({ failures: 0, oldestFailureAt: null }, NOW, RULE)).toEqual({
      locked: false,
      retryAfterSeconds: 0,
      countedFailures: 0,
    });
  });

  it('stores the case-folded SHA-256 of the identifier, never the identifier', () => {
    expect(digestIdentifier('  Siswa.Satu  ')).toBe(
      '91ce418e21f129b20d2251168a7c4ab7e7c65d400e3cb2cc4865724ce75172a6',
    );
    expect(digestIdentifier('SISWA.SATU')).toBe(digestIdentifier('siswa.satu'));
    expect(digestIdentifier('siswa.satu')).not.toContain('siswa');
  });

  it('stores the client address as a truncated hash, for abuse review only', () => {
    const hashed = hashIpAddress('203.0.113.7');
    expect(hashed).toMatch(/^[0-9a-f]{16}$/);
    expect(hashIpAddress('203.0.113.7')).toBe(hashed);
    expect(hashIpAddress('203.0.113.8')).not.toBe(hashed);
  });

  it('reads the client address from the first forwarding hop, and nothing else when absent', () => {
    expect(clientIp(new Headers({ 'x-forwarded-for': '203.0.113.7, 10.0.0.1' }))).toBe('203.0.113.7');
    expect(clientIp(new Headers({ 'x-real-ip': '198.51.100.9' }))).toBe('198.51.100.9');
    expect(clientIp(new Headers())).toBeUndefined();
  });
});

describe('C01-03: the reset-request rule (OP-AUTH-04)', () => {
  it('reads three per hour from the approved limits', () => {
    expect(RESET_REQUEST_THROTTLE).toEqual({ maxFailures: 3, windowMinutes: 60, lockMinutes: 60 });
  });

  it('accepts the third request of an hour and refuses the fourth with the exact wait', () => {
    const oldest = secondsBefore(60);
    expect(
      throttleVerdict({ failures: 2, oldestFailureAt: oldest }, NOW, RESET_REQUEST_THROTTLE),
    ).toEqual({ locked: false, retryAfterSeconds: 0, countedFailures: 2 });
    expect(
      throttleVerdict({ failures: 3, oldestFailureAt: oldest }, NOW, RESET_REQUEST_THROTTLE),
    ).toEqual({ locked: true, retryAfterSeconds: 3_540, countedFailures: 3 });
  });

  it('releases the identifier when the oldest counted request leaves the hour', () => {
    expect(
      throttleVerdict({ failures: 3, oldestFailureAt: secondsBefore(3_600) }, NOW, RESET_REQUEST_THROTTLE)
        .locked,
    ).toBe(false);
    expect(
      throttleVerdict({ failures: 3, oldestFailureAt: secondsBefore(3_599) }, NOW, RESET_REQUEST_THROTTLE)
        .locked,
    ).toBe(true);
  });
});
