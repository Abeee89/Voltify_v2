# Database Design

Stage: 3 — Data Design
Database: Neon PostgreSQL with `pgvector`.
Mapping: Drizzle ORM schema in `platform/db/schema/`, migrations in `platform/db/migrations/`.
Scope: logical and physical design only. No migration is generated here and no database is
modified; the first migration is written in the implementation milestone that owns the schema.

## 1. Design Principles

| # | Principle | Consequence in the schema |
| :--- | :--- | :--- |
| 1 | The answer key is data, never a response field | Correctness lives only in `question_options.is_correct`; every student-facing projection omits it, and review is gated by attempt and assessment state (ADR-0008, SDD §9) |
| 2 | Answers are recorded separately from their evaluation | `student_answers` stores the raw choice; `is_correct` is written at scoring time as a derived, recomputable value; `assessment_results` holds the aggregate |
| 3 | Pedagogical history is immutable | No application path hard-deletes an assessment, an attempt, a result or an evaluation; removal is archival or status change |
| 4 | Ownership is explicit data | A class names its teacher, an attempt names its class, and every read joins an ownership predicate; the guard is code, the ownership is data |
| 5 | Reference data is data, not code | Simulations, badges, prompt versions, CP rows and academic years are rows, so a curriculum document arriving late is an update, not a deployment (`BLK-001`) |
| 6 | Denormalise only with a recorded reason | Four denormalised values exist and each is listed with its justification (§13) |
| 7 | Identifiers are opaque and time is absolute | UUID primary keys for domain rows, `bigserial` for append-only logs, `timestamptz` everywhere, server clock is authoritative |

## 2. Entity Catalog — Required Entities

The prompt's entity list maps to these tables. Ownership names the module that writes the table
(`MODULE-MAP.md` §1); table ownership for tables added at this stage is recorded in §3 and is
consistent with `SYSTEM-ARCHITECTURE.md` §5, which defers table names to this stage.

| Required entity | Table | Owner module | Key relationship |
| :--- | :--- | :--- | :--- |
| Users | `users` | `identity` | Root of every ownership chain |
| Sessions | `sessions` | `identity` | Many per user, revocable |
| Classes | `classes` | `classes` | One teacher, one subject, one academic year |
| Class Codes | `class_codes` | `classes` | Many per class over time, one active |
| Class Members | `class_enrollments` | `classes` | Join rows between class and student |
| Subjects | `subjects` | `admin` | One per curriculum subject, here `Dasar-Dasar Teknik Ketenagalistrikan` |
| Learning Modules | `learning_modules` | `learning` | Ordered within a subject, published or draft |
| Learning Materials | `module_sections` | `learning` | Ordered sections of one module |
| Learning Objectives | `module_objectives` | `learning` | Ordered objectives of one module |
| Simulations | `simulations` | `simulation` | Catalog keyed by engine name |
| Simulation Attempts | `simulation_attempts` | `simulation` | Student interaction snapshot, optional module link |
| Assessments | `assessments` | `assessment` | Belongs to a class, optionally to a module |
| Questions | `questions` | `assessment` | Ordered within an assessment |
| Question Options | `question_options` | `assessment` | Four per question, exactly one correct |
| Question Indicators | `question_indicators` | `assessment` | Diagnostic indicators measured by a question |
| Assessment Attempts | `assessment_attempts` | `assessment` | One student, one assessment, one attempt number |
| Student Answers | `student_answers` | `assessment` | One choice per question per attempt |
| Assessment Results | `assessment_results` | `assessment` | One per attempt, derived |
| AI Feedback | `ai_evaluations` | `ai-feedback` | One per attempt, revised in place with a revision counter |
| AI Conversations | `chat_sessions` | `ai-tutor` | Many per student, optional module context |
| AI Messages | `chat_messages` | `ai-tutor` | Ordered within a conversation |
| Learning Progress | `student_progress` | `analytics` | One per student per module |
| Notifications | `notifications` | `notifications` | Addressed to a user, deduplicated by key |
| Audit Logs | `audit_logs` | `admin` | Append-only record of administrative and export actions |

## 3. Supporting Tables

Each exists because a required entity or an approved requirement cannot be satisfied without it.

| Table | Why it exists | Requirement |
| :--- | :--- | :--- |
| `accounts` | Credential and provider records in the authentication library's model: one credential row per user holding the password or PIN hash | `FR-AUTH-001`, `FR-AUTH-006` |
| `verifications` | Short-lived credential reset tokens | `FR-AUTH-006` |
| `login_attempts` | Persisted throttle counters; serverless instances do not share memory | `FR-AUTH-007` |
| `academic_years` | Classes are year-scoped; archival is a year transition | `FR-CLASS-001` |
| `cp_mappings` | `Capaian Pembelajaran` rows with an explicit validation status, so provisional curriculum data is visible as data | `FR-LEARN-002`, `BLK-001` |
| `module_simulation_links` | Traceability from a simulation to the objective it demonstrates | `FR-SIM-008` |
| `retake_approvals` | A retake is granted by a teacher, single-use | `FR-ASSESS-009` |
| `ai_prompts` | Versioned prompt templates referenced by every generated response | `FR-AI-012` |
| `ai_calls` | Per-call token, latency and outcome record | `NFR-OBS-001`, `FR-ADMIN-004` |
| `ai_quotas` | Per-student and per-class usage windows | `FR-AI-013` |
| `remedial_sets`, `remedial_items` | Teacher-approved remedial set derived from an evaluation | `FR-AI-010` |
| `material_chunks` | Retrieval corpus with vectors, one row per published section chunk | `FR-AI-003` |
| `learning_events` | Activity stream behind progress and engagement views | `FR-ANALYTICS-003` |
| `notes` | One note per student per module | `FR-EXTRA-001` |
| `flashcards`, `flashcard_reviews` | Spaced repetition with review history | `FR-EXTRA-002` |
| `badges`, `student_badges` | Award catalog and awards | `FR-EXTRA-003` |

## 4. Relationship Model

| Relationship | Cardinality | Delete rule |
| :--- | :--- | :--- |
| `users` → `sessions`, `accounts` | 1 : 0..n | Cascade (deleting an account revokes its sessions) |
| `academic_years` → `classes` | 1 : 0..n | Restrict (a year with classes is archived, not deleted) |
| `subjects` → `classes`, `cp_mappings`, `learning_modules` | 1 : 0..n | Restrict |
| `users` (teacher) → `classes` | 1 : 0..n | Restrict (a teacher with classes is deactivated, not deleted) |
| `classes` → `class_codes`, `class_enrollments` | 1 : 0..n | Cascade for codes; restrict for enrollments that carry history |
| `classes` → `assessments` | 1 : 0..n | Restrict |
| `learning_modules` → `module_objectives`, `module_sections`, `module_simulation_links` | 1 : 0..n | Cascade (composition) |
| `simulations` → `module_simulation_links`, `simulation_attempts` | 1 : 0..n | Restrict (catalog rows are disabled, not deleted) |
| `assessments` → `questions` | 1 : 1..n | Cascade only while the assessment is a draft; archives block deletion |
| `questions` → `question_options`, `question_indicators` | 1 : 1..n | Cascade (composition) |
| `assessments` → `assessment_attempts` | 1 : 0..n | Restrict |
| `assessment_attempts` → `student_answers` | 1 : 0..n | Cascade (answers are parts of one attempt) |
| `assessment_attempts` → `assessment_results` | 1 : 1 | Cascade |
| `assessment_attempts` → `ai_evaluations` | 1 : 0..1 | Cascade (an evaluation without its attempt has no meaning) |
| `ai_evaluations` → `remedial_sets` → `remedial_items` | 1 : 0..n : 0..n | Cascade |
| `users` (student) → `chat_sessions` → `chat_messages` | 1 : 0..n : 0..n | Cascade |
| `learning_modules` → `material_chunks` | 1 : 0..n | Cascade (chunks are derived content) |
| `users` → `notifications` | 1 : 0..n | Cascade |

No path in the application issues a hard `DELETE` against `classes`, `assessments`,
`assessment_attempts`, `assessment_results`, `ai_evaluations` or `users`. The cascade rules exist
to keep referential integrity true for drafts, derived rows and session data; the archival
mechanisms are in `DATA-LIFECYCLE.md`.

## 5. Answer-Key Protection

Three layers, each of which would have to fail before a key leaks.

| Layer | Mechanism |
| :--- | :--- |
| Storage | The key is one boolean on `question_options`, reachable only through the option rows of a question |
| Projection | The question loader for an open attempt selects `id, label, text_markdown` and never `is_correct` or `distractor_diagnosis`; the teacher review path selects them, and only after ownership and state checks |
| State gate | Review is available only when the attempt is submitted or the assessment is closed; the guard is evaluated on the server for each request, not at page render time only |

`student_answers` therefore stores `selected_option_id` and the derived `is_correct`, never the
option text of a correct answer, and never a copy of `distractor_diagnosis`.

## 6. Cross-Class Isolation

| Control | Where | What it prevents |
| :--- | :--- | :--- |
| `classes.teacher_id` | Data | A teacher identity is bound to each class; teacher ownership is a column, not a session claim |
| `assessment_attempts.class_id` | Data (immutable snapshot) | An attempt can always be traced to the class that authorised it, even if the student leaves the class later |
| Enrollment predicate | Query | A student reads a module, assessment or result only through a class they are enrolled in |
| Class-scoped uniqueness | Constraint | A student cannot hold two live enrollments in one class, so scoping is unambiguous |
| Uniform `FORBIDDEN` | Service | A guessed identifier cannot distinguish "not yours" from "does not exist" |

## 7. Enumerations

Closed sets are native PostgreSQL enums; open sets (topics, indicator codes) are text with a
foreign or check constraint, because a curriculum change must not require a type migration.

| Enum | Values | Used by |
| :--- | :--- | :--- |
| `user_role` | `admin`, `teacher`, `student` | `users.role` |
| `user_status` | `active`, `inactive`, `reset_required` | `users.status` |
| `validation_status` | `provisional`, `validated` | `cp_mappings.validation_status` |
| `module_status` | `draft`, `published`, `archived` | `learning_modules.status` |
| `section_content_type` | `text`, `formula`, `example`, `procedure`, `diagram` | `module_sections.content_type` |
| `cognitive_level` | `c1`, `c2`, `c3`, `c4` | `module_objectives`, `questions` |
| `assessment_type` | `pretest`, `quiz`, `posttest` | `assessments.type` |
| `assessment_status` | `draft`, `published`, `closed`, `archived` | `assessments.status` |
| `attempt_status` | `in_progress`, `submitted`, `expired`, `voided` | `assessment_attempts.status` |
| `event_type` | `module_open`, `section_view`, `module_complete`, `simulation_interaction`, `tutor_question`, `assessment_start`, `assessment_submit`, `flashcard_review` | `learning_events.event_type` |
| `progress_status` | `not_started`, `in_progress`, `completed` | `student_progress.status` |
| `ai_feature` | `feedback`, `tutor`, `embedding`, `remedial` | `ai_calls.feature` |
| `ai_outcome` | `success`, `invalid_output`, `provider_error`, `quota_blocked`, `fallback` | `ai_calls.outcome` |
| `remedial_status` | `proposed`, `approved`, `rejected`, `completed` | `remedial_sets.status` |
| `chat_role` | `user`, `assistant` | `chat_messages.role` |
| `notification_kind` | `ai_feedback_ready`, `assessment_published`, `class_code_expiring` | `notifications.kind` |
| `flashcard_result` | `known`, `unknown` | `flashcard_reviews.result` |
| `quota_scope` | `student`, `class` | `ai_quotas.scope` |

Adding a value to an enum is `ALTER TYPE ... ADD VALUE` and is a forward-only migration. Removing
or renaming a value requires a new type, a column rewrite and an ADR.

## 8. Identifiers, Time and Currency of Facts

- Domain rows use `uuid` primary keys generated by `gen_random_uuid()`; a client never chooses an
  identifier.
- Append-only streams (`learning_events`, `ai_calls`, `audit_logs`, `chat_messages`,
  `notifications`, `login_attempts`) use `bigserial`, because they are ordered by time and never
  referenced by a client-supplied key.
- All timestamps are `timestamptz`; scheduled windows (`assessments.opens_at`, `.closes_at`,
  `class_codes.expires_at`, `assessment_attempts.expires_at`) are compared to `now()` on the
  server, never to a browser clock.
- `academic_years.is_active` is unique when true, so exactly one year is current at a time.

## 9. Vector Storage

`material_chunks` holds `content`, `heading_path`, `topic_tag`, `token_count` and
`embedding vector(1536)`. The dimension is a configuration value frozen into the migration: the
embedding model chosen when `BLK-003` closes determines it, and changing the model later requires
a new column, a re-embed and a migration, not an in-place overwrite.

Index: `hnsw (embedding vector_cosine_ops)` with `m = 16`, `ef_construction = 64`. Retrieval
filters by `topic_tag` and `module_id` before ordering by cosine distance, returning at most five
rows; the query plan is verified with `EXPLAIN` at implementation.

Publication is the only write path: a draft module has no chunks, publishing deletes any existing
chunks for the module and inserts the new set inside one transaction, and archiving deletes them.

## 10. Transactional Requirements

| Operation | Transaction boundary | Isolation and locking |
| :--- | :--- | :--- |
| Join by code | Verify code validity, insert enrollment, write the first `learning_events` row | `READ COMMITTED`; the partial unique index on enrollment is the concurrency guard |
| Publish a module | Update status, replace `material_chunks`, insert `learning_events` for authoring | `READ COMMITTED`; chunk replacement is delete-then-insert in the same transaction |
| Publish an assessment | Update status, insert one notification per enrolled student | `READ COMMITTED`; unique `notifications.dedupe_key` makes a retry harmless |
| Start an attempt | Insert attempt with computed `expires_at` | `READ COMMITTED`; the partial unique index allows one `in_progress` attempt per student per assessment |
| Submit an attempt | Lock the attempt row, insert answers, compute result, update status, insert notification for the teacher | `SELECT ... FOR UPDATE` on the attempt; result insert is `ON CONFLICT DO NOTHING` behind the unique attempt constraint |
| Store an evaluation | Insert or revise `ai_evaluations`, insert the student notification, increment `ai_quotas` | `READ COMMITTED`; the unique attempt reference makes a duplicate delivery a revision, not a second row |
| Approve a remedial set | Update status and approver, insert notification | `READ COMMITTED` |
| Reset a credential | Update `accounts` hash, set `users.must_change_credential`, delete the user's other sessions | `READ COMMITTED`; session deletion is by `user_id`, so a reset logs out every device |

No operation spans two databases, and no operation holds a transaction open across a network call
to the LLM provider: scoring commits first, feedback generation is a separate transaction.

## 11. Concurrency Guards Expressed as Constraints

| Guard | Constraint |
| :--- | :--- |
| One live enrollment per student per class | Partial unique index on `(class_id, student_id) WHERE removed_at IS NULL` |
| One in-progress attempt per student per assessment | Partial unique index on `(assessment_id, student_id) WHERE status = 'in_progress'` |
| One answer per question per attempt | Unique `(attempt_id, question_id)` |
| One result per attempt | Unique `attempt_id` on `assessment_results` |
| One evaluation row per attempt | Unique `attempt_id` on `ai_evaluations` |
| One active code per class | Partial unique index on `(class_id) WHERE revoked_at IS NULL`; expiration is evaluated on read, so an expired code never occupies the slot |
| One notification per event per recipient | Unique `dedupe_key` |
| One credential per user | Partial unique index on `(user_id) WHERE provider_id = 'credential'` |

## 12. Migration Strategy

1. The schema is authored in Drizzle and migrations are generated with `drizzle-kit generate`;
   generated SQL is reviewed before commit, because a generated statement can still lock a table.
2. Migrations are forward-only and ordered; no migration is edited after it reaches the main
   branch. A correction is a new migration.
3. Each environment has its own Neon branch: `main` for production, a per-change branch for
   review, and a disposable branch for integration tests.
4. Migrations run before deployment against the direct connection string, never the pooled one,
   and never inside a request.
5. A destructive change (dropping a column or table, narrowing a type, changing vector
   dimension) requires an ADR and a two-step rollout: add and backfill, then remove.
6. Enum growth is additive; renames create a new type and migrate values in one transaction.
7. Seed data is applied after migrations in development and staging only; production receives
   reference data through reviewed seed scripts, never through migration files.

## 13. Normalization Validation

The model is in third normal form: every non-key attribute depends on the whole key and on
nothing but the key. Enrollment facts live only in `class_enrollments`, answer choices only in
`student_answers`, and scoring only in `assessment_results`, so a correction to one row cannot
leave a second copy disagreeing.

The four deliberate exceptions are recorded with their reasons:

| Denormalised value | Source of truth | Reason | Repair path |
| :--- | :--- | :--- | :--- |
| `assessment_attempts.class_id` | `assessments.class_id` | Class isolation must survive the student leaving or the assessment being moved after the fact | Recompute from the assessment when the attempt is created; never updated |
| `student_answers.is_correct` | `question_options.is_correct` | Scoring must be reproducible at a point in time and readable without a join per answer | Recomputed by an explicit rescore operation with a new `algorithm_version` |
| `assessment_results.*` | `student_answers` | Result pages and analytics must not aggregate on every read | Recomputed on rescore; `algorithm_version` records which rule produced it |
| `student_progress.reading_seconds` | `learning_events` | Progress summaries are read on every dashboard load | Rebuilt from events by an idempotent projection |

## 14. Traceability to Approved Requirements

| Requirement | Schema mechanism |
| :--- | :--- |
| `FR-AUTH-001`, `FR-AUTH-002` | `users` role and identifier constraints |
| `FR-AUTH-003`, `FR-CLASS-001`–`FR-CLASS-007` | `classes`, `class_codes`, `class_enrollments` with partial uniqueness |
| `FR-LEARN-001`–`FR-LEARN-007` | `learning_modules`, `module_objectives`, `module_sections`, `cp_mappings` |
| `FR-SIM-001`–`FR-SIM-010` | `simulations`, `module_simulation_links`, `simulation_attempts`; computation stays in code |
| `FR-ASSESS-001`–`FR-ASSESS-010` | `assessments` through `assessment_results`, `retake_approvals` |
| `FR-AI-001`–`FR-AI-014` | `ai_prompts`, `ai_calls`, `ai_evaluations`, `remedial_sets`, `chat_sessions`, `chat_messages`, `ai_quotas`, `material_chunks` |
| `FR-ANALYTICS-001`–`FR-ANALYTICS-005` | `learning_events`, `student_progress` |
| `FR-EXTRA-001`–`FR-EXTRA-004` | `notes`, `flashcards`, `flashcard_reviews`, `badges`, `student_badges`, `simulation_attempts` |
| `FR-NOTIF-001`–`FR-NOTIF-003` | `notifications` with `dedupe_key` |
| `FR-ADMIN-001`–`FR-ADMIN-004` | `users`, `academic_years`, `cp_mappings`, `ai_calls`, `audit_logs` |
| `NFR-DATA-001` | Results derived from stored answers, `algorithm_version` recorded |
| `NFR-SEC-002` | Ownership columns plus service-layer predicates; no key material outside `accounts` |

## 15. Open Items

| Item | Effect on the schema | Owner |
| :--- | :--- | :--- |
| `BLK-001` official CP and ATP | `cp_mappings` rows and objective codes are provisional until validated; `validation_status` makes this visible | School |
| `BLK-002` school modules for the corpus | `material_chunks` stays limited to platform-authored modules until supplied | School |
| `BLK-003` provider and embedding model | `vector` dimension and `ai_calls.model` values are configuration; changing the embedding model is a migration | Project |

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-05