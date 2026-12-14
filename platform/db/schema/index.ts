/*
 * M01 schema — identity, roles and classes (`docs/03-data/DATABASE-DESIGN.md` sections 2–4, 7;
 * `DATABASE-CONSTRAINTS.md` sections 2–5; `DATA-DICTIONARY.md` sections 2–4).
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
 * Tables owned by later milestones are deliberately absent: `cp_mappings`, `simulations`,
 * `learning_modules` and every assessment/AI table arrive with their owning milestone. The
 * first migration is generated from this file by `npm run db:generate`.
 */

import { sql } from 'drizzle-orm';
import {
  bigserial,
  boolean,
  check,
  customType,
  date,
  foreignKey,
  index,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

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