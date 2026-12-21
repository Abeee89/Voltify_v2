# C06-01 Implementation Report: Evaluation Orchestration and Persistence

**Chapter:** C06-01 (T06-001, T06-004, T06-005; `FR-AI-004`, `FR-AI-006`, `FR-AI-014`)
**Milestone:** M06 — AI Diagnostic Feedback
**Date:** 2026-12-21
**Status:** IMPLEMENTED locally — unit and static checks PASS; integration rows I-601..I-607,
I-611, I-612 and I-615 are **BLOCKED** on a disposable Neon branch. M06 is not complete.

## 1. Implementation summary

| Task | Delivered |
| :--- | :--- |
| T06-001 (schema half) | `platform/db/schema/ai-feedback.ts` declares `remedial_status`, `ai_evaluations`, `remedial_sets` and `remedial_items` with the planned checks, uniques, indexes and FKs; migration `0008_bitter_black_widow.sql` generated, with the S-05 student/attempt trigger appended manually |
| T06-001 (orchestration half) | `modules/ai-feedback/{ports,policy,service,selection,fallback,index}.ts`: `evaluateAttempt` builds the decision-7 input record, enforces ownership and attempt status, implements create-or-read idempotency, stores traceability columns and runs the three-leg transaction (evaluation, deterministic proposal, notification) |
| T06-004 | Owning-teacher regeneration increments `revision` up to 4, refuses the fourth regenerate with `RATE_LIMITED` and `retry_after_seconds: '0'` before quota/provider, clears `generated_without_ai` on success, and returns `NOT_FOUND` for foreign actors |
| T06-005 | `modules/ai-feedback/fallback.ts` exports `FALLBACK_NOTICE = 'Hasil sementara tanpa AI'` and the pure deterministic `buildFallbackEvaluation`; quota refusal, provider failure and validation rejection each store the fallback while returning a distinguishable `outcome` |
| Pure helpers | `policy.ts` holds the 75% threshold, weak-topic derivation, tie-break, regeneration arithmetic and visibility predicates; `selection.ts` holds the deterministic 2–3 item selection rule; both are env-free |
| Tests | `tests/unit/feedback/{policy,fallback,service}.test.ts` (25 unit tests PASS); `tests/integration/feedback/evaluation.test.ts` contains 8 self-skipping database scenarios (collected, skipped without `DATABASE_URL`/`AUTH_SECRET`) |

C06-02's full nine-check `validators.ts` and C06-03's lifecycle/quiz functions are not part of
this chapter. The service currently contains a private interim normalization/validation gate
sufficient for the C06-01 fallback-on-invalid-output contract; C06-02 owns the fixed-order
validator module. The proposal helper and `selectRemedialItems` are present because I-607 requires
the proposal leg to participate in the C06-01 transaction.

## 2. Files created

| File | Purpose |
| :--- | :--- |
| `platform/db/schema/ai-feedback.ts` | `remedial_status` enum, three tables, named indexes/uniques/checks/FKs and inferred types |
| `platform/db/migrations/0008_bitter_black_widow.sql` | Generated DDL for C06-01 plus the manually appended S-05 trigger and function |
| `platform/db/migrations/meta/0008_snapshot.json` | Drizzle snapshot for migration 0008 (does not represent the manual trigger) |
| `modules/ai-feedback/policy.ts` | Pure mastery threshold, weak-topic derivation, regeneration and visibility policy |
| `modules/ai-feedback/ports.ts` | Five injected port contracts and shared input/result types |
| `modules/ai-feedback/selection.ts` | Pure deterministic remedial item selection (sort, exclude correct, cap 3, top-up to minimum 2) |
| `modules/ai-feedback/fallback.ts` | Deterministic fallback builder and the single UI notice constant |
| `modules/ai-feedback/service.ts` | `evaluateAttempt`, `getEvaluationForAttempt`, transaction-scoped `proposeRemedialSet` |
| `modules/ai-feedback/index.ts` | Public module surface |
| `tests/unit/feedback/policy.test.ts` | U-601, U-602, U-608 and U-612 (7 tests) |
| `tests/unit/feedback/fallback.test.ts` | U-606, U-609 and U-610 (9 tests) |
| `tests/unit/feedback/service.test.ts` | Mocked-DB orchestration tests: success/idempotency, quota/provider/invalid fallback, rollback, regeneration cap, ownership, pure read (9 tests) |
| `tests/integration/feedback/evaluation.test.ts` | Self-skipping I-601, I-602, I-603, I-604, I-605, I-606, I-607, I-611/I-612 and I-615 scenarios (8 tests) |
| `docs/10-tasks/milestones/M06/IMPLEMENTATION-C06-01.md` | This report |

No `modules/ai-feedback/validators.ts` was created; that file belongs to C06-02.

## 3. Files modified

| File | Change | Reason |
| :--- | :--- | :--- |
| `platform/db/schema/index.ts` | Exported the ai-feedback schema at the tail | Register the M06 tables in the central schema surface |
| `platform/config/env.ts` | Added validated `AI_FEEDBACK_MASTERY_THRESHOLD_PERCENT` (`0..100` integer, default `75`) | Decision 6 configuration key; non-numeric values fail startup |
| `.env.example` | Added `AI_FEEDBACK_MASTERY_THRESHOLD_PERCENT=75` | Keep environment template in parity |
| `docs/12-deployment/ENVIRONMENT-VARIABLES.md` | Added the threshold row (local/test/prod `75`, read by `ai-feedback`) | Decision 6 contract update |
| `platform/db/migrations/meta/_journal.json` | Registered generated migration 0008 | Drizzle migration journal |
| `docs/10-tasks/PROGRESS.md` | M06 moved to IN PROGRESS with C06-01 evidence and blockers | Progress tracking |
| `docs/10-tasks/IMPLEMENTATION-LOG.md` | Appended L-021 | Chronological implementation record |

`docs/10-tasks/TASKS.md` M06 rows remain `OPEN` per M06 plan decision 2 ("all five rows stay
`OPEN` until the milestone Definition of Done holds"); no task is marked `DONE`.

## 4. Technical decisions

### 4.1 Schema and S-05 trigger

The generated migration matches the three tables and `remedial_status` enum. `ai_evaluations`
enforces `revision >= 1` and one row per `attempt_id`; `remedial_sets` enforces the decision-record
and completion-record checks; all three planned indexes and uniques are named. The cross-table
S-05 rule (`ai_evaluations.student_id` must equal `assessment_attempts.student_id`) cannot be a
Postgres check constraint, so `0008_bitter_black_widow.sql` appends function
`public.ai_evaluations_student_matches_attempt()` and trigger
`ai_evaluations_student_matches_attempt_trigger` (`BEFORE INSERT OR UPDATE OF attempt_id,
student_id`, `ERRCODE '23514'`). Drizzle's snapshot does not represent triggers; the migration
file is the source of truth and must be applied/verified on a disposable branch.

### 4.2 Ports and pure policy

All foreign capabilities are injected through `FeedbackDeps` (`AssessmentPort`, `AiCorePort`,
`LearningPort`, `NotificationsPort`, `AuditPort`). `service.ts` imports only `platform/db/client`,
the ai-feedback schema tables, `platform/config/env` and pure module helpers; it never reads a
foreign module table. `policy.ts`, `fallback.ts` and `selection.ts` are dependency-free so unit
tests run without a database or `AUTH_SECRET`.

### 4.3 Create-or-read, regeneration and visibility

`evaluateAttempt` validates the UUID attempt id, resolves the attempt through the assessment port,
rejects non-visible actors with `NOT_FOUND`, and requires `submitted` or `expired` (otherwise
`CONFLICT`). An existing row with `regenerate` unset returns the stored row with `outcome: null`
and performs no quota/provider/selection call. `regenerate: true` is checked against the owning
teacher before result reads; a foreign actor receives `NOT_FOUND`; an existing revision `>= 4`
returns `RATE_LIMITED` with `fields.retry_after_seconds: '0'` before quota/provider. A successful
regeneration sets `revision` to `nextRevision(old)` and clears `generated_without_ai`; a failed
regeneration stores the fallback with the incremented revision.

### 4.4 Three-leg transaction and fallback parity

Provider and quota calls happen before the write transaction. The transaction updates or inserts
`ai_evaluations`, calls `proposeRemedialSet(tx, ...)` when a weakest topic and proposal exist, and
calls `notifications.notifyFeedbackReady(tx, ...)`; any throw rolls back all three legs. The
fallback builder is passed to `AiCorePort.generateFeedback` and is also used for the stored
fallback on quota refusal/provider failure/invalid output, preserving the I-605 byte-equality
contract. `outcome` remains distinguishable (`quota_blocked`, `provider_error`, `invalid_output`,
`success`).

### 4.5 Interim payload validation

Until C06-02 adds the fixed-order `validators.ts`, `service.ts` normalizes and checks candidate
payload shape, summary length/sentence count, misconception grounding, recommendation target
resolution, numeric traceability against the decision-7 figures, exact derived `weak_topics`,
remedial offer bounds, basic markup rejection and Indonesian markers. A rejected candidate maps
to `invalid_output` and stores the deterministic fallback. This private gate is not a substitute
for the C06-02 nine-check contract and should be replaced by it in C06-02.

## 5. Tests executed

| Command | Result |
| :--- | :--- |
| `npx drizzle-kit check` | **PASS** — `Everything's fine 🐶🔥` |
| `npx vitest run tests/unit/feedback tests/integration/feedback --reporter=verbose` | **PASS (unit) / BLOCKED (integration)** — 3 unit files, 25 tests passed; 1 integration file, 8 tests skipped |
| `npx eslint modules/ai-feedback tests/unit/feedback tests/integration/feedback platform/db/schema/ai-feedback.ts platform/db/schema/index.ts platform/config/env.ts` | **PASS** — exit 0, no errors/warnings |
| `npx tsc --noEmit` | **PARTIAL** — no errors in C06-01 files; pre-existing errors remain in `app/(student)/siswa/simulasi/[simId]/actions.ts`, `modules/simulation/service.ts` and `platform/db/seed/reference.ts` |
| `npx vitest run tests/unit/governance/env-example.test.ts tests/integration/import-boundary.test.ts` | **PARTIAL** — import-boundary passed; governance `env-example` has 2 pre-existing failures (non-empty `DATABASE_URL` and `LOG_LEVEL=info` vs expected `debug`), unrelated to C06-01 |

### Coverage mapping

- **U-601/U-602/U-608/U-612** — weak-topic threshold/tie-break, single threshold constant and env
  validation, regeneration arithmetic, visibility predicates.
- **U-606/U-609/U-610** — deterministic selection and byte-identical fallback content.
- **Service unit tests** — success with traceability and proposal rows, idempotency without a
  provider call, quota/provider/invalid-score fallback storage, exact fallback equality,
  transaction rollback on notification throw, regeneration revision/fallback clearing, fourth
  regenerate `RATE_LIMITED`, non-owner `NOT_FOUND`, pure-read null.
- **Integration scenarios (skipped here)** — S-05 trigger, revision floor check, happy path with
  traceability/proposal/idempotency, invented-score fallback equality, quota/provider fallback,
  rollback, regeneration/cap, pure read and foreign-attempt hiding.

## 6. Test results

```
npx drizzle-kit check                                             PASS (Everything's fine)
tests/unit/feedback/policy.test.ts                               7 passed
tests/unit/feedback/fallback.test.ts                             9 passed
tests/unit/feedback/service.test.ts                              9 passed
tests/integration/feedback/evaluation.test.ts                    8 skipped (BLOCKED: no DATABASE_URL/AUTH_SECRET)
npx eslint <changed files>                                       PASS (exit 0)
npx tsc --noEmit                                                 PARTIAL (pre-existing errors outside M06)
```

`DATABASE_URL` and `AUTH_SECRET` are absent in this environment, so migration application,
`I-601`..`I-607`, `I-611`, `I-612` and `I-615` were **NOT RUN**; they are recorded **BLOCKED**,
not passed. `I-616` (migration idempotence/delta) is also **BLOCKED** and has no executable test
case in this session beyond `drizzle-kit check`.

## 7. Known issues

1. **Database integration unverified.** No disposable Neon branch is configured; migration 0008 is
   generated but unapplied, and all integration scenarios self-skip. The S-05 trigger and the
   three-leg transaction have not been executed against PostgreSQL.
2. **Manual trigger in generated migration.** The S-05 trigger was appended manually because
   Drizzle cannot express it in schema; the snapshot/journal do not record it. A future
   `drizzle-kit generate` must not overwrite it without review.
3. **C06-02 validators absent.** `modules/ai-feedback/validators.ts` and the fixed nine-check
   reason codes remain C06-02 work; the service's private validation is interim and may be
   stricter in some areas (e.g. target resolution when `LearningPort` is omitted).
4. **C06-03 lifecycle/serving absent.** `approveRemedialSet`, `rejectRemedialSet`,
   `getRemedialQuiz`, `submitRemedialQuiz`, lifecycle predicates and audit/notification legs remain
   C06-03 work. Only the transaction-scoped proposal helper needed for I-607 exists.
5. **TASKS rows remain OPEN.** Per M06 plan decision 2, no M06 task is marked DONE before the
   milestone Definition of Done; G7 is not raised.
6. **Pre-existing repository failures.** `npx tsc --noEmit` retains simulation/seed errors outside
   M06; governance `env-example` retains two unrelated failures. They were not fixed in this
   chapter.

## 8. Documentation updates

- Created this `IMPLEMENTATION-C06-01.md` report.
- Updated `docs/12-deployment/ENVIRONMENT-VARIABLES.md` and `.env.example` for
  `AI_FEEDBACK_MASTERY_THRESHOLD_PERCENT`.
- Updated `docs/10-tasks/PROGRESS.md` M06 row to IN PROGRESS with C06-01 evidence and blockers.
- Appended `docs/10-tasks/IMPLEMENTATION-LOG.md` entry L-021.
- No specification-instance or contract-doc updates from M06 plan §9 were made in C06-01; those
  span the milestone documentation half (step 9) and remain for later chapters/closure.
- `docs/10-tasks/TASKS.md` M06 rows were intentionally left `OPEN` per plan decision 2.

## 9. Remaining tasks

- Apply migration `0008_bitter_black_widow.sql` twice to a disposable Neon branch and execute
  `tests/integration/feedback/evaluation.test.ts` (I-601..I-607, I-611, I-612, I-615); add/execute
  I-616 migration idempotence/delta verification.
- C06-02: implement `modules/ai-feedback/validators.ts` with the nine checks in fixed order and
  reason codes; replace the interim service validation; add U-603..U-605 and verify I-603.
- C06-03: implement `approveRemedialSet`, `rejectRemedialSet`, `getRemedialQuiz`,
  `submitRemedialQuiz`, lifecycle predicates, audit/notification legs and tests U-607,
  I-608..I-610, I-613, I-614.
- M06 documentation half: write `AI-FEEDBACK-VIEW-SPEC.md` and `AI-REMEDIAL-QUIZ-SPEC.md` and
  apply the approved contract-doc updates (including `MODULE-MAP.md` learning edge).
- Closure: full §7 suite on the stub/fake ports, M06 test report, update TASKS/PROGRESS/log and
  raise G7; do not mark M06 complete before the human gate.

## 10. Recommended next step

Configure a disposable Neon branch, apply migration 0008 twice and run the feedback integration
suite; then proceed to C06-02 (`validators.ts` nine-check contract) before C06-03 lifecycle and
micro-quiz serving.
