/*
 * AI feedback tables — `DATA-DICTIONARY.md` §7, `DATABASE-CONSTRAINTS.md` §§2–5 and
 * `INDEXING-STRATEGY.md` §6 (M06 chapter C06-01).
 *
 * The three tables are owned by `modules/ai-feedback`. Parent tables are foreign-key targets
 * only; this file never imports a foreign module and every write goes through the module's
 * service functions. `remedial_sets.completed_at` carries the additive column of M06 decision 14.
 *
 * The cross-table student/attempt rule (S-05: an evaluation's `student_id` must equal the
 * attempt's `student_id`) cannot be expressed as a Postgres check constraint, so the generated
 * migration appends the `BEFORE INSERT OR UPDATE` trigger that enforces it.
 */

import { desc, sql } from 'drizzle-orm';
import {
  boolean,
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
import { users } from './index';
import { assessmentAttempts } from './assessment-attempts';
import { questions } from './assessment-items';

/** `remedial_status` — proposed → approved → completed or proposed → rejected. */
export const remedialStatus = pgEnum('remedial_status', [
  'proposed',
  'approved',
  'rejected',
  'completed',
]);

export const aiEvaluations = pgTable(
  'ai_evaluations',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    attempt_id: uuid('attempt_id').notNull(),
    student_id: uuid('student_id').notNull(),
    summary: text('summary').notNull(),
    misconception_map: jsonb('misconception_map').$type<unknown[]>().notNull().default([]),
    weak_topics: jsonb('weak_topics').$type<string[]>().notNull().default([]),
    recommendations: jsonb('recommendations').$type<unknown[]>().notNull().default([]),
    chunk_ids: uuid('chunk_ids').array().notNull().default(sql`'{}'::uuid[]`),
    prompt_key: text('prompt_key'),
    prompt_version: integer('prompt_version'),
    model: text('model'),
    generated_without_ai: boolean('generated_without_ai').notNull().default(false),
    revision: integer('revision').notNull().default(1),
    created_at: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updated_at: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('ai_evaluations_attempt_key').on(table.attempt_id),
    index('evaluations_student_idx').on(table.student_id, desc(table.created_at)),
    index('evaluations_fallback_idx')
      .on(table.generated_without_ai)
      .where(sql`${table.generated_without_ai}`),
    check('ai_evaluations_revision_floor', sql`${table.revision} >= 1`),
    foreignKey({
      columns: [table.attempt_id],
      foreignColumns: [assessmentAttempts.id],
      name: 'ai_evaluations_attempt_id_fkey',
    }).onDelete('cascade'),
    foreignKey({
      columns: [table.student_id],
      foreignColumns: [users.id],
      name: 'ai_evaluations_student_id_fkey',
    }).onDelete('restrict'),
  ],
);

export const remedialSets = pgTable(
  'remedial_sets',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    evaluation_id: uuid('evaluation_id').notNull(),
    student_id: uuid('student_id').notNull(),
    topic_tag: text('topic_tag').notNull(),
    status: remedialStatus('status').notNull().default('proposed'),
    approved_by: uuid('approved_by'),
    approved_at: timestamp('approved_at', { withTimezone: true }),
    completed_at: timestamp('completed_at', { withTimezone: true }),
  },
  (table) => [
    uniqueIndex('remedial_sets_topic_key').on(table.evaluation_id, table.topic_tag),
    index('remedial_sets_student_idx').on(table.student_id, table.status),
    check(
      'remedial_sets_decision_record',
      sql`${table.status} = 'proposed' OR (${table.approved_by} IS NOT NULL AND ${table.approved_at} IS NOT NULL)`,
    ),
    check(
      'remedial_sets_completion_record',
      sql`${table.status} <> 'completed' OR ${table.completed_at} IS NOT NULL`,
    ),
    foreignKey({
      columns: [table.evaluation_id],
      foreignColumns: [aiEvaluations.id],
      name: 'remedial_sets_evaluation_id_fkey',
    }).onDelete('cascade'),
    foreignKey({
      columns: [table.student_id],
      foreignColumns: [users.id],
      name: 'remedial_sets_student_id_fkey',
    }).onDelete('restrict'),
    foreignKey({
      columns: [table.approved_by],
      foreignColumns: [users.id],
      name: 'remedial_sets_approved_by_fkey',
    }).onDelete('set null'),
  ],
);

export const remedialItems = pgTable(
  'remedial_items',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    set_id: uuid('set_id').notNull(),
    question_id: uuid('question_id').notNull(),
    order_index: integer('order_index').notNull(),
  },
  (table) => [
    uniqueIndex('remedial_items_key').on(table.set_id, table.question_id),
    foreignKey({
      columns: [table.set_id],
      foreignColumns: [remedialSets.id],
      name: 'remedial_items_set_id_fkey',
    }).onDelete('cascade'),
    foreignKey({
      columns: [table.question_id],
      foreignColumns: [questions.id],
      name: 'remedial_items_question_id_fkey',
    }).onDelete('restrict'),
  ],
);

export type AiEvaluation = typeof aiEvaluations.$inferSelect;
export type NewAiEvaluation = typeof aiEvaluations.$inferInsert;
export type RemedialSet = typeof remedialSets.$inferSelect;
export type NewRemedialSet = typeof remedialSets.$inferInsert;
export type RemedialItem = typeof remedialItems.$inferSelect;
export type NewRemedialItem = typeof remedialItems.$inferInsert;
