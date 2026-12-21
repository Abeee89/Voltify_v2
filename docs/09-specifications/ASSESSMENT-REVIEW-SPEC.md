# Assessment Review Feature Specification

Milestone: M05
Owner: Student (own-attempt review); the teacher review surface is teacher-owned
Requirement IDs: FR-ASSESS-007

## Purpose

A student must be able to see their own choices during an open assessment without learning the
answer key, and only after the assessment closes may the same review show the correct option and
the misconception attached to a wrong choice. An owning teacher may inspect the class attempt
results only under the same closure rule. The observable outcome is one key-free projection for an
open attempt, a student review projection that adds `correct_option_id` and the selected wrong
option's `distractor_diagnosis` only after closure and a non-open attempt, and a teacher results
projection whose key columns appear only after closure. It moves the assessment review and
security criteria of `PRD.md` §3.5 and `AUTH-RBAC.md` §5/A-10.

## Actors

| Actor | Role in this feature | Access boundary |
| :--- | :--- | :--- |
| Student | Reviews their own attempt at `/siswa/asesmen/<id>/hasil` or `/siswa/umpan-balik/<attemptId>` | RD-ASSESS-02/04 — role `student` **and** `assessment_attempts.student_id = $actor`; a foreign attempt is `NOT_FOUND` |
| Teacher | Reviews an attempt of a class they own at `/guru/asesmen/<id>` | RD-ASSESS-03 — role `teacher` **and** `assessment_attempts.class_id = classes.id AND classes.teacher_id = $actor AND classes.archived_at IS NULL`; a foreign or archived class is `NOT_FOUND`; keys only after the assessment closes |
| Admin | No read surface in this feature | `FORBIDDEN` |

## Requirement IDs

| ID | Requirement (short form, from PRD.md) | Priority (MUST / SHOULD / MAY) |
| :--- | :--- | :--- |
| FR-ASSESS-007 | Student reviews own answers, and correct answers only after the assessment closes | MUST |

## User Flow

```mermaid
flowchart TD
    A[/siswa/asesmen/<id>/hasil or teacher review/] --> B[reviewAttempt(actor, attemptId)]
    B --> C{actor role student or teacher?}
    C -->|admin| X[403 FORBIDDEN]
    C -->|student| D{attempt.student_id = actor?}
    C -->|teacher| E{attempt.class_id owned and class not archived?}
    D -->|no| N[404 NOT_FOUND]
    E -->|no| N
    D -->|yes| S{keysRevealed: assessment closed AND attempt not in_progress?}
    E -->|yes| T{isClosed: assessment closed or archived?}
    S -->|no| P1[projectReview: own selections, safe options only]
    S -->|yes| P2[projectReview: correct_option_id plus selected wrong diagnosis]
    T -->|no| P3[projectTeacherResults: safe options only]
    T -->|yes| P4[projectTeacherResults: is_correct and all wrong-option diagnoses]
    P1 --> R[non-recomputing stored result passthrough]
    P2 --> R
    P3 --> R
    P4 --> R
```

## Acceptance Criteria

- FR-ASSESS-007: `projectAttemptItems` returns option objects with exactly
  `{ id, label, text_markdown }` and item objects with `{ id, order_index, stem_markdown, points,
  options }`. The SQL projection used for an open attempt selects no `is_correct` or
  `distractor_diagnosis` column, and the serialized response contains neither those keys nor any
  diagnosis value (`A-10`, `SEC-AZ-06`).
- FR-ASSESS-007: before closure, `projectReview` returns the caller's own selections
  (`selected_option_id`) and safe options only; `correct_option_id` is absent and no option
  carries a `distractor_diagnosis`, even if the stored rows contain key columns.
- FR-ASSESS-007: after closure, `projectReview` adds `correct_option_id` to each item and adds
  `distractor_diagnosis` only to the selected wrong option; an unselected wrong option and a
  correctly selected option carry no diagnosis property.
- FR-ASSESS-007: a closed assessment never reveals a key to a student whose own attempt is still
  `in_progress` (`keysRevealed` requires both assessment closure and a non-open attempt).
- FR-ASSESS-007: `projectTeacherResults` withholds `is_correct` and every diagnosis while the
  assessment is open; after closure it exposes the correct option and each wrong option's
  diagnosis.
- `reviewAttempt` returns `keys_revealed` and `items` from the single projection selected for the
  caller, plus the stored result returned verbatim through `projectStoredResult` (U-517). The
  read path performs no score arithmetic; all score arithmetic remains in `scoring.ts`.
- `reviewAttempt` returns `NOT_FOUND` for a foreign teacher, a foreign student, a missing attempt
  or a malformed attempt id; the answer is byte-identical to an attempt that never existed.
- `reviewAttempt` returns `FORBIDDEN` for an admin actor; a student or teacher path is decided
  inside the module function, never in a component (`NFR-SEC-002`).

## Error and Empty States

| Condition | User-visible behaviour (Indonesian) | Server behaviour (code + log) |
| :--- | :--- | :--- |
| Attempt id is malformed, missing, or not visible to the caller | "Data yang Anda cari tidak ditemukan atau bukan milik Anda." | 404 `NOT_FOUND`, no `fields` |
| Caller is an admin (or an unknown role) | "Anda tidak memiliki akses ke halaman atau tindakan ini." | 403 `FORBIDDEN` |
| Assessment is still open and the student has a submitted attempt | Review renders own selections and options without keys | 200 projection with `keys_revealed: false`; no key fields selected |
| Assessment is closed but the student's attempt is still `in_progress` | Review renders own selections and options without keys | 200 projection with `keys_revealed: false`; no key fields selected |
| Assessment is closed and the student's attempt is submitted/expired/voided | Review renders `correct_option_id` and the selected wrong option's diagnosis | 200 projection with `keys_revealed: true`; unselected diagnoses withheld |
| Teacher reviews an attempt while the assessment is open | Teacher review renders safe options only | 200 projection with `keys_revealed: false`; no key fields selected |
| Teacher owns the class and the assessment is closed | Teacher review renders the key columns and wrong-option diagnoses | 200 projection with `keys_revealed: true` |
| Attempt has no stored result row | Review still returns its item projection; `result` is `null` | 200; no synthetic score row is created |
| Student has no attempt for the assessment | No review payload for that attempt | 404 `NOT_FOUND` at the read surface; E2E page guard DEFERRED |

The `message` of every refusal is the catalogue sentence of `API-ERROR-HANDLING.md` §5 for its
code; ownership misses never reveal whether the attempt exists.

## Data Touched

| Entity | Operation | Ownership rule enforced |
| :--- | :--- | :--- |
| `assessment_attempts` | read (`id`, `assessment_id`, `class_id`, `student_id`, `status`) | student owns the attempt; teacher's class must be owned and not archived (`AUTH-RBAC.md` §5) |
| `assessments` | read (`status`, `closes_at`) | joined through the attempt's assessment; used only for closure gating |
| `classes` | read (`teacher_id`, `archived_at`) | teacher ownership predicate; archived classes are excluded |
| `questions` | read (`id`, `order_index`, `stem_markdown`, `points`) | belongs to the attempt's assessment; ordered by `order_index` |
| `question_options` | read safe columns always; `is_correct`/`distractor_diagnosis` only when the projection gate is open | safe column list is `{ id, label, text_markdown }`; key columns are selected only after `keysRevealed`/`isClosed` |
| `student_answers` | read (`selected_option_id`) | scoped to `attempt_id`; `student_answers.is_correct` is never selected by the review query |
| `assessment_results` | read aggregate columns | scoped to the reviewed attempt; returned through `projectStoredResult` without arithmetic |

No write occurs on the review path. `assessment_results` remains the single stored score row
written by submission.

## Tests

| Level | Test | Requirement covered |
| :--- | :--- | :--- |
| Unit (Vitest) | `tests/unit/assessment/projection.test.ts` — U-512 open-attempt key-free serialization | FR-ASSESS-007, `A-10` |
| Unit (Vitest) | `tests/unit/assessment/projection.test.ts` — U-513 review truth table (pre-closure, in-progress, post-closure, selected wrong only, teacher gating) | FR-ASSESS-007 |
| Unit (Vitest) | `tests/unit/assessment/projection.test.ts` — U-517 stored-result passthrough and untouched item points | FR-ASSESS-007, `NFR-DATA-001` |
| Integration | `tests/integration/assessment/attempts.test.ts` — I-512 review gating, ownership refusals and `A-10` serialized scan | FR-ASSESS-007, `A-10`, `SEC-AZ-06`; BLOCKED without `DATABASE_URL` |
| Integration | `tests/integration/assessment/attempts.test.ts` — I-508 tamper and fresh-read isolation | `NFR-DATA-001`, `SEC-DATA-01`; BLOCKED without `DATABASE_URL` |
| E2E (Playwright) | `tests/e2e/` assessment review journeys | DEFERRED with the M00 scaffold (E-501..E-503) |

## Dependencies

| Dependency | Type | Notes |
| :--- | :--- | :--- |
| `FR-ASSESS-005` | requirement | attempts and their status drive `keysRevealed` |
| `FR-ASSESS-006` | requirement | stored result row returned verbatim on review |
| `modules/assessment/policy.ts` `isClosed`/`keysRevealed` | module | pure closure predicates; server clock only |
| `modules/assessment/scoring.ts` | module | the only owner of score arithmetic |
| `DATABASE-CONSTRAINTS.md` §7 | data rule | key projection is a column-list guarantee, not a post-filter |
| `M00` scaffold pages | UI | RD-ASSESS-02/03/04 page rendering is DEFERRED; the module projection is covered by U-512/U-513/I-512 |

---

Status: DRAFT
Owner: Research Student
Last Updated: 2026-12-21
