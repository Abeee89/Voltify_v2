/*
 * Per-role session lifetimes (`AUTH-RBAC.md` section 2, `ADR-0004`): 30 days for a student,
 * 7 days for a teacher, 8 hours for an admin.
 *
 * Better Auth exposes one global `session.expiresIn`, so `platform/auth/server.ts` sets the
 * global value to the longest lifetime (which also becomes the cookie `Max-Age`) and the role
 * decides each row's `expires_at`. Better Auth then rejects an expired row on every read
 * (`api/routes/session.mjs`: `session.expiresAt < new Date()` deletes the row and answers
 * `null`), so the row — not the cookie — is the authority.
 *
 * This module is pure and imports only the `Env` type, so a unit test drives every branch
 * without a process environment and without a database.
 */

import type { Env } from '@/platform/config/env';

export type SessionRole = 'admin' | 'teacher' | 'student';

/** The environment keys the three lifetimes are read from. */
export type SessionLifetimeConfig = Pick<
  Env,
  'SESSION_STUDENT_DAYS' | 'SESSION_TEACHER_DAYS' | 'SESSION_ADMIN_HOURS'
>;

const MINUTE_SECONDS = 60;
const HOUR_SECONDS = 60 * MINUTE_SECONDS;
const DAY_SECONDS = 24 * HOUR_SECONDS;

/** The lifetime of one role, in seconds. */
export function sessionLifetimeSeconds(role: SessionRole, config: SessionLifetimeConfig): number {
  switch (role) {
    case 'student':
      return config.SESSION_STUDENT_DAYS * DAY_SECONDS;
    case 'teacher':
      return config.SESSION_TEACHER_DAYS * DAY_SECONDS;
    case 'admin':
      return config.SESSION_ADMIN_HOURS * HOUR_SECONDS;
  }
}

/** The `expires_at` written on a session row issued at `issuedAt`. */
export function sessionExpiresAt(
  role: SessionRole,
  config: SessionLifetimeConfig,
  issuedAt: Date = new Date(),
): Date {
  return new Date(issuedAt.getTime() + sessionLifetimeSeconds(role, config) * 1000);
}

/**
 * The global `session.expiresIn`, which is also the cookie `Max-Age`. The longest lifetime is
 * used so the cookie never expires before the row does; the row is what authorization reads.
 */
export function sessionCookieMaxAgeSeconds(config: SessionLifetimeConfig): number {
  return Math.max(
    sessionLifetimeSeconds('student', config),
    sessionLifetimeSeconds('teacher', config),
    sessionLifetimeSeconds('admin', config),
  );
}
