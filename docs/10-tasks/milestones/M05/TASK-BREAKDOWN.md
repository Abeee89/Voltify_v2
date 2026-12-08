# M05 — Task Breakdown

Milestone: M05 — Assessment
Purpose: the executable task list for M05, derived from `TASKS.md` §M05 (T05-001..T05-010) and
the chapters of `CHAPTER-MAP.md`. Each task is one bounded unit of work with its own exit
evidence. The roadmap §8 literal "T05-001..T05-016" is a stale count; the register is
authoritative (`IMPLEMENTATION-PLAN.md` decision 2).
Related: `IMPLEMENTATION-PLAN.md`, `CHAPTER-MAP.md`, `TEST-PLAN.md`, `DEPENDENCY-MAP.md`,
`docs/04-api/API-SPEC.md` §7, §11, §12, `docs/03-data/DATABASE-CONSTRAINTS.md` §2, §4, §5, §7,
§8, `docs/03-data/INDEXING-STRATEGY.md` §5, `docs/02-architecture/DATA-FLOW.md` §5,
`docs/02-architecture/SDD.md` §9, `docs/06-ai/AI-ASSESSMENT-SPEC.md` §5, §6.

## 1. Task Register

|Task|Chapter|Register task (`TASKS.md` §M05)|Deliverable|Exit evidence|
|:---|:---|:---|:---|:---|
|T05-001|C05-01|Assessment schema (assessments, questions, options)|eight tables (`IMPLEMENTATION-PLAN.md` decision 7), four enums, all checks/uniques/partial indexes of `DATABASE-CONSTRAINTS.md` §4–§5, `submit_idempotency_key` check (decision 4), generated migration|migration applies to a fresh branch and re-applies idempotently; I-502 green|
|T05-002|C05-01|Item authoring + diagnosis validation|pure validators of §7 bounds plus `saveMeta`, `saveQuestion`, `saveOptions` (atomic four-option replace), `deleteQuestion`, draft gate, immutability of `type` after a first attempt, `question.delete` audit row|U-506..U-508, U-516, I-501, I-515 green|
|T05-003|C05-02|Publication to a class + scheduling|`publishAssessment` (S-07 validation with per-question failures, `published_at`, `notifyAssessmentPublished(tx, …)`, `notified`, idempotent) and `closeAssessment`; `assessment.publish`/`assessment.close` audit rows|I-503 green; a published assessment is startable only by enrolled students (I-504, I-511)|
|T05-004|C05-03|Attempt lifecycle (start, timeout, single active)|`policy.ts` predicates, `startAttempt` with snapshot class and computed `expires_at`, `getAttemptState`, `voidAttempt` with reason bounds and audit row|U-510, U-511, I-504, I-505, I-506, I-510 green|
|T05-005|C05-03|Submission idempotency + retake approval|`submitAttempt` single transaction with replay/`CONFLICT`/`ASSESSMENT_CLOSED` branches and stored-result reuse; `grantRetake` with pending-unique and consumption (S-10)|U-509, I-507, I-509 green|
|T05-006|C05-04|Server-side deterministic scoring|`scoreAttempt` over stored rows only: integer-hundredths score, `max_score` at scoring time (S-02), counts, 2-decimal percentage, `algorithm_version`; one result row per attempt|U-501..U-505 green; recomputation identical (I-507)|
|T05-007|C05-05|Review pre/post close + key projection|`projectAttemptItems`, `projectReview`, `projectTeacherResults` as single key-free column projections; `keysRevealed` = closed **and** own attempt not `in_progress`; two FEATURE-SPEC instances|U-512, U-513, I-512 green; `A-10` string scan clean|
|T05-008|C05-06|Question bank filters + reuse|`listQuestionBank` (topic × cognitive level, owner-scoped) and `reuseQuestion` clone into another class's draft assessment|U-514, I-514 green; bank filter returns exactly the matching items|
|T05-009|C05-06|Per-item distribution view|`getItemDistribution`: per item, per option counts and shares plus an unanswered bucket, over submitted non-voided attempts|U-515, I-513 green; shares sum to the submitted-attempt count|
|T05-010|spans C05-03..C05-05|Tamper test: no client-side score|unit passthrough assertion (U-517) and integration tamper suite (I-508) plus the `A-10` scan folded into I-512|I-508 green; no code path outside `scoring.ts` performs score arithmetic|

## 2. Acceptance per Task

- **T05-001** — accepted when `drizzle-kit migrate` on a fresh branch produces the documented
  schema (tables, enums, checks, uniques, partial indexes), a second run is a no-op, and I-502
  shows each documented constraint rejecting its violation.
- **T05-002** — accepted when a save without a topic tag or cognitive level is rejected with a
  field-level error, an item with an empty or out-of-range wrong-option diagnosis cannot be
  saved, a saved item is reusable in another assessment of the same teacher, and every write to
  a published assessment returns `CONFLICT`.
- **T05-003** — accepted when publication of an assessment missing an item, a fourth option or a
  single correct option returns `VALIDATION_FAILED` naming each failing question; a valid
  publication sets `published_at` and inserts one notification per actively enrolled student in
  the same transaction (rolled back when the notification contract throws); a second call
  changes nothing.
- **T05-004** — accepted when a second start while an attempt is open returns the open attempt
  and inserts no row, `expires_at` equals `min(closes_at, start + time_limit_seconds)` on the
  server clock, a client-supplied time has no effect, and starting outside the window returns
  `ASSESSMENT_CLOSED` while a non-enrolled or unpublished assessment returns `NOT_FOUND`.
- **T05-005** — accepted when a repeated submission leaves one `assessment_results` row and
  returns the stored result, a different key returns `CONFLICT` with that result, an expiry
  before any answer was saved returns `ASSESSMENT_CLOSED`, and a retake opens only after an
  approval is consumed (`attempt_number` increments exactly once per approval).
- **T05-006** — accepted when the stored score equals the recomputation from the stored answer
  rows, `max_score` equals the sum of item points at scoring time, the percentage carries two
  decimals, and no submitted attempt is ever re-scored.
- **T05-007** — accepted when an open-attempt payload contains no `is_correct` and no
  `distractor_diagnosis` as key or value, a pre-closure review shows own selections without
  keys, a post-closure review reveals the correct option and the diagnosis of a wrong selection
  only, and neither surface lists another student's attempt.
- **T05-008** — accepted when filtering by one topic tag and one cognitive level returns exactly
  the matching items of the calling teacher, and an item added to another class's draft
  assessment creates a new row without altering the source.
- **T05-009** — accepted when, for each item, the per-option counts plus the unanswered count
  equal the number of submitted (not voided) attempts and each share equals count ÷ that number.
- **T05-010** — accepted when a forged payload field cannot change a stored score, a mutated
  response body cannot change what a fresh read returns, and a source review finds score
  arithmetic only in `modules/assessment/scoring.ts`.

## 3. Task Status

Every row stays OPEN until the milestone Definition of Done holds; a task is DONE only when its
exit evidence above is captured in the milestone test report (`docs/13-reports/`). Partial work
is reported `PARTIAL` with the failing assertion and the task it blocks (`TEST-STRATEGY.md` §6).
The Playwright obligations (E-501..E-503) are DEFERRED to the M00 scaffold and do not reopen a
task whose module-level evidence is green.

---

Status: APPROVED (pending human decision on this proposal)
Owner: Research Student
Last Updated: 2026-12-08
