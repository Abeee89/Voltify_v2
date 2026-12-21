# C05-03 Implementation Report: Attempt Lifecycle

**Chapter:** C05-03 (T05-004, T05-005; `FR-ASSESS-005`, `FR-ASSESS-009`)
**Milestone:** M05 — Assessment
**Date:** 2026-12-20
**Status:** IMPLEMENTED — verification PARTIAL / BLOCKED on the disposable Neon branch and the
missing `audit_logs` table (F-126). C05-04 scoring arithmetic and C05-05 review projections are
not claimed. M05 is not complete.

## 1. Summary

| Task | Delivered |
| :--- | :--- |
| T05-004 | Pure `policy.ts` predicates and state machine; `startAttempt` with enrollment-scoped resolution, server-clock window check, expiry sweep, single active attempt, class snapshot, computed `expires_at`, retake approval consumption and key-free items; `getAttemptState`; `voidAttempt` with reason bounds and teacher ownership |
| T05-005 | `submitAttempt` in one transaction with stored-result replay, different-key `CONFLICT` carrying the stored result, expiry-without-answers `ASSESSMENT_CLOSED`, answer-row persistence, one result row, and `grantRetake` with enrollment/attempt/pending checks |

The minimum deterministic scoring core needed by `submitAttempt` is present behind
`SubmitAttemptDeps`. It is not the C05-04 deliverable: `scoreAttempt` is not yet a public
`modules/assessment/scoring.ts` function, and U-501..U-505 remain C05-04's.

## 2. Files Created

| File | Purpose |
| :--- | :--- |
| `modules/assessment/policy.ts` | `computeExpiresAt`, `isWithinWindow`, `isClosed`, `keysRevealed`, `ATTEMPT_STATUS_TRANSITIONS`, `canTransition` |
| `tests/unit/assessment/policy.test.ts` | U-510 and U-511; 13 tests |
| `tests/integration/assessment/attempts.test.ts` | I-504..I-507 and I-509..I-511; 8 tests, self-skipping without `DATABASE_URL` and `AUTH_SECRET` |
| `docs/10-tasks/milestones/M05/IMPLEMENTATION-C05-03.md` | This report |

No migration was generated: C05-03 adds no table, column, enum or index.

## 3. Files Modified

| File | Change | Reason |
| :--- | :--- | :--- |
| `modules/assessment/schema.ts` | `startAttemptSchema` / `parseStartAttempt`, `StartAttempt` type | OP-ASSESS-08 boundary |
| `modules/assessment/service.ts` | `startAttempt`, `getAttemptState`, `submitAttempt`, `voidAttempt`, `grantRetake`, attempt result/view types, the C05-04 scoring seam and the minimum integer-hundredths core | OP-ASSESS-07..10 |
| `modules/assessment/index.ts` | Exports the five operations, policy predicates/types and the start validator | Public module surface |
| `docs/10-tasks/PROGRESS.md` | M05 row moved to 3 of 6 chapters | Progress log |
| `docs/10-tasks/TASKS.md` | T05-004 and T05-005 marked IN PROGRESS with evidence | Task register |
| `docs/10-tasks/IMPLEMENTATION-LOG.md` | Appended L-017 | Chronological record |

## 4. Implementation Details

### 4.1 Pure policy (`policy.ts`)

- `computeExpiresAt(started_at, assessment, now)` returns
  `min(closes_at, started_at + time_limit_seconds)` and `closes_at` when the limit is null.
  The deadline is anchored to the server-recorded start; the `now` argument cannot move it.
- `isWithinWindow` is `opens_at <= now < closes_at`; the close instant is outside.
- `isClosed` is `status IN ('closed','archived') OR now >= closes_at`.
- `keysRevealed` is `isClosed(...) AND attempt.status <> 'in_progress'`, so an in-progress
  attempt never reveals a key even after the assessment closes.
- `ATTEMPT_STATUS_TRANSITIONS` is the exported state machine:
  `in_progress -> submitted | expired | voided`, `submitted -> voided`, with `expired` and
  `voided` terminal. `canTransition` is the only predicate the services use.

### 4.2 Start and resume (`startAttempt`)

`startAttempt(headers, { assessment_id })` runs `requireRole(headers, 'student')` first. One
transaction then:

1. Resolves the assessment through `assessments -> classes` and a live
   `class_enrollments` row for the actor. Missing, foreign, archived-class, removed-enrollment
   and non-`published` rows all answer `NOT_FOUND` (`AUTH-RBAC.md` §5).
2. Applies `isWithinWindow` with `new Date()`; a published assessment outside its window answers
   `ASSESSMENT_CLOSED`.
3. Sweeps this assessment's `in_progress` attempts of the caller whose `expires_at <= now` to
   `expired`, then locks and returns an existing open attempt with `outcome: 'existing'`.
4. Otherwise reads the highest `attempt_number`. A prior attempt without a pending
   `retake_approvals` row (`used_by_attempt_id IS NULL`, locked with `FOR UPDATE`) answers
   `CONFLICT`. A pending approval is consumed by setting `used_by_attempt_id` to the new
   attempt in the same transaction (S-10).
5. Inserts with `class_id` snapshotted from `assessments.class_id` (S-09),
   `started_at = now`, `expires_at = computeExpiresAt(now, assessment, now)` and
   `attempt_number = previous + 1` only when the approval exists. The insert uses
   `onConflictDoNothing`; a racing start re-reads the open row and returns it, so
   `assessment_attempts_one_open` yields one row rather than two.
6. Projects items from `questions`/`question_options` in `order_index`, then `label` order with
   only `id`, `order_index`, `stem_markdown`, `points`, option `id`, `label`, `text_markdown`.
   `is_correct` and `distractor_diagnosis` are not selected (`NFR-SEC-002`, A-10).
   `saved_answers` is read from `student_answers` for a resumed attempt and is empty for a new one.

### 4.3 State read (`getAttemptState`)

`getAttemptState(actor, { assessmentId })` is the actor-based read M07's guardrail consumes
(`IMPLEMENTATION-PLAN.md` §5 step 5). It refuses a non-student actor, validates the identifier,
and returns the latest own attempt by `started_at DESC, attempt_number DESC` as
`{ attempt_id, assessment_id, status, expires_at }` or `null`. An in-progress attempt whose
expiry passed is reported as `expired` even before the sweep writes it, so the tutor and the
attempt page cannot disagree about "open".

### 4.4 Submission (`submitAttempt`)

`submitAttempt` runs the student guard and the shape parse before opening one transaction. It
locks the attempt row with `FOR UPDATE` and requires `attempt.student_id = actor`.

| Stored state | Branch |
| :--- | :--- |
| `voided` | `CONFLICT { attempt_id }`; a voided attempt is terminal |
| result row exists, same key | return the stored result, no write |
| result row exists, different key | `SubmitAttemptConflictError` (`CONFLICT`) carrying the stored result |
| `submitted` without a result | `INTERNAL` (an inconsistent row, not a retry) |
| expired attempt, no `student_answers` | set `in_progress` to `expired` if needed, commit, then answer `ASSESSMENT_CLOSED` |
| expired attempt with stored answers | score the stored rows, insert one result, keep `status = 'expired'` |
| open attempt inside its window | validate against this assessment's option ids, insert one answer row per item, score, insert one result, set `submitted` + `submitted_at` + key |

The answer rows are one per assessment item, including unanswered items with
`selected_option_id = NULL` and `is_correct = NULL` (the §5 check). `is_correct` compares the
selected option with the question's correct option; the payload never supplies a score or
verdict. A throwing scorer rolls the transaction back, leaving no answer rows, result or status
change.

The conflict error is a subclass of `AppError` with a public `result` property, so a direct
service caller can read the stored result. The HTTP envelope still carries only the standard
`error` object; propagating a result through the transport would require an API-envelope change
and is left to the route/action layer.

### 4.5 Minimum scoring seam

C05-04 owns `scoreAttempt` and `modules/assessment/scoring.ts`. C05-03 needs a result row in the
same submission transaction, so `SubmitAttemptDeps.scoreAttempt(tx, { attemptId })` defaults to
a small stored-rows implementation:

- integer hundredths parsed from `numeric(5,2)` points;
- `score = Σ points of correct stored answers`, `max_score = Σ all item points`;
- `correct_count`, `total_count = all items`;
- `percentage = round(score_hundredths * 10000 / max_score_hundredths) / 100`, two decimals;
- `algorithm_version = ALGORITHM_VERSION`, `computed_at = new Date()`.

C05-04 can extract this core into `scoring.ts`, add per-item detail (U-505) and its exhaustive
tests without changing the submission branches. This report does not claim U-501..U-505.

### 4.6 Void and retake

- `voidAttempt(headers, { attempt_id, reason })` parses the 10–300 character reason, then locks
  the attempt joined through `classes` with `classes.teacher_id = actor` and
  `archived_at IS NULL`. A foreign attempt is `NOT_FOUND`; a non-voided attempt is set to
  `voided`; an already voided attempt is a no-op. The `assessment_results` row is retained.
- `grantRetake(headers, { assessment_id, student_id })` locks the owned assessment, requires a
  live enrollment and an existing attempt (both else `NOT_FOUND`), refuses a pending approval
  with `CONFLICT`, and inserts behind `retake_approvals_pending_key`. A duplicate-key race is
  translated to the same `CONFLICT`.

### 4.7 Audit and notification gaps

`audit_logs` does not exist (F-126). `attempt.void` and `retake.grant` are therefore not written;
the service records the gap. I-510's one-audit-row sub-item and I-515 remain BLOCKED. This chapter
does not touch M10's `notifyAssessmentPublished` contract.

## 5. Tests Executed

| Command | Result |
| :--- | :--- |
| `npx vitest run tests/unit/assessment` | **PASS** — 3 files, 42 tests |
| `npx vitest run tests/integration/assessment/attempts.test.ts` | **BLOCKED** — 1 file, 8 tests skipped without `DATABASE_URL`/`AUTH_SECRET`; collection succeeds |
| `npx vitest run tests/unit/assessment tests/integration/assessment` | **PARTIAL** — 3 files passed / 3 skipped; 42 passed, 21 skipped |
| `npx tsc --noEmit` | **PARTIAL** — the same five pre-existing errors outside M05; no C05-03 file appears |
| `npx eslint` on the six changed TypeScript files | **PASS** — 0 errors, 0 warnings |
| `npm run lint` | **PARTIAL** — the four pre-existing `platform/ai/adapters/stub.ts` errors and six warnings; no C05-03 finding |
| `npx drizzle-kit check` | **PASS** — `Everything's fine` |
| Apply `0007_careless_mephistopheles` and run I-504..I-511 | **NOT RUN** — no `DATABASE_URL` |

### Unit coverage (13 C05-03 tests)

U-510 covers the limit-shorter-than-window and window-shorter-than-limit cases, the null limit,
the server-clock anchor, the half-open window, closed/archived/close-instant statuses and the
key-reveal truth table. U-511 covers every allowed transition, the terminal states and the
exported transition table.

### Integration coverage (8 tests, BLOCKED)

1. I-504: computed expiry, class snapshot, ordered key-free items, resume without a new row,
   not-enrolled/unpublished `NOT_FOUND`, future-window `ASSESSMENT_CLOSED`.
2. I-505: two concurrent starts return one attempt id and leave one row.
3. I-506: a past expiry is swept to `expired`; a restart requires an approval; forged time fields
   are ignored.
4. I-509: grant needs enrollment and an existing attempt; a pending grant is `CONFLICT`; start
   consumes it and writes `attempt_number = 2`; a resumed start does not increment again.
5. I-507: answers, result and status are written once; the stored result replays; a different
   key is `CONFLICT` with the stored result.
6. I-507: a throwing scorer rolls back answers/result/status; expiry without saved answers is
   `ASSESSMENT_CLOSED` with `status = 'expired'`.
7. I-510: reason bounds, foreign-teacher `NOT_FOUND`, retained result and `status = 'voided'`;
   `getAttemptState` returns the voided state and null for a foreign student.
8. I-511: foreign student submit and foreign teacher grant are `NOT_FOUND`; a teacher start is
   `FORBIDDEN`; `must_change_credential` blocks start before any read or write.

## 6. Test Results

```
Test Files  3 passed | 3 skipped (6)
     Tests  42 passed | 21 skipped (63)
```

`npx vitest run tests/integration/assessment/attempts.test.ts`:

```
Test Files  1 skipped (1)
     Tests  8 skipped (8)
```

`npx tsc --noEmit` exits 2 with exactly the five pre-existing errors: the missing
`@/platform/auth` import in the simulation action, `module_id` on the simulation read, and the
three `platform/db/seed/reference.ts` errors. No C05-03 file appears.

## 7. Known Issues

1. **I-504..I-511 not executed.** The suite is collected and self-skips; no disposable Neon
   branch is configured. Transaction, concurrency and ownership claims are implemented but not
   database-verified. Recorded BLOCKED, not passed.
2. **I-510 audit and I-515 BLOCKED by F-126.** `audit_logs` is absent, so `attempt.void` and
   `retake.grant` write no audit row. The void result is retained and the status transition is
   complete, but the audit sub-item is PARTIAL.
3. **C05-04 scoring not complete.** The default scorer is the minimum `submitAttempt` needs.
   `modules/assessment/scoring.ts`, per-item detail (U-505) and U-501..U-505 are not delivered.
4. **`CONFLICT` result transport.** A different-key conflict carries the stored result on
   `SubmitAttemptConflictError.result` for direct callers. The standard failure envelope cannot
   carry it without an envelope change; the route/action layer must decide how to surface it.
5. **Retake requires an existing attempt.** A teacher cannot pre-authorize a first attempt; the
   contract says "attempt exists", and S-10 ties the approval to a retake.
6. **`voidAttempt` terminal choices.** Void is allowed from `in_progress` and `submitted`;
   `expired` and `voided` are terminal. Closing a class does not void an attempt; the result row
   and status remain readable.
7. **M07 addition still open.** `getAttemptState` is the actor-based contract from
   `IMPLEMENTATION-PLAN.md` §5, but M07's `getOpenAttempt(actor)` and
   `getGuardedOptionLabels(actor, { attemptId })` are not implemented by this chapter (`R-704`).

## 8. Documentation Updates

- This report.
- `docs/10-tasks/PROGRESS.md` M05 row: C05-03 implemented, 3 of 6 chapters.
- `docs/10-tasks/TASKS.md` T05-004/T05-005 status and evidence.
- `docs/10-tasks/IMPLEMENTATION-LOG.md` L-017.
- The M05 implementation plan and chapter map needed no correction for this chapter.

## 9. Remaining Tasks

- Apply `0007_careless_mephistopheles` to a disposable Neon branch and run I-504..I-511.
- Resolve F-126, then add `attempt.void`/`retake.grant` audit rows and run I-515.
- C05-04: extract the public `scoreAttempt` into `modules/assessment/scoring.ts`, add per-item
  detail and U-501..U-505.
- C05-05: review projections and key gating; C05-06: bank filters, reuse and distribution.
- M07: add `getOpenAttempt(actor)` and `getGuardedOptionLabels(actor, { attemptId })` when the
  tutor milestone starts (`R-704`).

## 10. Recommended Next Step

Proceed to **C05-04** (deterministic server scoring) while recording C05-03 as BLOCKED on the
disposable branch and F-126. Do not mark M05 complete.