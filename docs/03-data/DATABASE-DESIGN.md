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
| 6 | Denormalise only with a recorded reason | Three denormalised values exist and each is listed with its justification (§14) |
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