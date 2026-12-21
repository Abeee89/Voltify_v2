# C05-06 Implementation Report: Question Bank Filters/Reuse and Per-Item Distribution

**Chapter:** C05-06 (T05-008, T05-009; `FR-ASSESS-008`, `FR-ASSESS-010`)
**Milestone:** M05 — Assessment
**Date:** 2026-12-21
**Status:** IMPLEMENTED — unit/local verification PASS; I-513 and I-514 remain BLOCKED on the
disposable Neon branch. M05 is not complete.

## 1. Implementation summary

| Task | Delivered |
| :--- | :--- |
| T05-008 | `listQuestionBank(actor, filter)` returns only the owning teacher's questions from non-archived classes with optional exact `topic_tag` and `cognitive_level` filters; `reuseQuestion(actor, { sourceQuestionId, targetAssessmentId })` copies a question, its indicators and four options into an owned draft assessment as fresh rows with `order_index = max + 1`, leaving the source untouched |
| T05-009 | `getItemDistribution(actor, { assessmentId })` aggregates per-item option counts, shares and an explicit `unanswered` bucket over `submitted` attempts only; in-progress, expired and voided attempts are excluded; no answer key or diagnosis is returned |
| Pure helpers | `modules/assessment/bank.ts` (`filterQuestionBank`, `buildQuestionClone`) and `modules/assessment/distribution.ts` (`aggregateItemDistribution`) are env-free so U-514/U-515/U-516 run without `platform/db/client.ts` |
| Boundary validation | `reuseQuestionSchema` / `parseReuseQuestion`, `getItemDistributionSchema` / `parseGetItemDistribution`; existing `parseBankFilter` now exported from the barrel |
| Server RBAC | All three operations require `actor.role === 'teacher'` and re-check class ownership (`classes.teacher_id = $actor AND classes.archived_at IS NULL`) inside the module function; non-teacher `FORBIDDEN`, foreign/missing rows `NOT_FOUND`, non-draft reuse target `CONFLICT` |
| Documentation | `ASSESSMENT-API-SPEC.md` and `ASSESSMENT-ATTEMPT-SPEC.md` updated for the C05-06 module operations; task/progress/log entries updated |

No frozen `OP-ASSESS-*` identifier was added: the three operations are actor-based module
functions with no `API-SPEC.md` §7 operation-id change. No schema or migration change was needed;
`questions_topic_idx`, `attempts_heatmap_idx`, `answers_attempt_idx` and the eight assessment
tables already exist in migration `0007_careless_mephistopheles`.

## 2. Files created

| File | Purpose |
| :--- | :--- |
| `modules/assessment/bank.ts` | Pure bank filter and identifier-free question clone payload builder |
| `modules/assessment/distribution.ts` | Pure per-item distribution aggregator over submitted attempts |
| `tests/unit/assessment/bank.test.ts` | U-514 (filter) and U-516 (reuse clone), 6 tests |
| `tests/unit/assessment/distribution.test.ts` | U-515 (counts, shares, unanswered, status exclusions), 4 tests |
| `tests/integration/assessment/bank-distribution.test.ts` | I-513 (distribution) and I-514 (bank filter/reuse), self-skipping, 4 tests |
| `docs/10-tasks/milestones/M05/IMPLEMENTATION-C05-06.md` | This report |

No migration was generated: C05-06 adds no database object.

## 3. Files modified

| File | Change | Reason |
| :--- | :--- | :--- |
| `modules/assessment/schema.ts` | Added `reuseQuestionSchema`, `parseReuseQuestion`, `ReuseQuestion`, `getItemDistributionSchema`, `parseGetItemDistribution`, `GetItemDistribution` | Validate C05-06 boundary inputs |
| `modules/assessment/service.ts` | Added `listQuestionBank`, `reuseQuestion`, `getItemDistribution`, result/input types; imported `inArray` and the pure helpers | Implement ownership-scoped bank read, transactional draft reuse and distribution aggregation |
| `modules/assessment/index.ts` | Exported the three service functions/types, the pure bank/distribution helpers/types, and the new parsers/schemas/types; exported `parseBankFilter` | Public module surface |
| `docs/09-specifications/ASSESSMENT-API-SPEC.md` | Replaced the "not claimed" C05-06 note with documented module operations, shapes, ownership, errors and key-safety rules | Keep API contract instance current |
| `docs/09-specifications/ASSESSMENT-ATTEMPT-SPEC.md` | Added `FR-ASSESS-007/008/010` coverage, flow nodes, acceptance criteria, error states, data touched and test rows | Keep feature specification current |
| `docs/10-tasks/PROGRESS.md` | M05 moved to 6 of 6 chapters implemented; next M05 test/completion reports; blockers retained; M05 not marked complete | Progress log |
| `docs/10-tasks/TASKS.md` | T05-008 and T05-009 moved to IN PROGRESS with C05-06 unit PASS / integration BLOCKED evidence | Task register |
| `docs/10-tasks/IMPLEMENTATION-LOG.md` | Appended L-020 | Chronological record |

`docs/03-data/DATA-DICTIONARY.md`, `docs/03-data/DATABASE-CONSTRAINTS.md` and
`docs/02-architecture/MODULE-MAP.md` were checked against the existing schema and remain accurate;
no edit was needed.

## 4. Technical decisions

### 4.1 Env-free pure helpers

`service.ts` imports `platform/db/client.ts`, which calls `getEnv()` at module load, so unit tests
cannot import it without `DATABASE_URL`/`AUTH_SECRET`. `bank.ts` and `distribution.ts` hold the
pure predicates, clone transformation and aggregation; `service.ts` owns every SQL projection,
ownership predicate, lock and transaction. This mirrors the C05-05 `projection.ts` split and adds
no module boundary or operation id.

### 4.2 Bank scope and query

`listQuestionBank` joins `questions → assessments → classes`, filters
`classes.teacher_id = actor.userId AND classes.archived_at IS NULL`, applies exact equality
predicates for the supplied `topic_tag` and `cognitive_level` (served by `questions_topic_idx`),
and orders deterministically by topic, cognitive level, `order_index` and id. Questions from all
assessment statuses of the teacher's non-archived classes are visible; archived classes and other
teachers are not. Invalid filter values return `VALIDATION_FAILED` with field clauses.

### 4.3 Transactional draft reuse

`reuseQuestion` opens one transaction and locks the target assessment row with `FOR UPDATE` while
joining the owned non-archived class. A missing/foreign target or source answers `NOT_FOUND`; a
non-draft target answers `CONFLICT` with `fields.target_assessment_id`. The clone copies topic,
cognitive level, stem, points, indicators and options by value via `buildQuestionClone`, inserts
new question/indicator/option rows (new database ids), appends `order_index = max + 1`, and never
updates or shares the source row. `questions_order_key` conflicts translate to `CONFLICT` with
`fields.order_index`.

### 4.4 Distribution denominator and shape

`getItemDistribution` first resolves the assessment through the owning non-archived class; a
malformed/foreign/missing id answers `NOT_FOUND`. Attempt rows are read through the
`attempts_heatmap_idx` predicate (`class_id`, `assessment_id`) and passed to
`aggregateItemDistribution`, which keeps only `status === 'submitted'` attempt ids. Every submitted
attempt contributes exactly one bucket per item: its valid selected option, or `unanswered` when
the row is missing, `selected_option_id` is null, or the selection belongs to another item.
Therefore per item `sum(option counts) + unanswered.count = submitted_attempts` and shares are
`count / submitted_attempts` (0 when no attempt was submitted). Options are ordered A–D; items are
ordered by `order_index`, then question id. The result selects no `is_correct` or
`distractor_diagnosis`, so it is safe before closure; the key-gated teacher projection remains
`projectTeacherResults`.

## 5. Tests executed

| Command | Result |
| :--- | :--- |
| `npx vitest run tests/unit/assessment/bank.test.ts tests/unit/assessment/distribution.test.ts` | **PASS** — 2 files, 10 tests |
| `npx vitest run tests/unit/assessment tests/unit/scoring tests/integration/assessment` | **PARTIAL** — 7 files passed / 4 skipped (11 files); 68 passed, 27 skipped |
| `npx vitest run tests/integration/assessment/bank-distribution.test.ts` | **BLOCKED** — 1 file skipped, 4 tests skipped; collection succeeds |
| `npx tsc --noEmit` | **PARTIAL** — exits 2 with exactly the five pre-existing errors outside M05 (simulation action import, simulation `module_id`, three `platform/db/seed/reference.ts` errors); no C05-06 file appears; `tsconfig.tsbuildinfo` restored |
| `npx eslint modules/assessment/bank.ts modules/assessment/distribution.ts modules/assessment/schema.ts modules/assessment/service.ts modules/assessment/index.ts tests/unit/assessment/bank.test.ts tests/unit/assessment/distribution.test.ts tests/integration/assessment/bank-distribution.test.ts` | **PASS** — exit 0, 0 errors, 0 warnings |
| `npm run lint` | **PARTIAL** — 4 pre-existing errors in `platform/ai/adapters/stub.ts` and 6 previous warnings; no C05-06 finding |
| `npx drizzle-kit check` | **PASS** — `Everything's fine` |

### Unit coverage (10 tests)

- **U-514** bank filter: exact topic × level match; independent single-field filters and empty
  filter; empty result for unmatched topic.
- **U-515** distribution: 8 submitted attempts plus 2 in-progress, 2 expired and 1 voided attempt;
  option counts `[3, 1, 2, 0]` with `unanswered = 2`; shares equal `count / 8`; option counts plus
  unanswered equal 8; shares sum to 1; zero submitted attempts produce zero counts/shares.
- **U-516** reuse clone: stem, topic, level, points, indicators and four options preserved; fresh
  arrays/objects; source identifiers absent; source objects unchanged.

### Integration status

`tests/integration/assessment/bank-distribution.test.ts` contains four cases:

- **I-514** bank filter: owning teacher sees only their exact `hukum-ohm`/`c2` question, colleague
  sees only their own; teacher sees both `pengukuran`/`c1` items; student `FORBIDDEN`; invalid
  filter `VALIDATION_FAILED`.
- **I-514** reuse: cross-class copy into owned draft creates a new question id at `order_index = 2`,
  copies indicators and options with disjoint ids and equal values, and leaves source rows
  unchanged.
- **I-514** refusals: student `FORBIDDEN`; colleague actor and foreign source `NOT_FOUND`;
  published target `CONFLICT` with `fields.target_assessment_id`.
- **I-513** distribution: 8 submitted attempts across two items with `[3, 1, 2, 0]` and
  `[0, 4, 0, 0]` counts, unanswered buckets, share sums, ignored in-progress/expired/voided rows,
  key-safety scan, colleague `NOT_FOUND`, student `FORBIDDEN`, malformed id `NOT_FOUND`.

With `DATABASE_URL`/`AUTH_SECRET` absent, all four tests self-skip. The database cases remain
**BLOCKED**, not passed.

## 6. Test results

```
tests/unit/assessment/bank.test.ts + distribution.test.ts   10 passed (2 files)
combined assessment/scoring unit + integration              68 passed | 27 skipped
tests/integration/assessment/bank-distribution.test.ts      4 skipped (BLOCKED: no DATABASE_URL/AUTH_SECRET)
```

```
Test Files  7 passed | 4 skipped (11)
     Tests  68 passed | 27 skipped (95)
```

`npx eslint` on the eight changed code/test files exits 0. `npm run lint` exits 1 only on the same
four pre-existing `platform/ai/adapters/stub.ts` errors and six warnings. `npx drizzle-kit check`
exits 0. The typecheck retains exactly the five pre-existing non-M05 errors:

```
app/(student)/siswa/simulasi/[simId]/actions.ts(3,22): TS2307
modules/simulation/service.ts(115,15): TS2339
platform/db/seed/reference.ts(424,15): TS2304
platform/db/seed/reference.ts(426,13): TS2554
platform/db/seed/reference.ts(430,17): TS2304
```

## 7. Known issues

1. **I-513 and I-514 not executed.** No disposable Neon branch is configured, so the integration
   suite is collected and self-skips. The bank SQL predicates, ownership joins, `FOR UPDATE` reuse
   transaction, row copy and distribution SQL are database-unverified. Recorded **BLOCKED**, not
   passed.
2. **No bank/reuse/distribution page or action yet.** The module operations exist; teacher UI
   pages, route actions and Playwright journeys are DEFERRED with the M00 scaffold.
3. **Rate limits are contract-only in this module.** The three module operations add no
   `API-SPEC.md` §12 bucket; the future page/action layer applies the frozen bucket.
4. **M05 is not complete.** All six chapters are implemented locally, but the M05 test report and
   completion report are not written, the disposable-branch integration rows are BLOCKED and the
   human gate remains.
5. **Audit and notification gaps remain from prior chapters.** `audit_logs` is absent (F-126);
   C05-06 writes no audit row. M10's `notifications` table is absent and C05-02's injected
   notifier contract is unchanged.
6. **Chapter-map test-id omission.** `CHAPTER-MAP.md` C05-06 lists U-514/U-515/I-513/I-514;
   U-516 is required by `TEST-PLAN.md` and AC-01 and was implemented and reported here, consistent
   with the earlier note in `IMPLEMENTATION-C05-01.md`.

## 8. Documentation updates

- `docs/09-specifications/ASSESSMENT-API-SPEC.md`: C05-06 module operations documented
  (`listQuestionBank`, `reuseQuestion`, `getItemDistribution`), including inputs, outputs,
  ownership, error codes, share rule and key-safety rule; no new frozen OP id.
- `docs/09-specifications/ASSESSMENT-ATTEMPT-SPEC.md`: added `FR-ASSESS-008/010`, C05-06 flow
  nodes, acceptance criteria, error/empty states, data-touched rows and unit/integration test
  rows.
- `docs/10-tasks/PROGRESS.md`: M05 moved to 6 of 6 chapters implemented; next action is the M05
  test/completion reports; blockers (`DATABASE_URL`, F-126, M10 notifier) retained; M05 not
  marked complete.
- `docs/10-tasks/TASKS.md`: T05-008 and T05-009 moved to IN PROGRESS with C05-06 evidence.
- `docs/10-tasks/IMPLEMENTATION-LOG.md`: L-020 appended.
- No migration or data-dictionary changes: C05-06 adds no schema object and the existing data
  docs were already accurate.

## 9. Remaining tasks

- Apply `0007_careless_mephistopheles` to a disposable Neon branch and run I-501..I-514,
  including the new I-513 and I-514 cases.
- Create the M05 test report and completion report, then request the human gate; do not mark M05
  complete before those and the remaining blockers are resolved.
- Add `audit_logs` (F-126) and write the pending audit rows.
- Wire the M10 notification table to the injected `notifyAssessmentPublished` contract.
- Build teacher UI pages/actions for the bank, reuse and distribution reads when the page layer
  is scheduled (Playwright E-501..E-503 remain DEFERRED).
- M07: add `getOpenAttempt` and `getGuardedOptionLabels` when that milestone starts (`R-704`).

## 10. Recommended next chapter

Proceed to the **M05 test report and completion report** for the implemented C05-01..C05-06
chapters, running the integration rows on a disposable Neon branch first. Do not mark M05
complete or start M06 before the human gate.
