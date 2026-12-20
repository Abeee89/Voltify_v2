/*
 * AI prompts schema (`DATA-DICTIONARY.md` §7, `DATABASE-CONSTRAINTS.md` §4, `ADR-0005`):
 * versioned prompt templates.
 *
 * A key has consecutive versions; at most one version is active. Editing a prompt creates a new
 * version and leaves the old version readable (`PROMPT-ENGINEERING.md` §1). The constraints are
 * real database constraints, not application-only conventions:
 *
 * - `ai_prompts_key_version_key` unique `(key, version)`;
 * - `ai_prompts_one_active` partial unique `(key)` where `is_active`;
 * - `ai_prompts_active_idx` partial index `(key)` where `is_active` for call-time resolution.
 *
 * @see docs/06-ai/PROMPT-ENGINEERING.md
 * @see docs/03-data/INDEXING-STRATEGY.md §6
 */

import { sql } from 'drizzle-orm';
import {
  boolean,
  index,
  integer,
  pgTable,
  text,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

export const aiPrompts = pgTable(
  'ai_prompts',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    key: text('key').notNull(),
    version: integer('version').notNull(),
    template: text('template').notNull(),
    isActive: boolean('is_active').notNull().default(true),
    changeNote: text('change_note'),
  },
  (table) => [
    uniqueIndex('ai_prompts_key_version_key').on(table.key, table.version),
    uniqueIndex('ai_prompts_one_active')
      .on(table.key)
      .where(sql`${table.isActive}`),
    index('ai_prompts_active_idx')
      .on(table.key)
      .where(sql`${table.isActive}`),
  ],
);

export type AiPrompt = typeof aiPrompts.$inferSelect;
export type NewAiPrompt = typeof aiPrompts.$inferInsert;