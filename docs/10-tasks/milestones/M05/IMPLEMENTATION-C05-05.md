# C05-05 Implementation Report: Review Before and After Closure, Answer-Key Projection

**Chapter:** C05-05 (T05-007; T05-010 unit half; `FR-ASSESS-007`, `NFR-SEC-002`, `NFR-DATA-001`)
**Milestone:** M05 — Assessment
**Date:** 2026-12-21
**Status:** IMPLEMENTED — unit/local verification PASS; I-508 and I-512 remain BLOCKED on the
disposable Neon branch. C05-06 bank/distribution is not claimed. M05 is not complete.

## 1. Implementation summary

| Task | Delivered |
| :--- | :--- |
| T05-007 | `modules/assessment/projection.ts`: pure explicit-column projectors `projectAttemptItems`, `projectReview`, `projectTeacherResults` and `projectStoredResult`; `reviewAttempt(actor, { attemptId })` with student own-attempt / teacher own-class ownership and closure gating |
| T05-010 unit half | `projectStoredResult` passes stored result values through without arithmetic; `reviewAttempt` performs no score calculation; U-517 PASS; I-508 tamper case added and BLOCKED without a database |
| API boundary | `reviewAttemptSchema` / `parseReviewAttempt` in `modules/assessment/schema.ts`; review result types exported from `modules/assessment/index.ts` |
| Projections reused | `loadAttemptPayload` and `loadStoredResult` in `service.ts` now go through `projectAttemptItems` and `projectStoredResult`, so the start and submit read paths share one safe column shape with review |
| Documentation | `ASSESSMENT-ATTEMPT-SPEC.md`, `ASSESSMENT-REVIEW-SPEC.md`, `ASSESSMENT-API-SPEC.md`; task/progress/log updates |

`projectAttemptItems` rebuilds option objects from exactly `{ id, label, text_markdown }` and items
from `{ id, order_index, stem_markdown, points, options }`. `loadReviewRows` has two explicit SQL
branches: the hidden branch selects the safe columns plus `student_answers.selected_option_id`
and never selects `question_options.is_correct` or `question_options.distractor_diagnosis`; the
revealed branch adds those two key columns only after `keysRevealed` (student) or `isClosed`
(teacher) is true. The projectors strip key and diagnosis fields independently as a second
layer.

## 2. Files created

| File | Purpose |
| :--- | :--- |
| `modules/assessment/projection.ts` | Pure key-free/revealed projections and stored-result passthrough |
| `tests/unit/assessment/projection.test.ts` | U-512/U-513/U-517; 8 tests |
| `docs/09-specifications/ASSESSMENT-ATTEMPT-SPEC.md` | Attempt/authoring/publication/scoring feature specification |
| `docs/09-specifications/ASSESSMENT-REVIEW-SPEC.md` | Review gating and key projection feature specification |
| `docs/09-specifications/ASSESSMENT-API-SPEC.md` | Fixed OP-ASSESS-01..10 and RD-ASSESS-01..04 API contract instance |
| `docs/10-tasks/milestones/M05/IMPLEMENTATION-C05-05.md` | This report |

No migration was generated: C05-05 adds no database object.

## 3. Files modified

| File | Change | Reason |
| :--- | :--- | :--- |
| `modules/assessment/schema.ts` | Added `reviewAttemptSchema`, `parseReviewAttempt`, `ReviewAttempt` | Validate `{ attemptId }`-equivalent input (`attempt_id`) at the boundary |
| `modules/assessment/service.ts` | Added `loadReviewRows` (two explicit select branches), `loadStoredResultForReview`, `reviewAttempt`, `ReviewAttemptResult` types; switched `loadAttemptPayload` and `loadStoredResult` to the pure projectors; re-exported projection types | Enforce ownership and closure gating inside the module; keep key columns out of the SQL projection |
| `modules/assessment/index.ts` | Exported `reviewAttempt`, review result types, projection functions/types, `parseReviewAttempt`, `reviewAttemptSchema`, `ReviewAttempt` | Public module surface |
| `tests/integration/assessment/attempts.test.ts` | Added `reviewAttempt` to the harness; added I-508 tamper test and I-512 closure/ownership/key-scan test | DB-backed acceptance evidence; collected and self-skips without env |
| `docs/10-tasks/PROGRESS.md` | M05 row moved to 5 of 6 chapters; next C05-06 | Progress log |
| `docs/10-tasks/TASKS.md` | T05-007 and T05-010 updated with C05-05 evidence; T05-008/T05-009 remain OPEN | Task register |
| `docs/10-tasks/IMPLEMENTATION-LOG.md` | Appended L-019 | Chronological record |

`docs/03-data/DATA-DICTIONARY.md` (`submit_idempotency_key`, `topic_tag`),
`docs/03-data/DATABASE-CONSTRAINTS.md` (bounded submit key) and
`docs/02-architecture/MODULE-MAP.md` (eight assessment-owned tables) were checked and already
carried the required corrections; no edit was needed.

## 4. Technical decisions

### 4.1 Pure projection module

`modules/assessment/projection.ts` holds the pure transformations so unit tests can exercise
U-512/U-513/U-517 without importing `service.ts`, which loads `platform/db/client.ts` and calls
`getEnv()` at import time. `service.ts` still owns every SQL column list and ownership predicate.
This is an internal file inside the approved `assessment` module; no module boundary, table or
public operation id changed.

### 4.2 Two-layer key suppression

For `reviewAttempt` the query layer selects `is_correct` and `distractor_diagnosis` only when the
closure gate is open; for an open assessment or an open attempt those columns are absent from the
SQL `select`. The projector then constructs fresh objects from safe fields, so passing a row
object with extra key columns (as the unit tests do) still cannot leak them. This satisfies
`A-10`/`SDD.md` §9.1 at both layers and makes the serialized response free of both keys and
diagnosis values.

### 4.3 Review truth table

| State | Student | Owning teacher |
| :--- | :--- | :--- |
| Assessment open, attempt in progress or submitted | Own `selected_option_id`; safe options only; `keys_revealed: false` | Safe options only; `keys_revealed: false` |
| Assessment closed, attempt still `in_progress` | Own selections; safe options only; `keys_revealed: false` | Full key (assessment closed) |
| Assessment closed, attempt submitted/expired/voided | Adds `correct_option_id`; adds `distractor_diagnosis` only on the selected wrong option; `keys_revealed: true` | Full key and wrong-option diagnoses; `keys_revealed: true` |
| Foreign student/teacher or unknown id | `NOT_FOUND` | `NOT_FOUND` |

The close instant is treated as closed (`isClosed`); an in-progress attempt is still open for the
student projection, so closure alone does not reveal keys while that student can still submit.
`projectTeacherResults` has no selected-option context, so after closure it exposes
`correct_option_id`, `is_correct` on every option, and diagnoses for every wrong option.

### 4.4 Ownership and uniform refusals

`reviewAttempt(actor, { attemptId })` rejects roles other than `student` and `teacher` with
`FORBIDDEN`; malformed ids, missing attempts and attempts outside the actor's predicate return
the same `NOT_FOUND`. Student predicate:
`assessment_attempts.student_id = actor.userId`. Teacher predicate:
`assessment_attempts.class_id = classes.id AND classes.teacher_id = actor.userId AND
classes.archived_at IS NULL`. Admin gets `FORBIDDEN`. No page component is trusted with these
decisions (`NFR-SEC-002`).

### 4.5 Stored result passthrough

`loadStoredResultForReview` selects only the documented `assessment_results` columns and returns
`projectStoredResult(row)`; it performs no arithmetic and creates no synthetic result when the
row is absent. `projectStoredResult` is also used by `loadStoredResult`, keeping the stored-value
contract single-sourced.

## 5. Tests executed

| Command | Result |
| :--- | :--- |
| `npx vitest run tests/unit/assessment/projection.test.ts` | **PASS** — 1 file, 8 tests |
| `npx vitest run tests/unit/assessment tests/unit/scoring tests/integration/assessment` | **PARTIAL** — 5 files passed / 3 skipped (8 files); 58 passed, 23 skipped |
| `npx vitest run tests/integration/assessment/attempts.test.ts` | **BLOCKED** — 1 file skipped, 10 tests skipped; collection succeeds |
| `npx tsc --noEmit` | **PARTIAL** — exits 2 with exactly the five pre-existing errors outside M05 (simulation action import, simulation `module_id`, three `platform/db/seed/reference.ts` errors); no C05-05 file appears; `tsconfig.tsbuildinfo` restored |
| `npx eslint modules/assessment/projection.ts modules/assessment/service.ts modules/assessment/index.ts modules/assessment/schema.ts tests/unit/assessment/projection.test.ts tests/integration/assessment/attempts.test.ts` | **PASS** — exit 0, 0 errors, 0 warnings |
| `npm run lint` | **PARTIAL** — 4 pre-existing errors in `platform/ai/adapters/stub.ts` and 6 previous warnings; no C05-05 finding |
| `npx drizzle-kit check` | **PASS** — `Everything's fine` |

### Unit coverage (8 tests)

- **U-512** open-attempt serialized projection has neither the `is_correct` nor the
  `distractor_diagnosis` key, and no diagnosis value appears, even when input rows carry key
  columns.
- **U-513** truth table: pre-closure shows own selections only; closed-toggle boundary; closed
  assessment with an in-progress attempt still hides keys; closed submitted attempt reveals
  `correct_option_id` and only the selected wrong option's diagnosis; teacher projection withholds
  keys while open and reveals them after closure.
- **U-517** deliberately inconsistent stored result strings are returned verbatim and review item
  points are untouched; no score arithmetic occurs on the read path.

### Integration status

`tests/integration/assessment/attempts.test.ts` now contains the I-508 tamper case (forged
`score`/`percentage`/`is_correct`/`points` ignored; stored result equals `scoreStoredAttempt`
recomputation; stored correctness verdicts correct; mutating the returned result does not affect a
fresh `reviewAttempt`) and the I-512 case (open assessment hides keys for student and teacher;
foreign teacher/student `NOT_FOUND`; closed assessment reveals the selected wrong diagnosis to the
student and the full key to the teacher; an in-progress student still sees no keys; serialized
open/no-key payloads scanned for `is_correct`, `distractor_diagnosis`, `DIAGNOSIS`). With
`DATABASE_URL`/`AUTH_SECRET` absent, all 10 tests self-skip. The rows remain **BLOCKED**, not
passed.

## 6. Test results

```
tests/unit/assessment/projection.test.ts           8 passed
combined assessment/scoring unit + integration     58 passed | 23 skipped
tests/integration/assessment/attempts.test.ts      10 skipped (BLOCKED: no DATABASE_URL/AUTH_SECRET)
```

```
Test Files  5 passed | 3 skipped (8)
     Tests  58 passed | 23 skipped (81)
```

`npx eslint` on the six changed code/test files exits 0. `npm run lint` exits 1 only on the same
four pre-existing `platform/ai/adapters/stub.ts` errors and six warnings. `npx drizzle-kit check`
exits 0. The typecheck retains exactly the five pre-existing non-M05 errors listed below:

```
app/(student)/siswa/simulasi/[simId]/actions.ts(3,22): TS2307
modules/simulation/service.ts(115,15): TS2339
platform/db/seed/reference.ts(424,15): TS2304
platform/db/seed/reference.ts(426,13): TS2554
platform/db/seed/reference.ts(430,17): TS2304
```

## 7. Known issues

1. **I-508 and I-512 not executed.** No disposable Neon branch is configured, so the integration
   suite is collected and self-skips. The review SQL gating, ownership predicates and tamper
   isolation are database-unverified. Recorded **BLOCKED**, not passed.
2. **No review page or action yet.** RD-ASSESS-02/03/04 rendering, timer-free review UI and
   Playwright journeys are DEFERRED with the M00 scaffold; only the server module read exists.
3. **Rate limits are contract-only in this module.** The frozen `API-SPEC.md` §12 buckets are not
   enforced by `reviewAttempt` or the other assessment functions; the counter layer is a separate
   platform concern.
4. **C05-06 is not implemented.** Question-bank filtering/reuse (`FR-ASSESS-008`) and per-item
   distribution (`FR-ASSESS-010`) remain open. M05 is not complete.
5. **Audit and notification gaps remain from prior chapters.** `audit_logs` is absent (F-126);
   C05-05 adds no audit write. M10's `notifications` table is absent and C05-02's injected
   notifier contract is unchanged.
6. **C12 boundary note.** `reviewAttempt` returns student/teacher review projections inside
   `modules/assessment`; no AI feedback service is invoked. The future AI feedback consumer must
   use the same key-free projection rules rather than introducing a second query shape.

## 8. Documentation updates

- Three M05 specification instances created: `ASSESSMENT-ATTEMPT-SPEC.md`,
  `ASSESSMENT-REVIEW-SPEC.md`, `ASSESSMENT-API-SPEC.md` (both DRAFT, dated 2026-12-21, using only
  frozen `OP-ASSESS-*` and `RD-ASSESS-*` identifiers).
- `docs/10-tasks/PROGRESS.md`: M05 now records C05-01..C05-05, 5 of 6 chapters, next C05-06;
  blockers for missing `DATABASE_URL`, F-126 audit and the M10 notifier are retained.
- `docs/10-tasks/TASKS.md`: T05-007 and T05-010 moved to IN PROGRESS with C05-05 evidence;
  T05-008/T05-009 remain OPEN.
- `docs/10-tasks/IMPLEMENTATION-LOG.md`: L-019 appended.
- `docs/03-data/DATA-DICTIONARY.md`, `docs/03-data/DATABASE-CONSTRAINTS.md` and
  `docs/02-architecture/MODULE-MAP.md`: verified already corrected for the attempt idempotency
  key, topic tag, bounded key check and eight assessment-owned tables; no edit needed.
- No migration documentation changed: C05-05 adds no schema object.

## 9. Remaining tasks

- Apply `0007_careless_mephistopheles` to a disposable Neon branch and run I-501..I-512,
  including the new I-508 and I-512 cases.
- C05-06: `listQuestionBank`, `reuseQuestion` and `getItemDistribution` (FR-ASSESS-008,
  FR-ASSESS-010), plus their tests and docs.
- Add `audit_logs` (F-126) and write the pending audit rows.
- Wire the M10 notification table to the injected `notifyAssessmentPublished` contract.
- Create the M05 test report and completion report, then request the human gate; do not mark M05
  complete before those and the remaining chapters are resolved.
- M07: add `getOpenAttempt` and `getGuardedOptionLabels` when that milestone starts (`R-704`).

## 10. Recommended next chapter

Proceed to **C05-06 — Question bank filters, reuse and per-item distribution**, keeping the
existing `projection.ts` and `reviewAttempt` closure rules unchanged and adding no new OP-ASSESS
identifier. Do not claim C05-06 or M05 completion from this work.
