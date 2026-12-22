/*
 * Platform schema — M01 identity, roles and classes, M02 learning and CP mapping
 * (`docs/03-data/DATABASE-DESIGN.md` sections 2–4, 7; `DATABASE-CONSTRAINTS.md` sections 2–5;
 * `DATA-DICTIONARY.md` sections 2–5, and §8 for the analytics projection).
 *
 * Mapping decisions:
 * - `users.username_nisn` and `users.email` are `citext` — case-insensitive text
 *   (`DATA-DICTIONARY.md` §2), built into Neon; uniqueness is case-insensitive.
 * - Foreign keys are written with `foreignKey(...)` so every name and delete rule is visible;
 *   actions chain as `.onDelete(...)` (the config object's `onDelete` key is not applied by
 *   Drizzle).
 * - `class_enrollments_live_unique`, `class_codes_one_live_per_class`,
 *   `accounts_one_credential_per_user` and `academic_years_one_active` are partial unique
 *   indexes (`DATABASE-CONSTRAINTS.md` section 4).
 * - `login_attempts.id` is `bigserial` (`DATABASE-DESIGN.md` section 8: append-only streams
 *   use bigserial, never a client-supplied key).
 *
 * Drizzle constraint: `uniqueIndex().on(column)` accepts only the extra-config column proxy, so
 * every unique index lives inside the table's third-argument callback; nothing may reference a
 * table column at module top level.
 *
 * Tables owned by later milestones are deliberately absent: `simulations` and every
 * assessment/AI table arrive with their owning milestone. `module_simulation_links` is created
 * here without its `simulations` foreign key for that reason; the constraint of
 * `DATABASE-CONSTRAINTS.md` section 3 arrives with `simulations` in M03 chapter C03-05 (F-138).
 * Migrations are generated from this file by `npm run db:generate`.
 *
 * M02 also creates the analytics projection the student reading view writes: `student_progress`
 * and `learning_events` (`DATA-DICTIONARY.md` §8, `DATABASE-CONSTRAINTS.md` §§2–5). They are
 * written by `modules/analytics`, whose operation `OP-ANALYTICS-01` owns them.
 */

import { desc, sql } from 'drizzle-orm';
import {
  bigserial,
  boolean,
  check,
  customType,
  date,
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
  vector,
} from 'drizzle-orm/pg-core';
import { cognitiveLevel } from './cognitive-level';

/** `citext` — case-insensitive text (`DATA-DICTIONARY.md` §2). Neon bundles the extension. */
const citextColumn = customType<{ data: string; driverData: string }>({
  dataType() {
    return 'citext';
  },
  toDriver(value: string) {
    return value;
  },
  fromDriver(value: string) {
    return value;
  },
});

// --- Enumerations (DATABASE-CONSTRAINTS.md section 2) -----------------------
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

export const userRole = pgEnum('user_role', ['admin', 'teacher', 'student']);
export const userStatus = pgEnum('user_status', ['active', 'inactive', 'reset_required']);

// --- users (DATA-DICTIONARY.md section 2) -----------------------------------

export const users = pgTable(
  'users',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    name: text('name').notNull(),
    username_nisn: citextColumn('username_nisn'),
    email: citextColumn('email'),
    role: userRole('role').notNull(),
    status: userStatus('status').notNull().default('active'),
    must_change_credential: boolean('must_change_credential').notNull().default(false),
    last_login_at: timestamp('last_login_at', { withTimezone: true }),
    created_at: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updated_at: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('users_username_nisn_key').on(table.username_nisn),
    uniqueIndex('users_email_key').on(table.email),
    check(
      'users_identifier_matches_role',
      sql`((${table.role} = 'student') = (${table.username_nisn} IS NOT NULL)) AND ((${table.role} <> 'student') = (${table.email} IS NOT NULL))`,
    ),
    check('users_username_shape', sql`${table.username_nisn} ~ '^[A-Za-z0-9]{6,20}$'`),
    // `DATABASE-CONSTRAINTS.md` section 2 reads "status = 'reset_required' implies
    // must_change_credential"; SQL has no `IMPLIES` operator, so the implication is the
    // disjunction. Both columns are NOT NULL, which makes the two forms equivalent (F-116).
    check(
      'users_reset_flag_consistency',
      sql`(${table.status} <> 'reset_required') OR ${table.must_change_credential}`,
    ),
  ],
);

// --- accounts (DATA-DICTIONARY.md section 2) --------------------------------

export const accounts = pgTable(
  'accounts',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    user_id: uuid('user_id').notNull(),
    provider_id: text('provider_id').notNull().default('credential'),
    account_id: text('account_id').notNull(),
    password_hash: text('password_hash'),
    password_updated_at: timestamp('password_updated_at', { withTimezone: true }),
    created_at: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updated_at: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('accounts_provider_account_key').on(table.provider_id, table.account_id),
    uniqueIndex('accounts_one_credential_per_user')
      .on(table.user_id)
      .where(sql`${table.provider_id} = 'credential'`),
    check('accounts_credential_has_hash', sql`(${table.provider_id} <> 'credential') OR (${table.password_hash} IS NOT NULL)`),
    foreignKey({
      columns: [table.user_id],
      foreignColumns: [users.id],
      name: 'accounts_user_id_fkey',
    }).onDelete('cascade'),
  ],
);

// --- sessions (DATA-DICTIONARY.md section 2) --------------------------------

export const sessions = pgTable(
  'sessions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    user_id: uuid('user_id').notNull(),
    token_hash: text('token_hash').notNull(),
    expires_at: timestamp('expires_at', { withTimezone: true }).notNull(),
    revoked_at: timestamp('revoked_at', { withTimezone: true }),
    ip_hash: text('ip_hash'),
    user_agent: text('user_agent'),
    created_at: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updated_at: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('sessions_token_hash_key').on(table.token_hash),
    check('sessions_positive_lifetime', sql`${table.expires_at} > ${table.created_at}`),
    foreignKey({
      columns: [table.user_id],
      foreignColumns: [users.id],
      name: 'sessions_user_id_fkey',
    }).onDelete('cascade'),
  ],
);

// --- verifications (DATA-DICTIONARY.md section 2) ----------------------------

export const verifications = pgTable(
  'verifications',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    // `DATA-DICTIONARY.md` section 2 gives this column `citext`: it holds the identifier the reset
    // was issued for, and the confirmation lookup must match the case-insensitive email or NISN the
    // user typed. C01-01 wrote `text`; C01-03 corrects it (F-120).
    identifier: citextColumn('identifier').notNull(),
    token_hash: text('token_hash').notNull(),
    purpose: text('purpose').notNull().default('credential_reset'),
    expires_at: timestamp('expires_at', { withTimezone: true }).notNull(),
    used_at: timestamp('used_at', { withTimezone: true }),
    created_at: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updated_at: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check('verifications_bounded_purpose', sql`${table.purpose} IN ('credential_reset')`),
    check('verifications_positive_lifetime', sql`${table.expires_at} > ${table.created_at}`),
  ],
);

// --- login_attempts (DATA-DICTIONARY.md section 2) --------------------------

export const loginAttempts = pgTable(
  'login_attempts',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    identifier_hash: text('identifier_hash').notNull(),
    succeeded: boolean('succeeded').notNull(),
    attempted_at: timestamp('attempted_at', { withTimezone: true }).notNull().defaultNow(),
    ip_hash: text('ip_hash'),
  },
  (table) => [
    // T01-012 throttle window key. `DATA-DICTIONARY.md` section 2 states that `attempted_at` is
    // "the window for the throttle rule", so the rule is keyed by `(identifier_hash, window of
    // attempted_at)` and this index is what serves it: the failure count, its oldest row and the
    // last success of one identifier in one window are three range reads on this key.
    //
    // The rows stay append-only (`DATABASE-DESIGN.md` section 8) and A-05 requires the rows of a
    // window to be retained, so the key is a counting key and not a UNIQUE constraint: five
    // failures inside one window are five rows that share that key by definition.
    index('login_attempts_identifier_attempted_at_idx').on(
      table.identifier_hash,
      table.attempted_at,
    ),
  ],
);

// --- academic_years (DATA-DICTIONARY.md section 3) ---------------------------

export const academicYears = pgTable(
  'academic_years',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    name: text('name').notNull(),
    starts_on: date('starts_on', { mode: 'date' }).notNull(),
    ends_on: date('ends_on', { mode: 'date' }).notNull(),
    is_active: boolean('is_active').notNull().default(false),
    created_at: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updated_at: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('academic_years_name_key').on(table.name),
    uniqueIndex('academic_years_one_active')
      .on(table.is_active)
      .where(sql`${table.is_active}`),
    check('academic_years_window', sql`${table.ends_on} > ${table.starts_on}`),
  ],
);

// --- subjects (DATA-DICTIONARY.md section 3) --------------------------------

export const subjects = pgTable(
  'subjects',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    code: text('code').notNull(),
    name: text('name').notNull(),
    phase: text('phase').notNull().default('E'),
    is_active: boolean('is_active').notNull().default(true),
    created_at: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updated_at: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('subjects_code_key').on(table.code),
  ],
);

// --- classes (DATA-DICTIONARY.md section 4) ---------------------------------

export const classes = pgTable(
  'classes',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    name: text('name').notNull(),
    subject_id: uuid('subject_id').notNull(),
    academic_year_id: uuid('academic_year_id').notNull(),
    teacher_id: uuid('teacher_id').notNull(),
    archived_at: timestamp('archived_at', { withTimezone: true }),
    created_at: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updated_at: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('classes_year_teacher_name_key').on(
      table.academic_year_id,
      table.teacher_id,
      table.name,
    ),
    foreignKey({
      columns: [table.subject_id],
      foreignColumns: [subjects.id],
      name: 'classes_subject_id_fkey',
    }).onDelete('restrict'),
    foreignKey({
      columns: [table.academic_year_id],
      foreignColumns: [academicYears.id],
      name: 'classes_academic_year_id_fkey',
    }).onDelete('restrict'),
    foreignKey({
      columns: [table.teacher_id],
      foreignColumns: [users.id],
      name: 'classes_teacher_id_fkey',
    }).onDelete('restrict'),
  ],
);

// --- class_codes (DATA-DICTIONARY.md section 4) ------------------------------

export const classCodes = pgTable(
  'class_codes',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    class_id: uuid('class_id').notNull(),
    code: text('code').notNull(),
    expires_at: timestamp('expires_at', { withTimezone: true }).notNull(),
    created_by: uuid('created_by').notNull(),
    revoked_at: timestamp('revoked_at', { withTimezone: true }),
    created_at: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updated_at: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('class_codes_code_key').on(table.code),
    uniqueIndex('class_codes_one_live_per_class')
      .on(table.class_id)
      .where(sql`${table.revoked_at} IS NULL`),
    check('class_codes_code_shape', sql`${table.code} ~ '^[A-Z0-9]{6}$'`),
    check('class_codes_positive_lifetime', sql`${table.expires_at} > ${table.created_at}`),
    foreignKey({
      columns: [table.class_id],
      foreignColumns: [classes.id],
      name: 'class_codes_class_id_fkey',
    }).onDelete('cascade'),
    foreignKey({
      columns: [table.created_by],
      foreignColumns: [users.id],
      name: 'class_codes_created_by_fkey',
    }).onDelete('restrict'),
  ],
);

// --- class_enrollments (DATA-DICTIONARY.md section 4) -----------------------

export const classEnrollments = pgTable(
  'class_enrollments',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    class_id: uuid('class_id').notNull(),
    student_id: uuid('student_id').notNull(),
    enrolled_at: timestamp('enrolled_at', { withTimezone: true }).notNull().defaultNow(),
    removed_at: timestamp('removed_at', { withTimezone: true }),
    created_at: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updated_at: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('class_enrollments_live_unique').on(
      table.class_id,
      table.student_id,
    ).where(sql`${table.removed_at} IS NULL`),
    check('class_enrollments_ordered_timeline', sql`${table.removed_at} IS NULL OR ${table.removed_at} >= ${table.enrolled_at}`),
    foreignKey({
      columns: [table.class_id],
      foreignColumns: [classes.id],
      name: 'class_enrollments_class_id_fkey',
    }).onDelete('restrict'),
    foreignKey({
      columns: [table.student_id],
      foreignColumns: [users.id],
      name: 'class_enrollments_student_id_fkey',
    }).onDelete('restrict'),
  ],
);

// --- M02 enums (DATABASE-CONSTRAINTS.md section 2) --------------------------

/** `validation_status` — one-way, `provisional` to `validated`. */
export const validationStatus = pgEnum('validation_status', ['provisional', 'validated']);

/** `module_status` — `draft` to `published` to `archived`; republication returns to `published`. */
export const moduleStatus = pgEnum('module_status', ['draft', 'published', 'archived']);

/** `section_content_type` — drives rendering, free among values while drafting. */
export const sectionContentType = pgEnum('section_content_type', [
  'text',
  'formula',
  'example',
  'procedure',
  'diagram',
]);

/** `cognitive_level` — diagnostic weight for analytics, never a gate. */
export { cognitiveLevel };

// --- cp_mappings (DATA-DICTIONARY.md section 3) -----------------------------

export const cpMappings = pgTable(
  'cp_mappings',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    subject_id: uuid('subject_id').notNull(),
    cp_code: text('cp_code').notNull(),
    element: text('element').notNull(),
    statement: text('statement').notNull(),
    validation_status: validationStatus('validation_status').notNull().default('provisional'),
  },
  (table) => [
    uniqueIndex('cp_mappings_subject_code_key').on(table.subject_id, table.cp_code),
    index('cp_mappings_subject_idx').on(table.subject_id, table.validation_status),
    foreignKey({
      columns: [table.subject_id],
      foreignColumns: [subjects.id],
      name: 'cp_mappings_subject_id_fkey',
    }).onDelete('restrict'),
  ],
);

// --- learning_modules (DATA-DICTIONARY.md section 5) ------------------------

export const learningModules = pgTable(
  'learning_modules',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    subject_id: uuid('subject_id').notNull(),
    cp_mapping_id: uuid('cp_mapping_id'),
    title: text('title').notNull(),
    summary: text('summary'),
    order_index: integer('order_index').notNull(),
    status: moduleStatus('status').notNull().default('draft'),
    published_at: timestamp('published_at', { withTimezone: true }),
    author_id: uuid('author_id').notNull(),
  },
  (table) => [
    uniqueIndex('learning_modules_subject_order_key').on(table.subject_id, table.order_index),
    /*
     * `INDEXING-STRATEGY.md` section 4 also lists `learning_modules_subject_order_idx` on
     * `(subject_id, order_index)` — the column list of the unique key above. One btree index
     * answers both queries, so the duplicate is not created (F-139).
     */
    index('learning_modules_status_idx').on(table.status, desc(table.published_at)),
    check('learning_modules_positive_order', sql`${table.order_index} > 0`),
    check(
      'learning_modules_published_carries_date',
      sql`${table.status} <> 'published' OR ${table.published_at} IS NOT NULL`,
    ),
    foreignKey({
      columns: [table.subject_id],
      foreignColumns: [subjects.id],
      name: 'learning_modules_subject_id_fkey',
    }).onDelete('restrict'),
    foreignKey({
      columns: [table.cp_mapping_id],
      foreignColumns: [cpMappings.id],
      name: 'learning_modules_cp_mapping_id_fkey',
    }).onDelete('set null'),
    foreignKey({
      columns: [table.author_id],
      foreignColumns: [users.id],
      name: 'learning_modules_author_id_fkey',
    }).onDelete('restrict'),
  ],
);

// --- module_objectives (DATA-DICTIONARY.md section 5) -----------------------

export const moduleObjectives = pgTable(
  'module_objectives',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    module_id: uuid('module_id').notNull(),
    code: text('code').notNull(),
    statement: text('statement').notNull(),
    cognitive_level: cognitiveLevel('cognitive_level').notNull(),
    order_index: integer('order_index').notNull(),
  },
  (table) => [
    uniqueIndex('module_objectives_code_key').on(table.module_id, table.code),
    index('module_objectives_module_idx').on(table.module_id, table.order_index),
    check('module_objectives_positive_order', sql`${table.order_index} > 0`),
    foreignKey({
      columns: [table.module_id],
      foreignColumns: [learningModules.id],
      name: 'module_objectives_module_id_fkey',
    }).onDelete('cascade'),
  ],
);

// --- module_sections (DATA-DICTIONARY.md section 5) -------------------------

export const moduleSections = pgTable(
  'module_sections',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    module_id: uuid('module_id').notNull(),
    order_index: integer('order_index').notNull(),
    heading: text('heading').notNull(),
    content_markdown: text('content_markdown').notNull(),
    content_type: sectionContentType('content_type').notNull().default('text'),
  },
  (table) => [
    uniqueIndex('module_sections_order_key').on(table.module_id, table.order_index),
    /*
     * `module_sections_module_idx` of `INDEXING-STRATEGY.md` section 5 has the column list of the
     * unique key above; the unique index already serves section render (F-139).
     */
    check('module_sections_positive_order', sql`${table.order_index} > 0`),
    check('module_sections_non_empty_body', sql`length(${table.content_markdown}) > 0`),
    foreignKey({
      columns: [table.module_id],
      foreignColumns: [learningModules.id],
      name: 'module_sections_module_id_fkey',
    }).onDelete('cascade'),
  ],
);

// --- module_simulation_links (DATA-DICTIONARY.md section 5) -----------------

export const moduleSimulationLinks = pgTable(
  'module_simulation_links',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    module_id: uuid('module_id').notNull(),
    simulation_id: uuid('simulation_id').notNull(),
    objective_id: uuid('objective_id'),
    order_index: integer('order_index').notNull(),
  },
  (table) => [
    uniqueIndex('module_simulation_links_key').on(table.module_id, table.simulation_id),
    index('module_simulation_links_module_idx').on(table.module_id, table.order_index),
    foreignKey({
      columns: [table.module_id],
      foreignColumns: [learningModules.id],
      name: 'module_simulation_links_module_id_fkey',
    }).onDelete('cascade'),
    /*
     * `DATABASE-CONSTRAINTS.md` section 3 asks for `simulation_id` with a `restrict` foreign key
     * to `simulations`. That catalog belongs to the `simulation` module and arrives with M03
     * chapter C03-05, so its migration adds `module_simulation_links_simulation_id_fkey` (F-138).
     * M02 writes no row of this table, so the window holds no reachable orphan.
     */
    foreignKey({
      columns: [table.objective_id],
      foreignColumns: [moduleObjectives.id],
      name: 'module_simulation_links_objective_id_fkey',
    }).onDelete('set null'),
  ],
);

// --- student_progress (DATA-DICTIONARY.md section 8) ------------------------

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

// --- learning_events (DATA-DICTIONARY.md section 8) -------------------------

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

// --- material_chunks (DATA-DICTIONARY.md §7; ADR-0006) -----------------------

/*
 * The retrieval corpus written at publication and emptied on archive (ADR-0006). M02 creates the
 * table because `publishModule`/`archiveModule` own its transaction; M04 owns retrieval and the
 * embedding model. `embedding` is nullable in M02 because `BLK-003` has not selected a provider
 * yet (F-161) — the column is `vector(1536)` and M04 fills it during re-publication.
 */
export const materialChunks = pgTable(
  'material_chunks',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    module_id: uuid('module_id').notNull(),
    section_id: uuid('section_id').notNull(),
    chunk_index: integer('chunk_index').notNull(),
    heading_path: text('heading_path').notNull(),
    topic_tag: text('topic_tag').notNull(),
    content: text('content').notNull(),
    token_count: integer('token_count').notNull(),
    embedding: vector('embedding', { dimensions: 1536 }),
  },
  (table) => [
    uniqueIndex('material_chunks_section_index_key').on(
      table.section_id,
      table.chunk_index,
    ),
    index('material_chunks_module_idx').on(table.module_id),
    index('material_chunks_embedding_idx')
      .using('hnsw', sql`${table.embedding} vector_cosine_ops`)
      .with({ m: 16, ef_construction: 64 }),
    check(
      'material_chunks_positive_index_and_size',
      sql`${table.chunk_index} >= 0 AND ${table.token_count} > 0`,
    ),
    foreignKey({
      columns: [table.module_id],
      foreignColumns: [learningModules.id],
      name: 'material_chunks_module_id_fkey',
    }).onDelete('cascade'),
    foreignKey({
      columns: [table.section_id],
      foreignColumns: [moduleSections.id],
      name: 'material_chunks_section_id_fkey',
    }).onDelete('cascade'),
  ],
);
// --- simulations (DATA-DICTIONARY.md section 5) ------------------------------

export const simulations = pgTable(
  'simulations',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    key: text('key').notNull(),
    name: text('name').notNull(),
    engine_version: text('engine_version').notNull(),
    description: text('description'),
    topic_tag: text('topic_tag').notNull(),
    is_enabled: boolean('is_enabled').notNull().default(true),
  },
  (table) => [
    uniqueIndex('simulations_key_key').on(table.key),
    check(
      'simulations_enabled_not_false',
      sql`${table.is_enabled} != false`,
    ),
  ],
);

// --- simulation_attempts (DATA-DICTIONARY.md section 8) --------------------

export const simulationAttempts = pgTable(
  'simulation_attempts',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    student_id: uuid('student_id').notNull(),
    simulation_id: uuid('simulation_id').notNull(),
    module_id: uuid('module_id'),
    engine_version: text('engine_version').notNull(),
    params: jsonb('params').notNull(),
    result: jsonb('result').notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.student_id],
      foreignColumns: [users.id],
      name: 'simulation_attempts_student_id_fkey',
    }).onDelete('cascade'),
    foreignKey({
      columns: [table.simulation_id],
      foreignColumns: [simulations.id],
      name: 'simulation_attempts_simulation_id_fkey',
    }).onDelete('cascade'),
    foreignKey({
      columns: [table.module_id],
      foreignColumns: [learningModules.id],
      name: 'simulation_attempts_module_id_fkey',
    }).onDelete('set null'),
  ],
);

// --- ai_prompts (DATA-DICTIONARY.md §7; ADR-0005) ------------------------------

export { aiPrompts } from './ai-prompts';
export type { AiPrompt, NewAiPrompt } from './ai-prompts';

// --- ai_quotas and ai_calls (DATA-DICTIONARY.md §7; C04-05) -------------------

export { aiQuotas, quotaScope } from './ai-quotas';
export type { AiQuota, NewAiQuota } from './ai-quotas';
export { aiCalls, aiFeature, aiOutcome } from './ai-calls';
export type { AiCall, NewAiCall } from './ai-calls';

// --- assessments and attempts (DATA-DICTIONARY.md §6; C05-01) -----------------

export {
  assessments,
  questionIndicators,
  questionOptions,
  questions,
  assessmentStatus,
  assessmentType,
} from './assessment-items';
export type {
  Assessment,
  NewAssessment,
  Question,
  NewQuestion,
  QuestionOption,
  NewQuestionOption,
  QuestionIndicator,
  NewQuestionIndicator,
} from './assessment-items';
export {
  assessmentAttempts,
  assessmentResults,
  retakeApprovals,
  studentAnswers,
  attemptStatus,
} from './assessment-attempts';
export type {
  AssessmentAttempt,
  NewAssessmentAttempt,
  AssessmentResult,
  NewAssessmentResult,
  RetakeApproval,
  NewRetakeApproval,
  StudentAnswer,
  NewStudentAnswer,
} from './assessment-attempts';

// --- ai_evaluations, remedial_sets and remedial_items (DATA-DICTIONARY.md §7; C06-01) ---

export { aiEvaluations, remedialSets, remedialItems, remedialStatus } from './ai-feedback';
export type {
  AiEvaluation,
  NewAiEvaluation,
  RemedialSet,
  NewRemedialSet,
  RemedialItem,
  NewRemedialItem,
} from './ai-feedback';

// --- chat_sessions and chat_messages (DATA-DICTIONARY.md §7; M07 C07-01) -----

export { chatSessions, chatMessages, chatRole } from './ai-tutor';
export type {
  ChatSession,
  NewChatSession,
  ChatMessage,
  NewChatMessage,
} from './ai-tutor';
