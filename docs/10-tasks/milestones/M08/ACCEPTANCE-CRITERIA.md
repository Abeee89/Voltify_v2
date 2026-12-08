# M08 — Acceptance Criteria

Milestone: M08 — Analytics and Export
Purpose: the acceptance criteria for M08 and the milestone Definition of Done, followed by the
blockers and partial legs known at plan time. `G9 (M08)` is signed only when §1 and §2 hold
(`MILESTONE-ROADMAP.md` §1; roadmap §11's "Gate at exit: G5" literal is stale —
`IMPLEMENTATION-PLAN.md` decision 1).
Related: `IMPLEMENTATION-PLAN.md` §8, §10, `CHAPTER-MAP.md` §4, `TASK-BREAKDOWN.md` §3,
`TEST-PLAN.md` §3, §4, §5, `docs/11-quality/ACCEPTANCE-CRITERIA.md`,
`docs/11-quality/TEST-STRATEGY.md` §6, `docs/11-quality/SECURITY-CHECKLIST.md` §9, §10,
`docs/04-api/AUTH-RBAC.md` §4, §5, §10 (A-04, A-11), `docs/01-discovery/PRD.md` §3.5, §3.6,
`docs/01-discovery/SUCCESS-METRICS.md` §1, `docs/03-data/DATA-DICTIONARY.md` §6, §8,
`docs/03-data/DATA-LIFECYCLE.md` §7, `docs/05-ux/WIREFRAME-SPEC.md` §10,
`docs/06-ai/AI-COST-AND-RATE-LIMIT.md` §2, §4, `docs/11-quality/PERFORMANCE-PLAN.md` §1,
`docs/00-governance/BLOCKERS.md`, `docs/10-tasks/PROGRESS.md` §2.

## 1. Criteria

|ID|Criterion|Evidence|Requirement|
|:---|:---|:---|:---|
|AC-01|Exactly the eight event types are accepted, and an unknown type, an oversized payload, an out-of-range duration or a missing `simulation_key` is refused with `VALIDATION_FAILED`|`U-801`, `I-801`|FR-ANALYTICS-003|
|AC-02|An accepted event inserts one `learning_events` row and its projection in one transaction; a failure leaves neither|`U-803`, `I-802`|FR-ANALYTICS-003, `DATABASE-DESIGN.md` §10|
|AC-03|`student_progress` holds one row per (student, module); a second completion leaves `completed_at` unchanged and writes no second completion|`U-803`, `I-803`|FR-ANALYTICS-001, M02's AC-04 coexistence|
|AC-04|`reading_seconds` equals the sum of the accepted durations|`U-803`, `I-803`|FR-ANALYTICS-003|
|AC-05|The progress view lists every module with its completion state and every submitted attempt with score and date, and contains no other student's data|`U-804`, `I-804`, `E-801`|FR-ANALYTICS-001|
|AC-06|The heatmap's per-topic totals equal the stored submitted-attempt counts of the selected class|`U-805`, `I-805`|FR-ANALYTICS-002, roadmap §11 acceptance|
|AC-07|Every heatmap cell links to the items that produced it, with per-option counts|`U-805`, `E-802`|FR-ANALYTICS-002|
|AC-08|A class below five attempts is flagged `insufficientData`|`U-806`|`WIREFRAME-SPEC.md` §10|
|AC-09|The export is a `text/csv` attachment with the fixed 14-column header, CRLF, a BOM and exactly one row per attempt in scope|`U-808`, `I-807`, `E-803`|FR-ANALYTICS-004|
|AC-10|The export is anonymised: no name, username, NISN, email, chat text or IP hash, and `student_ref` is a per-export salted hash that differs between two exports|`U-809`|SEC-DATA-04, `DATA-LIFECYCLE.md` §7|
|AC-11|A foreign or unknown class returns `FORBIDDEN` with no CSV body and no audit row, and a successful export writes exactly one `export.attempts` row with the frozen metadata|`U-807`, `I-808`, `I-809`|A-11, SEC-DATA-03, SEC-AUDIT-01|
|AC-12|The history lists stored evaluations newest first (limit 1..50, default 20) and reopening one reproduces the stored row unchanged|`U-810`, `I-811`, `E-801`|FR-ANALYTICS-005|
|AC-13|`getWeakTopics` meets M07's contract exactly: `{ tag, masteryPercent }[]`, class lifetime, `answered >= 3`, `masteryPercent < 75`, ascending|`U-811`, `I-812`|M07's leg recorded `PARTIAL` against M08|
|AC-14|The admin usage view reports per-provider requests, tokens and failures plus the three quota flags for a ≤ 366-day range, aggregates only, never a price|`U-812`, `I-813`|FR-ADMIN-004|
|AC-15|No answer key or distractor diagnosis of a non-closed assessment reaches the heatmap, the export or any student payload|`U-813`, `I-806`|`DATA-DICTIONARY.md` §6, RD-ASSESS-03|

Every test id cited above is defined in `TEST-PLAN.md` §5 and mapped to a task in
`TASK-BREAKDOWN.md` §3.

## 2. Definition of Done

1. The five chapters of `CHAPTER-MAP.md` §1 are complete in order, each on its own verification of
   `DEPENDENCY-MAP.md` §4.
2. `FR-ANALYTICS-001`..`FR-ANALYTICS-005` are verified (roadmap §11's Definition of Done) and
   `AC-01`..`AC-15` each hold with their evidence test.
3. The whole `TEST-PLAN.md` §5 suite is green with the ports faked: `U-801`..`U-814`,
   `I-801`..`I-815` with `I-810` reported `BLOCKED` with owner M11.
4. The migration applies to a fresh disposable branch and re-applies idempotently, altering no
   foreign table (`I-801`).
5. The unit level is green on the day the milestone executes (`node --test tests/unit/analytics/`);
   the integration level is green before `G9 (M08)` except the one `BLOCKED` row; the e2e level is
   `DEFERRED` to the M00 scaffold and is not claimed.
6. No answer key and no distractor diagnosis of a non-closed assessment reaches the heatmap, the
   export or any student payload; the seven ports are the only seam between M08 and other modules and
   no M08 file runs SQL against a foreign table (`MODULE-MAP.md` §4.1, §4.2, §4.4).
7. The export shape, the encoding and the anonymisation hold exactly as decision 13 fixes them, and
   exactly one `export.attempts` audit row is written per successful export and none on a refusal
   (`U-808`, `U-809`, `I-807`..`I-809`).
8. The two specification instances of `IMPLEMENTATION-PLAN.md` decision 17 exist and cite frozen
   identifiers only; the documentation delta is applied and is limited to the approved rows, and every
   document listed as unchanged is unchanged byte for byte.
9. `docs/13-reports/M08-TEST-REPORT.md` exists with one row per test id and the evidence of
   `TEST-PLAN.md` §3; `TASKS.md` §M08, `PROGRESS.md` §1/§2 and `IMPLEMENTATION-LOG.md` are updated;
   `G9 (M08)` is signed by the human owner.

Items 1, 2, 3 and 4 restate `IMPLEMENTATION-PLAN.md` §8; the section numbers in items 5 to 9 are
that document's §7, §9 and §10.

## 3. Blockers and Partial Legs

|Item|State|Effect on `G9 (M08)`|
|:---|:---|:---|
|`FR-ANALYTICS-003`'s producer page leg|PARTIAL (`owner: M00 scaffold, 2026-12-08`)|Does not block. Four of the eight event types — `tutor_question`, `assessment_start`, `assessment_submit`, `flashcard_review` — have no producer page yet, because M05, M07 and M09 chose other sources (`R-813`). The ingestion contract, the validation of all eight values and the projection of all eight are implemented and tested (`U-801`, `U-803`)|
|M07's weak-topics leg (`M07/ACCEPTANCE-CRITERIA.md` §3)|PARTIAL → DONE with `AC-13`|Does not block. `getWeakTopics` is implemented to the frozen `{ tag, masteryPercent }[]` contract and tested by `U-811` and `I-812`; the M07 report is updated by M15's closure run, not by M08|
|`FR-ADMIN-004`|DONE only when `T08-006` executes|Does not block the plan set: the row exists, the function is specified and the tests are named (`U-812`, `I-813`). Its orphan status until now is recorded as `R-804` and closed by decision 2|
|`I-810` (the two rate-limit refusals)|BLOCKED (`R-805`, owner M11)|Does not block `G9 (M08)`. M08 declares `RateLimitPort`, unit-tests the refusal arithmetic (the bucket, the limit, the window and the `retryAfterSeconds` value) and reports the integration leg `BLOCKED` with the missing input named: a persisted shared counter. M08 does not write a second limiter|
|`SM-05` (teacher dashboard weekly active rate)|No data source (`R-811`)|Does not block. `SM-05` counts distinct teachers with a dashboard view per week "from `FR-ANALYTICS-002` access records" (`SUCCESS-METRICS.md` §1) and no access record exists in any table M08 owns; the readout stays with M15 and the question is escalated at §3's list in `RISKS-AND-BLOCKERS.md` §3|
|`P-04` (CSV export ≤ 30 s for ≤ 40 students)|DEFERRED (owner M11, 2026-12-08)|Does not block. Measurable only on staging with the route adapter and a Neon database (`PERFORMANCE-PLAN.md` §1); the handler already logs start and end so the measurement has a source|
|`BLK-003` (no live provider credential/target)|BLOCKED — not applicable to M08|Does not block: M08 makes **zero** provider calls. It only fixes the `provider` label values the usage view renders and the `ai_quotas` limits the flags compare against|
|`BLK-002` (no ingestion/RAG pipeline)|No effect on M08|Does not block: M08 performs no retrieval|
|`BLK-001` (Neon provisioning for production)|No effect|Does not block: the disposable Neon branch is the integration target and no seeded production data is required|
|`simulation_attempts` (three conflicting owners, an index on a non-existent column)|Untouched (`R-803`)|Does not block. M08 neither creates, migrates nor reads it; `I-814` states explicitly that it is not seeded and the human names an owner at `G9 (M08)`|

No other blocker is opened by M08. `docs/00-governance/BLOCKERS.md` states the same project blockers;
M08 adds no new blocker id and does not change their state.

---

Status: APPROVED (pending human decision on this proposal)
Owner: Research Student
Last Updated: 2026-12-08