# M08 — Test Plan

Milestone: M08 — Analytics and Export
Purpose: the test run for M08. It follows `docs/11-quality/TEST-PLAN.md` §2 (the milestone suite:
"aggregation correctness + CSV shape + ownership"), `TEST-STRATEGY.md` §3 (unit areas), §4
(integration obligations) and §6 (result vocabulary), and it uses the U-8xx / I-8xx / E-8xx band. A
green §5 is the evidence for `G9 (M08)`; `E-801`..`E-803` are `DEFERRED` and `I-810` is `BLOCKED`,
and neither blocks the gate for the reasons in §4.
Related: `IMPLEMENTATION-PLAN.md` §7, §8, `CHAPTER-MAP.md` §4, `TASK-BREAKDOWN.md` §3,
`ACCEPTANCE-CRITERIA.md` §1, §2, §3, `docs/11-quality/TEST-PLAN.md` §2, §3, §4, §5,
`docs/11-quality/TEST-STRATEGY.md` §3, §4, §5, §6, `docs/11-quality/SECURITY-CHECKLIST.md` §4, §5,
§9, §10, `docs/11-quality/PERFORMANCE-PLAN.md` §1, `docs/04-api/AUTH-RBAC.md` §4, §5, §10 (A-04,
A-11), `docs/04-api/API-SPEC.md` §9, §11, §12, `docs/03-data/DATABASE-CONSTRAINTS.md` §2, §3, §4,
§5, §8, `docs/03-data/INDEXING-STRATEGY.md` §7, `docs/03-data/DATA-LIFECYCLE.md` §7,
`docs/03-data/SEED-DATA-STRATEGY.md` §4, `docs/05-ux/WIREFRAME-SPEC.md` §10,
`docs/12-deployment/DATABASE-MIGRATION.md`.

## 1. Scope and Levels

|Level|Scope|Runner|Status at plan time|
|:---|:---|:---|:---|
|Unit (`U-801`..`U-814`)|the pure functions of `IMPLEMENTATION-PLAN.md` §5 steps 2..9: the decision-9 validators, class resolution, the projection reducer, the progress assembly with a hostile fake, the heatmap arithmetic and ordering, `insufficientData`, the export validation and serialiser, the anonymiser, the history mapping, the weak-topic threshold, the usage aggregation and flags, closure gating and window scope|`node --test tests/unit/analytics/` with type stripping (Node v24.13.1); the same assertions run under Vitest once the M00 scaffold installs it|runnable now|
|Integration (`I-801`..`I-815`)|the schema audit and the service functions against a disposable Neon branch, with the seven ports injected as fakes — including a throwing variant per port and a hostile `AssessmentPort` fixture|Vitest plus `npx drizzle-kit migrate` on a disposable branch, files under `tests/integration/analytics/`|`NOT RUN` — no `package.json`, no Drizzle client, no Neon connection string; `I-810` further `BLOCKED` on `R-805`|
|E2E (`E-801`..`E-803`)|the three Playwright journeys of `TEST-STRATEGY.md` §5 on staging: the student dashboard and reopened evaluation, the teacher heatmap and drill-down, the teacher CSV download|`npx playwright test tests/e2e/analytics.spec.ts`|`DEFERRED` — no Next.js scaffold (decision 18)|

The unit level is the only one that executes today. The integration level is the acceptance evidence
for everything §5 does not mark partial, and it must run before `G9 (M08)` is signed; the e2e level
moves with the M00 scaffold. A level that cannot run is reported with its own status — never as
passed.

## 2. Fixtures and Isolation

Every integration run builds the same fixture on a disposable Neon branch and drops it afterwards
(`TEST-PLAN.md` §3, `TEST-STRATEGY.md` §4). The rows are deterministic (fixed uuids, fixed clock) and
idempotent (a re-insert on the same branch changes nothing).

|Group|Rows the fixture creates|Why M08 cannot create them|
|:---|:---|:---|
|Identity|one student with two enrollments and one with a single enrollment, the owner teacher, a second teacher owning another class, one admin|`users` is M01's table|
|Classes|two `classes` rows (owned by the two teachers) plus `class_enrollments` rows with `removed_at` null, and one removed enrollment for the zero-enrollment case of `U-802`|`classes`, `class_enrollments` are M01's tables|
|Learning|two published `learning_modules` rows in the enrolled subject, one in a foreign subject|`learning_modules` is M02's table|
|Assessment|twelve submitted attempts and two `expired` attempts across `pretest`, `quiz` and `posttest`, one `in_progress` attempt, one `voided` attempt, one attempt of an **open** assessment, plus `questions`, `question_options`, `question_indicators`, `student_answers` and `assessment_results` — the closure mix is what `I-806` and `U-813` assert|`assessment` (M05) owns these tables; M08 reads them only through `AssessmentPort`|
|AI feedback|eight `ai_evaluations` rows, three of them with a `remedial_sets` row, one with `generated_without_ai` true|`ai_evaluations`, `remedial_sets` are M06's tables|
|AI usage|`ai_calls` rows per provider and outcome (including `provider_error`, `invalid_output`, `quota_blocked`) and `ai_quotas` rows on each flag boundary|`ai_calls`, `ai_quotas` are M04's tables; the fixture rows exist so the port fake returns them|
|Tutor|`chat_sessions` and `chat_messages` rows carrying `module_id` for the `tutorQuestions` count|`chat_sessions`, `chat_messages` are M07's tables|
|Analytics|`learning_events` (≈ 300 rows) and `student_progress` rows for the projection assertions — created by M08's own `recordEvent`, never seeded (`I-814` states that `student_progress` and `simulation_attempts` are not seeded)|M08 owns these two tables|
|Foreign key parents|the `users`, `classes` and `learning_modules` rows named above, so `I-815` can delete a student, a class and a module|the cascade and set-null rules are M08's contract; the parents belong to M01/M02|

- **Port fakes**: one recording fake and one throwing variant per port, in
  `tests/integration/analytics/fakes.ts` and reused by the unit suite. A recording fake asserts the
  call shape (`statuses`, `closedOnly`, the window, the clamped limit); a throwing variant proves the
  refusal legs without a database.
- **Fixed clock**: the fixture pins `now`, so `occurred_at`, `first_opened_at`, `completed_at` and the
  window boundaries are asserted exactly; no test sleeps.
- **Salt injection point**: `export.ts` takes the salt generator as a parameter, so `U-809` can pin
  the salt for the stability assertion and randomise it for the difference assertion.
- **No network and no database at the unit level**; no test asserts on a live provider, and M08 makes
  no provider call at all (`BLK-003` is irrelevant to this milestone, §4).
- **No test writes to a shared branch**; the migration is applied from scratch and then re-applied to
  prove idempotence (`I-801`).

## 3. Result Vocabulary and Evidence

Outcomes use exactly `PASS`, `FAIL`, `PARTIAL`, `BLOCKED`, `NOT RUN`, `DEFERRED`
(`TEST-STRATEGY.md` §6, `GOVERNANCE.md` §10). Evidence per claim:

|Claim|Evidence required|
|:---|:---|
|PASS|the command and its captured output in `docs/13-reports/M08-TEST-REPORT.md`|
|FAIL|the reproducer, the failing assertion and the task id it blocks|
|PARTIAL|the covered leg, the uncovered leg, and the owner and date of the remainder (used for the four event types with no producer page, `R-813`)|
|BLOCKED|the blocker id (`BLK-00x`) or risk id (`R-805`) and the exact missing input|
|NOT RUN|the reason and the future command (§4)|
|DEFERRED|the owner, the date and the milestone that will run it|

The artifact is `docs/13-reports/M08-TEST-REPORT.md`, created at closure and referenced by
`PROGRESS.md` §2 as the `G9 (M08)` decision artifact. The directory does not exist at plan time, so
no report is claimed now and no test is reported as passed. A failing `MUST` requirement
(`FR-ANALYTICS-001`, `FR-ANALYTICS-002`, `FR-ANALYTICS-004`) blocks closure; the `SHOULD` rows
(`FR-ANALYTICS-003`, `FR-ANALYTICS-005`, `FR-ADMIN-004`) are recorded with an owner and a date when
a leg is missing.

## 4. Deferred and Non-Runs

|Test|Status|Reason|Owner and date|Runs in|
|:---|:---|:---|:---|:---|
|`I-810`|BLOCKED (`R-805`)|the 61st event in a minute and the 6th export in an hour need the shared persisted rate limiter, which has no owner at plan time; M08 declares `RateLimitPort` and unit-tests its arithmetic only|M11, 2026-12-08|once M11 ships the persisted counter; the future command is `npx vitest run tests/integration/analytics -t I-810`|
|`E-801`, `E-802`, `E-803`|DEFERRED|no Next.js scaffold (`app/`, `components/`, `package.json` absent; M00 C00-01 pending), so no page exists and no Playwright runner is configured|M00 (C00-01), 2026-12-08|the M00 scaffold; the future command is `npx playwright test tests/e2e/analytics.spec.ts`|
|`P-04` (CSV export ≤ 30 s for ≤ 40 students, `PERFORMANCE-PLAN.md` §1)|DEFERRED|measurable only on staging with the route adapter and a real Neon database; `export.ts` and `exportAttemptsCsv` already log handler start and end so the measurement has a source|M11, 2026-12-08|the staging deploy|
|the four event types with no producer page (`tutor_question`, `assessment_start`, `assessment_submit`, `flashcard_review`)|PARTIAL|`U-801` accepts all eight types and the projection treats all eight, but no deferred page posts these four yet (M05, M07 and M09 chose other sources — `R-813`); `FR-ANALYTICS-003` is therefore `PARTIAL`, not done|M00 scaffold plus the pages of M00/M05/M07/M09, 2026-12-08|once the pages exist|
|`SM-01`, `SM-02`, `SM-04`, `SM-05`, `SM-06` readouts|DEFERRED|`SUCCESS-METRICS.md` §1 readouts are a measurement run, not a milestone test; `SM-05` additionally has no data source (`R-811`)|M15, 2026-12-08|M15 (`T15-001`)|
|`I-801`..`I-815` at plan time|NOT RUN|no `package.json`, no Drizzle client, no Neon connection string in the repository|Research Student, 2026-12-08|once M00 C00-01 and the M08 migration exist; the future command is `npx vitest run tests/integration/analytics`|
|`U-801`..`U-814`|runnable now|`node --test tests/unit/analytics/`|Research Student, 2026-12-08|the M08 implementation session|

The three e2e journeys, the `P-04` measurement and the metric readouts do not block `G9 (M08)`; the
integration level does, because it is the only evidence for the schema, the projection transaction,
ownership, closure gating, the audit row and the CSV shape. `BLK-003` (no provider credential) does
not touch M08 at all: M08 makes no provider call and reads `ai_calls` through a port.

## 5. Required Test Catalogue

Unit (`node --test`, no network, no database):

|ID|Level|Test|Acceptance / trace|
|:---|:---|:---|:---|
|U-801|unit|event validation|the eight types accepted; an unknown type refused `VALIDATION_FAILED` naming the field; `simulation_key` required for `simulation_interaction` and refused for the other seven; `duration_seconds` −1 and 86401 refused, 0 and 86400 accepted; a payload over 2 KB refused; nine top-level keys refused; a nested object refused; a non-scalar array member refused — FR-ANALYTICS-003, `SEC-VAL-01`, `SEC-VAL-02`|
|U-802|unit|class resolution|exactly one live enrollment in the module's subject → that `classId`; zero enrollments → `null`; two enrollments → `null` (never a guess); a removed enrollment counts as zero — decision 9|
|U-803|unit|projection reducer|two `section_view` events accumulate `reading_seconds`; `first_opened_at` is set once; `not_started` → `in_progress`; `module_complete` sets `completed` with `completed_at`; a second `module_complete` leaves `completed_at` unchanged; a later `module_open` does not downgrade a completed row — decision 10, `R-802`|
|U-804|unit|progress assembly|modules, attempts and totals assembled from the fakes, with `averagePercentage` over submitted attempts only; a fact row belonging to another student, injected through a hostile fake, never appears in the response — FR-ANALYTICS-001|
|U-805|unit|heatmap arithmetic|cell = `wrongCount/answeredCount` per (topic, indicator); row share = `wrongCount(topic)/answeredCount(topic)`; an item with two indicators increments two cells, and the sum-above-share case is asserted, not merely described; unanswered items are counted separately and excluded from `answeredCount`; row order by share then tag; column order by `wrongCount` descending then `indicatorCode`; items ordered by assessment type, assessment id and `orderIndex` — FR-ANALYTICS-002|
|U-806|unit|`insufficientData`|four attempts → `true`; five attempts → `false`; an empty class → `true` with empty rows and a zeroed summary — `WIREFRAME-SPEC.md` §10|
|U-807|unit|export validation|`format=json` → `VALIDATION_FAILED`; `from` equal to or after `to` → `VALIDATION_FAILED`; a 367-day range refused; a 366-day range accepted; a missing `class_id`, `from` or `to` → `VALIDATION_FAILED` — FR-ANALYTICS-004|
|U-808|unit|CSV serialiser|the exact 14-column header in the frozen order; CRLF after every row including the last; a leading BOM; correct quoting for a title containing a comma, a double quote and a newline; `score`/`max_score`/`percentage` rendered with two decimals; `item_results` ordered by `order_index` with `label: null` for an unanswered item; exactly one row per attempt; the frozen row order — FR-ANALYTICS-004|
|U-809|unit|anonymiser|`student_ref` is 16 lowercase hex characters; the same student keeps one identifier inside one export; the same student gets a different identifier in a second export; a fixture carrying a name, username, NISN, email, chat text and an IP hash yields an output containing none of those strings — SEC-DATA-04, `DATA-LIFECYCLE.md` §7|
|U-810|unit|history mapping|newest first with `id` descending as the tie-break; `limit` absent → 20, 0 → 1, 51 → 50; `weakTopics` passed through as an array of strings; `hasRemedial` true and false cases — FR-ANALYTICS-005|
|U-811|unit|weak topics|74 % with three answered → included; 75 % → excluded; 74 % with two answered → excluded; output ascending by percentage then tag; `[]` when nothing qualifies — decision 15, M07's recorded obligation|
|U-812|unit|usage aggregation|per-provider totals ordered by `requests` descending then `provider` ascending; `failures` counts `provider_error` and `invalid_output`; `quotaBlocked` counts `quota_blocked`; each of the three flags produced by its boundary case (`requests_used == requests_limit`, `tokens_used == tokens_limit`, `tokens_used == requests_used * 200 - 1`); no field of the result is a price; a 367-day range refused — FR-ADMIN-004, `AI-COST-AND-RATE-LIMIT.md` §2, §4|
|U-813|unit|closure gating|an attempt whose `assessmentClosed` is false is excluded from the cells and from the rows, while an otherwise identical closed attempt is included — `DATA-DICTIONARY.md` §6, RD-ASSESS-03|
|U-814|unit|window scope|an attempt outside the window excluded; an attempt with a null `submittedAt` using `expiresAt` for the window test and rendering an empty `submitted_at` cell — FR-ANALYTICS-004|

Integration (Vitest plus a disposable Neon branch, port fakes, fixed clock):

|ID|Level|Test|Acceptance / trace|
|:---|:---|:---|:---|
|I-801|integration|schema audit|both enums, both tables, the three checks, the full unique `student_progress_key`, the FK delete rules and the five indexes exist; the generated migration applies twice idempotently; no foreign table is altered — decisions 5, 6|
|I-802|integration|transaction atomicity|a forced projection failure leaves neither the `learning_events` row nor the `student_progress` change — `DATABASE-DESIGN.md` §10|
|I-803|integration|projection against stored rows|reading seconds, `first_opened_at`, status transitions and idempotent completion on a real branch; a second `module_complete` writes no second completion — FR-ANALYTICS-001, FR-ANALYTICS-003|
|I-804|integration|progress isolation|another student's modules and attempts never appear for a student actor — FR-ANALYTICS-001, `SEC-DATA-02`|
|I-805|integration|heatmap totals|the per-topic totals equal the stored `assessment_attempts` counts (`submitted` + `expired`) of the class and window — the roadmap §11 acceptance sentence|
|I-806|integration|closure gating end to end|an open assessment's attempt contributes to no cell and no export row, with the key-free probe of the response body — RD-ASSESS-03, `R-810`|
|I-807|integration|export row scope|`in_progress` and `voided` attempts excluded; the window applied on `coalesce(submitted_at, expires_at)`; one row per attempt for the 12-attempt fixture — FR-ANALYTICS-004|
|I-808|integration|ownership|a foreign class returns `FORBIDDEN` with no body and no audit row (A-11); the owning teacher and an admin both succeed; an unknown class id returns the same `FORBIDDEN` as a foreign one — A-11, SEC-DATA-03|
|I-809|integration|audit|exactly one `export.attempts` row per successful export with `{ class_id, from, to, attempt_count }`; zero rows after a refused export — SEC-AUDIT-01, SEC-RATE-05|
|I-810|integration|rate limits (`BLOCKED`)|the 61st event in a minute returns `RATE_LIMITED` with `retry_after_seconds`; the 6th export in an hour returns `RATE_LIMITED` with no audit row — SEC-RATE-05, `R-805`|
|I-811|integration|evaluation history|isolation and ordering against stored `ai_evaluations` rows, including the `id` tie-break and a evaluation with a remedial set — FR-ANALYTICS-005|
|I-812|integration|weak topics|against stored `student_answers` rows for the class, including the three-answered floor and a tag at exactly 75 % — decision 15|
|I-813|integration|usage aggregation|against stored `ai_calls` and `ai_quotas` rows, including the three quota flags and the `failures` classification — FR-ADMIN-004|
|I-814|integration|demo-seed read|the seed's 12 attempts, 8 evaluations and ≈ 300 events produce non-empty progress, heatmap and history results; `student_progress` and `simulation_attempts` are not seeded (stated, not silently assumed) — `SEED-DATA-STRATEGY.md` §4|
|I-815|integration|FK delete rules|deleting a student cascades both of the student's tables; deleting a class nulls `learning_events.class_id`; deleting a module cascades `student_progress` and nulls `learning_events.module_id` — `DATABASE-CONSTRAINTS.md` §3|

E2E (Playwright, `DEFERRED` — §4):

|ID|Level|Test|Acceptance / trace|
|:---|:---|:---|:---|
|E-801|e2e|student dashboard and reopened evaluation|the dashboard shows accumulated reading time, simulation interactions and every submitted attempt with score and date; a past evaluation reopens unchanged — FR-ANALYTICS-001, FR-ANALYTICS-005|
|E-802|e2e|teacher heatmap|`/guru/peta` renders the topic-by-indicator grid for one class and a clicked cell lists the items that produced it — FR-ANALYTICS-002|
|E-803|e2e|teacher export|`/guru/ekspor` downloads a CSV that opens with the fixed header and one row per attempt — FR-ANALYTICS-004|

Task trace — identical to `IMPLEMENTATION-PLAN.md` §4, `TASK-BREAKDOWN.md` §3 and
`ACCEPTANCE-CRITERIA.md` §1:

| Task | Chapter | Requirement | Tests | Criterion |
|:---|:---|:---|:---|:---|
|T08-001|C08-01|FR-ANALYTICS-003|U-801, U-802, I-801, I-802, I-810, I-815|AC-01, AC-02|
|T08-002|C08-01|FR-ANALYTICS-001|U-803, U-804, U-811, I-803, I-804, I-812, I-814|AC-02, AC-03, AC-04, AC-05, AC-13|
|T08-003|C08-02|FR-ANALYTICS-002|U-805, U-806, U-813, I-805, I-806|AC-06, AC-07, AC-08, AC-15|
|T08-004|C08-03|FR-ANALYTICS-004|U-807, U-808, U-809, U-814, I-807, I-808, I-809|AC-09, AC-10, AC-11|
|T08-005|C08-04|FR-ANALYTICS-005|U-810, I-811, E-801|AC-12|
|T08-006|C08-05|FR-ADMIN-004|U-812, I-813|AC-14|

---

Status: APPROVED (pending human decision on this proposal)
Owner: Research Student
Last Updated: 2026-12-08