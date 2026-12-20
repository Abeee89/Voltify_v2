# C05-02 Implementation Report: Publication and Scheduling to One Class

**Chapter:** C05-02 (T05-003; `FR-ASSESS-004`)
**Milestone:** M05 — Assessment
**Date:** 2026-12-20
**Status:** IMPLEMENTED — verification PARTIAL / BLOCKED on the disposable Neon branch, the
missing `notifications` writer (M10) and the missing `audit_logs` table (F-126). M05 is not
complete.

## 1. Summary

| Task | Delivered |
| :--- | :--- |
| T05-003 | `publishAssessment` with S-07 validation and a per-question failure list, `published_at`, injected `notifyAssessmentPublished(tx, { assessmentId, classId })`, `notified`, and idempotent repeat calls; `closeAssessment` sets `status = 'closed'` without writing `assessment_attempts.expires_at` |

The pure S-07 rule is `publicationProblems`, exported with the same field/message shape the
service maps to `AppError.fields`. The boundary validators are `parsePublishAssessment` and
`parseCloseAssessment`.

## 2. Files Created

| File | Purpose |
| :--- | :--- |
| `tests/unit/assessment/publication.test.ts` | S-07 empty set, valid set, per-question failures and the publish/close request shapes; 4 tests |
| `tests/integration/assessment/publication.test.ts` | I-503; 6 tests, self-skipping without `DATABASE_URL` and `AUTH_SECRET` |
| `docs/10-tasks/milestones/M05/IMPLEMENTATION-C05-02.md` | This report |

No migration was generated: C05-02 adds no table or column.

## 3. Files Modified

| File | Change | Reason |
| :--- | :--- | :--- |
| `modules/assessment/schema.ts` | `PublicationItem`/`PublicationProblem`, the four S-07 messages, `publicationProblems`, `publishAssessmentSchema`/`parsePublishAssessment`, `closeAssessmentSchema`/`parseCloseAssessment`, and the two result types | Pure rule and OP-ASSESS-05/06 boundaries |
| `modules/assessment/service.ts` | `publishAssessment(headers, input, deps?)`, `closeAssessment(headers, input)`, `AssessmentTransaction`, the notification contract types and the throwing default notifier | OP-ASSESS-05/06 |
| `modules/assessment/index.ts` | Exports both operations, the dependency/result types and the new validators/rule/messages | Public module surface |
| `docs/10-tasks/PROGRESS.md` | M05 row moved to 2 of 6 chapters | Progress log |
| `docs/10-tasks/TASKS.md` | T05-003 marked IN PROGRESS | Task register |
| `docs/10-tasks/IMPLEMENTATION-LOG.md` | Appended L-016 | Chronological record |

## 4. Implementation Details

### 4.1 S-07 rule

`publicationProblems(items)` takes one row per question with `question_id`, `option_count` and
`correct_count`:

- an empty set returns `{ field: 'questions', message: 'Asesmen harus memiliki minimal satu soal.' }`;
- a question whose option count is not four and/or whose correct count is not one returns a
  problem keyed by that `question_id` (three distinct Indonesian messages cover options-only,
  correct-only and both);
- a valid set returns `[]`.

The service maps each problem's `field` directly to `AppError.fields`, so
`VALIDATION_FAILED` names every failing question identifier as `API-SPEC.md` §7 requires. It does
not stop at the first failure.

### 4.2 Publication transaction

`publishAssessment` runs the guard `requireRole(headers, 'teacher')`, parses the request, and
opens one transaction:

1. Selects the assessment joined through `classes` with the ownership predicate
   (`classes.teacher_id = actor`, `classes.archived_at IS NULL`) under `FOR UPDATE`.
   A missing or foreign row answers `NOT_FOUND`.
2. If the row is already `published` with a stored `published_at`, returns that date and
   `notified: 0` without calling the notifier.
3. Refuses `closed`/`archived` with `CONFLICT { assessment_id }`.
4. Refuses `closes_at <= now()` with `VALIDATION_FAILED { closes_at }`.
5. Aggregates questions with `left join question_options`, counting options and correct options
   per question in `order_index` order, then applies `publicationProblems`.
6. Calls the injected M10 contract:
   `notifyAssessmentPublished(tx, { assessmentId, classId })`, expects a non-negative integer
   row count, and passes that count through as `notified`.
7. Writes `status = 'published'`, `published_at = now` and `updated_at = now`, then returns
   `{ assessment_id, published_at, notified }`.

The notifier runs before the status write and inside the same transaction, so a throwing
implementation rolls the publication back. The default notifier throws `INTERNAL`; M10 has not
been built, so a caller must inject the writer. This is deliberate: silently publishing without
the notification rows would violate `FR-NOTIF-002` and `ADR-0009`.

### 4.3 Closure

`closeAssessment` locks the same owned row. `closed` and `archived` return `{ ok: true }` as a
no-op; `draft` answers `CONFLICT { assessment_id }`; `published` is updated to `closed` with a
fresh `updated_at`. The function never writes `assessment_attempts`, so an in-progress attempt
keeps its own `expires_at` (OP-ASSESS-06).

### 4.4 Audit and notification gaps

`audit_logs` does not exist in this repository (F-126). `assessment.publish` and
`assessment.close` are therefore not written; the service carries the same explanatory note as
`deleteQuestion`, `publishModule` and the admin operations. This chapter adds no table.

The `notifications` table and module are M10's. This chapter adds only the injected contract and
proves the call site and rollback with the integration fixture; it never writes a notification
row.

## 5. Tests Executed

| Command | Result |
| :--- | :--- |
| `npx vitest run tests/unit/assessment/publication.test.ts` | **PASS** — 1 file, 4 tests |
| `npx vitest run tests/unit/assessment/schema.test.ts tests/unit/assessment/publication.test.ts` | **PASS** — 2 files, 29 tests |
| `npx vitest run tests/integration/assessment/publication.test.ts` | **BLOCKED** — suite collected, 6 tests skipped without `DATABASE_URL`/`AUTH_SECRET` |
| `npx vitest run tests/unit/assessment tests/integration/assessment` | **PARTIAL** — 29 passed, 13 skipped (I-501/I-502 and I-503) |
| `npx tsc --noEmit` | **PARTIAL** — the same five pre-existing errors outside M05; no error in a C05-02 file or test |
| `npx eslint` on the five changed TypeScript files | **PASS** — 0 errors, 0 warnings |
| `npm run lint` | **PARTIAL** — the four pre-existing `platform/ai/adapters/stub.ts` errors and six warnings; no C05-02 finding |
| `npx drizzle-kit check` | **PASS** — `Everything's fine` |
| Apply migrations to a disposable branch and run I-503 | **NOT RUN** — no `DATABASE_URL` |

### Unit coverage (4 tests)

The valid set returns no problem; an empty set names `questions`; a three-option question and a
zero-correct question are both named by identifier with the matching sentence; two questions
failing both rules receive the combined sentence; valid and invalid publish/close shapes report
`assessment_id`.

### I-503 (6 tests, BLOCKED)

The integration suite covers:

1. an empty assessment refused with `questions` and the notifier not called;
2. two failing questions named by id while a valid question is not listed, plus a past
   `closes_at` refused with `closes_at`;
3. a successful publication whose injected notifier counts the two live enrollments inside the
   transaction, writes `published_at`, and whose repeat call returns the stored date with
   `notified: 0` and no second notifier call;
4. a throwing notifier rolling the row back to `draft` with a null `published_at`;
5. foreign-teacher `NOT_FOUND`, student `FORBIDDEN`, foreign close `NOT_FOUND` and draft close
   `CONFLICT`;
6. closure leaving an in-progress attempt's `expires_at` and status unchanged, with a second
   close as a no-op.

I-515 remains BLOCKED: it asserts one `audit_logs` row per audited action and the table does not
exist (F-126).

## 6. Test Results

```
tests/unit/assessment/publication.test.ts       4 passed
tests/unit/assessment/schema.test.ts           25 passed
tests/integration/assessment/publication.test.ts 6 skipped (BLOCKED: no DATABASE_URL/AUTH_SECRET)
tests/integration/assessment/authoring.test.ts   7 skipped (BLOCKED: same)
```

```
Test Files  2 passed | 2 skipped (4)
     Tests  29 passed | 13 skipped (42)
```

`npx tsc --noEmit` exits 2 with exactly the five pre-existing errors: the missing
`@/platform/auth` import in the simulation action, `module_id` on the simulation read, and the
three `platform/db/seed/reference.ts` errors. No C05-02 file appears.

## 7. Known Issues

1. **I-503 not executed.** The suite is collected and self-skips; no disposable Neon branch is
   configured. The transaction, rollback and idempotence claims are implemented but not
   database-verified. Recorded BLOCKED, not passed.
2. **I-515 BLOCKED by F-126.** `audit_logs` is absent, so neither publication nor closure writes
   its audit row. The C05-02 audit acceptance sub-item stays PARTIAL.
3. **M10 notifier not built.** The production default throws `INTERNAL`; OP-ASSESS-05 is not
   end-to-end usable until M10 supplies `notifyAssessmentPublished`. The injected fake proves the
   call site and rollback, not the row-writing behaviour.
4. **Notification recipients.** The contract receives `classId`; the test fake counts live
   `class_enrollments` rows (`removed_at IS NULL`). Whether an inactive `users.status` student is
   excluded is M10's implementation decision; C05-02 passes only the class scope.
5. **Closure semantics chosen.** Closing a draft is `CONFLICT`; closing an already closed or
   archived assessment is `{ ok: true }`. The contract does not specify either case, so the
   linear lifecycle of `assessment_status` and the `archiveModule` precedent guided the choice.
6. **`notified` shape guard.** A contract implementation returning a negative or non-integer
   count is answered as `INTERNAL` rather than persisted.

## 8. Documentation Updates

- This report.
- `docs/10-tasks/PROGRESS.md` M05 row: C05-02 implemented, 2 of 6 chapters.
- `docs/10-tasks/TASKS.md` T05-003 status and evidence.
- `docs/10-tasks/IMPLEMENTATION-LOG.md` L-016.
- The M05 implementation plan and chapter map needed no correction for this chapter.

## 9. Remaining Tasks

- Apply `0007_careless_mephistopheles` to a disposable Neon branch and run I-503.
- Resolve F-126, then add `assessment.publish`/`assessment.close` audit rows and run I-515.
- M10: implement `notifyAssessmentPublished` and wire it into the publication call site.
- C05-03: attempt lifecycle (start, timeout, single active attempt), then C05-04..C05-06.

## 10. Recommended Next Step

Proceed to **C05-03** (attempt lifecycle) while recording C05-02 as BLOCKED on the disposable
branch, M10's notifier and F-126. Do not mark M05 complete.