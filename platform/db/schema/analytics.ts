/*
 * Analytics projection tables — `DATA-DICTIONARY.md` §8, `DATABASE-CONSTRAINTS.md` §§2–5 and
 * `INDEXING-STRATEGY.md` §7 (M08 chapter C08-01, tasks T08-001/T08-002).
 *
 * Owned by `modules/analytics`. Both enums (`event_type`, `progress_status`), both tables
 * (`learning_events`, `student_progress`), the three checks, the full unique
 * `student_progress_key`, the FK delete rules and the five frozen indexes live here verbatim.
 * Parent tables (`users`, `classes`, `learning_modules`) are foreign-key targets only; this file
 * imports no module and runs no SQL. M02 created these tables in migration `0004_square_satana`
 * (`R-801`), so `drizzle-kit generate` is diff-only and produces no new SQL for them.
 *
 * `learning_events` is append-only: no update path, and the only delete is the FK cascade.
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
import { classes, learningModules, users } from './index';

/** `DATABASE-CONSTRAINTS.md` §2: `not_started` → `in_progress` → `completed`. */
export const progressStatus = pgEnum('progress_status', [
  'not_started',
  'in_progress',
  'completed',
]);

/** The eight event types `OP-ANALYTICS-01` accepts (`DATABASE-CONSTRAINTS.md` §2). */
export const eventType = pgEnum('event_type', [
  'module_open',
  'section_view',
  'module_complete',
  'simulation_interaction',
  'tutor_question',
  'assessment_start',
  'assessment_submit',
  'flashcard_review',
]);

// --- student_progress (DATA-DICTIONARY.md §8) -------------------------------

export const studentProgress = pgTable(
  'student_progress',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    student_id: uuid('student_id').notNull(),
    module_id: uuid('module_id').notNull(),
    status: progressStatus('status').notNull().default('not_started'),
    reading_seconds: integer('reading_seconds').notNull().default(0),
    first_opened_at: timestamp('first_opened_at', { withTimezone: true }),
    completed_at: timestamp('completed_at', { withTimezone: true }),
  },
  (table) => [
    /*
     * `student_progress_key` of `DATABASE-CONSTRAINTS.md` §4 is the atomic completion guard: one
     * row per student and module, so a second completion can never create a second completion
     * timestamp.
     */
    uniqueIndex('student_progress_key').on(table.student_id, table.module_id),
    index('progress_student_idx').on(table.student_id, table.status),
    index('progress_module_idx').on(table.module_id, table.status),
    check('student_progress_non_negative_reading', sql`${table.reading_seconds} >= 0`),
    check(
      'student_progress_completed_carries_date',
      sql`${table.status} <> 'completed' OR ${table.completed_at} IS NOT NULL`,
    ),
    foreignKey({
      columns: [table.student_id],
      foreignColumns: [users.id],
      name: 'student_progress_student_id_fkey',
    }).onDelete('cascade'),
    foreignKey({
      columns: [table.module_id],
      foreignColumns: [learningModules.id],
      name: 'student_progress_module_id_fkey',
    }).onDelete('cascade'),
  ],
);

// --- learning_events (DATA-DICTIONARY.md §8) --------------------------------

export const learningEvents = pgTable(
  'learning_events',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    student_id: uuid('student_id').notNull(),
    class_id: uuid('class_id'),
    module_id: uuid('module_id'),
    simulation_key: text('simulation_key'),
    event_type: eventType('event_type').notNull(),
    duration_seconds: integer('duration_seconds'),
    payload: jsonb('payload').notNull().default({}),
    occurred_at: timestamp('occurred_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('events_student_time_idx').on(table.student_id, desc(table.occurred_at)),
    index('events_class_type_idx').on(table.class_id, table.event_type, desc(table.occurred_at)),
    index('events_purge_idx').on(table.occurred_at),
    check(
      'learning_events_non_negative_duration',
      sql`${table.duration_seconds} IS NULL OR ${table.duration_seconds} >= 0`,
    ),
    foreignKey({
      columns: [table.student_id],
      foreignColumns: [users.id],
      name: 'learning_events_student_id_fkey',
    }).onDelete('cascade'),
    foreignKey({
      columns: [table.class_id],
      foreignColumns: [classes.id],
      name: 'learning_events_class_id_fkey',
    }).onDelete('set null'),
    foreignKey({
      columns: [table.module_id],
      foreignColumns: [learningModules.id],
      name: 'learning_events_module_id_fkey',
    }).onDelete('set null'),
  ],
);

export type StudentProgress = typeof studentProgress.$inferSelect;
export type NewStudentProgress = typeof studentProgress.$inferInsert;
export type LearningEvent = typeof learningEvents.$inferSelect;
export type NewLearningEvent = typeof learningEvents.$inferInsert;
