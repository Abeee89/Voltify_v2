# M08 — Dependency Map

Milestone: M08 — Analytics and Export
Purpose: what M08 consumes from prior milestones and from its own chapters, and what later milestones
consume from M08. Dependencies follow `MILESTONE-ROADMAP.md` §11 (M05, M06, M07) and the ownership
split of `MODULE-MAP.md` §1. Every inbound dependency is an injected port (decision 7): M08 imports
no other module and runs no SQL against a foreign table.
Related: `IMPLEMENTATION-PLAN.md` §4, §5, `CHAPTER-MAP.md` §3, `TASK-BREAKDOWN.md`,
`docs/02-architecture/MODULE-MAP.md` §1, §2, §3, §4, `docs/03-data/DATA-DICTIONARY.md` §6, §7, §8,
`docs/03-data/DATABASE-CONSTRAINTS.md` §3, §4, §5, §8, `docs/03-data/INDEXING-STRATEGY.md` §7,
`docs/03-data/DATA-LIFECYCLE.md` §7, `docs/02-architecture/DATA-FLOW.md`, `docs/04-api/API-SPEC.md`
§9, §11, §12, `docs/04-api/API-ERROR-HANDLING.md` §2, `docs/04-api/AUTH-RBAC.md` §4, §5, §10 (A-04,
A-11), `docs/05-ux/SITEMAP.md` §1, §3, `docs/06-ai/AI-COST-AND-RATE-LIMIT.md` §1, §2, §4, §7,
`docs/11-quality/SECURITY-CHECKLIST.md` §5, §9, §10, `docs/11-quality/PERFORMANCE-PLAN.md` §1,
`docs/12-deployment/ENVIRONMENT-VARIABLES.md` §1, `docs/12-deployment/DATABASE-MIGRATION.md`,
`docs/00-governance/BLOCKERS.md`, `docs/10-tasks/milestones/M07/DEPENDENCY-MAP.md` §1.

## 1. Inbound (M08 consumes)

|Dependency|Source|Consumed by|Anchor / note|
|:---|:---|:---|:---|
|Identity actor `{ userId, role, status }` and `requireRole`|`identity` (M01, C01-02)|every module function (first argument), `U-804`, `I-804`, `I-808`|`MODULE-MAP.md` §3: functions take the actor and never read the session. M08 applies the predicates of `AUTH-RBAC.md` §4, §5 inside its own functions|
|`getEnrollments(actor)` → `{ classId, className }[]`|`classes` (M01)|`getStudentProgress` (per enrolled class) and the class resolution of decision 9|`RD-CLASS-02`'s source function, read from `modules/classes/index.ts` at execution time; injected as `ClassesPort`|
|`getClassScope(actor, classId)` → `{ classId, className, teacherId }` or `FORBIDDEN`|`classes` (M01, M02 C02-01)|`getClassHeatmap` and `exportAttemptsCsv` ownership gates, `I-808`|**new contract required by decision 7.1**: teacher owner or admin, one uniform `FORBIDDEN` for an unknown and a foreign class (A-11). It is added to `MODULE-MAP.md` §3 by the delta of decision 17 and lands in `modules/classes/service.ts` during C08-03|
|`listModulesForStudent(actor, classId)` → `{ moduleId, title, orderIndex, status }[]`|`learning` (M02, `M02/IMPLEMENTATION-PLAN.md` §5 step 1 — signature frozen there)|step 5 (the modules list of the progress view)|injected as `LearningPort`; M08 adds no field and re-implements no visibility rule|
|`assessment_attempts`, `student_answers`, `questions`, `question_indicators`, `assessment_results` as port payloads|`assessment` (M05)|steps 5, 6, 7 (attempt facts, cells, export rows)|**not built at plan time**: read only through `AssessmentPort`. M08 runs no SQL against these tables (`MODULE-MAP.md` §4.1)|
|`getClassAttemptFacts(actor, { classId, from?, to?, studentId?, assessmentType?, statuses?, closedOnly? })` → `{ attempts: AttemptFact[] }`|`assessment` (M05)|steps 5, 6, 7; `U-805`, `I-805`, `I-806`, `I-807`|**new contract required by decision 7.2**, with `AttemptFact` and `ItemFact` as declared there; it carries `assessmentClosed`, the topic tag and the indicator codes so that M08 never reads a foreign table and never re-declares the topic vocabulary|
|`isClosed(assessment, now)`|`assessment` (M05, `M05/IMPLEMENTATION-PLAN.md` §5, tested by M05's `U-510`)|the `closedOnly` scope of steps 6 and 7; `U-813`, `I-806`|**re-exported, never re-implemented**: a one-line re-export from `modules/assessment/index.ts` if absent. Two implementations of the closure predicate are a defect (`R-810`)|
|`getEvaluationForAttempt(actor, { attemptId })` (existing) and `listEvaluationsForStudent(actor, { studentId, limit })` → `StoredEvaluation[]`|`ai-feedback` (M06)|step 8 (`getEvaluationHistory`), `U-810`, `I-811`|the first is M06's published contract; the **second is new** (decision 7.4) and is added to `MODULE-MAP.md` §3. M08 never reads `ai_evaluations` or `remedial_sets` directly|
|`getConsultationCounts(actor, { studentId, classId })` → `{ moduleId: string\|null, questions: number }[]`|`ai-tutor` (M07, `M07/DEPENDENCY-MAP.md` §1, `M07/IMPLEMENTATION-PLAN.md` §5)|step 5 (`tutorQuestions` of the progress view)|injected as `AiTutorPort`; M07 writes no event row for a tutor turn, which is why the count is a port read and not a `learning_events` aggregation|
|`getUsageSummary(actor, { from, to })` → `{ providers: ProviderUsage[], quotas: QuotaRow[] }`|`ai-core` (M04, owns `ai_calls` and `ai_quotas`)|step 9 (`admin.getAiUsage`), `U-812`, `I-813`|**absent today** (`M04/IMPLEMENTATION-PLAN.md` exports five functions, none of them a reader — `R-806`); declared as `AiCorePort` with a fake, recorded in `MODULE-MAP.md` §3|
|Drizzle client, migration runner and audit writer (`platform/db`, `platform/obs`)|M00 (C00-01), M01 (C01-01, C01-02)|step 1 (schema and migration), the `export.attempts` audit row, every service function|**not built at plan time**; M08 owns the two tables' schema and generates the migration. The audit row uses the same helper `modules/assessment/service.ts` uses for `assessment.publish` (decision 13)|
|The shared persisted rate limiter|no owner (`R-805`); `SECURITY-CHECKLIST.md` SEC-RATE-01..05, due at M11|step 3 and step 7 through `RateLimitPort`, `I-810`|**not built at plan time**: M08 declares the seam with the two buckets of `API-SPEC.md` §12 (event ingestion 60/min, exports 5/h) and never writes a second limiter|
|`EXPORT_LIMIT_PER_HOUR` (5)|`ENVIRONMENT-VARIABLES.md` §1|step 7 (the export bucket limit)|the key already exists; M08 adds **no** environment variable|
|`AppError` and the HTTP map with `BAD_REQUEST`, `AUTH_REQUIRED`, `FORBIDDEN`, `VALIDATION_FAILED`, `RATE_LIMITED`|M00/M01 (C00-01, C01-02), `API-ERROR-HANDLING.md` §2|every refusal of decisions 9, 12, 13, 15 and 16|M08 never invents a code and never invents an HTTP status|

## 2. Intra-M08 (step → step)

|Dependency|Required by|Provides|
|:---|:---|:---|
|step 1 → steps 2..9|every write and read path|both enums, both tables, the three checks, the full unique, the FK delete rules and the five indexes|
|step 2 → steps 3..9|the service functions and the four later chapters|the seven port types with their fake and throwing implementations|
|step 3 → steps 4, 5|the projection and the reads|the validated event, the resolved `class_id` and the transaction boundary|
|step 4 → step 5|the progress view|the reducer output `student_progress` rows the view reads|
|step 5 → step 10|the specification instance|the field names of the progress response and the weak-topic contract|
|steps 1, 2 → steps 6, 7, 8, 9|the four later chapters|the schema and the ports; nothing else|

Steps 1 and 2 are the only prerequisites. Steps 3, 4 and 5 run in order; steps 6, 7, 8 and 9 depend
only on steps 1 and 2 and are independent of one another, so C08-02..C08-05 may run in any session
order or in parallel after C08-01. No chapter is executable on its own with respect to the gate: each
chapter's exit evidence is listed in §4.

## 3. Outbound (later milestones consume)

|Dependency|Consumer|Notes|
|:---|:---|:---|
|`analytics.recordEvent`, `getStudentProgress`, `getClassHeatmap`, `exportAttemptsCsv`, `getWeakTopics`, `getEvaluationHistory`|the deferred pages `/siswa`, `/siswa/umpan-balik`, `/guru/peta`, `/guru/ekspor` and M07's context assembly|the module surface exists and is tested here; only the pages are deferred (decision 18). `getWeakTopics` is M07's published obligation (`M07/IMPLEMENTATION-PLAN.md` §5 step 2, the `ProgressPort` row) and moves `PARTIAL → DONE` with `AC-13`|
|`admin.getAiUsage`|`/admin/ai` (`RD-ADMIN-01`), `T08-006`, M13's deployment and ops review|read-only aggregates; `OP-ADMIN-07` (`setQuotaLimits`) stays a separate operation with its own owner|
|`classes.getClassScope`|M08 itself today and any later class-scoped surface|the contract addition is published from `modules/classes/index.ts`; M08 records it instead of hiding it in a leaf import|
|`assessment.getClassAttemptFacts` and the `assessment.isClosed` re-export|M08 today; any later analytics surface|the facts payload is the one seam that keeps M08 a reader of `assessment` without touching its tables|
|`ai-feedback.listEvaluationsForStudent`|M08's history and any later feedback list|M06's own `RD-ASSESS-04` detail page is unchanged|
|`ai-tutor.getConsultationCounts`|M08's progress view|reads `chat_sessions.module_id` and `chat_messages`; M07 updates `last_message_at` per turn|
|`ai-core.getUsageSummary`|M08's admin view and M15's metric readout|the first `ai_calls`/`ai_quotas` reader in the project; M04 owns both tables|
|the stored `learning_events` and `student_progress` rows|M15 (`SM-01`, `SM-02`, `SM-06` readouts), M14 (seed verification), M13 (the operator purge runbook and `platform/maintenance/purge.ts` of `DATA-LIFECYCLE.md` §5, which deletes by time on `events_purge_idx`)|append-only for `learning_events`; the projection is idempotent and coexists with M02's completion write (`R-801`)|
|the two CSV rate-limit buckets and the `P-04` timing|M11 (`SEC-RATE-05`, `PERFORMANCE-PLAN.md` §1)|the buckets are declared here and enforced by M11's persisted counter; the handler logs start and end so `P-04` has a source|
|`RD-ANALYTICS-01` and the `OP-ANALYTICS-02` admin cell|M11 (`T11-005`, route-by-route server-side check review), M12 (`T12-003`, adversarial security suite), M15 (`T15-001`, acceptance runbook)|the two identifier changes are made in `API-SPEC.md` first and copied to `AUTH-RBAC.md` §4 and `API-ENDPOINT-MAP.md` §6 in the same commit|

M08 has **no** dependency relationship with `notifications` (M10): the notification events are
triggered by M05 and M06, never by M08, and M08 writes no `notifications` row.

## 4. Verification Gate

|Chapter|Must pass before it exits|
|:---|:---|
|C08-01|`U-801`, `U-802`, `U-803`, `U-804`, `U-811`, `I-801`, `I-802`, `I-803`, `I-804`, `I-812`, `I-814`, `I-815`, and the migration applied twice on a disposable branch; `I-810` reported `BLOCKED`|
|C08-02|`U-805`, `U-806`, `U-813`, `I-805`, `I-806`|
|C08-03|`U-807`, `U-808`, `U-809`, `U-814`, `I-807`, `I-808`, `I-809`|
|C08-04|`U-810`, `I-811`|
|C08-05|`U-812`, `I-813`|

`G9 (M08)` is raised only when every row above is green and `ACCEPTANCE-CRITERIA.md` §2 holds. The
nine conditions that must hold before the gate:

1. the unit level is green (`node --test tests/unit/analytics/`, fourteen test files' worth of
   assertions, zero failures);
2. the integration level is green (`npx vitest run tests/integration/analytics` after
   `npx drizzle-kit migrate`) except `I-810`, which is `BLOCKED` with owner M11;
3. the migration applies twice idempotently to a disposable branch and alters no foreign table;
4. the seven ports are declared, faked and injected, and no M08 file imports another module or runs
   SQL against a foreign table;
5. exactly one `export.attempts` audit row per successful export and none on a refusal;
6. the anonymisation inspection is done: one produced CSV grepped for every excluded token class
   (`@`, `NISN`, a fixture name) yields zero hits;
7. the two specification instances of decision 17 exist;
8. the documentation delta is limited to the approved rows of `IMPLEMENTATION-PLAN.md` §9 and every
   document listed as unchanged is unchanged byte for byte;
9. `docs/13-reports/M08-TEST-REPORT.md` exists with one row per test id and its evidence.

The e2e journeys, the deferred pages and components, the `P-04` measurement and the metric readouts
run only after the M00 scaffold and M11 exist and **do not block `G9 (M08)`** (`TEST-PLAN.md` §4).
`BLK-003` does not affect M08 at all (no provider call). `BLK-002` does not either (no retrieval is
used). `BLK-001` does not either: the disposable Neon branch is the integration target.

---

Status: APPROVED (pending human decision on this proposal)
Owner: Research Student
Last Updated: 2026-12-08