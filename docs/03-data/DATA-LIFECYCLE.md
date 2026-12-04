# Data Lifecycle

Stage: 3 — Data Design
Scope: how each entity family is created, changed, archived and eventually removed, with the
retention window and the mechanism that enforces it. Deletion rules are in
`DATABASE-CONSTRAINTS.md` §3; this document is about policy over time.

## 1. Lifecycle Model

| Entity family | Created by | Mutable while | Archived by | Removed by |
| :--- | :--- | :--- | :--- | :--- |
| Accounts (`users`, `accounts`) | Admin, or teacher for students | Any time, with audit for role and status | `status = 'inactive'` | Erasure procedure (§4) |
| Sessions | Sign-in | Not mutable; revoked or expired | `revoked_at` | Purge on expiry (§5) |
| Academic year, subject, CP rows | Admin | Before any dependent row is published | New active year | Not removed; deactivated |
| Classes | Teacher | Until archived | `archived_at` at year end | Not removed while history exists |
| Class codes | Teacher | Until revoked or expired | `revoked_at` | Delete is allowed once expired and unused |
| Enrollments | Student join, teacher add | Not mutable; removal is a timestamp | `removed_at` | Not removed |
| Modules, objectives, sections | Teacher | While draft; corrected through a new published revision | `status = 'archived'` | Draft deletion only |
| Simulations | Seeded catalog | Version bump records a new engine version | `is_enabled = false` | Not removed |
| Assessments, questions, options, indicators | Teacher | While draft; published items are frozen and corrected by replacement | `status = 'archived'` | Draft deletion only |
| Attempts, answers, results | Student submission | Never; a rescore writes a new `algorithm_version` | `status = 'voided'` by an audited teacher action | Not removed |
| Evaluations, remedial sets | Feedback generation | `revision` increments on regeneration | Superseded by a newer revision | Follows the attempt |
| Conversations, messages | Tutor use | Append-only | Year end | Purge per §5 |
| Events and progress | Activity | Append-only; `student_progress` is a projection | Year end | Purge per §5 |
| Notes, flashcards, reviews | Student | Any time | Year end | Follows the student |
| Notifications | Events | `read_at` only | Year end | Purge per §5 |
| Audit logs | Privileged actions | Never | Never | Retention expiry only |

## 2. Deterministic Transitions

| Transition | Rule | Guard |
| :--- | :--- | :--- |
| Module draft to published | Requires at least one objective and one section; writes chunks in the same transaction | Service check plus `S-06` |
| Module published to archived | Deletes chunks; existing progress rows stay | Publication service |
| Assessment published | Requires at least one question, four options per question, one correct option per question, and a future close time | Service check plus `S-07` |
| Assessment published to closed | Happens when `closes_at` passes or a teacher closes it early; attempts already open keep their own expiry | Server clock |
| Attempt in progress to submitted | Answers are written, result is computed, notification is inserted, all in one transaction | `SELECT ... FOR UPDATE` |
| Attempt in progress to expired | An attempt whose `expires_at` has passed is scored on the answers it holds when submission is attempted, and marked `expired` | Server clock |
| Evaluation stored | One row per attempt; regeneration increments `revision` and is recorded in `ai_calls` | Unique attempt reference |
| Year rollover | The active academic year changes, classes are archived, new class codes are issued | Admin action, audited |

## 3. Retention Schedule

| Table | Retain for | Then | Rationale |
| :--- | :--- | :--- | :--- |
| `sessions` | Until expiry plus 30 days | Delete | No value after revocation; keeps the table small |
| `verifications` | Until expiry plus 7 days | Delete | Single-use tokens |
| `login_attempts` | 90 days | Delete | Throttle window is minutes; the rest is abuse review |
| `learning_events` | One academic year plus the research period | Delete after the thesis defense unless the school extends | Volume driver; aggregate progress survives |
| `student_progress` | One academic year | Delete with events | Derived |
| `assessment_attempts`, `student_answers`, `assessment_results` | Through the academic year and the research period | Archive to a frozen export, then delete on school instruction | Grades and research evidence |
| `ai_evaluations`, `remedial_sets` | With their attempts | Same as attempts | Feedback without its attempt is noise |
| `chat_messages`, `chat_sessions` | One academic year | Delete | Personal text, low long-term value |
| `ai_calls` | One year | Delete | Cost analysis window |
| `notifications` | One year | Delete | Inbox is ephemeral |
| `audit_logs` | Two years | Delete | Longer than any other record because it answers "who changed this" |
| `material_chunks` | Life of the published module revision | Delete on archive | Derived from content |
| `notes`, `flashcards`, `flashcard_reviews` | One academic year | Delete | Personal study aids |
| `users`, `classes`, `enrollments` | While the school needs the record | Deactivate, then erase on request | Institutional record |

## 4. Erasure of a Person

Two procedures, chosen by consent recorded at enrollment.

| Procedure | Steps | Effect |
| :--- | :--- | :--- |
| Pseudonymisation (default for research data) | Replace `users.name` and `users.username_nisn` with a pseudonym, delete `accounts`, revoke `sessions`, remove enrollment, keep attempts and results | Grades remain attributable to a code held offline; no direct identifier remains in the database |
| Full erasure (on explicit request, no research consent) | Export the rows for the school record, void attempts, delete the attempts (cascading answers, results, evaluations), delete conversations, notes, cards, notifications, then delete the user | Nothing personal remains; aggregate counts change and the audit log records the erasure by identifier only |

Full erasure is a deliberate, audited administrative operation, not a route. It is not exposed in
version 1 because `SCOPE.md` excludes account deletion self-service, and because an erasure must be
witnessed by the school.

## 5. Purge and Maintenance

There is no scheduler in the architecture (ADR-0009), so retention is enforced by an
operator-invoked maintenance script with a documented runbook.

| Property | Rule |
| :--- | :--- |
| Script location | `platform/maintenance/purge.ts`, run from an operator machine against the direct connection string |
| Invocation | Manual, at the end of each semester and after the research period |
| Idempotency | Each purge deletes by a time predicate, so a repeat run is a no-op |
| Safety | `--dry-run` is the default; deletion requires `--apply` and prints row counts per table before committing |
| Logging | One `audit_logs` row per run with table names and counts, no personal data |
| Order | Derived tables first (`material_chunks`, `learning_events`, `notifications`), then the rows that reference them |

## 6. Backup and Restore

| Property | Value |
| :--- | :--- |
| Mechanism | Neon point-in-time restore within the project's retention window |
| Drill | One restore into a disposable branch per semester, verified by row counts and a sign-in smoke test |
| Restore rule | A restore point is never used to recover a single row while production is live; the row is corrected forward with an audited statement |
| Schema and data together | A migration is applied to every environment before the backup window advances, so a restore never lands on a schema the application cannot read |

## 7. Research Export

| Rule | Detail |
| :--- | :--- |
| Purpose | Analysis for the thesis, never a production feature |
| Content | Anonymised attempts, results, evaluation outcomes and self-report responses |
| Excluded | Names, usernames, NISN, email, chat text, IP hashes |
| Identifier | A per-export salted hash of the student identifier, stable within one export, never across exports |
| Handling | The salt and the mapping are kept outside the repository; the CSV is stored in the research archive only |
| Approval | Recorded in `audit_logs` as `export.attempts` with the requesting user and the window |

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-05