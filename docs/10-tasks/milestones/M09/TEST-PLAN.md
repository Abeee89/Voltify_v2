# M09 — Test Plan

Milestone: M09 — Engagement
Purpose: the test run for M09. It follows `docs/11-quality/TEST-PLAN.md` §2 (the milestone
suite: "badge eligibility + once-per-student"), `TEST-STRATEGY.md` §3 (unit areas), §4
(integration obligations) and §6 (result vocabulary), and it uses the U-9xx / I-9xx / E-9xx
band. A green §5 is the evidence for `G10 (M09)`; `E-901`..`E-903` are `DEFERRED` and `I-903`
is `BLOCKED`, and neither blocks the gate for the reasons in §4.
Related: `IMPLEMENTATION-PLAN.md` §7, §8, `CHAPTER-MAP.md` §4, `TASK-BREAKDOWN.md` §3,
`ACCEPTANCE-CRITERIA.md` §1, §2, §3, `docs/11-quality/TEST-PLAN.md` §2, §3, §4, §5,
`docs/11-quality/TEST-STRATEGY.md` §3, §4, §5, §6, `docs/11-quality/SECURITY-CHECKLIST.md` §4,
§5, §9, §10, `docs/03-data/DATABASE-CONSTRAINTS.md` §2, §3, §4, §5,
`docs/03-data/INDEXING-STRATEGY.md` §7, `docs/03-data/SEED-DATA-STRATEGY.md` §3, §4, §5,
`docs/04-api/API-SPEC.md` §9, §11, §12, `docs/04-api/AUTH-RBAC.md` §4, §5, §10 (A-04, A-11),
`docs/05-ux/WIREFRAME-SPEC.md` §10, `docs/12-deployment/DATABASE-MIGRATION.md`.

## 1. Scope and Levels

|Level|Scope|Runner|Status at plan time|
|:---|:---|:---|:---|
|Unit (`U-901`..`U-910`)|the pure functions of `IMPLEMENTATION-PLAN.md` §5 steps 2..8: the decision-10 validators and sanitizer, the notes upsert and ownership, the flashcard validators, the scheduler, the review ownership and the due queue, the seven badge rules with their boundaries, the once-per-student award and the badge read|`node --test tests/unit/engagement/` with type stripping (Node v24.13.1); the same assertions run under Vitest once the M00 scaffold installs it|runnable now|
|Integration (`I-901`..`I-908`)|the schema audit and the service functions against a disposable Neon branch, with the six ports injected as fakes — including a throwing variant per port and a hostile `AnalyticsPort` fixture|Vitest plus `npx drizzle-kit migrate` on a disposable branch, files under `tests/integration/engagement/`|`NOT RUN` — no `package.json`, no Drizzle client, no Neon connection string; `I-903` further `BLOCKED` on `R-905`|
|E2E (`E-901`..`E-903`)|the three Playwright journeys of `TEST-STRATEGY.md` §5 on staging: the module note that reappears, the flashcard queue across a logout, the badge list and the single announcement|`npx playwright test tests/e2e/engagement.spec.ts`|`DEFERRED` — no Next.js scaffold (decision 16)|

The unit level is the only one that executes today. The integration level is the acceptance
evidence for everything §5 does not mark partial, and it must run before `G10 (M09)` is signed;
the e2e level moves with the M00 scaffold. A level that cannot run is reported with its own
status — never as passed.

## 2. Fixtures and Isolation

Every integration run builds the same fixture on a disposable Neon branch and drops it
afterwards (`TEST-PLAN.md` §3, `TEST-STRATEGY.md` §4). The rows are deterministic (fixed
uuids, fixed clock) and idempotent (a re-insert on the same branch changes nothing).

|Group|Rows the fixture creates|Why M09 cannot create them|
|:---|:---|:---|
|Identity|one student, the owner teacher, one admin; a second student for the hostile-actor legs|`users` is M01's table|
|Classes|one `classes` row plus `class_enrollments` rows with `removed_at` null|`classes`, `class_enrollments` are M01's tables|
|Learning|two published `learning_modules` rows and one unpublished module, one module in a foreign subject|`learning_modules` is M02's table|
|Assessment|one submitted quiz attempt with percentage 100 and one with percentage 80 (the perfect-quiz boundary keeps the 99 % refusal leg at the unit level)|`assessment` (M05) owns these tables; M09 reads them only through `AssessmentPort`|
|Analytics|`student_progress` completed rows for the first-module rule; `learning_events` with 4 distinct simulation keys for the simulation-explorer rule, plus a 7-consecutive-day set and a non-consecutive 7-day set for streak-7|`student_progress`, `learning_events` are M08's tables; M09 reads them only through `AnalyticsPort`|
|Tutor|`chat_messages` rows with `chunk_ids` length ≥ 10 for the grounded count|`chat_messages` is M07's table; M09 reads it only through `AiTutorPort`|
|Foreign key parents|the `users` and `learning_modules` rows named above, so `I-905` can delete a student, a module and a flashcard|the cascade and set-null rules are M09's contract; the parents belong to M01/M02|

- **Port fakes**: one recording fake and one throwing variant per port, in
  `tests/integration/engagement/fakes.ts` and reused by the unit suite. A recording fake
  asserts the call shape (the bucket, the window, the module id); a throwing variant proves
  the refusal legs without a database. A hostile `AnalyticsPort` fake injects another
  student's facts to prove the actor-scoped reads.
- **Fixed clock**: the fixture pins `now`, so `reviewed_at`, `next_review_at`, `awarded_at`
  and the streak-7 day set are asserted exactly; no test sleeps.
- **No salt here**: unlike the M08 export, no engagement function derives or stores any
  identifier hash (`DATA-LIFECYCLE.md` §3); the fixture needs no salt injection point.
- **No network and no database at the unit level**; no test asserts on a live provider, and
  M09 makes no provider call at all (`BLK-003` is irrelevant to this milestone, §4).
- **No test writes to a shared branch**; the migration is applied from scratch and then
  re-applied to prove idempotence (`I-901`).

## 3. Result Vocabulary and Evidence

Outcomes use exactly `PASS`, `FAIL`, `PARTIAL`, `BLOCKED`, `NOT RUN`, `DEFERRED`
(`TEST-STRATEGY.md` §6, `GOVERNANCE.md` §10). Evidence per claim:

|Claim|Evidence required|
|:---|:---|
|PASS|the command and its captured output in `docs/13-reports/M09-TEST-REPORT.md`|
|FAIL|the reproducer, the failing assertion and the task id it blocks|
|PARTIAL|the covered leg, the uncovered leg, and the owner and date of the remainder|
|BLOCKED|the blocker id (`BLK-00x`) or risk id (`R-905`) and the exact missing input|
|NOT RUN|the reason and the future command (§4)|
|DEFERRED|the owner, the date and the milestone that will run it|

The artifact is `docs/13-reports/M09-TEST-REPORT.md`, created at closure and referenced by
`PROGRESS.md` §2 as the `G10 (M09)` decision artifact. The directory does not exist at plan
time, so no report is claimed now and no test is reported as passed. The failure rule applies
to the `MUST` rows of `TEST-PLAN.md` §2; every `FR-EXTRA-00x` row of this milestone is a
`SHOULD` requirement (`PRD.md` §3.8), so any missing leg is recorded with an owner and a date
rather than blocking closure by itself.

## 4. Deferred and Non-Runs

|Test|Status|Reason|Owner and date|Runs in|
|:---|:---|:---|:---|:---|
|`I-903`|BLOCKED (`R-905`)|the 61st engagement write in a minute and the 61st flashcard create in an hour need the shared persisted rate limiter, which has no owner at plan time; M09 declares `RateLimitPort` and unit-tests its arithmetic only|M11, 2026-12-09|once M11 ships the persisted counter; the future command is `npx vitest run tests/integration/engagement -t I-903`|
|`E-901`, `E-902`, `E-903`|DEFERRED|no Next.js scaffold (`app/`, `components/`, `package.json` absent; M00 C00-01 pending), so no page exists and no Playwright runner is configured|M00 (C00-01), 2026-12-09|the M00 scaffold; the future command is `npx playwright test tests/e2e/engagement.spec.ts`|
|`I-901`..`I-908` at plan time|NOT RUN|no `package.json`, no Drizzle client, no Neon connection string in the repository|Research Student, 2026-12-09|once M00 C00-01 and the M09 migration exist; the future command is `npx vitest run tests/integration/engagement`|
|`U-901`..`U-910`|runnable now|`node --test tests/unit/engagement/`|Research Student, 2026-12-09|the M09 implementation session|
|the four `R-813` event producers|PARTIAL → one leg closes here|`tutor_question`, `assessment_start` and `assessment_submit` still have no producer page (M00/M05/M07); the `flashcard_review` producer leg closes in M09 via `reviewFlashcard`, asserted by `I-904`|M00 scaffold plus the pages of M00/M05/M07, 2026-12-09|once the pages exist; the flashcard leg is already closed|
|`SM-01`, `SM-02`, `SM-04`, `SM-05`, `SM-06` readouts|DEFERRED|`SUCCESS-METRICS.md` §1 readouts are a measurement run, not a milestone test|M15, 2026-12-09|M15 (`T15-001`)|

The three e2e journeys and the metric readouts do not block `G10 (M09)`; the integration level
does, because it is the only evidence for the schema, the ownership refusals, the FK delete
rules, the once-per-student award and the `flashcard_review` emission. `BLK-003` (no provider
credential) does not touch M09 at all: M09 makes no provider call and reads `chat_messages`
through a port.

## 5. Required Test Catalogue

Unit (`node --test`, no network, no database):

|ID|Level|Test|Acceptance / trace|
|:---|:---|:---|:---|
|U-901|unit|notes validation|content trimmed to empty → `VALIDATION_FAILED`; content length 5001 → `VALIDATION_FAILED`, 5000 → accepted; content containing `<script>` and an event attribute stored sanitised (no executable markup — `SEC-VAL-01`, `SEC-VAL-02`); `module_id` of an unpublished module → `FORBIDDEN`; `module_id` of a foreign-subject module → `FORBIDDEN`; absent `module_id` accepted (free note) — FR-EXTRA-001|
|U-902|unit|notes upsert + ownership|a second `saveNote` with the same (student, module) updates content and returns the same `note_id`; a `note_id` owned by another student → `NOT_FOUND` with the uniform body of `API-ERROR-HANDLING.md` §2; `listNotes` returns only the caller's rows, and a hostile fake's injection never appears — FR-EXTRA-001, `SEC-DATA-02`|
|U-903|unit|flashcard validation|`front` 0 and 301 → refused, 1 and 300 → accepted; `back` 0 and 1001 → refused, 1 and 1000 → accepted; an unpublished or foreign `module_id` → `FORBIDDEN`; absent `module_id` accepted — FR-EXTRA-002, `SEC-VAL-02`|
|U-904|unit|scheduler|no review → due immediately; `known` → `next_review_at = reviewed_at + 2 days`; `unknown` → `reviewed_at + 1 hour`; `next_review_at` computed in UTC — decision 9|
|U-905|unit|review ownership + queue|a foreign `flashcard_id` → `NOT_FOUND` with the uniform body; a `known` review inserts one `flashcard_reviews` row and the card leaves the due queue; a card marked `unknown` stays due after 1 hour; `listFlashcards` queue = cards with no review or `next_review_at <= now` — FR-EXTRA-002, `SEC-DATA-02`|
|U-906|unit|first-module / perfect-quiz / simulation-explorer|facts from the fakes: 0 completed modules → false, 1 → true; best quiz percentage 99 → false, 100 → true; 3 distinct simulation keys → false, 4 → true — FR-EXTRA-003, decision 9|
|U-907|unit|streak-7 consecutive rule|7 consecutive distinct days → true; 7 days with one gap → false; 6 consecutive → false; 8 consecutive → true; unordered input handled — the engine sorts before evaluating — decision 9|
|U-908|unit|tutor-curious / ohm-law / wiring-safety|9 grounded questions → false, 10 → true; interactions without `ohm-law` → false, with it → true; with `cable-sizing` or `wiring-installation` → true, without both → false — FR-EXTRA-003, decision 9|
|U-909|unit|once-per-student award|the first `awardBadgeIfEligible` returns `newlyAwarded: true` and inserts; the second call returns `newlyAwarded: false` and inserts no second row; the badge payload shape is exactly `{ key, name, description, awardedAt }` — FR-EXTRA-003|
|U-910|unit|badge read|`listBadges` returns the caller's own `student_badges` joined to catalog `name`/`description` ordered by `awarded_at DESC`; another student's badges never appear — FR-EXTRA-003, `SEC-DATA-02`|

Integration (Vitest plus a disposable Neon branch, port fakes, fixed clock):

|ID|Level|Test|Acceptance / trace|
|:---|:---|:---|:---|
|I-901|integration|schema audit|the five tables, the `flashcard_result` enum, the two length checks, the two uniques (`notes_key` full, `badges_key_key`), the composite `student_badges_pkey`, the FK delete rules and the three indexes exist; the migration applies twice idempotently; no foreign table is altered — decisions 5, 6|
|I-902|integration|notes isolation|another student's notes never appear for a student actor; a note outside the enrollment module is refused `FORBIDDEN` end to end — FR-EXTRA-001, `SEC-DATA-02`|
|I-903|integration|rate limits (`BLOCKED`)|the 61st engagement write in a minute returns `RATE_LIMITED` with `retry_after_seconds`; the 61st flashcard create in an hour returns the same — `SEC-RATE-05`, `R-905`|
|I-904|integration|review against stored rows|`reviewFlashcard` inserts exactly one `flashcard_reviews` row with `reviewed_at = now()`; the `flashcard_review` learning_event is emitted (one row in `learning_events` with `event_type = 'flashcard_review'`) — decision 11, M08 `R-813` closure|
|I-905|integration|FK delete rules|deleting a student cascades `notes`, `flashcards` (and their reviews) and `student_badges`; deleting a module nulls `notes.module_id` and `flashcards.module_id`; deleting a flashcard cascades its reviews — `DATABASE-CONSTRAINTS.md` §3|
|I-906|integration|badge once-per-student|two `awardBadgeIfEligible` calls with the same badge produce one `student_badges` row; the seeded catalog rows exist (7 keys) — FR-EXTRA-003, `SEED-DATA-STRATEGY.md` §3|
|I-907|integration|award against real fixture|perfect-quiz awarded for a stored 100 % attempt and not for a 99 %; ohm-law awarded when a stored `simulation_interaction` event carries `ohm-law` — FR-EXTRA-003|
|I-908|integration|demo-seed read|the seed's events (approx 300, deterministic) produce non-empty simulation-interaction facts for the eligibility reads; `student_badges` starts empty and badges award cleanly on the demo branch — stated, not silently assumed — `SEED-DATA-STRATEGY.md` §4|

E2E (Playwright, `DEFERRED` — §4):

|ID|Level|Test|Acceptance / trace|
|:---|:---|:---|:---|
|E-901|e2e|module note lifecycle|a student creates a note on a module and it reappears in place on the next visit — FR-EXTRA-001, US-EXTRA-001|
|E-902|e2e|flashcard queue|a student creates a flashcard, reviews it `known` and the queue empties; the queue survives a logout and a new login — FR-EXTRA-002, US-EXTRA-002|
|E-903|e2e|badge list and announcement|the badge list shows an earned badge with its award date once, and the announcement appears once — FR-EXTRA-003, US-EXTRA-003|

Task trace — identical to `IMPLEMENTATION-PLAN.md` §4, `TASK-BREAKDOWN.md` §3 and
`ACCEPTANCE-CRITERIA.md` §1:

| Task | Chapter | Requirement | Tests | Criterion |
|:---|:---|:---|:---|:---|
|T09-001|C09-01|FR-EXTRA-001|U-901, U-902, I-901, I-902|AC-01, AC-02, AC-03, AC-04|
|T09-002|C09-02|FR-EXTRA-002|U-903, U-904, U-905, I-903, I-904, I-905|AC-05, AC-06, AC-07|
|T09-003|C09-03|FR-EXTRA-003|U-906, U-907, U-908, U-909, U-910, I-906, I-907, I-908|AC-08, AC-09, AC-10, AC-11, AC-12|

---

Status: APPROVED (pending human decision on this proposal)
Owner: Research Student
Last Updated: 2026-12-09
