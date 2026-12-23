# Data Dictionary

Stage: 3 — Data Design
Scope: every table, column, type, nullability and default. Constraints that span tables, keys and
enum definitions are consolidated in `DATABASE-CONSTRAINTS.md`; indexes in `INDEXING-STRATEGY.md`.

## 1. Conventions

| Convention | Rule |
| :--- | :--- |
| Audit columns | Every table carries `created_at timestamptz not null default now()`. Mutable domain tables additionally carry `updated_at timestamptz not null default now()` maintained by the application on update. They are not repeated per table below. |
| Primary keys | `uuid` with `default gen_random_uuid()` unless marked `bigserial` (append-only streams) or composite |
| Foreign keys | `uuid` referencing the parent `id`, with the delete rule stated in `DATABASE-CONSTRAINTS.md` §3 |
| Text | `text` with a check constraint for length where a bound matters; never `varchar(n)` for content |
| Enum | Native PostgreSQL enum; values listed in `DATABASE-CONSTRAINTS.md` §2 |
| Money and scores | `numeric` with an explicit precision; no floating point for anything scored |
| Timestamps | `timestamptz`, never `timestamp` |
| Naming | snake_case, plural tables, singular columns, no prefixes such as `tbl_` |

## 2. Identity

### users

| Column | Type | Null | Default | Note |
| :--- | :--- | :--- | :--- | :--- |
| id | uuid | no | gen_random_uuid() | Primary key |
| name | text | no | — | Display name in Indonesian |
| username_nisn | citext | yes | — | Unique when present; required for students |
| email | citext | yes | — | Unique when present; required for teacher and admin |
| role | user_role | no | — | `admin`, `teacher`, `student` |
| status | user_status | no | 'active' | `inactive` blocks sign-in without deleting history |
| must_change_credential | boolean | no | false | Set by an administrative reset |
| last_login_at | timestamptz | yes | — | Updated on successful sign-in |

### accounts

| Column | Type | Null | Default | Note |
| :--- | :--- | :--- | :--- | :--- |
| id | uuid | no | gen_random_uuid() | Primary key |
| user_id | uuid | no | — | FK to `users`, cascade |
| provider_id | text | no | 'credential' | `credential` for password or PIN, otherwise the provider name |
| account_id | text | no | — | For `credential`, equals the user identifier |
| password_hash | text | yes | — | Argon2id hash; null for external providers |
| password_updated_at | timestamptz | yes | — | Drives "credential older than one year" warning |

### sessions

| Column | Type | Null | Default | Note |
| :--- | :--- | :--- | :--- | :--- |
| id | uuid | no | gen_random_uuid() | Primary key |
| user_id | uuid | no | — | FK to `users`, cascade |
| token_hash | text | no | — | SHA-256 of the cookie token; the token itself is never stored |
| expires_at | timestamptz | no | — | 30 days student, 7 days teacher, 8 hours admin |
| revoked_at | timestamptz | yes | — | Set on logout or credential reset |
| ip_hash | text | yes | — | Truncated hash, for abuse review only |
| user_agent | text | yes | — | Truncated to 255 characters |

### verifications

| Column | Type | Null | Default | Note |
| :--- | :--- | :--- | :--- | :--- |
| id | uuid | no | gen_random_uuid() | Primary key |
| identifier | citext | no | — | Username or email the reset was issued for |
| token_hash | text | no | — | SHA-256 of the single-use token |
| purpose | text | no | 'credential_reset' | Closed set enforced by check |
| expires_at | timestamptz | no | — | Fifteen minutes after issue |
| used_at | timestamptz | yes | — | Set when consumed |

### login_attempts

| Column | Type | Null | Default | Note |
| :--- | :--- | :--- | :--- | :--- |
| id | bigserial | no | — | Primary key |
| identifier_hash | text | no | — | SHA-256 of submitted identifier |
| succeeded | boolean | no | — | Outcome of the attempt |
| attempted_at | timestamptz | no | now() | Window for the throttle rule |
| ip_hash | text | yes | — | Optional correlation |

## 3. Master Data

### academic_years

| Column | Type | Null | Default | Note |
| :--- | :--- | :--- | :--- | :--- |
| id | uuid | no | gen_random_uuid() | Primary key |
| name | text | no | — | `2025/2026` |
| starts_on | date | no | — | |
| ends_on | date | no | — | Must be after `starts_on` |
| is_active | boolean | no | false | At most one true row |

### subjects

| Column | Type | Null | Default | Note |
| :--- | :--- | :--- | :--- | :--- |
| id | uuid | no | gen_random_uuid() | Primary key |
| code | text | no | — | `DDTK` |
| name | text | no | — | `Dasar-Dasar Teknik Ketenagalistrikan` |
| phase | text | no | 'E' | Curriculum phase |
| is_active | boolean | no | true | |

### cp_mappings

| Column | Type | Null | Default | Note |
| :--- | :--- | :--- | :--- | :--- |
| id | uuid | no | gen_random_uuid() | Primary key |
| subject_id | uuid | no | — | FK to `subjects` |
| cp_code | text | no | — | Code from the official document |
| element | text | no | — | Curriculum element |
| statement | text | no | — | CP text; may be provisional pending `BLK-001` |
| validation_status | validation_status | no | 'provisional' | `validated` only after the school confirms |

## 4. Classes

### classes

| Column | Type | Null | Default | Note |
| :--- | :--- | :--- | :--- | :--- |
| id | uuid | no | gen_random_uuid() | Primary key |
| name | text | no | — | `X TITL 1` |
| subject_id | uuid | no | — | FK to `subjects` |
| academic_year_id | uuid | no | — | FK to `academic_years` |
| teacher_id | uuid | no | — | FK to `users`, ownership root |
| archived_at | timestamptz | yes | — | Archived classes are read-only |

### class_codes

| Column | Type | Null | Default | Note |
| :--- | :--- | :--- | :--- | :--- |
| id | uuid | no | gen_random_uuid() | Primary key |
| class_id | uuid | no | — | FK to `classes`, cascade |
| code | text | no | — | Six uppercase alphanumeric characters, globally unique, stored with a check |
| expires_at | timestamptz | no | — | Default fourteen days after issue |
| created_by | uuid | no | — | FK to `users` |
| revoked_at | timestamptz | yes | — | Manual revocation |

### class_enrollments

| Column | Type | Null | Default | Note |
| :--- | :--- | :--- | :--- | :--- |
| id | uuid | no | gen_random_uuid() | Primary key |
| class_id | uuid | no | — | FK to `classes` |
| student_id | uuid | no | — | FK to `users` where role is student |
| enrolled_at | timestamptz | no | now() | |
| removed_at | timestamptz | yes | — | Soft removal; the row is history |

## 5. Learning

### learning_modules

| Column | Type | Null | Default | Note |
| :--- | :--- | :--- | :--- | :--- |
| id | uuid | no | gen_random_uuid() | Primary key |
| subject_id | uuid | no | — | FK to `subjects` |
| cp_mapping_id | uuid | yes | — | FK to `cp_mappings`, set null on delete |
| title | text | no | — | Indonesian title |
| summary | text | yes | — | Short description shown in lists |
| order_index | integer | no | — | Position within the subject |
| status | module_status | no | 'draft' | |
| published_at | timestamptz | yes | — | Set on first publication; kept on republication |
| author_id | uuid | no | — | FK to `users` |

### module_objectives

| Column | Type | Null | Default | Note |
| :--- | :--- | :--- | :--- | :--- |
| id | uuid | no | gen_random_uuid() | Primary key |
| module_id | uuid | no | — | FK to `learning_modules`, cascade |
| code | text | no | — | `TP-01` style code, unique within the module |
| statement | text | no | — | Tujuan Pembelajaran text |
| cognitive_level | cognitive_level | no | — | `c1`–`c4` |
| order_index | integer | no | — | |

### module_sections

| Column | Type | Null | Default | Note |
| :--- | :--- | :--- | :--- | :--- |
| id | uuid | no | gen_random_uuid() | Primary key |
| module_id | uuid | no | — | FK to `learning_modules`, cascade |
| order_index | integer | no | — | |
| heading | text | no | — | Section title |
| content_markdown | text | no | — | Sanitised Markdown; formulas as inline expressions |
| content_type | section_content_type | no | 'text' | Drives rendering |

### module_simulation_links

| Column | Type | Null | Default | Note |
| :--- | :--- | :--- | :--- | :--- |
| id | uuid | no | gen_random_uuid() | Primary key |
| module_id | uuid | no | — | FK to `learning_modules`, cascade |
| simulation_id | uuid | no | — | FK to `simulations` |
| objective_id | uuid | yes | — | FK to `module_objectives`, set null |
| order_index | integer | no | — | Placement inside the module |

### simulations

| Column | Type | Null | Default | Note |
| :--- | :--- | :--- | :--- | :--- |
| id | uuid | no | gen_random_uuid() | Primary key |
| key | text | no | — | Stable engine name, for example `series-parallel` |
| name | text | no | — | Indonesian display name |
| engine_version | text | no | — | Semantic version of the engine module |
| description | text | yes | — | Shown in the catalog |
| topic_tag | text | no | — | One of the six curriculum topics |
| is_enabled | boolean | no | true | Disabled simulations are hidden but keep history |

## 6. Assessment

### assessments

| Column | Type | Null | Default | Note |
| :--- | :--- | :--- | :--- | :--- |
| id | uuid | no | gen_random_uuid() | Primary key |
| class_id | uuid | no | — | FK to `classes`; ownership scope |
| module_id | uuid | yes | — | FK to `learning_modules`, set null |
| type | assessment_type | no | — | `pretest`, `quiz`, `posttest` |
| title | text | no | — | Indonesian title |
| instructions | text | yes | — | Shown before the attempt starts |
| opens_at | timestamptz | no | — | |
| closes_at | timestamptz | no | — | Must be after `opens_at` |
| time_limit_seconds | integer | yes | — | Null means the whole window is allowed |
| status | assessment_status | no | 'draft' | |
| published_at | timestamptz | yes | — | Set on publication |
| created_by | uuid | no | — | FK to `users` |
| created_at | timestamptz | no | now() | |
| updated_at | timestamptz | no | now() | |

### questions

| Column | Type | Null | Default | Note |
| :--- | :--- | :--- | :--- | :--- |
| id | uuid | no | gen_random_uuid() | Primary key |
| assessment_id | uuid | no | — | FK to `assessments`, cascade while draft |
| topic_tag | text | no | — | One of the approved curriculum topic tags (`APPROVED_TOPIC_TAGS`) |
| cognitive_level | cognitive_level | no | — | Diagnostic weight for analytics |
| stem_markdown | text | no | — | Question text, sanitised |
| points | numeric(4,2) | no | 1 | Summed into the result maximum |
| order_index | integer | no | — | |

### question_options

| Column | Type | Null | Default | Note |
| :--- | :--- | :--- | :--- | :--- |
| id | uuid | no | gen_random_uuid() | Primary key |
| question_id | uuid | no | — | FK to `questions`, cascade |
| label | char(1) | no | — | `A`–`D` |
| text_markdown | text | no | — | |
| is_correct | boolean | no | false | Exactly one true per question |
| distractor_diagnosis | text | yes | — | Required for every incorrect option; never sent to a student |

### question_indicators

| Column | Type | Null | Default | Note |
| :--- | :--- | :--- | :--- | :--- |
| id | uuid | no | gen_random_uuid() | Primary key |
| question_id | uuid | no | — | FK to `questions`, cascade |
| indicator_code | text | no | — | Diagnostic indicator code |
| indicator_text | text | no | — | Indonesian description used in feedback |

### assessment_attempts

| Column | Type | Null | Default | Note |
| :--- | :--- | :--- | :--- | :--- |
| id | uuid | no | gen_random_uuid() | Primary key |
| assessment_id | uuid | no | — | FK to `assessments` |
| class_id | uuid | no | — | FK to `classes`; immutable snapshot copied from the assessment |
| student_id | uuid | no | — | FK to `users` |
| attempt_number | integer | no | 1 | Increments only when a retake is granted |
| status | attempt_status | no | 'in_progress' | |
| started_at | timestamptz | no | now() | |
| expires_at | timestamptz | no | — | Earliest of the close time and the start plus the time limit |
| submitted_at | timestamptz | yes | — | |
| submit_idempotency_key | text | yes | — | Null, or 16–64 characters; decides replay vs `CONFLICT` (`R-508`) |

### student_answers

| Column | Type | Null | Default | Note |
| :--- | :--- | :--- | :--- | :--- |
| id | uuid | no | gen_random_uuid() | Primary key |
| attempt_id | uuid | no | — | FK to `assessment_attempts`, cascade |
| question_id | uuid | no | — | FK to `questions` |
| selected_option_id | uuid | yes | — | FK to `question_options`; null means unanswered |
| is_correct | boolean | yes | — | Derived at scoring from the selected option |
| answered_at | timestamptz | yes | — | Time of the last change before submission |

### assessment_results

| Column | Type | Null | Default | Note |
| :--- | :--- | :--- | :--- | :--- |
| id | uuid | no | gen_random_uuid() | Primary key |
| attempt_id | uuid | no | — | FK to `assessment_attempts`, unique |
| score | numeric(7,2) | no | — | Sum of earned points |
| max_score | numeric(7,2) | no | — | Sum of question points at scoring time |
| percentage | numeric(5,2) | no | — | `score / max_score * 100`, two decimals |
| correct_count | integer | no | — | |
| total_count | integer | no | — | |
| algorithm_version | text | no | — | Scoring rule version, for reproducible rescoring |
| computed_at | timestamptz | no | now() | |

### retake_approvals

| Column | Type | Null | Default | Note |
| :--- | :--- | :--- | :--- | :--- |
| id | uuid | no | gen_random_uuid() | Primary key |
| assessment_id | uuid | no | — | FK to `assessments`, cascade |
| student_id | uuid | no | — | FK to `users` |
| granted_by | uuid | no | — | FK to `users`; the teacher who approved |
| granted_at | timestamptz | no | now() | |
| used_by_attempt_id | uuid | yes | — | FK to `assessment_attempts`, set null; single use |

## 7. AI

### ai_prompts

| Column | Type | Null | Default | Note |
| :--- | :--- | :--- | :--- | :--- |
| id | uuid | no | gen_random_uuid() | Primary key |
| key | text | no | — | `diagnostic-feedback`, `tutor-socratic`, `tutor-guarded` |
| version | integer | no | — | Incremented per edit |
| template | text | no | — | Instructions with named placeholders |
| is_active | boolean | no | true | At most one active version per key |
| change_note | text | yes | — | Why the version exists |

### ai_calls

| Column | Type | Null | Default | Note |
| :--- | :--- | :--- | :--- | :--- |
| id | bigserial | no | — | Primary key |
| feature | ai_feature | no | — | |
| user_id | uuid | yes | — | FK to `users`, set null |
| provider | text | no | — | Adapter name |
| model | text | no | — | Model identifier as configured |
| prompt_key | text | yes | — | Null for embeddings |
| prompt_version | integer | yes | — | |
| input_tokens | integer | yes | — | Reported by the provider when available |
| output_tokens | integer | yes | — | |
| latency_ms | integer | yes | — | Measured around the adapter call |
| outcome | ai_outcome | no | — | `success`, `invalid_output`, `provider_error`, `quota_blocked`, `fallback` |
| error_code | text | yes | — | Sanitised provider error code |
| created_at | timestamptz | no | now() | |

### ai_evaluations

| Column | Type | Null | Default | Note |
| :--- | :--- | :--- | :--- | :--- |
| id | uuid | no | gen_random_uuid() | Primary key |
| attempt_id | uuid | no | — | FK to `assessment_attempts`, unique |
| student_id | uuid | no | — | FK to `users`; must equal the attempt's student |
| summary | text | no | — | Indonesian narrative |
| misconception_map | jsonb | no | '[]' | Array of topic, misconception and evidence |
| weak_topics | jsonb | no | '[]' | Topics below the mastery threshold |
| recommendations | jsonb | no | '[]' | Ordered study actions |
| chunk_ids | uuid[] | no | '{}' | Retrieved chunks that grounded the narrative |
| prompt_key | text | yes | — | |
| prompt_version | integer | yes | — | |
| model | text | yes | — | |
| generated_without_ai | boolean | no | false | True when the fallback text was stored |
| revision | integer | no | 1 | Incremented on regeneration |
| created_at | timestamptz | no | now() | |
| updated_at | timestamptz | no | now() | |

### remedial_sets

| Column | Type | Null | Default | Note |
| :--- | :--- | :--- | :--- | :--- |
| id | uuid | no | gen_random_uuid() | Primary key |
| evaluation_id | uuid | no | — | FK to `ai_evaluations`, cascade |
| student_id | uuid | no | — | FK to `users` |
| topic_tag | text | no | — | Weak topic this set addresses |
| status | remedial_status | no | 'proposed' | |
| approved_by | uuid | yes | — | FK to `users` |
| approved_at | timestamptz | yes | — | |

### remedial_items

| Column | Type | Null | Default | Note |
| :--- | :--- | :--- | :--- | :--- |
| id | uuid | no | gen_random_uuid() | Primary key |
| set_id | uuid | no | — | FK to `remedial_sets`, cascade |
| question_id | uuid | no | — | FK to `questions`; existing items are reused, never generated |
| order_index | integer | no | — | |

### chat_sessions

| Column | Type | Null | Default | Note |
| :--- | :--- | :--- | :--- | :--- |
| id | uuid | no | gen_random_uuid() | Primary key |
| student_id | uuid | no | — | FK to `users`, cascade |
| module_id | uuid | yes | — | FK to `learning_modules`, set null |
| started_at | timestamptz | no | now() | |
| last_message_at | timestamptz | no | now() | Updated per turn |

### chat_messages

| Column | Type | Null | Default | Note |
| :--- | :--- | :--- | :--- | :--- |
| id | bigserial | no | — | Primary key, insertion order |
| session_id | uuid | no | — | FK to `chat_sessions`, cascade |
| role | chat_role | no | — | `user` or `assistant` |
| content | text | no | — | Sanitised text |
| chunk_ids | uuid[] | no | '{}' | Retrieved chunks for an assistant turn |
| simulation_snapshot | jsonb | yes | — | Input and output of the engine when the question came from a simulation |
| prompt_key | text | yes | — | |
| prompt_version | integer | yes | — | |
| client_message_id | text | yes | — | Idempotency key of the pair, 16–64 characters |
| guarded_attempt_id | uuid | yes | — | FK to `assessment_attempts`, set null; the open attempt a guarded turn was guarded against |
| created_at | timestamptz | no | now() | |

### ai_quotas

| Column | Type | Null | Default | Note |
| :--- | :--- | :--- | :--- | :--- |
| id | uuid | no | gen_random_uuid() | Primary key |
| scope | quota_scope | no | — | `student` or `class` |
| scope_id | uuid | no | — | Student or class identifier, no foreign key by design |
| period_start | date | no | — | First day of the usage window |
| requests_used | integer | no | 0 | |
| tokens_used | integer | no | 0 | |
| requests_limit | integer | no | — | Configured per scope |
| tokens_limit | integer | no | — | |

### material_chunks

| Column | Type | Null | Default | Note |
| :--- | :--- | :--- | :--- | :--- |
| id | uuid | no | gen_random_uuid() | Primary key |
| module_id | uuid | no | — | FK to `learning_modules`, cascade |
| section_id | uuid | no | — | FK to `module_sections`, cascade |
| chunk_index | integer | no | — | Position of the chunk inside the section |
| heading_path | text | no | — | Section headings joined, used as a citation label |
| topic_tag | text | no | — | Retrieval filter |
| content | text | no | — | Chunk text as embedded |
| token_count | integer | no | — | |
| embedding | vector(1536) | no | — | Dimension fixed by the embedding model chosen when `BLK-003` closes |

## 8. Analytics

### learning_events

| Column | Type | Null | Default | Note |
| :--- | :--- | :--- | :--- | :--- |
| id | bigserial | no | — | Primary key |
| student_id | uuid | no | — | FK to `users`, cascade |
| class_id | uuid | yes | — | FK to `classes`, set null |
| module_id | uuid | yes | — | FK to `learning_modules`, set null |
| simulation_key | text | yes | — | Engine key for simulation events |
| event_type | event_type | no | — | One of the eight literals listed below |
| duration_seconds | integer | yes | — | Null for instantaneous events |
| payload | jsonb | no | '{}' | Event-specific detail, bounded in size |
| occurred_at | timestamptz | no | now() | |

The eight `event_type` literals, in enum order, are `module_open`, `section_view`, `module_complete`, `simulation_interaction`, `tutor_question`, `assessment_start`, `assessment_submit`, `flashcard_review`. The table is append-only; only the FK cascade deletes rows (C08-01).

### student_progress

| Column | Type | Null | Default | Note |
| :--- | :--- | :--- | :--- | :--- |
| id | uuid | no | gen_random_uuid() | Primary key |
| student_id | uuid | no | — | FK to `users`, cascade |
| module_id | uuid | no | — | FK to `learning_modules`, cascade |
| status | progress_status | no | 'not_started' | |
| reading_seconds | integer | no | 0 | Projected from events |
| first_opened_at | timestamptz | yes | — | |
| completed_at | timestamptz | yes | — | |

One row per `(student_id, module_id)` (`student_progress_key`). `reading_seconds` and the timestamps are projected from projectable events in the ingestion transaction: `module_open` and `section_view` add the coalesced duration and keep the first opening, `module_complete` completes idempotently, and the other five event types never change this table (C08-01).

### simulation_attempts

| Column | Type | Null | Default | Note |
| :--- | :--- | :--- | :--- | :--- |
| id | uuid | no | gen_random_uuid() | Primary key |
| student_id | uuid | no | — | FK to `users`, cascade |
| simulation_id | uuid | no | — | FK to `simulations` |
| module_id | uuid | yes | — | FK to `learning_modules`, set null |
| engine_version | text | no | — | Version that produced the result |
| params | jsonb | no | — | Typed input snapshot |
| result | jsonb | no | — | Typed output snapshot, including formula traces |

## 9. Engagement

### notes

| Column | Type | Null | Default | Note |
| :--- | :--- | :--- | :--- | :--- |
| id | uuid | no | gen_random_uuid() | Primary key |
| student_id | uuid | no | — | FK to `users`, cascade |
| module_id | uuid | yes | — | FK to `learning_modules`, set null |
| content | text | no | — | Plain text, bounded |

### flashcards

| Column | Type | Null | Default | Note |
| :--- | :--- | :--- | :--- | :--- |
| id | uuid | no | gen_random_uuid() | Primary key |
| student_id | uuid | no | — | FK to `users`, cascade |
| module_id | uuid | yes | — | FK to `learning_modules`, set null |
| front | text | no | — | Prompt side |
| back | text | no | — | Answer side |

### flashcard_reviews

| Column | Type | Null | Default | Note |
| :--- | :--- | :--- | :--- | :--- |
| id | uuid | no | gen_random_uuid() | Primary key |
| flashcard_id | uuid | no | — | FK to `flashcards`, cascade |
| result | flashcard_result | no | — | `known` or `unknown` |
| reviewed_at | timestamptz | no | now() | Drives the next review interval |

### badges

| Column | Type | Null | Default | Note |
| :--- | :--- | :--- | :--- | :--- |
| id | uuid | no | gen_random_uuid() | Primary key |
| key | text | no | — | Stable identifier |
| name | text | no | — | Indonesian display name |
| description | text | no | — | |
| criteria | jsonb | no | — | Machine-readable award rule |

### student_badges

| Column | Type | Null | Default | Note |
| :--- | :--- | :--- | :--- | :--- |
| student_id | uuid | no | — | Composite primary key, FK to `users` |
| badge_id | uuid | no | — | Composite primary key, FK to `badges` |
| awarded_at | timestamptz | no | now() | |

## 10. Notifications

### notifications

| Column | Type | Null | Default | Note |
| :--- | :--- | :--- | :--- | :--- |
| id | bigserial | no | — | Primary key |
| user_id | uuid | no | — | FK to `users`, cascade |
| kind | notification_kind | no | — | Three kinds only |
| entity_type | text | no | — | `assessment`, `attempt`, `class_code` |
| entity_id | uuid | no | — | Target of the notice |
| dedupe_key | text | no | — | Kind plus entity plus recipient, unique |
| read_at | timestamptz | yes | — | Null means unread |
| created_at | timestamptz | no | now() | |

## 11. Audit

### audit_logs

| Column | Type | Null | Default | Note |
| :--- | :--- | :--- | :--- | :--- |
| id | bigserial | no | — | Primary key |
| actor_user_id | uuid | yes | — | FK to `users`, set null |
| actor_role | user_role | yes | — | Role at the time of the action |
| action | text | no | — | `user.reset_credential`, `export.attempts`, `assessment.publish` |
| entity_type | text | no | — | |
| entity_id | text | no | — | Identifier as text, so deleted rows remain describable |
| metadata | jsonb | no | '{}' | No secrets, no answer keys, no student answers |
| request_id | text | yes | — | Correlates with the request log |
| created_at | timestamptz | no | now() | |

## 12. Table Inventory

| Domain | Tables | Count |
| :--- | :--- | :--- |
| Identity | `users`, `accounts`, `sessions`, `verifications`, `login_attempts` | 5 |
| Master data | `academic_years`, `subjects`, `cp_mappings` | 3 |
| Classes | `classes`, `class_codes`, `class_enrollments` | 3 |
| Learning | `learning_modules`, `module_objectives`, `module_sections`, `module_simulation_links`, `simulations` | 5 |
| Assessment | `assessments`, `questions`, `question_options`, `question_indicators`, `assessment_attempts`, `student_answers`, `assessment_results`, `retake_approvals` | 8 |
| AI | `ai_prompts`, `ai_calls`, `ai_evaluations`, `remedial_sets`, `remedial_items`, `chat_sessions`, `chat_messages`, `ai_quotas`, `material_chunks` | 9 |
| Analytics | `learning_events`, `student_progress`, `simulation_attempts` | 3 |
| Engagement | `notes`, `flashcards`, `flashcard_reviews`, `badges`, `student_badges` | 5 |
| Notifications | `notifications` | 1 |
| Audit | `audit_logs` | 1 |
| Total | 43 tables | 43 |

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-05