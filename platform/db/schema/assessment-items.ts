/*
 * Assessment authoring schema (`DATA-DICTIONARY.md` §6, `DATABASE-CONSTRAINTS.md` §2–§5,
 * `INDEXING-STRATEGY.md` §5, `API-SPEC.md` §7).
 *
 * The teacher owns an assessment through `assessments.class_id`, so `class_id` is the ownership
 * scope. Items live inside a draft assessment; `question_options_one_correct` and the diagnosis
 * check are database constraints, not application-only conventions.
 *
 * `questions_assessment_idx` is omitted because `questions_order_key` on the same leading columns
 * already serves the render and scoring order (same duplicate-key omission as F-139).
 */

import { sql } from 'drizzle-orm';
import {
  boolean,
  char,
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
import { cognitiveLevel } from './cognitive-level';
import { classes, learningModules, users } from './index';

/** `DATABASE-CONSTRAINTS.md` §2: the three assessment types, immutable after a first attempt. */
export const assessmentType = pgEnum('assessment_type', ['pretest', 'quiz', 'posttest']);

/** `DATABASE-CONSTRAINTS.md` §2: linear lifecycle, with `archived` the only exit from `closed`. */
export const assessmentStatus = pgEnum('assessment_status', [
  'draft',
  'published',
  'closed',
  'archived',
]);

export const assessments = pgTable(
  'assessments',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    class_id: uuid('class_id').notNull(),
    module_id: uuid('module_id'),
    type: assessmentType('type').notNull(),
    title: text('title').notNull(),
    instructions: text('instructions'),
    opens_at: timestamp('opens_at', { withTimezone: true }).notNull(),
    closes_at: timestamp('closes_at', { withTimezone: true }).notNull(),
    time_limit_seconds: integer('time_limit_seconds'),
    status: assessmentStatus('status').notNull().default('draft'),
    published_at: timestamp('published_at', { withTimezone: true }),
    created_by: uuid('created_by').notNull(),
    created_at: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updated_at: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('assessments_class_type_idx').on(table.class_id, table.type, table.status),
    index('assessments_window_idx')
      .on(table.closes_at)
      .where(sql`${table.status} = 'published'`),
    check(
      'assessments_window_valid',
      sql`${table.closes_at} > ${table.opens_at}`,
    ),
    check(
      'assessments_bounded_time_limit',
      sql`${table.time_limit_seconds} IS NULL OR (${table.time_limit_seconds} BETWEEN 60 AND 14400)`,
    ),
    check(
      'assessments_published_has_date',
      sql`${table.status} <> 'published' OR ${table.published_at} IS NOT NULL`,
    ),
    foreignKey({
      columns: [table.class_id],
      foreignColumns: [classes.id],
      name: 'assessments_class_id_fkey',
    }).onDelete('restrict'),
    foreignKey({
      columns: [table.module_id],
      foreignColumns: [learningModules.id],
      name: 'assessments_module_id_fkey',
    }).onDelete('set null'),
    foreignKey({
      columns: [table.created_by],
      foreignColumns: [users.id],
      name: 'assessments_created_by_fkey',
    }).onDelete('restrict'),
  ],
);

export const questions = pgTable(
  'questions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    assessment_id: uuid('assessment_id').notNull(),
    topic_tag: text('topic_tag').notNull(),
    cognitive_level: cognitiveLevel('cognitive_level').notNull(),
    stem_markdown: text('stem_markdown').notNull(),
    points: numeric('points', { precision: 4, scale: 2 }).notNull().default('1'),
    order_index: integer('order_index').notNull(),
  },
  (table) => [
    index('questions_topic_idx').on(table.topic_tag, table.cognitive_level),
    uniqueIndex('questions_order_key').on(table.assessment_id, table.order_index),
    check('questions_positive_weight', sql`${table.points} > 0`),
    check('questions_positive_order', sql`${table.order_index} > 0`),
    foreignKey({
      columns: [table.assessment_id],
      foreignColumns: [assessments.id],
      name: 'questions_assessment_id_fkey',
    }).onDelete('cascade'),
  ],
);

export const questionOptions = pgTable(
  'question_options',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    question_id: uuid('question_id').notNull(),
    label: char('label', { length: 1 }).notNull(),
    text_markdown: text('text_markdown').notNull(),
    is_correct: boolean('is_correct').notNull().default(false),
    distractor_diagnosis: text('distractor_diagnosis'),
  },
  (table) => [
    uniqueIndex('question_options_label_key').on(table.question_id, table.label),
    uniqueIndex('question_options_one_correct')
      .on(table.question_id)
      .where(sql`${table.is_correct}`),
    check(
      'question_options_label_domain',
      sql`${table.label} IN ('A', 'B', 'C', 'D')`,
    ),
    check(
      'question_options_diagnosis_rule',
      sql`(${table.is_correct} AND ${table.distractor_diagnosis} IS NULL) OR (NOT ${table.is_correct} AND ${table.distractor_diagnosis} IS NOT NULL)`,
    ),
    foreignKey({
      columns: [table.question_id],
      foreignColumns: [questions.id],
      name: 'question_options_question_id_fkey',
    }).onDelete('cascade'),
  ],
);

export const questionIndicators = pgTable(
  'question_indicators',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    question_id: uuid('question_id').notNull(),
    indicator_code: text('indicator_code').notNull(),
    indicator_text: text('indicator_text').notNull(),
  },
  (table) => [
    uniqueIndex('question_indicators_key').on(table.question_id, table.indicator_code),
    index('question_indicators_code_idx').on(table.indicator_code),
    foreignKey({
      columns: [table.question_id],
      foreignColumns: [questions.id],
      name: 'question_indicators_question_id_fkey',
    }).onDelete('cascade'),
  ],
);

export type Assessment = typeof assessments.$inferSelect;
export type NewAssessment = typeof assessments.$inferInsert;
export type Question = typeof questions.$inferSelect;
export type NewQuestion = typeof questions.$inferInsert;
export type QuestionOption = typeof questionOptions.$inferSelect;
export type NewQuestionOption = typeof questionOptions.$inferInsert;
export type QuestionIndicator = typeof questionIndicators.$inferSelect;
export type NewQuestionIndicator = typeof questionIndicators.$inferInsert;
