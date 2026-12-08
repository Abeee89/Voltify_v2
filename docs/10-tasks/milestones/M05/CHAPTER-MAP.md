# M05 — Chapter Map

Milestone: M05 — Assessment
Purpose: the chapter boundaries of M05, each independently executable, each with a clear entry
and exit. Chapters follow `MILESTONE-ROADMAP.md` §8 and the task register `TASKS.md` §M05
(T05-001..T05-010).
Related: `IMPLEMENTATION-PLAN.md`, `TASK-BREAKDOWN.md`, `DEPENDENCY-MAP.md`,
`docs/02-architecture/MODULE-MAP.md` §1, §5, `docs/03-data/DATABASE-CONSTRAINTS.md` §2, §4, §5,
§7, §8, `docs/03-data/INDEXING-STRATEGY.md` §5, `docs/04-api/API-SPEC.md` §7, §11,
`docs/02-architecture/DATA-FLOW.md` §5, `docs/02-architecture/SDD.md` §9.

## 1. Chapter Table

|Chapter|Name|Entry (must already exist)|Exit (done when)|Files touched|
|:---|:---|:---|:---|:---|
|C05-01|Assessment schema, item authoring and diagnosis validation|`platform/db` Drizzle client contract (`M00`/`M01`); identity actor contract (`M01`); nothing else — chapter 1 has no intra-milestone dependency|eight tables, four enums, checks/uniques/partial indexes and the generated migration applied to a disposable branch; `parseSaveMeta`/`parseSaveQuestion`/`parseSaveOptions` + `saveMeta`/`saveQuestion`/`saveOptions`/`deleteQuestion` with the draft gate, ownership predicate and audit row; U-506..U-508, U-516, I-501, I-502 green|`platform/db/schema/assessment-items.ts`, `platform/db/schema/assessment-attempts.ts` + migration, `modules/assessment/{schema,service,index}.ts`, `tests/`|
|C05-02|Publication and scheduling to one class|C05-01 (items can be authored and validated)|S-07 validation with per-question failure list; `status`/`published_at` written; `notifyAssessmentPublished(tx, …)` called inside the transaction and `notified` returned; second call idempotent; `closeAssessment` closes without touching attempt expiry; `assessment.publish`/`assessment.close` audit rows; I-503, I-515 green|`modules/assessment/service.ts`, `modules/assessment/index.ts`, `tests/integration/assessment/`|
|C05-03|Attempt lifecycle: start, expiry, submit, void, retake|C05-01 (schema), C05-02 (only a published assessment is startable)|`policy.ts` predicates; `startAttempt` (single active attempt, snapshot class, computed `expires_at`, key-free items), `getAttemptState`, `submitAttempt` (one transaction, replay/`CONFLICT`/`ASSESSMENT_CLOSED` branches), `voidAttempt`, `grantRetake` + approval consumption; U-509..U-511, I-504..I-507, I-509..I-511 green|`modules/assessment/policy.ts`, `modules/assessment/service.ts`, `tests/`|
|C05-04|Deterministic server scoring|C05-03 (stored answer rows exist); pure function otherwise|`scoreAttempt` over stored rows only: integer-hundredths score, `max_score` at scoring time, counts, 2-decimal percentage, `algorithm_version`; recomputation identical on the same rows; U-501..U-505, I-507 green|`modules/assessment/scoring.ts`, `tests/unit/scoring/`, `tests/integration/assessment/`|
|C05-05|Review before and after closure, answer-key projection|C05-03 (attempt state), C05-04 (stored result), C05-02 (closure rule)|`projectAttemptItems` / `projectReview` / `projectTeacherResults` are single SQL projections with no key column for an open attempt; `keysRevealed` gates on closure **and** a non-open own attempt; U-512, U-513, I-512; T05-010 tamper closure (`I-508`, U-517); three specification instances written|`modules/assessment/service.ts`, `modules/assessment/index.ts`, `docs/09-specifications/ASSESSMENT-{ATTEMPT,REVIEW}-SPEC.md`, `tests/`|
|C05-06|Question bank filters/reuse and per-item distribution|C05-01 (questions/options), C05-03 (submitted attempts)|`listQuestionBank` topic × level filter scoped to the owning teacher; `reuseQuestion` clones into a draft assessment of another class without sharing a row; `getItemDistribution` per-item option counts/shares plus an explicit unanswered bucket summing to the submitted-attempt count; U-514, U-515, I-513, I-514 green|`modules/assessment/service.ts`, `modules/assessment/index.ts`, `tests/`|

## 2. Chapter Boundaries

|Chapter|Includes|Excludes|
|:---|:---|:---|
|C05-01|the eight assessment tables, four enums, every check/unique/partial index of `DATABASE-CONSTRAINTS.md` §4–§5, the `submit_idempotency_key` check (decision 4 of `IMPLEMENTATION-PLAN.md`), the generated migration, all pure boundary validators, authoring service functions|attempt/session handling; submission; scoring; read surfaces; the `notifications` table (M10)|
|C05-02|publication transaction, S-07 validation, closure, the `notifyAssessmentPublished` call and `notified` count, publication/closure audit rows|the `notifications` table, its migration and its read surface (M10); reminder events (M10); scheduling beyond `opens_at`/`closes_at` (no recurrence exists in v1)|
|C05-03|attempt creation/resume, expiry sweep of the caller's own attempts, submission transaction, result persistence, void, retake approval and consumption, `getAttemptState`|scoring arithmetic (C05-04); review projections (C05-05); the timer island and page shell (deferred, `R-507`); the tutor guardrail itself (M07 consumes `getAttemptState`)|
|C05-04|`scoreAttempt` as a pure function over stored item/answer rows and the result-row writer|re-scoring a submitted attempt (never happens; the stored row is read, `SDD.md` §9.3); points editing after publication (refused by the draft gate); AI commentary (M06)|
|C05-05|the three projection functions, the closure/`keysRevealed` rule, review ownership|page rendering and route guards (deferred, `R-507`); feedback narrative (M06, `RD-ASSESS-04`)|
|C05-06|bank query and filter, reuse clone, distribution aggregation|demo seeds for the bank (M14); the heatmap page (M08 `RD-AI-01`); CSV export (M08 `OP-ANALYTICS-02`)|

## 3. Executability Notes

- Order C05-01 → C05-02 → C05-03 → C05-04 → C05-05 → C05-06. C05-04 is a pure function and may
  be built in parallel with C05-02, but its integration assertion (I-507) needs C05-03.
- C05-01 ends with the migration applied to a disposable branch
  (`DATABASE-MIGRATION.md`); the eight tables are created by M05 because no parent milestone has
  run at plan time (`IMPLEMENTATION-PLAN.md` decision 3).
- M05 is independently executable: the `users`, `classes`, `learning_modules` and
  `subjects` FK targets are declared in the schema and never imported by module code; tests
  create the parent rows as fixtures (`DEPENDENCY-MAP.md` §1). The `notifications` writer is
  injected as the M10 contract.
- Unit suites run today with `node --test` (`node` v24.13.1 type stripping) — no package
  manager, no network, no database. Integration suites need the toolchain of `M00` C00-01 and a
  disposable Neon branch; until both exist they are recorded `NOT RUN` with the command that
  will run them (`TEST-PLAN.md` §4).
- Page-level surfaces (`app/(student)/siswa/asesmen/[assessmentId]`,
  `app/(student)/siswa/asesmen/[assessmentId]/hasil`, `app/(teacher)/guru/asesmen/[id]`,
  `app/(student)/siswa/umpan-balik/[attemptId]`, `components/assessment/*`) and the Playwright
  journeys are DEFERRED to the M00 scaffold, exactly as M03 deferred C03-03..C03-05
  (`PROGRESS.md` §3). Their module-level projections are implemented and tested here.
- A chapter that hits a blocking ambiguity stops and records it per `AGENTS.md` §8 before the
  human decides.

## 4. Traceability

|Chapter|Roadmap section|Tasks|Acceptance criterion|
|:---|:---|:---|:---|
|C05-01|§8 Chapters, C05-01|T05-001, T05-002|FR-ASSESS-001, 002, 003 verified; draft items reusable across the teacher's assessments|
|C05-02|§8 Chapters, C05-02|T05-003|FR-ASSESS-004 verified; a published assessment is startable only by enrolled students|
|C05-03|§8 Chapters, C05-03|T05-004, T05-005|FR-ASSESS-005, 009 verified; expiry from the server clock; one active attempt|
|C05-04|§8 Chapters, C05-04|T05-006|FR-ASSESS-006 verified; recomputation from stored rows is identical|
|C05-05|§8 Chapters, C05-05|T05-007, T05-010|FR-ASSESS-007 verified; `A-10` and `NFR-SEC-002` hold|
|C05-06|§8 Chapters, C05-06|T05-008, T05-009|FR-ASSESS-008, 010 verified; filters exact; shares sum to submitted attempts|

---

Status: APPROVED (pending human decision on this proposal)
Owner: Research Student
Last Updated: 2026-12-08
