# M07 — Chapter Map

Milestone: M07 — AI Tutor
Purpose: the chapter boundaries of M07, each independently executable, each with a clear entry and
exit. Chapters follow `MILESTONE-ROADMAP.md` §10 and the task register `TASKS.md` §M07
(T07-001..T07-006); the milestone closes at `G8`.
Related: `IMPLEMENTATION-PLAN.md` §3, §4, `TASK-BREAKDOWN.md`, `TEST-PLAN.md`,
`DEPENDENCY-MAP.md`, `docs/06-ai/AI-TUTOR-SPEC.md` §1, §2, §3, §4, §5, §6, §7,
`docs/06-ai/AI-SAFETY-GUARDRAILS.md` §1, §3, §6, `docs/06-ai/AI-ARCHITECTURE.md` §4, §6, §7,
`docs/06-ai/PROMPT-ENGINEERING.md` §3, §5, `docs/02-architecture/MODULE-MAP.md` §1, §2, §3, §4,
`docs/02-architecture/DATA-FLOW.md` §7, `docs/02-architecture/SDD.md` §8.3, §8.5,
`docs/03-data/DATA-DICTIONARY.md` §7, `docs/03-data/DATABASE-CONSTRAINTS.md` §2, §3, §4, §5, §8,
`docs/03-data/INDEXING-STRATEGY.md` §6, `docs/04-api/API-SPEC.md` §8, §11, §12,
`docs/04-api/AUTH-RBAC.md` §8, §9, `docs/07-simulation/SIMULATION-ARCHITECTURE.md` §8,
`docs/05-ux/SITEMAP.md` §1, §3, `docs/05-ux/WIREFRAME-SPEC.md` §8, `docs/05-ux/USER-FLOW.md`
UF-07, `docs/05-ux/COMPONENT-INVENTORY.md` CMP-53..CMP-57.

The chapter↔task mapping is one statement, identical in `IMPLEMENTATION-PLAN.md` §3,
`TASK-BREAKDOWN.md` §1 and this file:

`C07-01` Tutor service, context assembly and conversation persistence ← T07-001, T07-005, T07-006 |
`C07-02` Streaming contract and transport guards ← T07-002 | `C07-03` Assessment guardrail and
refusal logging ← T07-003 | `C07-04` Panel contract and deferred UI ← T07-004.

## 1. Chapter Table

|Chapter|Name|Entry (must already exist)|Exit (done when)|Files touched|
|:---|:---|:---|:---|:---|
|C07-01|Tutor service, context assembly and conversation persistence|`platform/db` Drizzle client contract (M00/M01); identity actor contract (M01); the leaf `modules/simulation/index.ts` (M03, built); the four port types of `IMPLEMENTATION-PLAN.md` §5 step 2 declared in this chapter — no other intra-milestone dependency|`chat_role` + two tables + the checks/uniques/indexes of §5 step 1 and the generated migration applied twice to a disposable branch; the fixed-order assembly of decision 11 with its caps and drop order; `acceptSnapshot` of decision 12; session resolution, replay and resume of decision 13; `U-701`, `U-704`, `U-705`, `U-706`, `U-710`, `U-711`, `I-701`, `I-702`, `I-703`, `I-704`, `I-709`, `I-710`, `I-714`, `I-715` green|`platform/db/schema/ai-tutor.ts`, `platform/db/migrations/<NNNN>_ai-tutor.sql`, `modules/ai-tutor/{ports,policy,snapshot,context,service,index}.ts`, `tests/unit/tutor/{validation,context,session}.test.ts`, `tests/integration/tutor/{schema,turn,session}.test.ts`|
|C07-02|Streaming contract and transport guards|C07-01 (the port bundle, the persistence helper and the assembled context); the `API-ERROR-HANDLING.md` §9 codes; no other intra-milestone dependency|the decision-7 sequence implemented once and in order; the decision-9 frames emitted; refusals before the provider with no `ai_calls` row (`A-09`, `SEC-CSRF-02`); quota refusal with `retry_after_seconds`; the partial, validation-failure and provider-failure legs persisted exactly as decision 10 fixes them; `U-702`, `U-708`, `I-705`, `I-706`, `I-707`, `I-708`, `I-711`, `I-712`, `I-713`, `I-716` green|`modules/ai-tutor/{frames,service}.ts`, `tests/unit/tutor/frames.test.ts`, `tests/integration/tutor/{transport,turn}.test.ts`|
|C07-03|Assessment guardrail and refusal logging|C07-01 (the guardrail call site inside the pipeline); the `AssessmentPort` members of decision 8 as injected contracts (M05, absent at plan time — `R-704`)|prompt-key selection from one state source (`tutor-guarded@1` open, `tutor-socratic@1` otherwise, a submitted attempt not open); `guarded_attempt_id` on every guarded turn; no option label in a guarded answer and no item text in any block, frame or row; the six refusal cases of `AI-TUTOR-SPEC.md` §6; `U-703`, `U-707`, `U-709`, `I-705`, `I-706`, `I-716` green|`modules/ai-tutor/policy.ts`, `modules/ai-tutor/service.ts`, `tests/unit/tutor/guardrail.test.ts`, `tests/integration/tutor/guardrail.test.ts`|
|C07-04|Panel contract and deferred UI|C07-01 (the last-six read and the session row), C07-03 (the same guardrail call the pipeline uses), `AiCorePort.checkQuota` for the quota figure|`getTutorPanelState` returns mode, turns, snapshot, deterministic suggestions (≤ 3, empty conversation only) and the quota figure; the panel specification instance is written; the panel components, the route file and `E-701`..`E-703` are recorded `DEFERRED` with owner and date; `U-712` green|`modules/ai-tutor/{policy,service,index}.ts`, `tests/unit/tutor/panel.test.ts`, `docs/09-specifications/AI-TUTOR-PANEL-SPEC.md`|

## 2. Chapter Boundaries

|Chapter|Includes|Excludes|
|:---|:---|:---|
|C07-01|the `chat_role` enum, `chat_sessions`, `chat_messages`, every check/unique/foreign key/index of `IMPLEMENTATION-PLAN.md` §5 step 1 (`DATA-DICTIONARY.md` §7 as amended by decision 5), the generated migration, the four port declarations, `acceptSnapshot`, the five-block assembly with its caps and drop order, the session/replay/resume rules and the persistence endings of decision 10|every provider adapter, prompt template, retrieval call and quota ledger (`ai-core`, M04; `BLK-003`); the `ai_calls` writer and its outcome decision (M04); the `student_progress` aggregate and its threshold (M08, decision 15); a second assembly order (decision 11 fixes one)|
|C07-02|the one ordered pipeline of decision 7, the transport checks (JSON content type, same-origin `Origin`, session), the frame vocabulary of decision 9, the refusal codes of `API-ERROR-HANDLING.md` §9, the quota-refusal frame and the outcome mapping of decision 10|the Next.js route file `app/api/v1/tutor/stream/route.ts` and the panel components (M00 scaffold, decision 14); the quota counter itself (`ai-core`, M04); any retry of a provider failure (forbidden, `SEC-AI-07`)|
|C07-03|the prompt-key selection and its single state source, the guarded-answer label check, the `guarded_attempt_id` on the stored turn, the four refusal strings of `AI-SAFETY-GUARDRAILS.md` §6 exported once, the six refusal cases of `AI-TUTOR-SPEC.md` §6|the `assessment` module's attempt lifecycle and its closure predicate (M05); the item text, the keys and the distractor diagnoses of an open assessment (never assembled, never logged); a second guardrail state source (`R-704`)|
|C07-04|`getTutorPanelState` and its five fields, the deterministic suggestion derivation, the panel specification instance, the recorded deferrals|the panel chrome and its states on screen (`CMP-53..CMP-57`, M00 scaffold); the `RD-AI-03` page itself and its guard row beyond the predicate added to `AUTH-RBAC.md` §4/§5; generated suggestions (forbidden: they are derived, never produced by a model)|

## 3. Executability Notes

- Order C07-01 → C07-02 → C07-03 → C07-04 for the integration assertions. Steps 2, 3 and 4 of
  `IMPLEMENTATION-PLAN.md` §4 may run in any session order once step 1 lands, and step 5 may run in
  parallel with step 4; no session implements two chapters.
- M07 owns the `chat_role` enum and the two chat tables (decision 4) because no parent milestone has
  run at plan time; the migration is applied **twice** to a disposable branch (`DATABASE-MIGRATION.md`)
  and the second run is a no-op. With a parent schema present the same contract is used and a
  **diff-only** follow-up migration is generated instead (`R-703`).
- M07 is independently executable: `users`, `learning_modules`, `assessment_attempts`,
  `material_chunks`, `module_simulation_links`, `student_progress` and `ai_quotas` are foreign-key
  targets or port payloads, never imports; tests create the parent rows as fixtures
  (`DEPENDENCY-MAP.md` §1). The only direct module import is the leaf `modules/simulation/index.ts`.
- Unit suites run today with `node --test` (`node` v24 type stripping, the M03/M05/M06 convention) —
  no package manager, no network, no database. Integration suites need the toolchain of M00 C00-01
  and a disposable Neon branch; until both exist they are recorded `NOT RUN` with the command that
  will run them (`TEST-PLAN.md` §4).
- The deferred surfaces are the panel components `CMP-53..CMP-57`, the
  `app/api/v1/tutor/stream/route.ts` adapter, the `RD-AI-03` page and the three Playwright journeys
  (`E-701`..`E-703`); their module-level behaviour is implemented and tested here (decision 14).
- The guardrail position of decision 7 is the one thing a reader must not re-order: the attempt
  guardrail runs before quota, retrieval and assembly, so `U-703`, `I-705` and `I-706` fail if the
  prompt key is chosen after anything is assembled or counted (`R-707`).
- The panel read surface is `RD-AI-03`; `RD-AI-02` belongs to the M06 plan set's remedial micro-quiz,
  so the two approved sets never collide (decision 14).
- Every foreign table is an FK target or a port; no M07 file runs SQL against a foreign table and no
  second module is imported in full (`MODULE-MAP.md` §4.1, §4.2).
- `FR-AI-008`'s weak-topic leg is proven at module level with a fake `ProgressPort` returning rows
  and reported `PARTIAL` with owner M08 until M08 lands (decision 15).
- The `SITEMAP.md` §5 launcher rule and `USER-FLOW.md` UF-07 step 4 guarded chip are not in tension:
  the panel opens from module pages while an attempt is open elsewhere (decision 14).
- A chapter that hits a blocking ambiguity stops and records it per `AGENTS.md` §8 before the human
  decides (`RISKS-AND-BLOCKERS.md` §3).

## 4. Traceability

Every row of this table closes against `G8`; no chapter row is complete on its own. The chapter list
and the task map are identical in `IMPLEMENTATION-PLAN.md` §3/§4 and `TASK-BREAKDOWN.md` §1.

|Chapter|Roadmap §10 section|Tasks|Acceptance criterion|Requirement verified|
|:---|:---|:---|:---|:---|
|C07-01|§10 Chapters, C07-01|T07-001, T07-005, T07-006|AC-01, AC-02, AC-06, AC-07, AC-08, AC-09|FR-AI-007, FR-AI-008, FR-SIM-007|
|C07-02|§10 Chapters, C07-02|T07-002|AC-01, AC-04, AC-05, AC-10|FR-AI-007, `AUTH-RBAC.md` §8|
|C07-03|§10 Chapters, C07-03|T07-003|AC-03, AC-08, AC-09|FR-AI-009|
|C07-04|§10 Chapters, C07-04|T07-004|AC-02|FR-AI-007, `NFR-PERF-003`|

The exit gate is `G8` (`MILESTONE-ROADMAP.md` §1); roadmap §10's "Gate at exit: G4" literal and the
`G9` literal in `PROGRESS.md` §1 are stale (`IMPLEMENTATION-PLAN.md` decision 1).

---

Status: APPROVED (pending human decision on this proposal)
Owner: Research Student
Last Updated: 2026-12-08
