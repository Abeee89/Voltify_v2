/*
 * Pure quota mathematics (`AI-COST-AND-RATE-LIMIT.md` §2, `API-SPEC.md` §12).
 *
 * The database-backed guard lives in `modules/ai-core/quota.ts`; this module has no DB, env or
 * provider import so U-409 can exercise the window rules directly:
 *
 * - a request is admitted only when **both** the student window and the class window have
 *   request capacity (`FR-AI-013`);
 * - a window whose `period_start` is not the current period has rolled over and starts at zero;
 * - a refusal carries `retry_after_seconds` measured from the refused window's next boundary;
 * - token capacity is never an admission check. The provider reports usage after the call, so a
 *   token overflow cannot block a legitimate next request (`AI-COST-AND-RATE-LIMIT.md` §2).
 *
 * Window choice: the schema's key is `(scope, scope_id, period_start)` with `period_start` a
 * `date` (`DATA-DICTIONARY.md` §7), and the configured limits are
 * `AI_QUOTA_STUDENT_DAILY` / `AI_QUOTA_CLASS_DAILY` (`platform/config/env.ts`). The persisted
 * window is therefore one UTC day; the hourly figures in `API-SPEC.md` §12 cannot be represented
 * by a `date` column and are recorded as a documentation discrepancy in the C04-05 report.
 *
 * @see docs/06-ai/AI-COST-AND-RATE-LIMIT.md §2, §7
 * @see docs/10-tasks/milestones/M04/TEST-PLAN.md U-409
 */

/** `OP-ADMIN-07` validation floor: tokens must cover at least 200 per request. */
export const QUOTA_MIN_TOKENS_PER_REQUEST = 200;

export type QuotaScope = 'student' | 'class';

/** One persisted usage window, already mapped from the `ai_quotas` row. */
export interface QuotaWindow {
  readonly scope: QuotaScope;
  readonly scopeId: string;
  /** `YYYY-MM-DD`, the first day of the window. */
  readonly periodStart: string;
  readonly requestsUsed: number;
  readonly tokensUsed: number;
  readonly requestsLimit: number;
  readonly tokensLimit: number;
}

export interface QuotaAllowed {
  readonly allowed: true;
  /** The window key the caller must use for token accounting. */
  readonly periodStart: string;
}

export interface QuotaRefused {
  readonly allowed: false;
  readonly code: 'RATE_LIMITED';
  /** The window that refused the request: student first, then class. */
  readonly scope: QuotaScope;
  readonly retryAfterSeconds: number;
  readonly periodStart: string;
}

export type QuotaDecision = QuotaAllowed | QuotaRefused;

const PERIOD_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 24 * 60 * 60 * 1000;

function assertWindow(window: QuotaWindow, expected: QuotaScope): void {
  if (window.scope !== expected) {
    throw new TypeError(`expected a ${expected} quota window, received ${window.scope}`);
  }
  if (!PERIOD_PATTERN.test(window.periodStart)) {
    throw new TypeError(`invalid quota period_start: ${window.periodStart}`);
  }
  if (
    !Number.isInteger(window.requestsUsed) ||
    !Number.isInteger(window.tokensUsed) ||
    !Number.isInteger(window.requestsLimit) ||
    !Number.isInteger(window.tokensLimit) ||
    window.requestsUsed < 0 ||
    window.tokensUsed < 0 ||
    window.requestsLimit < 0 ||
    window.tokensLimit < 0
  ) {
    throw new TypeError('quota counters and limits must be non-negative integers');
  }
}

/** The UTC calendar day that owns `now`; this is the persisted window key. */
export function utcPeriodStart(now: Date): string {
  if (Number.isNaN(now.getTime())) {
    throw new TypeError('invalid quota clock');
  }
  return now.toISOString().slice(0, 10);
}

/** Midnight UTC after the given window key. */
export function nextPeriodStart(periodStart: string): Date {
  if (!PERIOD_PATTERN.test(periodStart)) {
    throw new TypeError(`invalid quota period_start: ${periodStart}`);
  }
  const start = Date.parse(`${periodStart}T00:00:00.000Z`);
  if (Number.isNaN(start)) {
    throw new TypeError(`invalid quota period_start: ${periodStart}`);
  }
  return new Date(start + DAY_MS);
}

/** Seconds until the next window boundary, never zero (`API-SPEC.md` §12). */
export function retryAfterSeconds(now: Date, periodStart: string): number {
  const next = nextPeriodStart(periodStart);
  const remaining = Math.ceil((next.getTime() - now.getTime()) / 1000);
  return Math.max(1, remaining);
}

/**
 * The configured token budget for a request limit: `OP-ADMIN-07` requires
 * `tokens_limit >= requests_limit × 200`, so the derived default can never violate it.
 */
export function quotaTokenLimit(requestsLimit: number): number {
  if (!Number.isInteger(requestsLimit) || requestsLimit < 0) {
    throw new TypeError('requests_limit must be a non-negative integer');
  }
  return requestsLimit * QUOTA_MIN_TOKENS_PER_REQUEST;
}

function usedRequests(now: Date, window: QuotaWindow): number {
  return window.periodStart === utcPeriodStart(now) ? window.requestsUsed : 0;
}

/** Remaining request capacity in the current window, after rollover. */
export function remainingRequests(now: Date, window: QuotaWindow): number {
  assertWindow(window, window.scope);
  return Math.max(0, window.requestsLimit - usedRequests(now, window));
}

/**
 * Two-scope admission (`FR-AI-013`). The student window is checked first so a student who is
 * exhausted sees their own limit even when the class is also exhausted.
 */
export function admitQuota(
  now: Date,
  student: QuotaWindow,
  classWindow: QuotaWindow,
): QuotaDecision {
  assertWindow(student, 'student');
  assertWindow(classWindow, 'class');

  const periodStart = utcPeriodStart(now);

  if (usedRequests(now, student) >= student.requestsLimit) {
    return {
      allowed: false,
      code: 'RATE_LIMITED',
      scope: 'student',
      retryAfterSeconds: retryAfterSeconds(now, periodStart),
      periodStart,
    };
  }

  if (usedRequests(now, classWindow) >= classWindow.requestsLimit) {
    return {
      allowed: false,
      code: 'RATE_LIMITED',
      scope: 'class',
      retryAfterSeconds: retryAfterSeconds(now, periodStart),
      periodStart,
    };
  }

  return { allowed: true, periodStart };
}