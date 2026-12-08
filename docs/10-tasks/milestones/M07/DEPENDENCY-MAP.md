# M07 — Dependency Map

Milestone: M07 — AI Tutor
Purpose: what M07 consumes from prior milestones and from its own chapters, and what later milestones
consume from M07. Dependencies follow `MILESTONE-ROADMAP.md` §10 (M04, M05, M03, M02) and the
ownership split of `MODULE-MAP.md` §1.
Related: `IMPLEMENTATION-PLAN.md` §4, §5, `CHAPTER-MAP.md` §3, `TASK-BREAKDOWN.md`,
`docs/02-architecture/MODULE-MAP.md` §1, §2, §3, §4, `docs/03-data/DATA-DICTIONARY.md` §7,
`docs/03-data/DATABASE-CONSTRAINTS.md` §3, §4, §8, `docs/03-data/INDEXING-STRATEGY.md` §6,
`docs/02-architecture/DATA-FLOW.md` §7, `docs/02-architecture/SDD.md` §8.3, §8.5,
`docs/04-api/AUTH-RBAC.md` §4, §5, §8, §9, §10, `docs/04-api/API-SPEC.md` §8, §11, §12,
`docs/04-api/API-ERROR-HANDLING.md` §9, `docs/06-ai/AI-ARCHITECTURE.md` §4, §6, §8, §9,
`docs/06-ai/AI-TUTOR-SPEC.md` §1–§7, `docs/06-ai/AI-SAFETY-GUARDRAILS.md` §1, §3, §6,
`docs/07-simulation/SIMULATION-ARCHITECTURE.md` §8, `docs/12-deployment/ENVIRONMENT-VARIABLES.md`
§1, `docs/00-governance/BLOCKERS.md`.

## 1. Inbound (M07 consumes)

|Dependency|Source|Consumed by|Notes|
|:---|:---|:---|:---|
|Drizzle client + migration runner (`platform/db`)|M00/M01 (C00-01/C01-01)|`IMPLEMENTATION-PLAN.md` §5 step 1 (schema + migration), every service function|**not built at plan time**: the `chat_role` enum and the two chat tables are schema-owned by M07 (decision 4) and their migration lands here; if `platform/db` or the M04/M05/M06 migrations exist by execution time the same contract is used and a **diff-only** follow-up migration is generated (`R-703`)|
|`platform/errors` (`AppError`, HTTP map) with the stable codes `BAD_REQUEST`, `AUTH_REQUIRED`, `FORBIDDEN`, `VALIDATION_FAILED`, `RATE_LIMITED`, `AI_UNAVAILABLE`|M00/M01 (C00-01, C01-02)|C07-01..C07-04 (every refusal of `API-SPEC.md` §8)|the codes are the machine values `API-ERROR-HANDLING.md` §9 maps (400/401/403/422/429/503); M07 never invents a code and never invents an HTTP status|
|`platform/config` keys `AI_PROVIDER_ACTIVE`, `AI_QUOTA_STUDENT_DAILY`, `AI_QUOTA_CLASS_DAILY`|M00/M01 (C00-01); the quota names are the register rows of `ENVIRONMENT-VARIABLES.md` §1|step 7 (the `checkQuota` call)|the quota values are read by `ai-core` and are never re-read or re-enforced by M07; the per-hour bucket of 20 (`API-SPEC.md` §12) is enforced by `ai-core` too; M07 adds **no** environment variable (decision 16)|
|Identity actor `{ userId, role, status }` and the `must_change_credential` refusal|M01 (C01-02, `modules/identity`)|every module function (first argument) and `U-702`, `I-714` (`A-03`)|M07 never reads the session; it applies the predicates of `AUTH-RBAC.md` §5, §8 and §9 inside its own pipeline|
|`assessment.getOpenAttempt(actor)` and `assessment.getGuardedOptionLabels(actor, { attemptId })`|M05 (contract addition required by decision 8; `AUTH-RBAC.md` §9)|step 3 (the guardrail gate), `U-703`, `U-707`, `I-705`, `I-706`|**not built at plan time**: injected as `AssessmentPort`. M05's exported `getAttemptState(actor, { assessmentId })` cannot answer "is any attempt open", so M07 requires the student-scoped member and records the addition in `MODULE-MAP.md` §3 (`R-704`). The label member returns option labels only — never item text, never a key|
|`ai-core.streamTutorReply(actor, { promptKey, promptVersion, context })`|M04 (C04-01..C04-05, `PROMPT-ENGINEERING.md` §3, `AI-ARCHITECTURE.md` §5)|step 7 (the provider leg), `U-708`, `I-703`, `I-711`..`I-713`|**not built at plan time**: injected as `AiCorePort`; the adapter's `streamText` yields sentence chunks and M07 frames them. M04 owns the template, the model and *when* a provider failure becomes `AI_UNAVAILABLE`; M07 owns the frame and what is persisted|
|`ai-core.retrieveChunks(actor, { moduleId, topicTags, query })`|M04 (C04-03, `FR-AI-003`, `RAG-ARCHITECTURE.md` §7)|step 5 (the chunks block), `U-704`, `I-704`|**not built at plan time**: injected as `AiCorePort`. At most five chunks of ≤ 300 tokens (`AI-ARCHITECTURE.md` §6); the retrieval-empty case is M07's page-only refusal branch (`SDD.md` §8.5, `I-716`); `BLK-002` limits retrieval *quality*, not this contract|
|`ai-core.checkQuota(actor, { studentId, classId, feature: 'tutor' })`|M04 (C04-05, `FR-AI-013`, `SEC-AI-06`)|step 7 (the quota gate), `I-708`|**not built at plan time**: injected as `AiCorePort`. The refusal arrives as an outcome with `retryAfterSeconds`, never as a thrown provider error, and is evaluated after the guardrail (decision 7)|
|`ai-core.recordCall` and the `ai_calls` append-only ledger|M04 (C04-05, `NFR-OBS-001`)|step 7 (one invocation per persisted turn)|M07 never writes `ai_calls` and reads nothing back from it; every call assertion in `TEST-PLAN.md` §2 is made on the recorded `recordCall` payload, and `ai_calls` has no attempt column (decision 5)|
|`learning.getPageContext(actor, { moduleId })`|M02 (C02-01) and, for the section text, M04 C04-03|steps 5 and 8 (the page block and the suggestions), `U-704`, `I-714`|**not built at plan time**: injected as `LearningPort`. The payload carries the class, the module, the title, the objectives, the section heading paths and texts, and the `simulationLinked` flag; a foreign or unpublished module arrives as `{ ok: false, code: 'FORBIDDEN' }`, which M07 passes through unchanged|
|`analytics.getWeakTopics(actor, { studentId, classId })`|M08 (`student_progress`, `FR-ANALYTICS-001`)|step 5 (the `Kelemahan: …` line), `I-704`|**not built at plan time**: injected as `ProgressPort` and returning `[]` until M08 lands; M07 derives no mastery figure of its own and reuses M06's attempt-scoped threshold nowhere (decision 15)|
|`modules/simulation/index.ts` (leaf import: `BOUNDARIES`, `SNAPSHOT_MAX_BYTES`, `snapshotBytes`, `engineVersion`, `SimulationSnapshot`, `SimulationKey`)|M03 (**built**: the engine chapters were accepted at M03's exit gate)|step 4 (`acceptSnapshot`), `U-706`, `I-715`|the only direct module import of M07; the engine is never recomputed or second-guessed (`SIMULATION-ARCHITECTURE.md` §8). The `ai-tutor → simulation` edge is added to `MODULE-MAP.md` §1/§2 by the §9 delta and `simulation` keeps no outgoing edge|
|The erasure procedure that deletes `chat_sessions`/`chat_messages` on a student's deletion request|M01/M13 (`DATA-FLOW.md` §9, `AI-TUTOR-SPEC.md` §5)|step 1 (the cascade foreign keys on `student_id`/`session_id`)|**not built at plan time**: M07 contributes the cascade rules and a deletion assertion (`I-701`); the procedure itself is M01/M13's|
|`audit_logs` writer|M01 (C01-02, `platform/obs`)|nothing in M07|M07 adds **no** audit action: the guarded-attempt evidence lives on the stored assistant row (decision 5), and `SEC-AUDIT-04` keeps chat text out of application logs|

## 2. Intra-M07 (step → step)

|Dependency|Required by|Provides|
|:---|:---|:---|
|step 1 → steps 2, 6, 7, 8|every write path|the `chat_role` enum, `chat_sessions`, `chat_messages`, the three checks, `chat_sessions_student_key`, `chat_messages_client_key`, the two indexes and the three foreign-key rules|
|step 2 → steps 3, 5, 7, 8|the pipeline, the assembly and the panel|the four port seams, the caps, the drop order, the validation predicates, the refusal strings and the suggestion derivation|
|step 3 → step 7|the pipeline|the prompt key the provider leg receives and the label set the guarded-answer check uses|
|step 4 → step 5|the snapshot block|an accepted `SimulationSnapshot` or a machine reason; nothing downstream sees a raw client payload|
|step 5 → step 7|the provider leg|the assembled five-block context, already capped and ordered|
|step 6 → steps 7, 8|the pipeline and the panel|the session row, the replay decision and the last-six read|
|step 7 → step 8|the panel state|the mode computation, the persisted turns and the quota outcome the panel reports|
|step 8 → step 9|the specification instance|the field names and the four panel states the document freezes|

Steps 2, 3 and 4 may run in any session order after step 1; step 5 may run in parallel with step 4.
No chapter is executable on its own with respect to the milestone gate: each chapter's exit evidence
is listed in §4.

## 3. Outbound (later milestones consume)

|Dependency|Consumer|Notes|
|:---|:---|:---|
|stored `chat_messages` rows (content, `chunk_ids`, `simulation_snapshot`, `prompt_key`, `prompt_version`)|M08 learning-event projection (`FR-ANALYTICS-003`) and the `SM-03` groundedness sample|read-only consumers; a conversation turn is reproduced unchanged from the stored row and never regenerated on read|
|`chat_sessions.last_message_at`|M08 (recent activity ordering)|M07 updates it once per persisted turn (decision 10); no other writer exists|
|`getConversation(actor, { moduleId? })` and `getTutorPanelState(actor, { moduleId? })`|the panel components `CMP-53..CMP-57` and the `RD-AI-03` page (M00 scaffold)|the module surface exists and is tested now (`U-710`, `U-712`); only the page and the components are deferred (decision 14)|
|`askTutor(actor, input, deps)` and the frame vocabulary of decision 9|the `app/api/v1/tutor/stream/route.ts` adapter (M00 scaffold)|the route file is a thin adapter with no logic of its own; every guard and every frame is produced inside `service.ts` and covered by `U-702`/`I-707`|
|the `recordCall` invocation with `feature: 'tutor'`|M04's `ai_calls` ledger and the M13 admin usage view|the call site is M07's, the table and the outcome vocabulary are M04's (`AI-QUALITY-TEST.md` §6); `latency_ms` is the field `P-03` is measured from (`PERFORMANCE-PLAN.md` §1)|
|the four refusal strings exported from `policy.ts`|M04's prompt templates (their own copy) and the panel's state copy|the module-side strings are pinned by `U-709`; the template copy is versioned, and the drift check runs when M04 lands (`R-711`)|
|`acceptSnapshot`|nothing outside M07|lives in `modules/ai-tutor`; the leaf engine import is M07's only engine dependency, and `MODULE-MAP.md` §2 records the edge|

`MILESTONE-ROADMAP.md` §1 lists M08 as depending on M07 (`analytics` reads the chat rows and the
session ordering), which is why the two read dependencies above are stated here rather than assumed.

## 4. Verification Gate

|Chapter|Must pass before it exits|
|:---|:---|
|C07-01|`U-701`, `U-704`, `U-705`, `U-706`, `U-710`, `U-711`, `I-701`, `I-702`, `I-703`, `I-704`, `I-709`, `I-710`, `I-714`, `I-715`, and the migration applied twice on a disposable branch|
|C07-02|`U-702`, `U-708`, `I-705`, `I-706`, `I-707`, `I-708`, `I-711`, `I-712`, `I-713`, `I-716`|
|C07-03|`U-703`, `U-707`, `U-709`, `I-705`, `I-706`, `I-716`|
|C07-04|`U-712`|

`G8` is raised only when every row above is green and `ACCEPTANCE-CRITERIA.md` §2 holds. The route
adapter, the panel components, the `RD-AI-03` page and `E-701`..`E-703` run only after the M00
scaffold exists and **do not block `G8`** (`TEST-PLAN.md` §4). The live-provider leg is `BLOCKED
(BLK-003)` and likewise does not block the gate: the stub provider plus the frozen frame contract is
the acceptance floor. `BLK-002` limits retrieval quality only (`RAG-ARCHITECTURE.md` §7) and
`BLK-001` does not affect M07, because the disposable Neon branch is the integration target.

---

Status: APPROVED (pending human decision on this proposal)
Owner: Research Student
Last Updated: 2026-12-08
