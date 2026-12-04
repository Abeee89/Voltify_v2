# Entity Relationship Model

Stage: 3 — Data Design
Diagram source: `ERD.mmd` (raw Mermaid, keys and discriminator columns only).
Column detail: `DATA-DICTIONARY.md`. Constraint detail: `DATABASE-CONSTRAINTS.md`.
This document states each relationship, its grain and the functional dependencies that justify the
normal form. It does not repeat the diagram.

## 1. Entity Inventory

| Domain | Entity (table) | Grain — one row per | Purpose |
| :--- | :--- | :--- | :--- |
| Identity | `users` | person with an account | Role, identifier and account status |
| Identity | `accounts` | credential or linked provider record | Password or PIN hash, library-compatible |
| Identity | `sessions` | issued session | Revocable server-side session |
| Identity | `verifications` | issued reset token | Credential recovery |
| Identity | `login_attempts` | sign-in attempt | Throttle counter |
| Master data | `academic_years` | school year | Scoping for classes |
| Master data | `subjects` | curriculum subject | Parent of CP rows and modules |
| Master data | `cp_mappings` | CP row | Approved curriculum anchor, with validation status |
| Classes | `classes` | class section in a year | Teacher, subject, year |
| Classes | `class_codes` | code issued to a class | Join mechanism |
| Classes | `class_enrollments` | student in a class | Membership, removable |
| Learning | `learning_modules` | module in a subject | Publishable unit of content |
| Learning | `module_objectives` | objective of a module | Tujuan Pembelajaran |
| Learning | `module_sections` | ordered section of a module | Material body |
| Learning | `module_simulation_links` | simulation shown in a module | Traceability to an objective |
| Learning | `simulations` | simulation engine catalog entry | Enabled engines and versions |
| Assessment | `assessments` | assessment in a class | Pretest, quiz or posttest |
| Assessment | `questions` | item in an assessment | Stem, topic, weights |
| Assessment | `question_options` | option of an item | Text, correctness, distractor diagnosis |
| Assessment | `question_indicators` | indicator measured by an item | Diagnostic mapping |
| Assessment | `assessment_attempts` | student attempt of an assessment | Timing, status, attempt number |
| Assessment | `student_answers` | answer to one item in one attempt | Choice and derived correctness |
| Assessment | `assessment_results` | scored attempt | Aggregate score and algorithm version |
| Assessment | `retake_approvals` | teacher-granted retake | Single-use permission |
| AI | `ai_prompts` | prompt template version | Versioned instruction text |
| AI | `ai_calls` | provider call | Tokens, latency, outcome |
| AI | `ai_evaluations` | diagnostic feedback for an attempt | Narrative, misconceptions, citations |
| AI | `remedial_sets` | proposed remediation | Teacher decision unit |
| AI | `remedial_items` | item in a remedial set | Ordered reuse of questions |
| AI | `chat_sessions` | tutor conversation | Student-scoped thread |
| AI | `chat_messages` | message in a conversation | Content, role, prompt version |
| AI | `ai_quotas` | usage window | Requests and tokens per scope |
| AI | `material_chunks` | embedded chunk of published content | Retrieval unit |
| Analytics | `learning_events` | activity event | Progress and engagement source |
| Analytics | `student_progress` | student and module | Projected progress |
| Analytics | `simulation_attempts` | simulation interaction | Parameters and result snapshot |
| Engagement | `notes` | student and module | Personal note |
| Engagement | `flashcards` | student and card | Repetition item |
| Engagement | `flashcard_reviews` | review of a card | Repetition history |
| Engagement | `badges` | badge definition | Award catalog |
| Engagement | `student_badges` | award to a student | Earned badge |
| Notifications | `notifications` | event for a recipient | In-app notice |
| Audit | `audit_logs` | privileged action | Administrative and export trail |

## 2. Relationships

Cardinality is written as `1:0..n`; participation states whether the child row can exist without
the parent, which is what the foreign key's nullability encodes.

| Parent → child | Cardinality | Participation | On delete | Reading |
| :--- | :--- | :--- | :--- | :--- |
| `users` → `accounts` | 1 : 1..n | child requires parent | cascade | A user has one credential row and may gain provider rows later |
| `users` → `sessions` | 1 : 0..n | child requires parent | cascade | Sessions die with the account |
| `users` → `classes` (`teacher_id`) | 1 : 0..n | child requires parent | restrict | A class without a teacher is not meaningful |
| `users` → `class_enrollments` | 1 : 0..n | child requires parent | restrict | Enrollment history outlives account deactivation |
| `academic_years` → `classes` | 1 : 0..n | child requires parent | restrict | Classes belong to a year |
| `subjects` → `cp_mappings` | 1 : 0..n | child requires parent | restrict | CP rows belong to a subject |
| `subjects` → `learning_modules` | 1 : 0..n | child requires parent | restrict | Modules belong to a subject |
| `cp_mappings` → `learning_modules` | 1 : 0..n | child optional | set null | A module may be authored before its CP row exists |
| `classes` → `class_codes` | 1 : 0..n | child requires parent | cascade | Codes are disposable |
| `classes` → `class_enrollments` | 1 : 0..n | child requires parent | restrict | History preserved |
| `classes` → `assessments` | 1 : 0..n | child requires parent | restrict | Assessments are class-scoped |
| `classes` → `assessment_attempts` | 1 : 0..n | child requires parent | restrict | Attempts carry the authorising class |
| `learning_modules` → `module_objectives` | 1 : 1..n | child requires parent | cascade | Objectives are parts of the module |
| `learning_modules` → `module_sections` | 1 : 1..n | child requires parent | cascade | Sections are parts of the module |
| `learning_modules` → `module_simulation_links` | 1 : 0..n | child requires parent | cascade | Links are parts of the module |
| `simulations` → `module_simulation_links` | 1 : 0..n | child requires parent | restrict | Catalog rows are disabled, not deleted |
| `module_objectives` → `module_simulation_links` | 1 : 0..n | child optional | set null | A link may precede objective mapping |
| `assessments` → `questions` | 1 : 1..n | child requires parent | cascade | Draft composition |
| `questions` → `question_options` | 1 : 4 | child requires parent | cascade | Exactly four options per item |
| `questions` → `question_indicators` | 1 : 1..n | child requires parent | cascade | Indicator set per item |
| `assessments` → `assessment_attempts` | 1 : 0..n | child requires parent | restrict | Attempts are history |
| `assessment_attempts` → `student_answers` | 1 : 0..n | child requires parent | cascade | Answers belong to one attempt |
| `questions` → `student_answers` | 1 : 0..n | child requires parent | restrict | Item deletion is blocked once answered |
| `question_options` → `student_answers` | 1 : 0..n | child optional | restrict | Unanswered items have no choice |
| `assessment_attempts` → `assessment_results` | 1 : 0..1 | child requires parent | cascade | Result exists once scored |
| `assessment_attempts` → `ai_evaluations` | 1 : 0..1 | child requires parent | cascade | At most one live evaluation per attempt |
| `assessments` → `retake_approvals` | 1 : 0..n | child requires parent | cascade | Approvals are per assessment and student |
| `ai_evaluations` → `remedial_sets` | 1 : 0..n | child requires parent | cascade | A set is derived from one evaluation |
| `remedial_sets` → `remedial_items` | 1 : 0..n | child requires parent | cascade | Items compose the set |
| `questions` → `remedial_items` | 1 : 0..n | child requires parent | restrict | Reuse does not delete items |
| `users` → `chat_sessions` | 1 : 0..n | child requires parent | cascade | Conversations are personal |
| `chat_sessions` → `chat_messages` | 1 : 0..n | child requires parent | cascade | Messages belong to a thread |
| `learning_modules` → `material_chunks` | 1 : 0..n | child requires parent | cascade | Chunks are derived content |
| `module_sections` → `material_chunks` | 1 : 0..n | child requires parent | cascade | Chunks derive from a section |
| `users` → `learning_events` | 1 : 0..n | child requires parent | cascade | Events are personal |
| `learning_modules` → `student_progress` | 1 : 0..n | child requires parent | cascade | Progress is per module |
| `simulations` → `simulation_attempts` | 1 : 0..n | child requires parent | restrict | Catalog rows persist |
| `flashcards` → `flashcard_reviews` | 1 : 0..n | child requires parent | cascade | History belongs to the card |
| `badges` → `student_badges` | 1 : 0..n | child requires parent | cascade | Awards follow the catalog |
| `users` → `notifications` | 1 : 0..n | child requires parent | cascade | Notices are personal |
| `subjects` → `classes` | 1 : 0..n | child requires parent | restrict | A class teaches one subject |
| `learning_modules` → `assessments` | 1 : 0..n | child optional | set null | An assessment may target a module |
| `users` → `assessment_attempts` | 1 : 0..n | child requires parent | restrict | The student is the owner of the attempt |
| `users` → `ai_calls` | 1 : 0..n | child optional | set null | Usage history survives account removal |
| `users` → `ai_evaluations` | 1 : 0..n | child requires parent | restrict | Feedback belongs to the evaluated student |
| `users` → `audit_logs` | 1 : 0..n | child optional | set null | The trail survives account removal |
| `users` → `flashcards` | 1 : 0..n | child requires parent | cascade | Cards are personal |
| `users` → `notes` | 1 : 0..n | child requires parent | cascade | Notes are personal |
| `users` → `retake_approvals` (`granted_by`) | 1 : 0..n | child requires parent | restrict | The granting teacher stays accountable |
| `users` → `simulation_attempts` | 1 : 0..n | child requires parent | cascade | Exploration is personal |
| `users` → `student_badges` | 1 : 0..n | child requires parent | cascade | Awards follow the student |
| `users` → `student_progress` | 1 : 0..n | child requires parent | cascade | Progress is personal |
| `learning_modules` → `chat_sessions` | 1 : 0..n | child optional | set null | A thread may start outside a module |
| `learning_modules` → `flashcards` | 1 : 0..n | child optional | set null | A card may be free-form |
| `learning_modules` → `notes` | 1 : 0..n | child optional | set null | A note may be module-scoped or general |
| `retake_approvals` → `assessment_attempts` (`used_by_attempt_id`) | 0..1 : 0..1 | child optional | set null | Records which attempt consumed the approval |

Standalone by design: `verifications` (keyed by identifier), `login_attempts` (keyed by identifier
hash), `ai_prompts` (keyed by key and version), `ai_quotas` (keyed by scope), `audit_logs`
(actor reference is nullable so an action survives account removal). None of them can be joined to
a student's identity without an explicit lookup, which is the intended separation.

## 3. Functional Dependencies

Each entity has exactly one candidate key in addition to its surrogate key, except where noted.
The determinant on the left determines every remaining attribute; no non-key attribute determines
another non-key attribute, which is what makes the model third normal form.

| Entity | Determinant | Notes |
| :--- | :--- | :--- |
| `users` | `username_nisn` for students, `email` for staff | Enforced by a role-conditional check, so exactly one identifier applies |
| `accounts` | `(provider_id, account_id)` | One credential row per user additionally restricted by a partial unique index |
| `sessions` | `token_hash` | Token hash, not the token |
| `class_codes` | `code` | Codes are globally unique to remove guessing value |
| `class_enrollments` | `(class_id, student_id)` where active | A removed enrollment keeps its row for history |
| `cp_mappings` | `(subject_id, cp_code)` | |
| `learning_modules` | `(subject_id, order_index)` | Ordering is a property of the subject |
| `module_objectives` | `(module_id, code)` | |
| `module_sections` | `(module_id, order_index)` | |
| `simulations` | `key` | Stable engine name |
| `module_simulation_links` | `(module_id, simulation_id)` | One link per simulation per module |
| `assessments` | none beyond `id` | Two assessments may share a title; scope is the class and window |
| `questions` | `(assessment_id, order_index)` | |
| `question_options` | `(question_id, label)` | Plus the rule that exactly one option is correct |
| `question_indicators` | `(question_id, indicator_code)` | |
| `assessment_attempts` | `(assessment_id, student_id, attempt_number)` | One in-progress attempt per student per assessment |
| `student_answers` | `(attempt_id, question_id)` | |
| `assessment_results` | `attempt_id` | |
| `ai_evaluations` | `attempt_id` | Revisions increment a counter on the same row |
| `remedial_sets` | `(evaluation_id, topic_tag)` | One proposal per weak topic |
| `remedial_items` | `(set_id, question_id)` | |
| `chat_sessions` | none beyond `id` | Multiple threads per student and module are allowed |
| `chat_messages` | none beyond `id` | Ordering by sequence |
| `ai_quotas` | `(scope, scope_id, period_start)` | |
| `material_chunks` | `(section_id, chunk_index)` | |
| `student_progress` | `(student_id, module_id)` | |
| `simulation_attempts` | none beyond `id` | Repeated exploration is expected |
| `notes` | `(student_id, module_id)` | One note per module |
| `flashcards` | none beyond `id` | Multiple cards per module |
| `badges` | `key` | |
| `student_badges` | `(student_id, badge_id)` | Composite primary key |
| `notifications` | `dedupe_key` | Unique by construction |
| `audit_logs` | none beyond `id` | Append-only |

## 4. Cross-Table Invariants

| # | Invariant | Enforced by |
| :--- | :--- | :--- |
| I-01 | Every attempt answers items that belong to the attempt's assessment | Composite foreign key `(question_id, assessment_id)` or a trigger-free service check plus a test; chosen mechanism recorded in the constraint document |
| I-02 | A result's `max_score` equals the sum of points of the assessment's questions | Scoring service computes it; a rescore recomputes both |
| I-03 | `student_answers.is_correct` matches `question_options.is_correct` for the selected option | Scoring service; verified by a consistency query in the test suite |
| I-04 | A student cannot attempt an assessment of a class they are not enrolled in | Ownership predicate plus `assessment_attempts.class_id` snapshot |
| I-05 | An evaluation references an attempt that belongs to its student | Composite check at insert; evaluation never created for a foreign attempt |
| I-06 | Notification `dedupe_key` encodes kind and entity, so an event notifies once | Unique index |
| I-07 | A published module has at least one section and one objective | Publication service validates before commit |
| I-08 | A published assessment has at least one question with exactly one correct option | Publish-time validation, plus the partial unique index on correct options |
| I-09 | Chunks exist only for published modules | Publication transaction deletes chunks on archive |
| I-10 | Every attempt's `class_id` equals the assessment's `class_id` | Written once at insert from the assessment; a trigger is not required because the column is immutable by policy |

## 5. Normalization and Consistency Review

| Check | Result |
| :--- | :--- |
| Every table has a primary key | Pass, 43 of 43 |
| Every foreign key references a primary or unique key | Pass |
| No many-to-many relation lacks a join table | Pass: enrollment, simulation links, question indicators, remedial items, student badges are join tables |
| Every non-key attribute depends on the whole key | Pass; composite keys are `(parent, ordinal)` or `(parent, child)` with no partial dependency |
| No transitive dependency | Pass; the four denormalisations are enumerated with a repair path in `DATABASE-DESIGN.md` §13 |
| Every required entity from the prompt is present | Pass, 24 of 24 mapped in `DATABASE-DESIGN.md` §2 |
| Every edge in the diagram appears in this table, and every relationship here appears in the diagram | Pass, 56 edges over 43 entities |
| Answer key reachable only through option rows | Pass, single column with no exposure path in the student projection |
| AI feedback traceable to an attempt | Pass, `ai_evaluations.attempt_id` unique and not nullable |

Two deliberate modelling choices that a reviewer may question:

1. `assessment_results` is a separate table rather than columns on the attempt, because a rescore
   with a new algorithm version must not overwrite the historical computation metadata, and
   analytics reads results without reading answer rows.
2. `ai_evaluations` is unique per attempt and revised in place rather than versioned by rows, so
   the student sees one answer; the audit trail lives in `ai_calls`, which records every attempt
   including discarded outputs.

## 6. Rendering

`ERD.mmd` is a raw Mermaid `erDiagram` with no code fence, so a Mermaid-capable viewer or CLI can
consume it directly. Attribute types are abbreviated to Mermaid's identifier form (`vector`,
`jsonb`, `timestamptz`) and enum columns show the enum name as the type. The diagram intentionally
shows keys and discriminating columns only; a complete render with every column would be
unreadable at the width of a page.

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-05