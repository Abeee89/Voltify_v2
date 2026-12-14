// U-102 (M01 TEST-PLAN section 1): the three session lifetimes differ by role — 30 days for a
// student, 7 days for a teacher, 8 hours for an admin (`AUTH-RBAC.md` section 2).
//
// The module takes the configuration as an argument and imports only the `Env` type, so this
// test is pure: no database, no `process.env`, no clock.

import { expect, test } from 'vitest';
import {
  sessionCookieMaxAgeSeconds,
  sessionExpiresAt,
  sessionLifetimeSeconds,
  type SessionLifetimeConfig,
} from '@/platform/auth/session-lifetime';

const DAY = 24 * 60 * 60;
const HOUR = 60 * 60;

/** The documented defaults from `platform/config/env.ts`. */
const defaults: SessionLifetimeConfig = {
  SESSION_STUDENT_DAYS: 30,
  SESSION_TEACHER_DAYS: 7,
  SESSION_ADMIN_HOURS: 8,
};

test('U-102: each role has the documented lifetime', () => {
  expect(sessionLifetimeSeconds('student', defaults)).toBe(30 * DAY);
  expect(sessionLifetimeSeconds('teacher', defaults)).toBe(7 * DAY);
  expect(sessionLifetimeSeconds('admin', defaults)).toBe(8 * HOUR);
});

test('U-102: the three lifetimes are distinct, so no role inherits another lifetime', () => {
  const lifetime = sessionLifetimeSeconds;
  const values = [
    lifetime('student', defaults),
    lifetime('teacher', defaults),
    lifetime('admin', defaults),
  ];
  expect(new Set(values).size).toBe(3);
  // Longest first: a student session outlives a teacher's, which outlives an admin's.
  expect(values[0]).toBeGreaterThan(values[1]);
  expect(values[1]).toBeGreaterThan(values[2]);
});

test('U-102: a session row is stamped with the role lifetime, not the global one', () => {
  const issuedAt = new Date('2026-12-14T00:00:00.000Z');
  expect(sessionExpiresAt('student', defaults, issuedAt).toISOString()).toBe(
    '2027-01-13T00:00:00.000Z',
  );
  expect(sessionExpiresAt('teacher', defaults, issuedAt).toISOString()).toBe(
    '2026-12-21T00:00:00.000Z',
  );
  expect(sessionExpiresAt('admin', defaults, issuedAt).toISOString()).toBe(
    '2026-12-14T08:00:00.000Z',
  );
});

test('U-102: the cookie outlives every role, and the configuration drives the value', () => {
  // The cookie carries the longest lifetime so the row, not the cookie, decides validity.
  expect(sessionCookieMaxAgeSeconds(defaults)).toBe(sessionLifetimeSeconds('student', defaults));

  const shortened: SessionLifetimeConfig = { ...defaults, SESSION_TEACHER_DAYS: 1 };
  expect(sessionLifetimeSeconds('teacher', shortened)).toBe(DAY);
  expect(sessionLifetimeSeconds('student', shortened)).toBe(30 * DAY);
  expect(sessionLifetimeSeconds('admin', shortened)).toBe(8 * HOUR);
});
