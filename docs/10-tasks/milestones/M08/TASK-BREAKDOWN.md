# M08 — Task Breakdown

Milestone: M08 — Analytics and Export
Purpose: the executable task list for M08, derived from `TASKS.md` §M08 (T08-001..T08-005, the
authoritative register) plus the one approved register row T08-006, and from the chapters of
`CHAPTER-MAP.md`. Each task is one bounded unit of work with its own exit evidence. Roadmap §11's
"T08-001..T08-010" is a stale count and is quoted as stale (`IMPLEMENTATION-PLAN.md` decision 2).
Related: `IMPLEMENTATION-PLAN.md` §3, §4, §5, §7, `CHAPTER-MAP.md`, `TEST-PLAN.md`,
`DEPENDENCY-MAP.md`, `docs/10-tasks/TASKS.md` §M08, `docs/01-discovery/PRD.md` §3.5, §3.6,
`docs/02-architecture/MODULE-MAP.md` §1, §2, §3, §4, `docs/03-data/DATA-DICTIONARY.md` §6, §7, §8,
`docs/03-data/DATABASE-CONSTRAINTS.md` §2, §3, §4, §5, §8, `docs/03-data/INDEXING-STRATEGY.md` §7,
`docs/03-data/DATA-LIFECYCLE.md` §7, `docs/04-api/API-SPEC.md` §9, §11, §12,
`docs/04-api/AUTH-RBAC.md` §4, §5, §10, `docs/05-ux/WIREFRAME-SPEC.md` §10,
`docs/06-ai/AI-COST-AND-RATE-LIMIT.md` §2, §4, §7, `docs/11-quality/SECURITY-CHECKLIST.md` §9, §10,
`docs/11-quality/PERFORMANCE-PLAN.md` §1.

## 1. Task Register

The chapter↔task mapping is one statement, identical in `IMPLEMENTATION-PLAN.md` §3,
`CHAPTER-MAP.md` §1 and this section:

`C08-01` Event logging and progress projection ← T08-001, T08-002 | `C08-02` Heatmap ← T08-003 |
`C08-03` CSV export ← T08-004 | `C08-04` History of evaluations ← T08-005 | `C08-05` Admin AI usage
view ← T08-006.

|ID|Chapter|Title|Requirement|Status|
|:---|:---|:---|:---|:---|
|T08-001|C08-01|Event logging (`learning_events`)|FR-ANALYTICS-003|OPEN|
|T08-002|C08-01|Student progress projection|FR-ANALYTICS-001|OPEN|
|T08-003|C08-02|Misconception heatmap|FR-ANALYTICS-002|OPEN|
|T08-004|C08-03|CSV export (class-scoped, header, one row per attempt)|FR-ANALYTICS-004|OPEN|
|T08-005|C08-04|Evaluation history view|FR-ANALYTICS-005|OPEN|
|T08-006|C08-05|Admin AI usage view (`admin.getAiUsage`)|FR-ADMIN-004|OPEN|

`T08-001`..`T08-005` are copied verbatim from `TASKS.md` §M08, which is authoritative over the
roadmap's count. `T08-006` is the one approved delta, inserted into the register at plan time; it is
annotated "added by the approved scope decision at plan time" in §4 and its driver chain is
roadmap §11 Scope → `AI-COST-AND-RATE-LIMIT.md` §4 → M02 line 14 → M04's plan → M06's refusal
(`R-605`) → this row.

|Task|Dependencies|Deliverable|
|:---|:---|:---|
|T08-001|`platform/db` client and migration runner (M00 C00-01, M01); the identity actor (M01); `users`, `classes`, `learning_modules` as FK targets (M01, M02); no intra-milestone predecessor|`platform/db/schema/analytics.ts` plus the generated migration, `modules/analytics/{schema,ports,policy,events,service,index}.ts` (`recordEvent`)|
|T08-002|T08-001 (the schema, the ports and `recordEvent`'s transaction)|`modules/analytics/progress.ts` (the reducer and the upsert), `getStudentProgress`, `getWeakTopics`|
|T08-003|T08-001 (the ports and the `isClosed` re-export); nothing else|`modules/analytics/heatmap.ts` and `getClassHeatmap`|
|T08-004|T08-001 (the ports) and `ClassesPort.getClassScope`|`modules/analytics/export.ts` and `exportAttemptsCsv` with the audit row|
|T08-005|T08-001 (`AiFeedbackPort.listEvaluationsForStudent`)|`getEvaluationHistory` and the `RD-ANALYTICS-01` rows|
|T08-006|T08-001 (the ports) and `AiCorePort.getUsageSummary` as an injected contract (M04, absent at plan time — `R-806`)|`modules/admin/{usage,index}.ts` and `admin.getAiUsage`|

## 2. Task Detail

**T08-001 — Event logging (FR-ANALYTICS-003)**

|Field|Value|
|:---|:---|
|Chapter|C08-01|
|Sub-steps|1. `platform/db/schema/analytics.ts`: the `event_type` and `progress_status` enums, `learning_events` and `student_progress` with the three checks, the full unique `student_progress_key`, the FK delete rules and the five frozen indexes (`IMPLEMENTATION-PLAN.md` §5 step 1); generate the migration and apply it twice to a disposable branch. 2. `modules/analytics/schema.ts`: the decision-9 validators (type membership, conditional `simulation_key`/`module_id`, the payload bound, the duration range). 3. `modules/analytics/events.ts`: class resolution by the single-live-enrollment rule and row construction. 4. `modules/analytics/ports.ts`: the seven port types of decision 7 with a recording fake and a throwing variant each. 5. `service.recordEvent(actor, input, deps)`: validate → rate-limit seam → resolve class → insert and project in one transaction; a refusal writes no row. 6. `modules/analytics/index.ts` export|
|Tests that turn green|U-801, U-802, I-801, I-802, I-815; I-810 reported `BLOCKED` (owner M11)|
|Files touched|`platform/db/schema/analytics.ts`, the generated migration, `modules/analytics/{schema,ports,policy,events,service,index}.ts`, `tests/unit/analytics/events.test.ts`, `tests/integration/analytics/{schema,projection}.test.ts`|
|Documentation touched|`DATA-DICTIONARY.md` §8, `DATABASE-CONSTRAINTS.md` §2, §4, `MODULE-MAP.md` §3 (the contract additions)|
|Risk rows|`R-801`, `R-805`, `R-812`, `R-813`|

**T08-002 — Student progress projection (FR-ANALYTICS-001)**

|Field|Value|
|:---|:---|
|Chapter|C08-01|
|Sub-steps|1. `modules/analytics/progress.ts`: the pure reducer of decision 10 — `(currentRow \| null, event) → nextRow` — with the atomic `reading_seconds` add and the `coalesce` rules. 2. The upsert inside `recordEvent`'s transaction, on `student_progress_key`. 3. `getStudentProgress(actor, {}, deps)`: the decision-11 response with the own-rows filter and the actor-scoped source calls. 4. `getWeakTopics(actor, { studentId, classId }, deps)`: decision 15 with `answered >= 3` and `masteryPercent < 75`, ascending, `[]` when nothing qualifies. 5. The module export surface in `modules/analytics/index.ts`, re-exported for the deferred pages of decision 18|
|Tests that turn green|U-803, U-804, U-811, I-803, I-804, I-812, I-814|
|Files touched|`modules/analytics/{progress,service,index}.ts`, `tests/unit/analytics/{projection,progress,weaktopics}.test.ts`, `tests/integration/analytics/projection.test.ts`|
|Documentation touched|`API-SPEC.md` §11 (`RD-ANALYTICS-01` is T08-005's; this task records the `/siswa` progress source wording in `SITEMAP.md` §3), `AUTH-RBAC.md` §5 (one sentence: the predicate of the module functions without an HTTP id, applied inside the function), `MODULE-MAP.md` §3 (`getWeakTopics`)|
|Risk rows|`R-801`, `R-802`, `R-809`, `R-811`|

**T08-003 — Misconception heatmap (FR-ANALYTICS-002)**

|Field|Value|
|:---|:---|
|Chapter|C08-02|
|Sub-steps|1. `modules/analytics/heatmap.ts`: cells, row shares, `unansweredCount`, the column order, the row order and the summary line of decision 12. 2. The attempt scope through the port: `statuses: ['submitted','expired']`, `closedOnly: true`, and the `from`/`to` window on `coalesce(submittedAt, expiresAt)`. 3. `insufficientData = attempts < 5`. 4. The `items` drill-down payload with per-option counts and `distractorDiagnosis`. 5. `getClassHeatmap(actor, input, deps)` with the `ClassesPort.getClassScope` predicate and one uniform `FORBIDDEN`|
|Tests that turn green|U-805, U-806, U-813, I-805, I-806|
|Files touched|`modules/analytics/{heatmap,service}.ts`, `tests/unit/analytics/heatmap.test.ts`, `tests/integration/analytics/heatmap.test.ts`|
|Documentation touched|`WIREFRAME-SPEC.md` §10 asserted unchanged; `MODULE-MAP.md` §3 (`assessment.getClassAttemptFacts`, `assessment.isClosed`); `docs/09-specifications/ANALYTICS-EXPORT-SPEC.md`|
|Risk rows|`R-810`, `R-813`|

**T08-004 — CSV export (FR-ANALYTICS-004)**

|Field|Value|
|:---|:---|
|Chapter|C08-03|
|Sub-steps|1. `modules/analytics/export.ts`: the decision-13 validation (`format`, `from < to`, ≤ 366 days, the required query fields). 2. The row scope and the port query with `closedOnly: true`. 3. The serialiser: fixed 14-column header, RFC-4180 quoting, CRLF, BOM, two decimals, `item_results` ordered by `orderIndex` with `label: null`. 4. The per-export salted anonymiser (`sha256(salt \|\| student_id)`, first 8 bytes, lowercase hex; 32 random salt bytes per call, never stored). 5. The single `export.attempts` audit row and the refusal legs (no body, no audit row). 6. `exportAttemptsCsv` composition with the start/end logging for `P-04`. 7. `RateLimitPort` consumption with `EXPORT_LIMIT_PER_HOUR` and the 3600-second window|
|Tests that turn green|U-807, U-808, U-809, U-814, I-807, I-808, I-809|
|Files touched|`modules/analytics/{export,service}.ts`, `tests/unit/analytics/export.test.ts`, `tests/integration/analytics/export.test.ts`|
|Documentation touched|`API-SPEC.md` §9 (`OP-ANALYTICS-02` roles and the anonymised `student_ref` sentence), `AUTH-RBAC.md` §4, §5 (the admin cell and the predicate), `DATA-LIFECYCLE.md` §7 (the Handling row), `MODULE-MAP.md` §3 (`classes.getClassScope`), `docs/09-specifications/ANALYTICS-EXPORT-SPEC.md`|
|Risk rows|`R-807`, `R-809`, `R-814`|

**T08-005 — Evaluation history (FR-ANALYTICS-005)**

|Field|Value|
|:---|:---|
|Chapter|C08-04|
|Sub-steps|1. `AiFeedbackPort.listEvaluationsForStudent(actor, { studentId, limit })` as the injected read. 2. `getEvaluationHistory(actor, { limit? }, deps)`: the clamp 1..50 with default 20, the newest-first order with the `id` tie-break, the mapping, `weakTopics` as an array of strings and `hasRemedial`. 3. The `RD-ANALYTICS-01` rows in `API-SPEC.md` §11, `API-ENDPOINT-MAP.md` §6, `AUTH-RBAC.md` §4 and `SITEMAP.md` §1/§2.1/§3|
|Tests that turn green|U-810, I-811; E-801 recorded `DEFERRED` (owner M00)|
|Files touched|`modules/analytics/{service,index}.ts`, `tests/unit/analytics/history.test.ts`, `tests/integration/analytics/history.test.ts`|
|Documentation touched|`API-SPEC.md` §11, `API-ENDPOINT-MAP.md` §1, §6, `AUTH-RBAC.md` §4, `SITEMAP.md` §1, §2.1, §3, `MODULE-MAP.md` §3 (`getEvaluationHistory`), `docs/09-specifications/ANALYTICS-DASHBOARD-SPEC.md`|
|Risk rows|`R-809`|

**T08-006 — Admin AI usage view (FR-ADMIN-004; added by the approved scope decision at plan time)**

|Field|Value|
|:---|:---|
|Chapter|C08-05|
|Sub-steps|1. `AiCorePort.getUsageSummary(actor, { from, to })` as the injected contract plus its fake. 2. `modules/admin/usage.ts`: the pure per-provider aggregation, the `failures`/`quotaBlocked` classification, the three quota flags with their boundary rules, the totals and the ordering of decision 16. 3. `admin.getAiUsage(actor, { from, to }, deps)` with the admin-only predicate and the ≤ 366-day range validation. 4. The `AI-COST-AND-RATE-LIMIT.md` §4/§7 divergence note (`R-808`)|
|Tests that turn green|U-812, I-813|
|Files touched|`modules/admin/{usage,index}.ts`, `tests/unit/analytics/usage.test.ts`, `tests/integration/analytics/usage.test.ts`|
|Documentation touched|`MODULE-MAP.md` §3 (`getAiUsage` keeps its row and gains its reader seam; `ai-core.getUsageSummary`), `docs/09-specifications/ANALYTICS-EXPORT-SPEC.md`|
|Risk rows|`R-804`, `R-806`, `R-808`|

## 3. Task Summary

Six tasks, five chapters, two tables, two enums, five indexes, six `analytics` functions plus one
`admin` function, seven ports, fourteen unit tests, fifteen integration tests (one `BLOCKED` on
`R-805`), three e2e tests `DEFERRED` to the M00 scaffold, and two specification instances. The map is
identical to `IMPLEMENTATION-PLAN.md` §4 and `TEST-PLAN.md` §5:

| Task | Chapter | Requirement | Tests | Criterion |
|:---|:---|:---|:---|:---|
|T08-001|C08-01|FR-ANALYTICS-003|U-801, U-802, I-801, I-802, I-810, I-815|AC-01, AC-02|
|T08-002|C08-01|FR-ANALYTICS-001|U-803, U-804, U-811, I-803, I-804, I-812, I-814|AC-02, AC-03, AC-04, AC-05, AC-13|
|T08-003|C08-02|FR-ANALYTICS-002|U-805, U-806, U-813, I-805, I-806|AC-06, AC-07, AC-08, AC-15|
|T08-004|C08-03|FR-ANALYTICS-004|U-807, U-808, U-809, U-814, I-807, I-808, I-809|AC-09, AC-10, AC-11|
|T08-005|C08-04|FR-ANALYTICS-005|U-810, I-811, E-801|AC-12|
|T08-006|C08-05|FR-ADMIN-004|U-812, I-813|AC-14|

Every one of the fourteen `U-` ids and the fifteen `I-` ids appears in exactly one trace row above.
`E-801` is recorded `DEFERRED` on T08-005 (one journey covers the dashboard and the reopened
evaluation); `E-802` and `E-803` sit at chapter level on C08-02 and C08-03 (`CHAPTER-MAP.md` §4) and
on `AC-07` and `AC-09` of `ACCEPTANCE-CRITERIA.md` §1, because a Playwright journey belongs to a
page that M00 has not scaffolded. All three are `DEFERRED` and never gate `G9 (M08)`.

No task id outside `T08-001..T08-006` exists in this milestone. `R-801` (M02 writes M08's tables),
`R-803` (`simulation_attempts` orphaned), `R-805` (no shared rate limiter) and `R-806` (no
`ai_calls` reader) are milestone-level findings rather than task rows: none opens a task and none is
invented into one (`RISKS-AND-BLOCKERS.md` §1).

## 4. Task Status

|Task|Status|Note|
|:---|:---|:---|
|T08-001|OPEN|`TASKS.md` §M08 row, unchanged|
|T08-002|OPEN|`TASKS.md` §M08 row, unchanged|
|T08-003|OPEN|`TASKS.md` §M08 row, unchanged|
|T08-004|OPEN|`TASKS.md` §M08 row, unchanged|
|T08-005|OPEN|`TASKS.md` §M08 row, unchanged|
|T08-006|OPEN|added by the approved scope decision at plan time|

Every row stays OPEN until the milestone Definition of Done holds; a task is DONE only when its exit
evidence is captured in `docs/13-reports/M08-TEST-REPORT.md` (`TASKS.md` §2). Partial work is
reported `PARTIAL` with the failing assertion and the task it blocks (`TEST-STRATEGY.md` §6). The
deferred obligations (`E-801`..`E-803`, every `app/**` surface, every `components/analytics/**`
component) do not reopen a task whose module-level evidence is green.

---

Status: APPROVED (pending human decision on this proposal)
Owner: Research Student
Last Updated: 2026-12-08