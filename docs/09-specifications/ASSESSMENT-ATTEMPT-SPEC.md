# Assessment Attempt Feature Specification

Milestone: M05
Owner: Teacher (authoring, publication, retake); the attempt path is student-facing
Requirement IDs: FR-ASSESS-001, FR-ASSESS-002, FR-ASSESS-003, FR-ASSESS-004, FR-ASSESS-005, FR-ASSESS-006, FR-ASSESS-008, FR-ASSESS-009, FR-ASSESS-010

## Purpose

An assessment exists only when a teacher can author diagnosed multiple-choice items, publish one
of three assessment types to one class, and let enrolled students take one server-tracked attempt
at a time. The observable outcome is a published assessment whose items carry a mandatory
misconception diagnosis for every wrong option, a single active attempt per student with a
server-computed expiry, and a deterministic score stored once from the stored answer rows. It
moves the assessment authoring, attempt and deterministic scoring criteria of `SUCCESS-METRICS.md`
and `PRD.md` §3.5.

Question-bank filters, item reuse and per-item distribution (`FR-ASSESS-008`, `FR-ASSESS-010`)
are implemented as actor-based module operations in `listQuestionBank`, `reuseQuestion` and
`getItemDistribution` (see `ASSESSMENT-API-SPEC.md`), with pure helpers in `bank.ts` and
`distribution.ts`. Student review and answer-key projection are specified in
`ASSESSMENT-REVIEW-SPEC.md`.

## Actors

| Actor | Role in this feature | Access boundary |
| :--- | :--- | :--- |
| Teacher | Authors metadata, questions and four options; publishes or closes an assessment; voids an attempt; grants a retake; lists/reuses their question bank and reads per-item distribution | `AUTH-RBAC.md` §4 OP-ASSESS-01..07, OP-ASSESS-10 — role `teacher` **and** `assessments.class_id = classes.id AND classes.teacher_id = $actor AND classes.archived_at IS NULL`; a foreign or archived assessment is `NOT_FOUND`; the C05-06 module operations reuse the same ownership predicate and add no OP id |
| Student | Starts and submits their own attempt | OP-ASSESS-08/09 — role `student`; start requires a live enrollment in the assessment's class, submit requires `assessment_attempts.student_id = $actor` |
| Admin | No role in this feature | The assessment operations answer `FORBIDDEN` for `admin` |

## Requirement IDs

| ID | Requirement (short form, from PRD.md) | Priority (MUST / SHOULD / MAY) |
| :--- | :--- | :--- |
| FR-ASSESS-001 | Teacher authors multiple-choice items with a topic tag and cognitive level C1–C4 | MUST |
| FR-ASSESS-002 | Every wrong option carries the misconception it represents | MUST |
| FR-ASSESS-003 | Assessments exist as pretest, quiz or posttest and the type is immutable after the first attempt | MUST |
| FR-ASSESS-004 | Teacher publishes, schedules and unpublishes an assessment for one class | MUST |
| FR-ASSESS-005 | A student attempt has a server-tracked start time, a fixed item set and a single active attempt | MUST |
| FR-ASSESS-006 | Scoring is deterministic and computed on the server | MUST |
| FR-ASSESS-008 | Teacher filters their own question bank by topic tag and cognitive level and reuses a question into a draft assessment | MUST |
| FR-ASSESS-009 | Submission is idempotent and retakes happen only with teacher approval | SHOULD |
| FR-ASSESS-010 | Teacher sees per-item option distribution with counts, shares and an explicit unanswered bucket over submitted attempts | MUST |

## User Flow

```mermaid
flowchart TD
    A[/guru/asesmen/] --> B[action:assessment.saveMeta / saveQuestion / saveOptions]
    B --> C{owned class and draft assessment?}
    C -->|no| E[FORBIDDEN or NOT_FOUND / CONFLICT]
    C -->|yes| D[assessment, question and four-option rows]
    D --> F[action:assessment.publishAssessment]
    F --> G{at least one question, four options each, one correct, closes_at future?}
    G -->|no| E2[422 VALIDATION_FAILED with per-question fields]
    G -->|yes| H[published_at set; M10 notification contract called]
    H --> I[/siswa/asesmen/<id>/]
    I --> J[action:assessment.startAttempt]
    J --> K{live enrollment, published, inside window?}
    K -->|no| E3[NOT_FOUND or ASSESSMENT_CLOSED]
    K -->|yes| L{open attempt exists?}
    L -->|yes| M[return existing attempt with key-free items]
    L -->|no| N[one attempt row, expiry = min(closes_at, start + limit)]
    N --> O[action:assessment.submitAttempt]
    O --> P{attempt owned and not voided?}
    P -->|no| E4[NOT_FOUND or CONFLICT]
    P -->|yes| Q[store answers, call scoreAttempt over stored rows, write one result]
    Q --> R[return stored result]
    R --> S[action:assessment.grantRetake by owning teacher]
    R --> T[listQuestionBank and reuseQuestion]
    S --> T
    T --> U[getItemDistribution]
```

## Acceptance Criteria

- FR-ASSESS-001: every saved question carries one approved `topic_tag` and one `cognitive_level`
  value; an item without either is refused with a field-level `VALIDATION_FAILED` message and a
  saved question is read back with its four options and indicators.
- FR-ASSESS-002: every wrong option carries a `distractor_diagnosis` of 10–200 characters, the
  correct option carries no diagnosis, and the database check
  `question_options_diagnosis_rule` rejects any row that violates that rule.
- FR-ASSESS-003: `saveMeta` accepts one of `pretest`, `quiz`, `posttest`; changing `type` after any
  attempt exists answers `CONFLICT` with "Jenis asesmen tidak dapat diubah setelah ada peserta yang
  mencoba.".
- FR-ASSESS-004: `publishAssessment` refuses a draft with no questions or with a question that
  does not have four options and exactly one correct option, sets `published_at`, calls the
  injected `notifyAssessmentPublished(tx, { assessmentId, classId })` inside the transaction and is
  idempotent for an already-published assessment; `closeAssessment` marks a published assessment
  `closed` without moving any open attempt's own expiry.
- FR-ASSESS-005: `startAttempt` is available only to a live enrollment of the assessment's
  class; it sweeps expired in-progress attempts, returns the existing open attempt with
  `outcome: 'existing'`, snapshots `class_id`, computes `expires_at` as the earlier of
  `assessments.closes_at` and `started_at + time_limit_seconds`, and returns items in
  `order_index` order through `projectAttemptItems`.
- FR-ASSESS-005: a past `expires_at` flips an in-progress attempt to `expired` on the next start
  or submission; a client-supplied time is ignored because the server clock is the only clock.
- FR-ASSESS-006: `submitAttempt` stores one `student_answers` row per item and exactly one
  `assessment_results` row; `scoreAttempt` computes the score from stored question points and
  stored answers in integer hundredths, with `max_score` at scoring time, `correct_count`,
  `total_count`, a half-up two-decimal percentage and `algorithm_version = scoring@1.0.0`.
- FR-ASSESS-009: replaying a submission with the same `idempotency_key` returns the stored result
  without writing; a different key returns `CONFLICT` carrying the stored result; a retake starts
  only after `grantRetake` created a pending approval and consumes it in the same transaction.
- OP-ASSESS-01..04: an authoring write after publication answers `CONFLICT` with "Asesmen yang
  bukan draf tidak dapat diubah."; a question or option already used by an attempt cannot be
  deleted and answers `CONFLICT`; `saveOptions` replaces all four options atomically.
- OP-ASSESS-10: `voidAttempt` requires a reason of 10–300 characters, keeps the stored result row
  and moves only the attempt to `voided`.
- An attempt payload returned by `startAttempt` never contains an `is_correct` or
  `distractor_diagnosis` column (`A-10`, `NFR-SEC-002`).
- FR-ASSESS-008: `listQuestionBank` returns only the owning teacher's questions from
  non-archived classes with exact optional `topic_tag` and `cognitive_level` equality filters;
  `reuseQuestion` copies stem, topic, cognitive level, points, indicators and options into fresh
  rows of an owned draft assessment (new ids, `order_index` appended, source untouched), refuses a
  non-draft target with `CONFLICT`, foreign/missing rows with `NOT_FOUND`, and a non-teacher with
  `FORBIDDEN`.
- FR-ASSESS-010: `getItemDistribution` is available only to the owning teacher; the denominator
  is the count of `submitted` attempts (in-progress, expired and voided attempts excluded); each
  item reports option counts and shares plus `unanswered`, option counts plus unanswered equal the
  submitted count, the shares sum to 1 (or 0 when no attempt was submitted), and no answer key is
  returned.

## Error and Empty States

| Condition | User-visible behaviour (Indonesian) | Server behaviour (code + log) |
| :--- | :--- | :--- |
| Assessment/class is foreign, missing or archived for a teacher | "Data yang Anda cari tidak ditemukan atau bukan milik Anda." | 404 `NOT_FOUND`, no `fields` |
| A student calls a teacher operation | "Anda tidak memiliki akses ke halaman atau tindakan ini." | 403 `FORBIDDEN` |
| Student is not enrolled in the assessment's class, or the assessment is not published | "Data yang Anda cari tidak ditemukan atau bukan milik Anda." | 404 `NOT_FOUND`, no `fields` |
| Student starts outside the assessment window | "Asesmen sudah ditutup." | `ASSESSMENT_CLOSED` |
| Assessment has no questions, a question lacks four options, or lacks one correct option | "Periksa kembali data yang Anda isi." with per-question clauses from `publicationProblems` | 422 `VALIDATION_FAILED`, `fields.*` |
| Publish time is not in the future | "Waktu tutup asesmen harus di masa depan." | 422 `VALIDATION_FAILED`, `fields.closes_at` |
| Closing a draft, or publishing a closed/archived assessment | "Asesmen yang belum terbit tidak dapat ditutup." / "Asesmen sudah ditutup atau diarsipkan." | 409 `CONFLICT`, `fields.assessment_id` |
| Authoring a non-draft assessment | "Asesmen yang bukan draf tidak dapat diubah." | 409 `CONFLICT`, `fields.question_id`/`fields.assessment_id` |
| Changing assessment type after an attempt exists | "Jenis asesmen tidak dapat diubah setelah ada peserta yang mencoba." | 409 `CONFLICT`, `fields.type` |
| Reusing a question into a non-draft assessment | "Asesmen yang bukan draf tidak dapat diubah." | 409 `CONFLICT`, `fields.target_assessment_id` |
| Invalid bank filter, or malformed reuse ids | "Periksa kembali data yang Anda isi." | 422 `VALIDATION_FAILED`, `fields.*` |
| Distribution requested with malformed/foreign/missing assessment id | "Data yang Anda cari tidak ditemukan atau bukan milik Anda." | 404 `NOT_FOUND`, no `fields` |
| Distribution with no submitted attempts yet | Zero counts and zero shares for every option and `unanswered` | 200-shaped result, `submitted_attempts: 0` |
| Deleting a question or option retained by answers | "Soal atau pilihan ini sudah dipakai pada percobaan siswa." | 409 `CONFLICT`, `fields.question_id` / `fields.options` |
| Submit a voided attempt, or submit with a different idempotency key | "Percobaan yang dibatalkan tidak dapat dikumpulkan." / "Percobaan ini sudah dikumpulkan dengan kunci idempotensi yang berbeda." | 409 `CONFLICT`, stored result carried for the key conflict |
| Submit after expiry with no saved answer | "Asesmen sudah ditutup." | `ASSESSMENT_CLOSED`; attempt becomes `expired` |
| Retake requested while an approval is pending | "Izin mengulang untuk siswa ini masih menunggu dipakai." | 409 `CONFLICT`, `fields.student_id` |
| Student already has a closed attempt and no pending approval | "Siswa sudah menyelesaikan percobaan ini dan belum memiliki izin mengulang." | 409 `CONFLICT`, `fields.assessment_id` |
| Void a terminal/voided attempt with an invalid transition | "Percobaan dengan status ini tidak dapat dibatalkan." | 409 `CONFLICT`, `fields.attempt_id` |
| Valid request with no items yet | Start is refused by publication validation; no empty attempt is created | 422 `VALIDATION_FAILED` / `NOT_FOUND` as above |

## Data Touched

| Entity | Operation | Ownership rule enforced |
| :--- | :--- | :--- |
| `assessments` | insert / read / update (`status`, timestamps, metadata) | teacher owns the class (`classes.teacher_id = $actor AND classes.archived_at IS NULL`) |
| `questions`, `question_options`, `question_indicators` | insert / read / update / delete while draft; bank read; reuse copies into a draft | the question's assessment belongs to an owned, non-archived class; draft writes and reuse target refuse a non-draft assessment; source rows are never shared |
| `assessment_attempts` | insert / read / update (`status`, `submitted_at`, `submit_idempotency_key`); distribution read | student owns the attempt; teacher reaches attempts only through an owned class; distribution counts only `submitted` attempts |
| `student_answers` | insert / read; distribution read | the attempt belongs to the submitting student; question and option ids must belong to the attempt's assessment; distribution reads answers of submitted attempts only |
| `assessment_results` | insert / read (one row per attempt) | written only inside the locked submission transaction; fresh reads use `projectStoredResult` |
| `retake_approvals` | insert / read / update (`used_by_attempt_id`) | teacher owns the class; student enrollment and an existing attempt are checked before grant |
| `classes`, `class_enrollments` | read | teacher class ownership or student live enrollment is checked inside the query |
| `learning_modules` | read (optional `module_id`) | module reference is stored by foreign key; `saveMeta` validates the module exists |

`audit_logs` does not exist in this repository (F-126), so publication, closure, question delete,
attempt void and retake grant do not write an audit row yet; the gap is recorded in the chapter
reports. The M10 `notifications` table is not built, so publication takes the injected
`notifyAssessmentPublished` contract and fails closed when no writer is supplied.

## Tests

| Level | Test | Requirement covered |
| :--- | :--- | :--- |
| Unit (Vitest) | `tests/unit/assessment/schema.test.ts` — U-506..U-508, item and option validators | FR-ASSESS-001, FR-ASSESS-002, FR-ASSESS-003 |
| Unit (Vitest) | `tests/unit/assessment/publication.test.ts` — publication completeness and closure rules | FR-ASSESS-004 |
| Unit (Vitest) | `tests/unit/assessment/policy.test.ts` — U-510, U-511 timing predicates and state machine | FR-ASSESS-005, FR-ASSESS-009 |
| Unit (Vitest) | `tests/unit/scoring/score.test.ts` — U-501..U-505 deterministic scoring | FR-ASSESS-006 |
| Integration | `tests/integration/assessment/attempts.test.ts` — I-504..I-507, I-509..I-511, I-508 tamper | FR-ASSESS-005, FR-ASSESS-006, FR-ASSESS-009; BLOCKED without `DATABASE_URL` |
| Unit (Vitest) | `tests/unit/assessment/bank.test.ts` — U-514 bank filter, U-516 reuse clone payload | FR-ASSESS-008 |
| Unit (Vitest) | `tests/unit/assessment/distribution.test.ts` — U-515 per-item counts, shares, unanswered and attempt-status exclusions | FR-ASSESS-010 |
| Integration | `tests/integration/assessment/bank-distribution.test.ts` — I-513 distribution and I-514 bank/reuse | FR-ASSESS-008, FR-ASSESS-010; BLOCKED without `DATABASE_URL` |
| Integration | `tests/integration/assessment/review.test.ts` or the I-512 case in `attempts.test.ts` — key-free closure gate | FR-ASSESS-007, `A-10`; BLOCKED without `DATABASE_URL` |
| E2E (Playwright) | `tests/e2e/` assessment journeys | DEFERRED with the M00 scaffold and current test-plan row E-501..E-503 |

## Dependencies

| Dependency | Type | Notes |
| :--- | :--- | :--- |
| `FR-AUTH-005` | requirement | every operation resolves an active actor server-side |
| `FR-CLASS-001` | requirement | class ownership and student enrollment predicates come from the class module |
| `M01` identity and session guards | module | `requireRole` and `Actor` are the only entry point to the service |
| `modules/classes` `isEnrolled`/ownership predicates | module | start eligibility and teacher scope |
| `M10` `notifyAssessmentPublished` | module contract | injected at publication; M10 table does not exist yet |
| `assessment` schema migration `0007_careless_mephistopheles` | data | eight tables, four enums, checks and partial unique indexes |
| `f-126` `audit_logs` | pending table | audit rows for publish/close/delete/void/retake remain PARTIAL |

---

Status: DRAFT
Owner: Research Student
Last Updated: 2026-12-21
