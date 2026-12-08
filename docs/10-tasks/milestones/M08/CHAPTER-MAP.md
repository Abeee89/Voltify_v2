# M08 — Chapter Map

Milestone: M08 — Analytics and Export
Purpose: the chapter boundaries of M08, each independently executable, each with a clear entry and
exit. Chapters follow `MILESTONE-ROADMAP.md` §11 (C08-01..C08-04 verbatim) plus the approved delta
chapter C08-05, and the task register `TASKS.md` §M08 (T08-001..T08-005) plus the one approved
register row T08-006; the milestone closes at `G9 (M08)`.
Related: `IMPLEMENTATION-PLAN.md` §3, §4, §5, `TASK-BREAKDOWN.md`, `TEST-PLAN.md`,
`DEPENDENCY-MAP.md`, `docs/10-tasks/MILESTONE-ROADMAP.md` §1, §11, `docs/10-tasks/TASKS.md` §M08,
`docs/01-discovery/PRD.md` §3.5, §3.6, `docs/01-discovery/SUCCESS-METRICS.md` §1,
`docs/02-architecture/MODULE-MAP.md` §1, §2, §3, §4, `docs/02-architecture/PROJECT-STRUCTURE.md`,
`docs/03-data/DATA-DICTIONARY.md` §6, §7, §8, `docs/03-data/DATABASE-DESIGN.md` §2, §7, §10, §11,
`docs/03-data/DATABASE-CONSTRAINTS.md` §2, §3, §4, §5, §6, §8, `docs/03-data/INDEXING-STRATEGY.md`
§7, `docs/03-data/DATA-LIFECYCLE.md` §7, `docs/04-api/API-SPEC.md` §9, §11, §12,
`docs/04-api/AUTH-RBAC.md` §4, §5, §10, `docs/04-api/API-ENDPOINT-MAP.md` §1, §2, §6,
`docs/05-ux/SITEMAP.md` §1, §2.1, §3, §4, `docs/05-ux/WIREFRAME-SPEC.md` §10,
`docs/05-ux/COMPONENT-INVENTORY.md` CMP-62..CMP-66, `docs/06-ai/AI-COST-AND-RATE-LIMIT.md` §1, §2,
§4, §7, `docs/11-quality/SECURITY-CHECKLIST.md` §9, §10, `docs/11-quality/PERFORMANCE-PLAN.md` §1,
`docs/12-deployment/DATABASE-MIGRATION.md`.

The chapter↔task mapping is one statement, identical in `IMPLEMENTATION-PLAN.md` §3,
`TASK-BREAKDOWN.md` §1 and this file:

`C08-01` Event logging and progress projection ← T08-001, T08-002 | `C08-02` Heatmap ← T08-003 |
`C08-03` CSV export ← T08-004 | `C08-04` History of evaluations ← T08-005 | `C08-05` Admin AI usage
view ← T08-006.

## 1. Chapter Table

|Chapter|Name|Entry (must already exist)|Exit (done when)|Files touched|
|:---|:---|:---|:---|:---|
|C08-01|Event logging and progress projection|`platform/db` Drizzle client and migration runner (M00 C00-01, M01); the identity actor contract (M01); the `learning_modules` and `classes` tables as foreign-key targets (M02, M01); the seven port types of `IMPLEMENTATION-PLAN.md` decision 7 declared in this chapter — no other intra-milestone dependency|`event_type` + `progress_status` + `learning_events` + `student_progress` with the three checks, the full unique `student_progress_key`, the FK delete rules and the five frozen indexes in place; the generated migration applied twice to a disposable branch; ingestion validation, class resolution, the projection reducer, `getStudentProgress` and `getWeakTopics` implemented; `U-801`..`U-804`, `U-811`, `I-801`..`I-804`, `I-812`, `I-814`, `I-815` green and `I-810` reported `BLOCKED`|`platform/db/schema/analytics.ts`, the generated migration, `modules/analytics/{schema,ports,policy,events,progress,service,index}.ts`, `tests/unit/analytics/{events,projection,progress,weaktopics}.test.ts`, `tests/integration/analytics/{schema,projection}.test.ts`|
|C08-02|Heatmap|C08-01 (the port bundle, the `isClosed` re-export, the schema)|the cell, row and column arithmetic of decision 12 in a pure `heatmap.ts`; the attempt scope (`submitted`/`expired`, closed assessments only, window) applied through the port; the summary line with `insufficientData`; the deterministic ordering and the item drill-down payload; `U-805`, `U-806`, `U-813`, `I-805`, `I-806` green|`modules/analytics/{heatmap,service}.ts`, `tests/unit/analytics/heatmap.test.ts`, `tests/integration/analytics/heatmap.test.ts`|
|C08-03|CSV export|C08-01 (the ports) and `ClassesPort.getClassScope` as the ownership gate|the decision-13 validation, the row scope, the serialiser (header, escaping, CRLF, BOM, two decimals, `item_results`), the per-export anonymiser, the single `export.attempts` audit row and the refusal legs; `U-807`, `U-808`, `U-809`, `U-814`, `I-807`, `I-808`, `I-809` green|`modules/analytics/{export,service}.ts`, `tests/unit/analytics/export.test.ts`, `tests/integration/analytics/export.test.ts`|
|C08-04|History of evaluations|C08-01 (`AiFeedbackPort` with `listEvaluationsForStudent`)|the clamped, newest-first history list of decision 14 with `weakTopics` and `hasRemedial`; `RD-ANALYTICS-01` documented in `API-SPEC.md` §11 and `SITEMAP.md`; `U-810`, `I-811` green|`modules/analytics/{service,index}.ts`, `tests/unit/analytics/history.test.ts`, `tests/integration/analytics/history.test.ts`, `docs/09-specifications/ANALYTICS-DASHBOARD-SPEC.md`|
|C08-05|Admin AI usage view (`T08-006`, approved delta)|C08-01 (the ports) and `AiCorePort.getUsageSummary` as an injected contract (M04 exposes no reader today — `R-806`)|per-provider totals, the `failures`/`quotaBlocked` classification, the three quota flags, the ordering and the ≤ 366-day range validation of decision 16; the `provider`-label divergence recorded (`R-808`); `U-812`, `I-813` green|`modules/admin/{usage,index}.ts`, `tests/unit/analytics/usage.test.ts`, `tests/integration/analytics/usage.test.ts`, `docs/09-specifications/ANALYTICS-EXPORT-SPEC.md`|

## 2. Chapter Boundaries

|Chapter|Includes|Excludes|
|:---|:---|:---|
|C08-01|the `event_type` and `progress_status` enums, `learning_events`, `student_progress`, the three checks, the full unique `student_progress_key`, the FK delete rules, the five frozen indexes, the generated migration, the seven port declarations, the decision-9 validators and class resolution, the decision-10 reducer and its upsert, `getStudentProgress` and `getWeakTopics`|every `app/**` surface and the `action:analytics.recordEvent` adapter (M00 C00-01, 2026-12-08); M02's own completion write — it coexists with this projection and is not replaced (`R-801`); the shared persisted rate limiter (`R-805`, owner M11); `simulation_attempts` (`R-803`); any second mastery threshold (M06's attempt-scoped `deriveWeakTopics` is a different computation)|
|C08-02|the pure cell, row, column and summary arithmetic of decision 12, the attempt scope through the port, `insufficientData`, the item drill-down payload with per-option counts and the distractor diagnosis, `getClassHeatmap` with the `getClassScope` predicate|key display for an open assessment (never: `closedOnly` and `isClosed`, `R-810`); a per-student heatmap (not in the FR); the `HeatmapGrid`/`HeatmapTable`/`DrilldownPanel` components CMP-63..CMP-65 and `/guru/peta` (M00 C00-01, 2026-12-08); the `E-802` journey (owner M00); a second implementation of the closure predicate|
|C08-03|the decision-13 validation, the row scope, the 14-column serialiser with its escaping, CRLF, BOM and two decimals, the per-export salted anonymiser, the single `export.attempts` audit row, the refusal legs and the start/end logging that makes `P-04` measurable|the route adapter `app/api/v1/exports/attempts/route.ts` and its header writer (M00 C00-01, 2026-12-08); the `P-04` measurement itself (owner M11); the `ExportForm` component CMP-66 and `/guru/ekspor` (owner M00); the outside-the-repository salt and mapping of `DATA-LIFECYCLE.md` §7 (never produced — `R-807`); any named identifier (the export is anonymised by contract)|
|C08-04|`getEvaluationHistory` with its clamp, ordering, mapping, `weakTopics` and `hasRemedial`; the `RD-ANALYTICS-01` rows of the delta|the evaluation detail page (M06's existing `RD-ASSESS-04` at `/siswa/umpan-balik/[attemptId]`); any new detail function; generating or re-composing a narrative on read (the stored row is reproduced unchanged); `/siswa/umpan-balik` as a page (M00 C00-01, 2026-12-08)|
|C08-05|the pure per-provider aggregation, the `failures` and `quotaBlocked` classification, the three quota flags with their boundary rules, the totals, the ordering, the range validation, the admin-only predicate and `admin.getAiUsage`|`OP-ADMIN-07` (`setQuotaLimits`, a separate operation with its own owner); any currency figure (`AI-COST-AND-RATE-LIMIT.md` §4); question text, chat content or an individual narrative; direct reads of `ai_calls`/`ai_quotas` (only through `AiCorePort.getUsageSummary`); the `/admin/ai` page, `QuotaForm` CMP-68 and the `E-` journey (M00 C00-01, 2026-12-08)|

## 3. Executability Notes

- Order C08-01 → C08-02 → C08-03 → C08-04 → C08-05 for the integration assertions. Steps 1 and 2 of
  `IMPLEMENTATION-PLAN.md` §5 are the only prerequisites; steps 6, 7, 8 and 9 (the four later
  chapters) need nothing beyond them and may run in any session order or in parallel; no session
  implements two chapters.
- M08 owns the two enums, the two tables and their five indexes (decision 5) because no parent
  milestone has run at plan time; the migration is applied **twice** to a disposable branch
  (`DATABASE-MIGRATION.md`) and the second run is a no-op. With M02's tables present the migration is
  **diff-only** and never rewrites what exists (`R-801`).
- M08 is independently executable at module level: `users`, `classes`, `learning_modules`,
  `assessment_attempts`, `student_answers`, `questions`, `question_indicators`, `ai_evaluations`,
  `remedial_sets`, `chat_sessions`, `chat_messages`, `ai_calls` and `ai_quotas` are foreign-key
  targets or port payloads, never imports; tests create the parent rows as fixtures
  (`DEPENDENCY-MAP.md` §1). No direct module import exists at all — the seven ports are the only
  seam.
- Unit suites run today with `node --test` (Node v24.13.1 type stripping, the M03/M05/M06/M07
  convention) — no package manager, no network, no database. Integration suites need the toolchain of
  M00 C00-01 and a disposable Neon branch; until both exist they are recorded `NOT RUN` with the
  command that will run them (`TEST-PLAN.md` §4).
- The deferred surfaces are every `app/**` page, the export route adapter, the record-event action
  adapter, `components/analytics/**` (CMP-62..CMP-66) and the three Playwright journeys
  (`E-801`..`E-803`); their module-level behaviour is implemented and tested here (decision 18).
- The one arithmetic rule a reader must not re-open is decision 12: cells may sum above the row share
  because an item with N indicators increments N cells. `U-805` asserts that case explicitly.
- `/guru/ekspor` keeps no read identifier (`SITEMAP.md` §4); the only new identifier is
  `RD-ANALYTICS-01`, which collides with neither `RD-AI-02` (M06) nor `RD-AI-03` (M07).
- A chapter that hits a blocking ambiguity stops and records it per `AGENTS.md` §8 before the human
  decides (`RISKS-AND-BLOCKERS.md` §3).

## 4. Traceability

Every row of this table closes against `G9 (M08)`; no chapter row is complete on its own. The
chapter list and the task map are identical in `IMPLEMENTATION-PLAN.md` §3/§4 and
`TASK-BREAKDOWN.md` §1.

|Chapter|Roadmap §11 section|Tasks|Requirements|Tests|Criteria|
|:---|:---|:---|:---|:---|:---|
|C08-01|§11 Chapters, C08-01|T08-001, T08-002|FR-ANALYTICS-001, FR-ANALYTICS-003|U-801, U-802, U-803, U-804, U-811, I-801, I-802, I-803, I-804, I-810, I-812, I-814, I-815|AC-01, AC-02, AC-03, AC-04, AC-05, AC-13|
|C08-02|§11 Chapters, C08-02|T08-003|FR-ANALYTICS-002|U-805, U-806, U-813, I-805, I-806, E-802|AC-06, AC-07, AC-08, AC-15|
|C08-03|§11 Chapters, C08-03|T08-004|FR-ANALYTICS-004, SEC-DATA-04|U-807, U-808, U-809, U-814, I-807, I-808, I-809, E-803|AC-09, AC-10, AC-11|
|C08-04|§11 Chapters, C08-04|T08-005|FR-ANALYTICS-005|U-810, I-811, E-801|AC-12|
|C08-05|§11 Scope (administrative usage view) — approved delta|T08-006|FR-ADMIN-004|U-812, I-813|AC-14|

The exit gate is `G9 (M08)` (`MILESTONE-ROADMAP.md` §1); roadmap §11's "Gate at exit: G5" and
"T08-001..T08-010" are stale, and `PROGRESS.md` §2's workflow `G9` row is a different gate
(`IMPLEMENTATION-PLAN.md` decision 1).

---

Status: APPROVED (pending human decision on this proposal)
Owner: Research Student
Last Updated: 2026-12-08