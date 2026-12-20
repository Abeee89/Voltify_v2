/*
 * AI usage windows (`DATA-DICTIONARY.md` §7, `DATABASE-CONSTRAINTS.md` §2/§4/§5,
 * `INDEXING-STRATEGY.md` §6).
 *
 * One row per scope and usage window. `scope_id` deliberately has no foreign key: it names a
 * student or a class, and the quota row must outlive neither table's referential rules, so the
 * pair is resolved by the service (`AI-COST-AND-RATE-LIMIT.md` §2).
 *
 * `period_start` is a calendar date because the schema's window key is a date; the admission
 * window and `retry_after_seconds` are derived from it by `platform/ai/quota.ts`.
 */

import { date, index, integer, pgEnum, pgTable, uniqueIndex, uuid } from 'drizzle-orm/pg-core';

/** `DATABASE-CONSTRAINTS.md` §2: a usage window belongs to a student or to a class. */
export const quotaScope = pgEnum('quota_scope', ['student', 'class']);

export const aiQuotas = pgTable(
  'ai_quotas',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    scope: quotaScope('scope').notNull(),
    scope_id: uuid('scope_id').notNull(),
    period_start: date('period_start').notNull(),
    requests_used: integer('requests_used').notNull().default(0),
    tokens_used: integer('tokens_used').notNull().default(0),
    requests_limit: integer('requests_limit').notNull(),
    tokens_limit: integer('tokens_limit').notNull(),
  },
  (table) => [
    uniqueIndex('ai_quotas_window_key').on(
      table.scope,
      table.scope_id,
      table.period_start,
    ),
    index('ai_quotas_scope_idx').on(table.scope, table.scope_id, table.period_start),
  ],
);

export type AiQuota = typeof aiQuotas.$inferSelect;
export type NewAiQuota = typeof aiQuotas.$inferInsert;