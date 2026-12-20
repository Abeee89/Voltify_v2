/*
 * Database-backed quota guard (`FR-AI-013`, `AI-COST-AND-RATE-LIMIT.md` §2).
 *
 * `checkQuota` runs before any provider call. It locks both windows for the current day, applies
 * the pure two-scope admission (`platform/ai/quota.ts`), reserves one request on both windows
 * when admitted, and writes the `quota_blocked` call row inside the same transaction when
 * refused. Reserving at admission is what keeps two concurrent requests from both taking the
 * last slot.
 *
 * `accountQuotaTokens` runs after the provider reports usage and adds
 * `input_tokens + output_tokens` to both windows in one statement. Token capacity is never an
 * admission check: `AI-COST-AND-RATE-LIMIT.md` §2 accepts a token overflow so that a legitimate
 * next request is not blocked by an accounting artefact.
 */

import { and, eq, inArray, or, sql } from 'drizzle-orm';
import { db } from '@/platform/db/client';
import { aiCalls, aiQuotas } from '@/platform/db/schema';
import type { AiQuota } from '@/platform/db/schema';
import { getEnv } from '@/platform/config/env';
import { AppError } from '@/platform/errors/app-error';
import { buildCallLogRow } from '@/platform/ai/call-log';
import {
  admitQuota,
  quotaTokenLimit,
  utcPeriodStart,
  type QuotaDecision,
  type QuotaWindow,
} from '@/platform/ai/quota';
import type { AiActor, QuotaFeature } from './types';

export interface CheckQuotaInput {
  readonly studentId: string;
  readonly classId: string;
  readonly feature: QuotaFeature;
  /**
   * Clock override for a deterministic test; production callers omit both `now` and
   * `periodStart`. `periodStart` is accepted only when it equals the current UTC day, so a
   * caller cannot buy extra capacity by naming an old window.
   */
  readonly periodStart?: string;
  readonly now?: Date;
}

export interface AccountTokensInput {
  readonly studentId: string;
  readonly classId: string;
  readonly periodStart: string;
  readonly inputTokens: number;
  readonly outputTokens: number;
}

function assertQuotaAccess(actor: AiActor, studentId: string): void {
  if (actor.role === 'student' && actor.userId !== studentId) {
    throw new AppError('FORBIDDEN');
  }
}

function toWindow(row: AiQuota): QuotaWindow {
  return {
    scope: row.scope,
    scopeId: row.scope_id,
    periodStart: row.period_start,
    requestsUsed: row.requests_used,
    tokensUsed: row.tokens_used,
    requestsLimit: row.requests_limit,
    tokensLimit: row.tokens_limit,
  };
}

function assertCount(value: number, label: string): void {
  if (!Number.isInteger(value) || value < 0) {
    throw new AppError('VALIDATION_FAILED', {
      fields: { [label]: `${label} must be a non-negative integer` },
    });
  }
}

/**
 * Admit or refuse one AI request for `(studentId, classId)` and persist the decision.
 *
 * @returns `{ allowed: true, periodStart }` after reserving one request on both windows, or
 * `{ allowed: false, code: 'RATE_LIMITED', scope, retryAfterSeconds }` after writing one
 * `quota_blocked` call row and leaving both counters untouched.
 */
export async function checkQuota(
  actor: AiActor,
  input: CheckQuotaInput,
): Promise<QuotaDecision> {
  assertQuotaAccess(actor, input.studentId);

  const now = input.now ?? new Date();
  const periodStart = utcPeriodStart(now);
  if (input.periodStart !== undefined && input.periodStart !== periodStart) {
    throw new AppError('VALIDATION_FAILED', {
      fields: { period_start: 'Periode kuota tidak sesuai dengan waktu saat ini.' },
    });
  }

  const env = getEnv();
  const studentLimit = env.AI_QUOTA_STUDENT_DAILY;
  const classLimit = env.AI_QUOTA_CLASS_DAILY;

  return db.transaction(async (tx) => {
    await tx
      .insert(aiQuotas)
      .values([
        {
          scope: 'student',
          scope_id: input.studentId,
          period_start: periodStart,
          requests_limit: studentLimit,
          tokens_limit: quotaTokenLimit(studentLimit),
        },
        {
          scope: 'class',
          scope_id: input.classId,
          period_start: periodStart,
          requests_limit: classLimit,
          tokens_limit: quotaTokenLimit(classLimit),
        },
      ])
      .onConflictDoNothing({
        target: [aiQuotas.scope, aiQuotas.scope_id, aiQuotas.period_start],
      });

    const rows = await tx
      .select()
      .from(aiQuotas)
      .where(
        and(
          eq(aiQuotas.period_start, periodStart),
          or(
            and(eq(aiQuotas.scope, 'student'), eq(aiQuotas.scope_id, input.studentId)),
            and(eq(aiQuotas.scope, 'class'), eq(aiQuotas.scope_id, input.classId)),
          ),
        ),
      )
      .for('update');

    const studentRow = rows.find(
      (row) => row.scope === 'student' && row.scope_id === input.studentId,
    );
    const classRow = rows.find(
      (row) => row.scope === 'class' && row.scope_id === input.classId,
    );
    if (!studentRow || !classRow) {
      throw new AppError('INTERNAL');
    }

    const decision = admitQuota(now, toWindow(studentRow), toWindow(classRow));

    if (!decision.allowed) {
      await tx.insert(aiCalls).values(
        buildCallLogRow({
          feature: input.feature,
          userId: input.studentId,
          provider: env.AI_PROVIDER_ACTIVE,
          model: env.AI_MODEL,
          outcome: 'quota_blocked',
          errorCode: 'RATE_LIMITED',
        }),
      );
      return decision;
    }

    await tx
      .update(aiQuotas)
      .set({ requests_used: sql`${aiQuotas.requests_used} + 1` })
      .where(inArray(aiQuotas.id, [studentRow.id, classRow.id]));

    return decision;
  });
}

/**
 * Add provider-reported usage to both windows of one period in one transaction.
 *
 * @throws AppError('INTERNAL') when the period's two windows do not both exist
 */
export async function accountQuotaTokens(
  actor: AiActor,
  input: AccountTokensInput,
): Promise<void> {
  assertQuotaAccess(actor, input.studentId);
  assertCount(input.inputTokens, 'input_tokens');
  assertCount(input.outputTokens, 'output_tokens');

  const tokens = input.inputTokens + input.outputTokens;
  if (tokens === 0) {
    return;
  }

  await db.transaction(async (tx) => {
    const updated = await tx
      .update(aiQuotas)
      .set({ tokens_used: sql`${aiQuotas.tokens_used} + ${tokens}` })
      .where(
        and(
          eq(aiQuotas.period_start, input.periodStart),
          or(
            and(eq(aiQuotas.scope, 'student'), eq(aiQuotas.scope_id, input.studentId)),
            and(eq(aiQuotas.scope, 'class'), eq(aiQuotas.scope_id, input.classId)),
          ),
        ),
      )
      .returning({ id: aiQuotas.id });

    if (updated.length !== 2) {
      throw new AppError('INTERNAL');
    }
  });
}