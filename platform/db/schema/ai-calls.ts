/*
 * Append-only AI call log (`DATA-DICTIONARY.md` §7, `DATABASE-CONSTRAINTS.md` §2–§5,
 * `INDEXING-STRATEGY.md` §6).
 *
 * One row per provider attempt and per fallback artifact. The six `NFR-OBS-001` fields —
 * `provider`, `model`, `prompt_key`, `prompt_version`, `input_tokens` + `output_tokens`,
 * `latency_ms` — are written by `platform/ai/call-log.ts`; prompt bodies, answer text and chat
 * content never enter this table (`AI-SAFETY-GUARDRAILS.md` §7).
 *
 * `user_id` is `ON DELETE SET NULL` so usage history outlives an account (`DATABASE-CONSTRAINTS`
 * §3). The log is append-only: no update path exists.
 */

import { desc, sql } from 'drizzle-orm';
import {
  bigserial,
  foreignKey,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import { users } from './index';

/** `DATABASE-CONSTRAINTS.md` §2 — append-only vocabulary. */
export const aiFeature = pgEnum('ai_feature', ['feedback', 'tutor', 'embedding', 'remedial']);
export const aiOutcome = pgEnum('ai_outcome', [
  'success',
  'invalid_output',
  'provider_error',
  'quota_blocked',
  'fallback',
]);

export const aiCalls = pgTable(
  'ai_calls',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    feature: aiFeature('feature').notNull(),
    user_id: uuid('user_id'),
    provider: text('provider').notNull(),
    model: text('model').notNull(),
    prompt_key: text('prompt_key'),
    prompt_version: integer('prompt_version'),
    input_tokens: integer('input_tokens'),
    output_tokens: integer('output_tokens'),
    latency_ms: integer('latency_ms'),
    outcome: aiOutcome('outcome').notNull(),
    error_code: text('error_code'),
    created_at: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('ai_calls_feature_time_idx').on(table.feature, desc(table.created_at)),
    index('ai_calls_user_time_idx').on(table.user_id, desc(table.created_at)),
    index('ai_calls_outcome_idx')
      .on(table.outcome, desc(table.created_at))
      .where(sql`${table.outcome} <> 'success'`),
    foreignKey({
      columns: [table.user_id],
      foreignColumns: [users.id],
      name: 'ai_calls_user_id_fkey',
    }).onDelete('set null'),
  ],
);

export type AiCall = typeof aiCalls.$inferSelect;
export type NewAiCall = typeof aiCalls.$inferInsert;