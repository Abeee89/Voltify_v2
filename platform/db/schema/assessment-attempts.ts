/*
 * Assessment attempt schema (`DATA-DICTIONARY.md` §6, `DATABASE-CONSTRAINTS.md` §2–§5,
 * `INDEXING-STRATEGY.md` §5, `API-SPEC.md` §7).
 *
 * The partial unique indexes are the concurrency guards: one open attempt per student and
 * assessment (`assessment_attempts_one_open`) and one pending retake approval per pair
 * (`retake_approvals_pending_key`). `submit_idempotency_key` is the additive column approved by
 * M05 `IMPLEMENTATION-PLAN.md` decision 4 (`R-508`): null, or 16–64 characters.
 *
 * Drizzle 0.45 has no `INCLUDE` support on index builders, so `answers_attempt_idx` and
 * `attempts_heatmap_idx` index their lookup columns only; the covering columns remain heap reads.
 */

import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  foreignKey,
  index,
  integer,
  numeric,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { classes, users } from './index';
import { assessments, questionOptions, questions } from './assessment-items';

/** `DATABASE-CONSTRAINTS.md` §2: `in_progress` → `submitted` or `expired`; `submitted` → `voided`. */
export const attemptStatus = pgEnum('attempt_status', [
  'in_progress',
  'submitted',
  'expired',
  'voided',
]);

export const assessmentAttempts = pgTable(
  'assessment_attempts',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    assessment_id: uuid('assessment_id').notNull(),
    class_id: uuid('class_id').notNull(),
    student_id: uuid('student_id').notNull(),
    attempt_number: integer('attempt_number').notNull().default(1),
    status: attemptStatus('status').notNull().default('in_progress'),
    started_at: timestamp('started_at', { withTimezone: true }).notNull().defaultNow(),
    expires_at: timestamp('expires_at', { withTimezone: true }).notNull(),
    submitted_at: timestamp('submitted_at', { withTimezone: true }),
    submit_idempotency_key: text('submit_idempotency_key'),
  },
  (table) => [
    uniqueIndex('assessment_attempts_number_key').on(
      table.assessment_id,
      table.student_id,
      table.attempt_number,
    ),
    uniqueIndex('assessment_attempts_one_open')
      .on(table.assessment_id, table.student_id)
      .where(sql`${table.status} = 'in_progress'`),
    index('attempts_student_idx').on(table.student_id, sql`${table.started_at} DESC`),
    index('attempts_assessment_idx').on(table.assessment_id, table.status),
    index('attempts_expiry_idx')
      .on(table.expires_at)
      .where(sql`${table.status} = 'in_progress'`),
    index('attempts_heatmap_idx').on(table.class_id, table.assessment_id),
    check(
      'assessment_attempts_positive_window',
      sql`${table.expires_at} > ${table.started_at}`,
    ),
    check(
      'assessment_attempts_submitted_timestamp',
      sql`${table.status} <> 'submitted' OR ${table.submitted_at} IS NOT NULL`,
    ),
    check(
      'assessment_attempts_ordered_timeline',
      sql`${table.submitted_at} IS NULL OR ${table.submitted_at} >= ${table.started_at}`,
    ),
    check(
      'assessment_attempts_submit_key_length',
      sql`${table.submit_idempotency_key} IS NULL OR char_length(${table.submit_idempotency_key}) BETWEEN 16 AND 64`,
    ),
    foreignKey({
      columns: [table.assessment_id],
      foreignColumns: [assessments.id],
      name: 'assessment_attempts_assessment_id_fkey',
    }).onDelete('restrict'),
    foreignKey({
      columns: [table.class_id],
      foreignColumns: [classes.id],
      name: 'assessment_attempts_class_id_fkey',
    }).onDelete('restrict'),
    foreignKey({
      columns: [table.student_id],
      foreignColumns: [users.id],
      name: 'assessment_attempts_student_id_fkey',
    }).onDelete('restrict'),
  ],
);

export const studentAnswers = pgTable(
  'student_answers',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    attempt_id: uuid('attempt_id').notNull(),
    question_id: uuid('question_id').notNull(),
    selected_option_id: uuid('selected_option_id'),
    is_correct: boolean('is_correct'),
    answered_at: timestamp('answered_at', { withTimezone: true }),
  },
  (table) => [
    uniqueIndex('student_answers_key').on(table.attempt_id, table.question_id),
    index('answers_attempt_idx').on(table.attempt_id),
    check(
      'student_answers_unanswered_no_verdict',
      sql`${table.selected_option_id} IS NOT NULL OR ${table.is_correct} IS NULL`,
    ),
    foreignKey({
      columns: [table.attempt_id],
      foreignColumns: [assessmentAttempts.id],
      name: 'student_answers_attempt_id_fkey',
    }).onDelete('cascade'),
    foreignKey({
      columns: [table.question_id],
      foreignColumns: [questions.id],
      name: 'student_answers_question_id_fkey',
    }).onDelete('restrict'),
    foreignKey({
      columns: [table.selected_option_id],
      foreignColumns: [questionOptions.id],
      name: 'student_answers_selected_option_id_fkey',
    }).onDelete('restrict'),
  ],
);

export const assessmentResults = pgTable(
  'assessment_results',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    attempt_id: uuid('attempt_id').notNull(),
    score: numeric('score', { precision: 7, scale: 2 }).notNull(),
    max_score: numeric('max_score', { precision: 7, scale: 2 }).notNull(),
    percentage: numeric('percentage', { precision: 5, scale: 2 }).notNull(),
    correct_count: integer('correct_count').notNull(),
    total_count: integer('total_count').notNull(),
    algorithm_version: text('algorithm_version').notNull(),
    computed_at: timestamp('computed_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('assessment_results_attempt_key').on(table.attempt_id),
    index('results_computed_idx').on(table.computed_at),
    check(
      'assessment_results_bounds',
      sql`${table.max_score} > 0 AND ${table.score} >= 0 AND ${table.score} <= ${table.max_score} AND ${table.percentage} BETWEEN 0 AND 100`,
    ),
    foreignKey({
      columns: [table.attempt_id],
      foreignColumns: [assessmentAttempts.id],
      name: 'assessment_results_attempt_id_fkey',
    }).onDelete('cascade'),
  ],
);

export const retakeApprovals = pgTable(
  'retake_approvals',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    assessment_id: uuid('assessment_id').notNull(),
    student_id: uuid('student_id').notNull(),
    granted_by: uuid('granted_by').notNull(),
    granted_at: timestamp('granted_at', { withTimezone: true }).notNull().defaultNow(),
    used_by_attempt_id: uuid('used_by_attempt_id'),
  },
  (table) => [
    uniqueIndex('retake_approvals_pending_key')
      .on(table.assessment_id, table.student_id)
      .where(sql`${table.used_by_attempt_id} IS NULL`),
    index('retake_pending_idx')
      .on(table.student_id, table.assessment_id)
      .where(sql`${table.used_by_attempt_id} IS NULL`),
    foreignKey({
      columns: [table.assessment_id],
      foreignColumns: [assessments.id],
      name: 'retake_approvals_assessment_id_fkey',
    }).onDelete('cascade'),
    foreignKey({
      columns: [table.student_id],
      foreignColumns: [users.id],
      name: 'retake_approvals_student_id_fkey',
    }).onDelete('restrict'),
    foreignKey({
      columns: [table.granted_by],
      foreignColumns: [users.id],
      name: 'retake_approvals_granted_by_fkey',
    }).onDelete('restrict'),
    foreignKey({
      columns: [table.used_by_attempt_id],
      foreignColumns: [assessmentAttempts.id],
      name: 'retake_approvals_used_by_attempt_id_fkey',
    }).onDelete('set null'),
  ],
);

export type AssessmentAttempt = typeof assessmentAttempts.$inferSelect;
export type NewAssessmentAttempt = typeof assessmentAttempts.$inferInsert;
export type StudentAnswer = typeof studentAnswers.$inferSelect;
export type NewStudentAnswer = typeof studentAnswers.$inferInsert;
export type AssessmentResult = typeof assessmentResults.$inferSelect;
export type NewAssessmentResult = typeof assessmentResults.$inferInsert;
export type RetakeApproval = typeof retakeApprovals.$inferSelect;
export type NewRetakeApproval = typeof retakeApprovals.$inferInsert;
