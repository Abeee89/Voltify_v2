# M07 — Task Breakdown

Milestone: M07 — AI Tutor
Purpose: the executable task list for M07, derived from `TASKS.md` §M07 (T07-001..T07-006) and the
chapters of `CHAPTER-MAP.md`. Each task is one bounded unit of work with its own exit evidence. The
roadmap §10 literal "T07-001..T07-010" is a stale count; the register is authoritative
(`IMPLEMENTATION-PLAN.md` decision 2).
Related: `IMPLEMENTATION-PLAN.md` §4, §5, §7, `CHAPTER-MAP.md`, `TEST-PLAN.md`, `DEPENDENCY-MAP.md`,
`docs/04-api/API-SPEC.md` §8, §11, §12, `docs/04-api/AUTH-RBAC.md` §4, §5, §8, §9, §10,
`docs/06-ai/AI-TUTOR-SPEC.md` §1–§7, `docs/06-ai/AI-SAFETY-GUARDRAILS.md` §1, §3, §6,
`docs/03-data/DATA-DICTIONARY.md` §7, `docs/03-data/DATABASE-CONSTRAINTS.md` §2, §3, §4, §5, §8,
`docs/03-data/INDEXING-STRATEGY.md` §6, `docs/07-simulation/SIMULATION-ARCHITECTURE.md` §8,
`docs/02-architecture/DATA-FLOW.md` §7.

## 1. Task Register

The chapter↔task mapping is one statement, identical in `IMPLEMENTATION-PLAN.md` §3,
`CHAPTER-MAP.md` §1 and this section:

`C07-01` Tutor service, context assembly and conversation persistence ← T07-001, T07-005, T07-006 |
`C07-02` Streaming contract and transport guards ← T07-002 | `C07-03` Assessment guardrail and
refusal logging ← T07-003 | `C07-04` Panel contract and deferred UI ← T07-004.

|Task|Chapter|Register task (`TASKS.md` §M07)|Dependencies|Deliverable|
|:---|:---|:---|:---|:---|
|T07-001|C07-01|Tutor service + context assembly (FR-AI-007, 008)|`platform/db` client contract (M00/M01); identity actor (M01); the M04 `checkQuota`/`retrieveChunks`/`streamTutorReply`/`recordCall` and M02 `getPageContext` contracts, injected as `AiCorePort` and `LearningPort`; M08 `getWeakTopics` as `ProgressPort` (`R-701`); step 1 of this chapter|`modules/ai-tutor/{ports,policy,context,service,index}.ts`|
|T07-002|C07-02|Streaming route handler with CSRF/origin checks (FR-AI-007, `AUTH-RBAC.md` §8)|T07-001 (the pipeline, the assembled context and the persistence helper); the `API-ERROR-HANDLING.md` §9 codes|`modules/ai-tutor/frames.ts` and the ordered pipeline inside `service.ts`|
|T07-003|C07-03|Guardrail `tutor-guarded@1` + refusal logging (FR-AI-009)|T07-001 (the guardrail call site); the `AssessmentPort` members of decision 8 (M05, absent at plan time — `R-704`); the `chat_messages.guarded_attempt_id` column of step 1|the prompt-key policy in `policy.ts` and the guarded-answer check in `service.ts`|
|T07-004|C07-04|Floating panel UI (collapsible, incremental render) (FR-AI-007)|T07-001 (the last-six read, the session row), T07-003 (the same guardrail call), `AiCorePort.checkQuota` for the quota figure|`getTutorPanelState` and the panel specification instance `docs/09-specifications/AI-TUTOR-PANEL-SPEC.md`|
|T07-005|C07-01|Snapshot handoff from a simulation (FR-SIM-007, FR-AI-008)|T07-001 (the ports and the assembly); the leaf `modules/simulation/index.ts` (M03, built); `LearningPort.getPageContext`'s `simulationLinked`|`modules/ai-tutor/snapshot.ts` (`acceptSnapshot`) and the snapshot block of the assembly|
|T07-006|C07-01|Session persistence (`chat_sessions`, `chat_messages`) (FR-AI-007)|`platform/db` client contract (M00/M01); no intra-milestone predecessor|`platform/db/schema/ai-tutor.ts` + the generated migration, the session/replay/resume rules in `service.ts`|

## 2. Task Detail

**T07-001 — Tutor service plus context assembly (FR-AI-007, FR-AI-008)**

|Field|Value|
|:---|:---|
|Dependencies|`platform/db` (M00/M01); the identity actor (M01); `AiCorePort`/`LearningPort`/`ProgressPort`/`AssessmentPort` as injected contracts (M04/M02/M08/M05, absent at plan time — `R-701`); step 1's schema and the `chat_messages` row shape|
|Deliverables|`ports.ts` (the four seams of `IMPLEMENTATION-PLAN.md` §5 step 2); `policy.ts` (caps, drop order, validation predicates); `context.ts` (the five blocks in the fixed order of decision 11, weak topics as `Kelemahan: …`); `service.ts` `askTutor` without the streaming half, plus `getConversation`/`appendMessage`; `index.ts` export|
|Acceptance evidence|U-701, U-704, U-705, I-703, I-704, I-714|
|Documentation touched|`AI-TUTOR-PANEL-SPEC.md` (Data Touched, Tests); `TEST-PLAN.md` §2 (suite row); `MODULE-MAP.md` §3 (`getPageContext`, `getWeakTopics`)|
|Risk rows|`R-701`, `R-705`, `R-709`|

**T07-002 — Streaming contract and transport guards (FR-AI-007, `AUTH-RBAC.md` §8)**

|Field|Value|
|:---|:---|
|Dependencies|T07-001 (the assembled context and the persistence helper), the codes of `API-ERROR-HANDLING.md` §9, a stub `AiCorePort.streamTutorReply` that emits N sentence chunks|
|Deliverables|`frames.ts` with the four shapes of decision 9 and the outcome→frame mapping; the decision-7 pipeline inside `service.ts` (transport checks, replay check, guardrail, quota, retrieval, assembly, provider, validation, persistence); the decision-10 endings (`Hentikan`, `invalid_output`, pre-/post-delta `provider_error`, `quota_blocked`)|
|Acceptance evidence|U-702, U-708, I-705, I-706, I-707, I-708, I-711, I-712, I-713, I-716|
|Documentation touched|`AI-TUTOR-PANEL-SPEC.md` (Error and Empty States: quota, provider failure, interruption); `API-SPEC.md` §8 (the replay sentence); `AUTH-RBAC.md` §4, §5 (`RD-AI-03`)|
|Risk rows|`R-707`, `R-710`, `R-712`|

**T07-003 — Assessment guardrail and refusal logging (FR-AI-009)**

|Field|Value|
|:---|:---|
|Dependencies|T07-001 (the guardrail call site before quota, retrieval and assembly); `AssessmentPort.getOpenAttempt`/`getGuardedOptionLabels` (M05 contract addition, decision 8 — `R-704`); `chat_messages.guarded_attempt_id` and the `prompt_key` check of step 1|
|Deliverables|prompt-key selection (`tutor-guarded@1` open, `tutor-socratic@1` otherwise), the guarded-answer label check before persistence, `guarded_attempt_id` on the stored turn, the four refusal strings exported once, the six refusal cases of `AI-TUTOR-SPEC.md` §6|
|Acceptance evidence|U-703, U-707, U-709, I-705, I-706, I-716|
|Documentation touched|`AI-TUTOR-SPEC.md` §3, §5 (refusal-log row); `MODULE-MAP.md` §3 (`getOpenAttempt`, `getGuardedOptionLabels`); `DATABASE-CONSTRAINTS.md` §5, §8 (the guarded-attempt check and `S-11`)|
|Risk rows|`R-704`, `R-707`, `R-708`|

**T07-004 — Panel contract and deferred UI (FR-AI-007, `NFR-PERF-003`)**

|Field|Value|
|:---|:---|
|Dependencies|T07-001 (the last-six read), T07-003 (the same guardrail call so `mode` cannot disagree with the pipeline), `AiCorePort.checkQuota` for the quota figure, the page context for the suggestions|
|Deliverables|`getTutorPanelState` returning `{ mode, turns, snapshot, suggestions, quota }` with at most three derived suggestions and only for an empty conversation; the panel specification instance; the recorded deferral of `CMP-53..CMP-57`, the route file, the `RD-AI-03` page and `E-701`..`E-703`|
|Acceptance evidence|U-712, E-701, E-702, E-703 (the three `E-` rows `DEFERRED`)|
|Documentation touched|`AI-TUTOR-PANEL-SPEC.md`; `API-SPEC.md` §11 and `API-ENDPOINT-MAP.md` §1, §6 (`RD-AI-03`); `AUTH-RBAC.md` §4, §5; `SITEMAP.md` §3|
|Risk rows|`R-706`, `R-712`|

**T07-005 — Snapshot handoff from a simulation (FR-SIM-007, FR-AI-008)**

|Field|Value|
|:---|:---|
|Dependencies|T07-001 (the ports and the assembly); the leaf `modules/simulation/index.ts` (M03, built: `BOUNDARIES`, `SNAPSHOT_MAX_BYTES`, `snapshotBytes`, `engineVersion`, `toSnapshot`, `SimulationSnapshot`); `LearningPort.getPageContext`'s `simulationLinked`|
|Deliverables|`acceptSnapshot` of decision 12 (key membership, structural sanitiser, canonical size cap, engine version equality), the snapshot block of the assembly, `simulation_snapshot` on the assistant turn and the `Simulasi saat ini` data in the panel state|
|Acceptance evidence|U-706, I-715|
|Documentation touched|`MODULE-MAP.md` §1, §2, §4 (the `ai-tutor → simulation` leaf edge); `AI-TUTOR-PANEL-SPEC.md` (the snapshot chip state)|
|Risk rows|`R-701`, `R-708`|

**T07-006 — Session persistence, replay and resume (FR-AI-007)**

|Field|Value|
|:---|:---|
|Dependencies|`platform/db` client contract (M00/M01); no intra-milestone predecessor — this task owns the schema and every later task reads it|
|Deliverables|`platform/db/schema/ai-tutor.ts` (`chat_role`, `chat_sessions`, `chat_messages`, the three checks, `chat_sessions_student_key`, `chat_messages_client_key`, the two indexes, the three foreign keys) with the generated migration; the one-session-per-student rule, the `(session_id, client_message_id)` replay rule and the last-six resume read; `last_message_at` per persisted turn|
|Acceptance evidence|U-710, U-711, I-701, I-702, I-709, I-710|
|Documentation touched|`DATA-DICTIONARY.md` §7 (two columns, the restated `last_message_at` note); `DATABASE-CONSTRAINTS.md` §3, §4, §5, §8; `INDEXING-STRATEGY.md` §6 asserted unchanged|
|Risk rows|`R-703`, `R-710`|

## 3. Task Summary

| Task | Chapter | Requirement | Tests | Criterion |
|:---|:---|:---|:---|:---|
|T07-001|C07-01|FR-AI-007, FR-AI-008|U-701, U-704, U-705, I-703, I-704, I-714|AC-02, AC-08, AC-09|
|T07-002|C07-02|FR-AI-007, AUTH-RBAC §8|U-702, U-708, I-705, I-706, I-707, I-708, I-711, I-712, I-713, I-716|AC-01, AC-04, AC-05, AC-10|
|T07-003|C07-03|FR-AI-009|U-703, U-707, U-709, I-705, I-706, I-716|AC-03, AC-08, AC-09|
|T07-004|C07-04|FR-AI-007, NFR-PERF-003|U-712, E-701, E-702, E-703|AC-02, AC-03|
|T07-005|C07-01|FR-SIM-007, FR-AI-008|U-706, I-715|AC-02, AC-09|
|T07-006|C07-01|FR-AI-007|U-710, U-711, I-701, I-702, I-709, I-710|AC-01, AC-06, AC-07|

All six rows are `OPEN` in `TASKS.md` §M07 and move together; every one of the twelve `U-` ids and
the sixteen `I-` ids appears in exactly one row, and the three `E-` ids are the deferred rows of
`T07-004` that never gate `G8`. The table is byte-identical to the task map of
`IMPLEMENTATION-PLAN.md` §4 and `TEST-PLAN.md` §5.

No task id outside `T07-001..T07-006` exists in this milestone. `R-702` (stale roadmap literals), the
`getAttemptState` contract gap (`R-704`) and the `AI-SAFETY-GUARDRAILS.md` §1 versus
`AI-TUTOR-SPEC.md` §4 ordering divergence (`R-707`) are milestone-level findings rather than task
rows: none opens a task, and none is invented into one (`RISKS-AND-BLOCKERS.md` §1).

## 4. Task Status

Every row stays OPEN until the milestone Definition of Done holds; a task is DONE only when its exit
evidence is captured in the milestone test report (`docs/13-reports/M07-TEST-REPORT.md`). Partial
work is reported `PARTIAL` with the failing assertion and the task it blocks (`TEST-STRATEGY.md`
§6). The Playwright obligations (`E-701`..`E-703`), the panel components, the route file and the
`RD-AI-03` page are DEFERRED to the M00 scaffold and do not reopen a task whose module-level evidence
is green.

---

Status: APPROVED (pending human decision on this proposal)
Owner: Research Student
Last Updated: 2026-12-08
