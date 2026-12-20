/*
 * U-409: quota math — two-scope admission, window rollover and `retry_after_seconds`.
 *
 * Pure-node suite: no DB, env or provider import (`TEST-PLAN.md` §2).
 *
 * @see docs/10-tasks/milestones/M04/TEST-PLAN.md §1.1
 * @see docs/06-ai/AI-COST-AND-RATE-LIMIT.md §2, §7
 */

import { describe, expect, it } from 'vitest';
import {
  QUOTA_MIN_TOKENS_PER_REQUEST,
  admitQuota,
  nextPeriodStart,
  quotaTokenLimit,
  remainingRequests,
  retryAfterSeconds,
  utcPeriodStart,
  type QuotaWindow,
} from '@/platform/ai/quota';

const STUDENT_ID = '11111111-1111-4111-8111-111111111111';
const CLASS_ID = '22222222-2222-4222-8222-222222222222';

function window(
  scope: 'student' | 'class',
  periodStart: string,
  requestsUsed: number,
  requestsLimit = 10,
): QuotaWindow {
  return {
    scope,
    scopeId: scope === 'student' ? STUDENT_ID : CLASS_ID,
    periodStart,
    requestsUsed,
    tokensUsed: 0,
    requestsLimit,
    tokensLimit: quotaTokenLimit(requestsLimit),
  };
}

describe('U-409: quota windows', () => {
  it('keys a window by the UTC calendar day', () => {
    expect(utcPeriodStart(new Date('2026-12-20T00:00:00.000Z'))).toBe('2026-12-20');
    expect(utcPeriodStart(new Date('2026-12-20T23:59:59.999Z'))).toBe('2026-12-20');
    expect(utcPeriodStart(new Date('2026-12-21T00:00:00.000Z'))).toBe('2026-12-21');
    expect(nextPeriodStart('2026-12-20').toISOString()).toBe('2026-12-21T00:00:00.000Z');
  });

  it('reports retry_after_seconds to the next window boundary', () => {
    const now = new Date('2026-12-20T18:30:00.000Z');
    expect(retryAfterSeconds(now, '2026-12-20')).toBe(5 * 3600 + 30 * 60);
    expect(retryAfterSeconds(new Date('2026-12-20T23:59:59.500Z'), '2026-12-20')).toBe(1);
    expect(retryAfterSeconds(new Date('2026-12-20T00:00:00.000Z'), '2026-12-20')).toBe(86400);
  });

  it('adopts the OP-ADMIN-07 token floor', () => {
    expect(QUOTA_MIN_TOKENS_PER_REQUEST).toBe(200);
    expect(quotaTokenLimit(20)).toBe(4000);
    expect(quotaTokenLimit(0)).toBe(0);
  });

  it('admits when both scopes have capacity and returns the accounting key', () => {
    const now = new Date('2026-12-20T10:00:00.000Z');
    const decision = admitQuota(
      now,
      window('student', '2026-12-20', 9),
      window('class', '2026-12-20', 99, 100),
    );

    expect(decision).toEqual({ allowed: true, periodStart: '2026-12-20' });
    expect(remainingRequests(now, window('student', '2026-12-20', 9))).toBe(1);
  });

  it('refuses on the student window first and reports its retry', () => {
    const now = new Date('2026-12-20T06:15:00.000Z');
    const decision = admitQuota(
      now,
      window('student', '2026-12-20', 10),
      window('class', '2026-12-20', 0, 100),
    );

    expect(decision).toMatchObject({
      allowed: false,
      code: 'RATE_LIMITED',
      scope: 'student',
      retryAfterSeconds: 17 * 3600 + 45 * 60,
      periodStart: '2026-12-20',
    });
  });

  it('refuses on the class window when only the class is exhausted', () => {
    const now = new Date('2026-12-20T06:15:00.000Z');
    const decision = admitQuota(
      now,
      window('student', '2026-12-20', 0),
      window('class', '2026-12-20', 100, 100),
    );

    expect(decision).toMatchObject({
      allowed: false,
      scope: 'class',
      retryAfterSeconds: 17 * 3600 + 45 * 60,
    });
  });

  it('never admits a zero limit', () => {
    const now = new Date('2026-12-20T10:00:00.000Z');
    expect(
      admitQuota(
        now,
        window('student', '2026-12-20', 0, 0),
        window('class', '2026-12-20', 0, 100),
      ),
    ).toMatchObject({ allowed: false, scope: 'student' });
    expect(
      admitQuota(
        now,
        window('student', '2026-12-20', 0, 10),
        window('class', '2026-12-20', 0, 0),
      ),
    ).toMatchObject({ allowed: false, scope: 'class' });
  });

  it('rolls an exhausted window over at the next UTC day', () => {
    const yesterday = window('student', '2026-12-19', 10);
    const classYesterday = window('class', '2026-12-19', 100, 100);
    const today = new Date('2026-12-20T00:00:01.000Z');

    const decision = admitQuota(today, yesterday, classYesterday);

    expect(decision).toEqual({ allowed: true, periodStart: '2026-12-20' });
    expect(remainingRequests(today, yesterday)).toBe(10);
    expect(remainingRequests(today, classYesterday)).toBe(100);
  });

  it('keeps a current window exhausted while the other has rolled over', () => {
    const now = new Date('2026-12-20T09:00:00.000Z');
    const decision = admitQuota(
      now,
      window('student', '2026-12-20', 10),
      window('class', '2026-12-19', 100, 100),
    );

    expect(decision).toMatchObject({
      allowed: false,
      scope: 'student',
      retryAfterSeconds: 15 * 3600,
    });
  });
});