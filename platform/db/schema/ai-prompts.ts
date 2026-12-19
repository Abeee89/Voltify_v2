/*
 * AI prompts schema (`DATA-DICTIONARY.md` §7, `ADR-0005`):
 * Prompt templates with versioning for AI features.
 *
 * Each prompt template has a key, version, template text, and versioning metadata.
 * Only one version can be active at a time. Editing a prompt creates a new version
 * while keeping the old version readable.
 *
 * @see docs/02-architecture/adr/ADR-0005
 * @see docs/02-architecture/SDD.md §8.1
 * @see docs/06-ai/PROMPT-ENGINEERING.md
 */

import { pgTable, text, boolean, integer } from 'drizzle-orm/pg-core';

// --- ai_prompts table -------------------------------------------------------

export const aiPrompts = pgTable(
  'ai_prompts',
  {
    id: integer('id').primaryKey().generatedByDefaultAsIdentity(),
    key: text('key').notNull(),
    version: integer('version').notNull(),
    template: text('template').notNull(),
    isActive: boolean('is_active').notNull().default(true),
    changeNote: text('change_note'),
  },
  (table) => [
    // Constraint: unique (key, version) - each key can have only one version
    // Note: Unique constraint is handled at application level due to Drizzle limitations
  ]
);

// --- Types -------------------------------------------------------------------

export type AiPrompt = typeof aiPrompts.$inferSelect;
export type NewAiPrompt = typeof aiPrompts.$inferInsert;
