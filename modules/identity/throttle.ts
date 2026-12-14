import 'server-only';
import { and, asc, desc, eq, gt } from 'drizzle-orm';
import { sha256Hex } from '@/platform/auth/digest';
import { limits } from '@/platform/config/limits';
import { db } from '@/platform/db/client';
import { loginAttempts, verifications } from '@/platform/db/schema';
import { AppError } from '@/platform/errors/app-error';

/*
 * Sign-in throttle and lockout (`AUTH-RBAC.md` section 7, T01-005, T01-012).
 *
 * The counter is persisted, never in-process: serverless instances share no memory (R-103), so a
 * restart must not clear a lock. The rule is a sliding window over the append-only `login_attempts`
 * rows:
 *
 *   failures(identifier) = rows with `succeeded = false` whose `attempted_at` is inside the last
 *                          `loginWindowMinutes` and later than the identifier's last successful
 *                          attempt (rule 2 of section 7: a success resets the counter)
 *
 * `failures >= loginMaxFailures` locks the identifier until the oldest counted failure leaves the
 * lock: `retry_after_seconds = oldestCountedFailure + loginLockMinutes - now`. The oldest row is
 * what governs the release, because while it is counted the count can only be larger, and it is
 * bounded by `loginLockMinutes` - the contract's "lock that identifier for ten minutes".
 *
 * T01-012's wording ("the persisted-throttle window as a unique key per identifier+window") is
 * implemented as this counting key, not as a UNIQUE database constraint: section 8 of
 * `DATABASE-DESIGN.md` makes `login_attempts` an append-only stream and A-05 requires the rows of
 * one window to be retained, so five failures in one window are five rows that share one key. What
 * makes the key physical is the composite index `(identifier_hash, attempted_at)` of the schema.
 *
 * Storage holds no plaintext identifier (`AUTH-RBAC.md` section 7 rule 3): the key is the
 * case-folded identifier's SHA-256, and an IP is stored truncated.
 *
 * C01-03 adds the second persisted rule of `API-SPEC.md` section 12 on the same principle, over the
 * reset-request rows of `verifications` rather than `login_attempts`: OP-AUTH-04 accepts three
 * requests per identifier per hour and refuses the fourth until the oldest counted request leaves
 * the hour. `verifications.identifier` holds the identifier itself and is `citext`
 * (`DATA-DICTIONARY.md` section 2), so that count is keyed by the identifier and not by a digest;
 * whatever the caller typed, the answer carries nothing about whether the account exists.
 */

export interface ThrottleRule {
  readonly maxFailures: number;
  readonly windowMinutes: number;
  readonly lockMinutes: number;
}

/** The identifier rule: five failures inside ten minutes, a ten minute lock. */
export const SIGN_IN_THROTTLE: ThrottleRule = {
  maxFailures: limits.loginMaxFailures,
  windowMinutes: limits.loginWindowMinutes,
  lockMinutes: limits.loginLockMinutes,
};

/** The secondary rule of `API-SPEC.md` section 12: twenty failures per IP hash per window. */
export const SIGN_IN_IP_THROTTLE: ThrottleRule = {
  maxFailures: 20,
  windowMinutes: limits.loginWindowMinutes,
  lockMinutes: limits.loginLockMinutes,
};

/**
 * The reset-request rule of `API-SPEC.md` section 12: three per identifier per hour (OP-AUTH-04).
 * The window and the release are the same hour, so the fourth request of an hour waits until the
 * oldest counted request leaves it.
 */
export const RESET_REQUEST_THROTTLE: ThrottleRule = {
  maxFailures: limits.resetMaxPerHour,
  windowMinutes: 60,
  lockMinutes: 60,
};

/** The counted set of one window. */
export interface WindowCounters {
  /** Counted failures, read up to the rule's limit plus one: the rule only compares against it. */
  readonly failures: number;
  /** The oldest counted failure, which is the row that releases the lock. */
  readonly oldestFailureAt: Date | null;
}

export interface ThrottleVerdict {
  readonly locked: boolean;
  readonly retryAfterSeconds: number;
  readonly countedFailures: number;
}

const MINUTE_MS = 60_000;

/** Lower boundary of the sliding window that ends at `now`. */
export function windowStart(now: Date, windowMinutes: number): Date {
  return new Date(now.getTime() - windowMinutes * MINUTE_MS);
}

/** Applies the rule to the counters of one window. Pure: the caller owns the clock. */
export function throttleVerdict(
  counters: WindowCounters,
  now: Date,
  rule: ThrottleRule,
): ThrottleVerdict {
  const { failures, oldestFailureAt } = counters;
  if (failures < rule.maxFailures || oldestFailureAt === null) {
    return { locked: false, retryAfterSeconds: 0, countedFailures: failures };
  }
  const releaseAt = oldestFailureAt.getTime() + rule.lockMinutes * MINUTE_MS;
  const retryAfterSeconds = Math.ceil((releaseAt - now.getTime()) / 1_000);
  if (retryAfterSeconds <= 0) {
    return { locked: false, retryAfterSeconds: 0, countedFailures: failures };
  }
  return { locked: true, retryAfterSeconds, countedFailures: failures };
}

/** `AUTH-RBAC.md` section 7 rule 3: case-fold, then hash. Never the plaintext identifier. */
export function digestIdentifier(identifier: string): string {
  return sha256Hex(identifier.trim().toLowerCase());
}

/** A truncated hash, "for abuse review only" (`DATA-DICTIONARY.md` section 2). */
export function hashIpAddress(address: string): string {
  return sha256Hex(address).slice(0, 16);
}

/**
 * The client address of a proxied request, or `undefined` when the deployment supplies no
 * forwarding header (local development). Without an address the secondary rule cannot apply and
 * the identifier rule still does.
 */
export function clientIp(headers: Headers): string | undefined {
  const forwarded = headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  if (forwarded) return forwarded.toLowerCase();
  const real = headers.get('x-real-ip')?.trim();
  return real ? real.toLowerCase() : undefined;
}

/**
 * Reads the counted failures of one identifier: the window, minus everything before its last
 * success (rule 2). Two reads: the last successful attempt, then the failures after it. Both are
 * range reads on `(identifier_hash, attempted_at)`.
 */
export async function identifierCounters(
  identifierHash: string,
  now: Date,
  rule: ThrottleRule,
): Promise<WindowCounters> {
  const bounding = windowStart(now, rule.windowMinutes);
  const [success] = await db
    .select({ attempted_at: loginAttempts.attempted_at })
    .from(loginAttempts)
    .where(and(eq(loginAttempts.identifier_hash, identifierHash), eq(loginAttempts.succeeded, true)))
    .orderBy(desc(loginAttempts.attempted_at))
    .limit(1);
  const since = success !== undefined && success.attempted_at > bounding ? success.attempted_at : bounding;
  return countersOf(
    (
      await db
        .select({ attempted_at: loginAttempts.attempted_at })
        .from(loginAttempts)
        .where(
          and(
            eq(loginAttempts.identifier_hash, identifierHash),
            eq(loginAttempts.succeeded, false),
            gt(loginAttempts.attempted_at, since),
          ),
        )
        .orderBy(asc(loginAttempts.attempted_at))
        .limit(rule.maxFailures + 1)
    ).map((row) => row.attempted_at),
  );
}

/** Reads the counted failures of one address inside the window. */
export async function addressCounters(
  ipHash: string,
  now: Date,
  rule: ThrottleRule,
): Promise<WindowCounters> {
  return countersOf(
    (
      await db
        .select({ attempted_at: loginAttempts.attempted_at })
        .from(loginAttempts)
        .where(
          and(
            eq(loginAttempts.ip_hash, ipHash),
            eq(loginAttempts.succeeded, false),
            gt(loginAttempts.attempted_at, windowStart(now, rule.windowMinutes)),
          ),
        )
        .orderBy(asc(loginAttempts.attempted_at))
        .limit(rule.maxFailures + 1)
    ).map((row) => row.attempted_at),
  );
}

/**
 * The counters of one window from its timestamps, oldest first. Every read is ordered by the
 * window column and bounded by `maxFailures + 1` rows, so the first entry *is* the oldest counted
 * event - the one that releases the lock - and a flood cannot make one request load an unbounded
 * result. Entries past the limit are indistinguishable to the rule: it only compares the count
 * against `maxFailures`.
 */
function countersOf(timestamps: readonly Date[]): WindowCounters {
  return { failures: timestamps.length, oldestFailureAt: timestamps[0] ?? null };
}

export interface ThrottleCheck {
  readonly identifierHash: string;
  readonly ipHash?: string | undefined;
  readonly now: Date;
}

/**
 * Refuses a sign-in that the throttle has locked. The check runs before the secret is verified, so
 * the sixth attempt of A-05 is refused even when it carries the correct secret.
 */
export async function assertSignInAllowed(check: ThrottleCheck): Promise<void> {
  const identifier = throttleVerdict(
    await identifierCounters(check.identifierHash, check.now, SIGN_IN_THROTTLE),
    check.now,
    SIGN_IN_THROTTLE,
  );
  const address = check.ipHash
    ? throttleVerdict(
        await addressCounters(check.ipHash, check.now, SIGN_IN_IP_THROTTLE),
        check.now,
        SIGN_IN_IP_THROTTLE,
      )
    : undefined;
  if (!identifier.locked && !address?.locked) return;
  const retryAfterSeconds = Math.max(
    identifier.retryAfterSeconds,
    address?.retryAfterSeconds ?? 0,
  );
  // `API-ERROR-HANDLING.md` section 4: RATE_LIMITED always carries `retry_after_seconds`. The
  // catalogue types `fields` as strings, so the action layer parses it into the response number.
  throw new AppError('RATE_LIMITED', {
    fields: { retry_after_seconds: String(retryAfterSeconds) },
  });
}

/**
 * Reads the reset requests of one identifier inside the hour: the rows `requestReset` appends to
 * `verifications`. The count is the row count, not a separate counter, so the limit is persisted
 * exactly like the sign-in throttle and a restart cannot clear it (R-103).
 */
export async function resetRequestCounters(identifier: string, now: Date): Promise<WindowCounters> {
  const rows = await db
    .select({ created_at: verifications.created_at })
    .from(verifications)
    .where(
      and(
        eq(verifications.identifier, identifier),
        eq(verifications.purpose, 'credential_reset'),
        gt(verifications.created_at, windowStart(now, RESET_REQUEST_THROTTLE.windowMinutes)),
      ),
    )
    .orderBy(asc(verifications.created_at))
    .limit(RESET_REQUEST_THROTTLE.maxFailures + 1);
  return countersOf(rows.map((row) => row.created_at));
}

/**
 * Refuses the fourth reset request of an hour (OP-AUTH-04). The refused request writes no row, so
 * the accepted ones keep the count honest for the identifier that was typed, whether or not it
 * belongs to an account.
 */
export async function assertResetRequestAllowed(identifier: string, now: Date): Promise<void> {
  const verdict = throttleVerdict(
    await resetRequestCounters(identifier, now),
    now,
    RESET_REQUEST_THROTTLE,
  );
  if (!verdict.locked) return;
  throw new AppError('RATE_LIMITED', {
    fields: { retry_after_seconds: String(verdict.retryAfterSeconds) },
  });
}

export interface RecordedAttempt {
  readonly identifierHash: string;
  readonly succeeded: boolean;
  readonly ipHash?: string | undefined;
  /** The server clock reading the caller already used for the window read. */
  readonly now: Date;
}

/** Appends one row. The rows are never updated or deleted: the stream is the counter. */
export async function recordLoginAttempt(attempt: RecordedAttempt): Promise<void> {
  await db.insert(loginAttempts).values({
    identifier_hash: attempt.identifierHash,
    succeeded: attempt.succeeded,
    attempted_at: attempt.now,
    ip_hash: attempt.ipHash ?? null,
  });
}
