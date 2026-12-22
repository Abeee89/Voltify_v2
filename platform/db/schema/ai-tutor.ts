/*
 * AI tutor chat tables — `DATA-DICTIONARY.md` §7 as amended by M07 decisions 4 and 5,
 * `DATABASE-CONSTRAINTS.md` §§2–5 and `INDEXING-STRATEGY.md` §6 (M07 chapter C07-01).
 *
 * The two tables are owned by `modules/ai-tutor`. Parent tables (`users`, `learning_modules`,
 * `assessment_attempts`) are foreign-key targets only; this file never imports a foreign module
 * and every write goes through the module's service functions.
 *
 * `chat_messages.client_message_id` makes a retried question idempotent (`client_key` partial
 * unique), and `chat_messages.guarded_attempt_id` records the open attempt a guarded turn was
 * guarded against (`S-11`): the check `prompt_key <> 'tutor-guarded' OR guarded_attempt_id IS NOT
 * NULL` and the service invariant prove the same rule twice.
 */

import { desc, sql } from 'drizzle-orm';
import {
  bigserial,
  check,
  foreignKey,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { learningModules, users } from './index';
import { assessmentAttempts } from './assessment-attempts';

/** `chat_role` — append-only vocabulary (`DATABASE-CONSTRAINTS.md` §2). */
export const chatRole = pgEnum('chat_role', ['user', 'assistant']);

export const chatSessions = pgTable(
  'chat_sessions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    student_id: uuid('student_id').notNull(),
    module_id: uuid('module_id'),
    started_at: timestamp('started_at', { withTimezone: true }).notNull().defaultNow(),
    last_message_at: timestamp('last_message_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('chat_sessions_student_key').on(table.student_id),
    index('chat_sessions_student_idx').on(table.student_id, desc(table.last_message_at)),
    foreignKey({
      columns: [table.student_id],
      foreignColumns: [users.id],
      name: 'chat_sessions_student_id_fkey',
    }).onDelete('cascade'),
    foreignKey({
      columns: [table.module_id],
      foreignColumns: [learningModules.id],
      name: 'chat_sessions_module_id_fkey',
    }).onDelete('set null'),
  ],
);

export const chatMessages = pgTable(
  'chat_messages',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    session_id: uuid('session_id').notNull(),
    role: chatRole('role').notNull(),
    content: text('content').notNull(),
    chunk_ids: uuid('chunk_ids').array().notNull().default(sql`'{}'::uuid[]`),
    simulation_snapshot: jsonb('simulation_snapshot').$type<unknown>(),
    prompt_key: text('prompt_key'),
    prompt_version: integer('prompt_version'),
    client_message_id: text('client_message_id'),
    guarded_attempt_id: uuid('guarded_attempt_id'),
    created_at: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('chat_messages_client_key')
      .on(table.session_id, table.client_message_id)
      .where(sql`${table.client_message_id} is not null`),
    index('chat_messages_session_idx').on(table.session_id, table.id),
    check(
      'chat_messages_prompt_version_floor',
      sql`${table.prompt_version} is null or ${table.prompt_version} >= 1`,
    ),
    check(
      'chat_messages_guarded_attempt_record',
      sql`${table.prompt_key} is null or ${table.prompt_key} <> 'tutor-guarded' or ${table.guarded_attempt_id} is not null`,
    ),
    check(
      'chat_messages_client_id_length',
      sql`${table.client_message_id} is null or length(${table.client_message_id}) between 16 and 64`,
    ),
    foreignKey({
      columns: [table.session_id],
      foreignColumns: [chatSessions.id],
      name: 'chat_messages_session_id_fkey',
    }).onDelete('cascade'),
    foreignKey({
      columns: [table.guarded_attempt_id],
      foreignColumns: [assessmentAttempts.id],
      name: 'chat_messages_guarded_attempt_id_fkey',
    }).onDelete('set null'),
  ],
);

export type ChatSession = typeof chatSessions.$inferSelect;
export type NewChatSession = typeof chatSessions.$inferInsert;
export type ChatMessage = typeof chatMessages.$inferSelect;
export type NewChatMessage = typeof chatMessages.$inferInsert;
