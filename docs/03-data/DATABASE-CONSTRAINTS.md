# Database Constraints

Stage: 3 — Data Design
Scope: the authoritative list of primary keys, foreign keys, unique constraints, check constraints,
enum definitions and enforcement layers. Transaction boundaries are in `DATABASE-DESIGN.md` §10;
concurrency guards are summarised in §6 here.

## 1. Enforcement Layers

| Layer | Used for | Reason |
| :--- | :--- | :--- |
| PostgreSQL constraint | Invariants that hold for every writer, including a migration script | A constraint cannot be forgotten by a new code path |
| Service function | Invariants that need a read across tables or an external decision | The database cannot see the actor, the assessment state or the clock of the request |
| Partial unique index | Invariants about "at most one live row" | Expresses the condition without a trigger |

A rule belongs in the database when a single row plus its parent is enough to evaluate it. It
belongs in the service when the decision needs the request's actor or two aggregates.

## 2. Enum Definitions

| Enum | Values | Transition rule |
| :--- | :--- | :--- |
| `user_role` | `admin`, `teacher`, `student` | Immutable after creation; a role change is a new account |
| `user_status` | `active`, `inactive`, `reset_required` | `active` ↔ `inactive`; `reset_required` is entered by an administrative reset and left only by a successful credential change |
| `validation_status` | `provisional`, `validated` | One-way: provisional to validated once the school confirms |
| `module_status` | `draft`, `published`, `archived` | `draft` → `published` → `archived`; republication is `archived` → `published` with a new content revision |
| `section_content_type` | `text`, `formula`, `example`, `procedure`, `diagram` | Free among values while drafting |
| `cognitive_level` | `c1`, `c2`, `c3`, `c4` | Free; used for diagnostics, not for gating |
| `assessment_type` | `pretest`, `quiz`, `posttest` | Immutable after the first attempt |
| `assessment_status` | `draft`, `published`, `closed`, `archived` | Linear; `closed` is irreversible except by archiving |
| `attempt_status` | `in_progress`, `submitted`, `expired`, `voided` | `in_progress` → `submitted` or `expired`; `submitted` → `voided` only by a teacher action that is audited |
| `event_type` | `module_open`, `section_view`, `module_complete`, `simulation_interaction`, `tutor_question`, `assessment_start`, `assessment_submit`, `flashcard_review` (see `DATA-DICTIONARY.md` §8) | Append-only |
| `progress_status` | `not_started`, `in_progress`, `completed` | Monotone within a module |
| `ai_feature` | `feedback`, `tutor`, `embedding`, `remedial` | Append-only |
| `ai_outcome` | `success`, `invalid_output`, `provider_error`, `quota_blocked`, `fallback` | Append-only |
| `remedial_status` | `proposed`, `approved`, `rejected`, `completed` | `proposed` → `approved` or `rejected`; `approved` → `completed` |
| `chat_role` | `user`, `assistant` | Append-only |
| `notification_kind` | `ai_feedback_ready`, `assessment_published`, `class_code_expiring` | Append-only |
| `flashcard_result` | `known`, `unknown` | Append-only |
| `quota_scope` | `student`, `class` | Immutable after creation |

## 3. Foreign Keys and Delete Rules

| Child column | Parent | On delete | Rationale |
| :--- | :--- | :--- | :--- |
| `accounts.user_id` | `users.id` | cascade | A credential without a user is meaningless |
| `sessions.user_id` | `users.id` | cascade | Sessions die with the account |
| `cp_mappings.subject_id` | `subjects.id` | restrict | Reference data with children is deactivated |
| `classes.subject_id` | `subjects.id` | restrict | A class must teach a subject |
| `classes.academic_year_id` | `academic_years.id` | restrict | Year with classes is archived |
| `classes.teacher_id` | `users.id` | restrict | Teachers with classes are deactivated |
| `class_codes.class_id` | `classes.id` | cascade | Codes are disposable |
| `class_codes.created_by` | `users.id` | restrict | Authorship retained |
| `class_enrollments.class_id` | `classes.id` | restrict | Enrollment is history |
| `class_enrollments.student_id` | `users.id` | restrict | Enrollment is history |
| `learning_modules.subject_id` | `subjects.id` | restrict | |
| `learning_modules.cp_mapping_id` | `cp_mappings.id` | set null | A CP row may be retired while content stays |
| `learning_modules.author_id` | `users.id` | restrict | |
| `module_objectives.module_id` | `learning_modules.id` | cascade | Composition |
| `module_sections.module_id` | `learning_modules.id` | cascade | Composition |
| `module_simulation_links.module_id` | `learning_modules.id` | cascade | Composition |
| `module_simulation_links.simulation_id` | `simulations.id` | restrict | Catalog persists |
| `module_simulation_links.objective_id` | `module_objectives.id` | set null | Link may precede objective mapping |
| `assessments.class_id` | `classes.id` | restrict | Assessment history |
| `assessments.module_id` | `learning_modules.id` | set null | Module may be archived independently |
| `assessments.created_by` | `users.id` | restrict | |
| `questions.assessment_id` | `assessments.id` | cascade | Draft composition |
| `question_options.question_id` | `questions.id` | cascade | Composition |
| `question_indicators.question_id` | `questions.id` | cascade | Composition |
| `assessment_attempts.assessment_id` | `assessments.id` | restrict | Attempt history |
| `assessment_attempts.class_id` | `classes.id` | restrict | Authorising class |
| `assessment_attempts.student_id` | `users.id` | restrict | Attempt history |
| `student_answers.attempt_id` | `assessment_attempts.id` | cascade | Composition |
| `student_answers.question_id` | `questions.id` | restrict | Answered items cannot be deleted |
| `student_answers.selected_option_id` | `question_options.id` | restrict | |
| `assessment_results.attempt_id` | `assessment_attempts.id` | cascade | Derived from the attempt |
| `retake_approvals.assessment_id` | `assessments.id` | cascade | Permission belongs to one assessment |
| `retake_approvals.student_id` | `users.id` | restrict | |
| `retake_approvals.granted_by` | `users.id` | restrict | Accountability |
| `retake_approvals.used_by_attempt_id` | `assessment_attempts.id` | set null | Approval outlives a voided attempt |
| `ai_calls.user_id` | `users.id` | set null | Usage history survives account removal |
| `ai_evaluations.attempt_id` | `assessment_attempts.id` | cascade | Feedback without an attempt has no meaning |
| `ai_evaluations.student_id` | `users.id` | restrict | |
| `remedial_sets.evaluation_id` | `ai_evaluations.id` | cascade | Derived content |
| `remedial_sets.student_id` | `users.id` | restrict | |
| `remedial_sets.approved_by` | `users.id` | set null | Decision record survives |
| `remedial_items.set_id` | `remedial_sets.id` | cascade | Composition |
| `remedial_items.question_id` | `questions.id` | restrict | Reuse is not ownership |
| `chat_sessions.student_id` | `users.id` | cascade | Personal data |
| `chat_sessions.module_id` | `learning_modules.id` | set null | Thread may outlive a module |
| `chat_messages.session_id` | `chat_sessions.id` | cascade | Composition |
| `chat_messages.guarded_attempt_id` | `assessment_attempts.id` | set null | Attempt history outlives the chat row |
| `material_chunks.module_id` | `learning_modules.id` | cascade | Derived from content |
| `material_chunks.section_id` | `module_sections.id` | cascade | Derived from a section |
| `learning_events.student_id` | `users.id` | cascade | Personal data |
| `learning_events.class_id` | `classes.id` | set null | Event survives class archival |
| `learning_events.module_id` | `learning_modules.id` | set null | Event survives module archival |
| `student_progress.student_id` | `users.id` | cascade | Personal data |
| `student_progress.module_id` | `learning_modules.id` | cascade | Projection of a module |
| `simulation_attempts.student_id` | `users.id` | cascade | Personal data |
| `simulation_attempts.simulation_id` | `simulations.id` | restrict | Catalog persists |
| `simulation_attempts.module_id` | `learning_modules.id` | set null | Exploration may be free |
| `notes.student_id` | `users.id` | cascade | Personal data |
| `notes.module_id` | `learning_modules.id` | set null | Free notes allowed |
| `flashcards.student_id` | `users.id` | cascade | Personal data |
| `flashcards.module_id` | `learning_modules.id` | set null | Free cards allowed |
| `flashcard_reviews.flashcard_id` | `flashcards.id` | cascade | Composition |
| `student_badges.student_id` | `users.id` | cascade | Personal data |
| `student_badges.badge_id` | `badges.id` | cascade | Catalog row removal removes awards |
| `notifications.user_id` | `users.id` | cascade | Personal data |
| `audit_logs.actor_user_id` | `users.id` | set null | Trail outlives the actor |

`ON UPDATE` is `NO ACTION` everywhere: identifiers never change.

## 4. Primary and Unique Constraints

| Constraint | Table | Definition |
| :--- | :--- | :--- |
| `users_username_nisn_key` | `users` | Unique `username_nisn` where not null |
| `users_email_key` | `users` | Unique `email` where not null |
| `accounts_provider_account_key` | `accounts` | Unique `(provider_id, account_id)` |
| `accounts_one_credential_per_user` | `accounts` | Unique `(user_id)` where `provider_id = 'credential'` |
| `sessions_token_hash_key` | `sessions` | Unique `token_hash` |
| `academic_years_name_key` | `academic_years` | Unique `name` |
| `academic_years_one_active` | `academic_years` | Unique `(is_active)` where `is_active` |
| `subjects_code_key` | `subjects` | Unique `code` |
| `cp_mappings_subject_code_key` | `cp_mappings` | Unique `(subject_id, cp_code)` |
| `classes_year_teacher_name_key` | `classes` | Unique `(academic_year_id, teacher_id, name)` |
| `class_codes_code_key` | `class_codes` | Unique `code` |
| `class_codes_one_live_per_class` | `class_codes` | Unique `(class_id)` where `revoked_at IS NULL` |
| `class_enrollments_live_unique` | `class_enrollments` | Unique `(class_id, student_id)` where `removed_at IS NULL` |
| `learning_modules_subject_order_key` | `learning_modules` | Unique `(subject_id, order_index)` |
| `module_objectives_code_key` | `module_objectives` | Unique `(module_id, code)` |
| `module_sections_order_key` | `module_sections` | Unique `(module_id, order_index)` |
| `module_simulation_links_key` | `module_simulation_links` | Unique `(module_id, simulation_id)` |
| `simulations_key_key` | `simulations` | Unique `key` |
| `questions_order_key` | `questions` | Unique `(assessment_id, order_index)` |
| `question_options_label_key` | `question_options` | Unique `(question_id, label)` |
| `question_options_one_correct` | `question_options` | Unique `(question_id)` where `is_correct` |
| `question_indicators_key` | `question_indicators` | Unique `(question_id, indicator_code)` |
| `assessment_attempts_number_key` | `assessment_attempts` | Unique `(assessment_id, student_id, attempt_number)` |
| `assessment_attempts_one_open` | `assessment_attempts` | Unique `(assessment_id, student_id)` where `status = 'in_progress'` |
| `chat_sessions_student_key` | `chat_sessions` | Unique `(student_id)` — one session per student |
| `chat_messages_client_key` | `chat_messages` | Unique `(session_id, client_message_id)` where `client_message_id IS NOT NULL` |
| `student_answers_key` | `student_answers` | Unique `(attempt_id, question_id)` |
| `assessment_results_attempt_key` | `assessment_results` | Unique `attempt_id` |
| `retake_approvals_pending_key` | `retake_approvals` | Unique `(assessment_id, student_id)` where `used_by_attempt_id IS NULL` |
| `ai_prompts_key_version_key` | `ai_prompts` | Unique `(key, version)` |
| `ai_prompts_one_active` | `ai_prompts` | Unique `(key)` where `is_active` |
| `ai_evaluations_attempt_key` | `ai_evaluations` | Unique `attempt_id` |
| `remedial_sets_topic_key` | `remedial_sets` | Unique `(evaluation_id, topic_tag)` |
| `remedial_items_key` | `remedial_items` | Unique `(set_id, question_id)` |
| `ai_quotas_window_key` | `ai_quotas` | Unique `(scope, scope_id, period_start)` |
| `material_chunks_section_index_key` | `material_chunks` | Unique `(section_id, chunk_index)` |
| `student_progress_key` | `student_progress` | Unique `(student_id, module_id)` — full unique, not partial |
| `notes_key` | `notes` | Unique `(student_id, module_id)` |
| `badges_key_key` | `badges` | Unique `key` |
| `student_badges_pkey` | `student_badges` | Primary key `(student_id, badge_id)` |
| `notifications_dedupe_key` | `notifications` | Unique `dedupe_key` |

## 5. Check Constraints

| Table | Constraint intent | Expression intent |
| :--- | :--- | :--- |
| `users` | Identifier matches the role | `(role = 'student') = (username_nisn IS NOT NULL)` and `(role <> 'student') = (email IS NOT NULL)` |
| `users` | Username shape | `username_nisn ~ '^[A-Za-z0-9]{6,20}$'` |
| `users` | Reset flag consistency | `status = 'reset_required'` implies `must_change_credential` |
| `accounts` | Credential rows have a hash | `provider_id <> 'credential'` or `password_hash IS NOT NULL` |
| `sessions` | Positive lifetime | `expires_at > created_at` |
| `verifications` | Bounded purpose | `purpose IN ('credential_reset')` |
| `verifications` | Positive lifetime | `expires_at > created_at` |
| `class_codes` | Code shape | `code ~ '^[A-Z0-9]{6}$'` |
| `class_codes` | Positive lifetime | `expires_at > created_at` |
| `class_enrollments` | Ordered timeline | `removed_at IS NULL OR removed_at >= enrolled_at` |
| `learning_modules` | Positive order | `order_index > 0` |
| `learning_modules` | Published rows carry a date | `status <> 'published' OR published_at IS NOT NULL` |
| `module_sections` | Positive order | `order_index > 0` |
| `module_sections` | Non-empty body | `length(content_markdown) > 0` |
| `module_objectives` | Positive order | `order_index > 0` |
| `assessments` | Window | `closes_at > opens_at` |
| `assessments` | Bounded time limit | `time_limit_seconds IS NULL OR time_limit_seconds BETWEEN 60 AND 14400` |
| `assessments` | Published rows carry a date | `status <> 'published' OR published_at IS NOT NULL` |
| `questions` | Positive weight | `points > 0` |
| `questions` | Positive order | `order_index > 0` |
| `question_options` | Label domain | `label IN ('A','B','C','D')` |
| `question_options` | Diagnosis required exactly for distractors | `(is_correct AND distractor_diagnosis IS NULL) OR (NOT is_correct AND distractor_diagnosis IS NOT NULL)` |
| `assessment_attempts` | Positive window | `expires_at > started_at` |
| `assessment_attempts` | Submitted implies timestamp | `status <> 'submitted' OR submitted_at IS NOT NULL` |
| `assessment_attempts` | Ordered timeline | `submitted_at IS NULL OR submitted_at >= started_at` |
| `assessment_attempts` | Bounded submit key | `submit_idempotency_key IS NULL OR char_length(submit_idempotency_key) BETWEEN 16 AND 64` |
| `chat_messages` | Prompt version floor | `prompt_version IS NULL OR prompt_version >= 1` |
| `chat_messages` | Guarded turn records its attempt | `prompt_key IS NULL OR prompt_key <> 'tutor-guarded' OR guarded_attempt_id IS NOT NULL` |
| `chat_messages` | Bounded client message id | `client_message_id IS NULL OR char_length(client_message_id) BETWEEN 16 AND 64` |
| `student_answers` | Unanswered rows carry no verdict | `selected_option_id IS NOT NULL OR is_correct IS NULL` |
| `assessment_results` | Bounds | `max_score > 0 AND score >= 0 AND score <= max_score AND percentage BETWEEN 0 AND 100` |
| `ai_evaluations` | Revision floor | `revision >= 1` |
| `remedial_sets` | Decision implies decider | `status = 'proposed' OR (approved_by IS NOT NULL AND approved_at IS NOT NULL)` |
| `material_chunks` | Positive index and size | `chunk_index >= 0 AND token_count > 0` |
| `learning_events` | Non-negative duration | `duration_seconds IS NULL OR duration_seconds >= 0` |
| `student_progress` | Non-negative reading | `reading_seconds >= 0` |
| `student_progress` | Completed implies timestamp | `status <> 'completed' OR completed_at IS NOT NULL` |
| `audit_logs` | Non-empty action | `length(action) > 0` |

## 6. Concurrency Guards

Enumerated in §4 and explained in `DATABASE-DESIGN.md` §11: the partial
unique indexes on live enrollment, open attempt, correct option, live class code, pending retake
and notification dedupe key are the guards that make concurrent requests safe without application
locks. Every write path that can race relies on one of them, and a duplicate-key violation is
translated to a deterministic `CONFLICT` response rather than a retry loop.

## 7. Ownership Predicates

| Operation | Predicate |
| :--- | :--- |
| Teacher lists classes | `classes.teacher_id = $actor` and `archived_at IS NULL` |
| Teacher opens an assessment | `assessments.class_id = classes.id AND classes.teacher_id = $actor` |
| Teacher reviews an attempt | `assessment_attempts.class_id = classes.id AND classes.teacher_id = $actor` |
| Teacher exports | Same predicate as review plus the requested window |
| Student reads a module | `EXISTS (SELECT 1 FROM class_enrollments e WHERE e.student_id = $actor AND e.removed_at IS NULL AND e.class_id = $class)` |
| Student starts an attempt | Class of the assessment is enrolled for the student and the assessment is `published` inside its window |
| Student reads an evaluation | `ai_evaluations.student_id = $actor` |
| Admin reads usage | Role predicate only; no ownership, because the data is aggregated |
| Any module function | Ownership is checked inside the function, never in the component (ADR-0008) |

Answer-key projection rule: the student query for options selects `id, label, text_markdown`;
`is_correct` and `distractor_diagnosis` are selected only by the scoring function and by the
teacher review path after its ownership and state checks.

## 8. Invariants Enforced in the Service Layer

| # | Invariant | Test obligation |
| :--- | :--- | :--- |
| S-01 | Every answer's question belongs to the attempt's assessment | Insert a mismatched answer in an integration test; expect rejection |
| S-02 | `max_score` equals the sum of the assessment's question points at scoring time | Fixture with mixed weights; assert result maximum |
| S-03 | `is_correct` matches the selected option | Fixture of correct and incorrect selections |
| S-04 | Student cannot attempt an assessment outside their enrolled classes | Cross-class attempt test |
| S-05 | Evaluation's student equals the attempt's student | Direct insert attempt must fail |
| S-06 | Published module has at least one section and one objective | Publish with an empty module; expect `VALIDATION_FAILED` |
| S-07 | Published assessment has at least one question and exactly four options per question | Publish with three options; expect `VALIDATION_FAILED` |
| S-08 | Chunks exist only for published modules | Archive a module; assert chunks deleted |
| S-09 | Attempt class equals assessment class | Attempt created for a reassigned assessment keeps its original class |
| S-10 | Retake attempt number increments only with an approval | Start a second attempt without approval; expect `CONFLICT` |
| S-11 | A guarded turn stores the attempt | `prompt_key = 'tutor-guarded'` requires `guarded_attempt_id`; the check constraint backs it |

## 9. Post-Migration Verification

| Check | Method |
| :--- | :--- |
| Every table, enum and index from this design exists | A schema-diff test comparing the migration output against the Drizzle schema |
| No constraint is missing after regeneration | The same diff test asserts the constraint names in §4 and §5 |
| Every foreign key has its delete rule | Query `information_schema.referential_constraints` and compare to §3 |
| Partial indexes are present, not merely declared | Query `pg_indexes` for the index predicates |
| Enum values match §2 | Query `pg_enum` and compare sorted value lists |

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-05