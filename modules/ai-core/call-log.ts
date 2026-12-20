/*
 * `ai_calls` writer (`NFR-OBS-001`, `AI-EVALUATION-PLAN.md` §2).
 *
 * The row is always built by `platform/ai/call-log.ts`, so the six-field completeness rule is
 * enforced before the insert. This module is the only place the AI log is written.
 */

import { db } from '@/platform/db/client';
import { aiCalls } from '@/platform/db/schema';
import { buildCallLogRow, type CallLogInput } from '@/platform/ai/call-log';

/**
 * Append one AI call row.
 *
 * @throws ZodError when the completeness invariant is violated (never a partial row)
 */
export async function recordCall(input: CallLogInput): Promise<void> {
  const row = buildCallLogRow(input);
  await db.insert(aiCalls).values(row);
}