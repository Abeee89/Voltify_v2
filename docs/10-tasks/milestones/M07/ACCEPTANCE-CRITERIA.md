# M07 — Acceptance Criteria

Milestone: M07 — AI Tutor
Purpose: the acceptance criteria for M07 and the milestone Definition of Done, followed by the
blockers and partial legs known at plan time. `G8` is signed only when §1 and §2 hold
(`MILESTONE-ROADMAP.md` §1; the §10 "Gate at exit: G4" literal and the `G9` literal in
`PROGRESS.md` §1 are stale — `IMPLEMENTATION-PLAN.md` decision 1).
Related: `IMPLEMENTATION-PLAN.md` §8, §10, `CHAPTER-MAP.md` §4, `TASK-BREAKDOWN.md` §3,
`TEST-PLAN.md` §3, §4, §5, `docs/11-quality/TEST-PLAN.md` §3, `docs/11-quality/TEST-STRATEGY.md` §6,
`docs/11-quality/SECURITY-CHECKLIST.md` §6, §8, §10, `docs/04-api/AUTH-RBAC.md` §8, §9, §10,
`docs/06-ai/AI-TUTOR-SPEC.md` §1–§7, `docs/06-ai/AI-SAFETY-GUARDRAILS.md` §3, §6,
`docs/06-ai/AI-ARCHITECTURE.md` §6, §7, `docs/11-quality/AI-QUALITY-TEST.md` §5, §6,
`docs/11-quality/PERFORMANCE-PLAN.md` §1, §2, `docs/00-governance/BLOCKERS.md`,
`docs/10-tasks/PROGRESS.md` §2.

## 1. Criteria

|ID|Criterion|Method / evidence|
|:---|:---|:---|
|AC-01|A turn streams `{delta}` frames and one terminal `{done:true,message_id,chunk_ids}`, and persists exactly one `chat_messages` pair plus one call record; an interrupted turn persists the partial text with its chunk ids|`U-708`, `U-710`, `I-703`, `I-709`, `I-711`|
|AC-02|A question reaches the provider with the active module, the current simulation snapshot and the weak topics attached — in the fixed block order and inside every token cap, with the question and the instruction never dropped|`U-701`, `U-704`, `U-705`, `U-712`, `I-704`, `I-715`|
|AC-03|While an attempt is open the guarded template is selected before anything is assembled or counted, the refusal is logged with the attempt id on the answer row, and neither the answer nor any context block contains an option label or any item text|`U-703`, `U-707`, `U-709`, `I-705`, `I-706`, `I-716`|
|AC-04|`POST /api/v1/tutor/stream` refuses a non-JSON content type, a cross-origin `Origin` and a missing session before the provider call, with `BAD_REQUEST`/`FORBIDDEN`/`AUTH_REQUIRED` and no call record; a teacher or administrator session is refused|`U-702`, `I-707`, `A-09`|
|AC-05|Exhausting the student or class quota returns `RATE_LIMITED` with `retry_after_seconds`, contacts no provider and records `quota_blocked`|`I-708`, `SEC-AI-06`|
|AC-06|The persistence invariants hold in the database: one session per student, the replay key unique, a guarded row always carrying its attempt, the three foreign-key delete rules, and a migration that applies twice|`U-711`, `I-701`, `I-702`|
|AC-07|A reopened conversation restores the last six turns verbatim and a repeated `client_message_id` replays the stored turn without a second provider call|`U-710`, `I-709`, `I-710`|
|AC-08|Every stored assistant answer carries the prompt key, the prompt version and its groundings; an answer with no retrieval carries `{}` and a grounded one at least one id|`I-703`, `I-716`, `SEC-AI-08`, `SM-03`|
|AC-09|No foreign student's data, no foreign module and no unlinked simulation reaches a prompt or a stored row; a foreign read is refused byte-identically to a never-existing one|`U-707`, `I-714`, `I-715`, `A-03`, `SEC-DATA-02`|
|AC-10|The failure legs degrade instead of losing text: mid-stream invalid output keeps the text received and counts as `invalid_output`; a provider failure returns `AI_UNAVAILABLE` with no automatic retry and no phantom row when no delta arrived|`I-712`, `I-713`, `SEC-AI-07`|
|AC-11|The documentation delta is exactly the §9 set: the panel instance exists, the listed rows are added, and every other approved document is unchanged byte for byte|`git diff` limited to the listed rows plus existence of `docs/09-specifications/AI-TUTOR-PANEL-SPEC.md`|
|AC-12|Every file of `IMPLEMENTATION-PLAN.md` §6 exists and no file exists without a row; no `app/**` or `components/tutor/**` file is created and the four ports are the only seam between M07 and other modules|file audit: the §6 table vs `git status`|

Every test id cited above is defined in `TEST-PLAN.md` §5 and mapped to a task in
`TASK-BREAKDOWN.md` §3.

## 2. Definition of Done

1. The four chapters of §3 are complete in order, each on its own verification of §4.
2. The whole §7 suite is green on the stub provider and the fake ports: `U-701`..`U-712`,
   `I-701`..`I-716`.
3. The migration applies to a fresh disposable branch and re-applies idempotently (`I-701`).
4. One `chat_sessions` row per student; one `chat_messages` pair plus one call record per persisted
   turn; a replayed `client_message_id` writes nothing and calls no provider (`I-702`, `I-703`,
   `I-709`).
5. The guardrail runs before quota, retrieval and assembly on every turn; every `tutor-guarded` row
   carries its `guarded_attempt_id`; no option label and no item text appears in any stored turn, any
   recorded frame or any assembled block (`U-703`, `U-707`, `I-705`, `I-706`).
6. Transport refusals happen before any provider call and add no call record (`I-707`).
7. A quota refusal is `RATE_LIMITED` with `retry_after_seconds`, writes no `chat_messages` row and
   records `quota_blocked` without contacting the provider (`I-708`).
8. Resume restores the last six turns verbatim; `Hentikan` persists the partial text with its chunk
   ids; a mid-stream validation failure and a provider failure each keep the text received and map to
   `invalid_output` / `AI_UNAVAILABLE` (`I-710`, `I-711`, `I-712`, `I-713`).
9. Traceability holds: every assistant row carries `prompt_key`, `prompt_version` and a non-null
   `chunk_ids`, empty only on the page-only refusal branch (`I-703`, `I-716`).
10. The panel specification instance of §9 exists and cites frozen ids only; the §9 delta is applied
    and no other approved document changed byte-wise (`AC-11`).
11. `docs/13-reports/M07-TEST-REPORT.md` exists with one row per test id and the evidence of
    `TEST-PLAN.md` §3; `NFR-PERF-003` (`P-03`) is recorded `DEFERRED` with its method and owner; `G8`
    is signed by the human owner.

The section numbers §3, §4, §7 and §9 in items 1, 2 and 10 are those of
`docs/10-tasks/milestones/M07/IMPLEMENTATION-PLAN.md`; this list is otherwise verbatim identical to
that document's §8.

## 3. Blockers and Partial Legs

|Item|State|Effect on `G8`|
|:---|:---|:---|
|`BLK-003` (no live LLM provider credential/target for the AI leg)|BLOCKED — the live-provider leg only|Does not block: the acceptance floor is the stub `AiCorePort` streaming the sentence-chunk fixture plus the frozen frame contract (`AI-QUALITY-TEST.md` §1). The leg is reported `BLOCKED` with the missing input and its owner|
|`BLK-002` (no ingestion/RAG pipeline)|No effect on the M07 pipeline; a retrieval-quality effect|Does not block the gate. `SEC-AI-08` is satisfied by the port contract and the recorded `chunk_ids`; the empty-retrieval refusal path is tested instead (`I-716`), and a real retrieval leg is exercised only once M04's pipeline exists (`RAG-ARCHITECTURE.md` §7)|
|`BLK-001` (Neon database provisioning)|No effect|Does not block: the disposable Neon branch is the integration target and no seeded production data is required|
|`FR-AI-008`'s weak-topic leg|PARTIAL (`owner: M08, 2026-12-08`)|Does not block. `student_progress` and its threshold belong to M08, so the port returns `[]` until M08 lands (decision 15); the line is proven with a fake `ProgressPort` returning rows in `I-704`|
|`NFR-PERF-003` (`P-03`, time-to-first-token ≤ 3 s p95)|DEFERRED (`owner: Research Student, 2026-12-08`)|Does not block. Measurable only on staging from `ai_calls.latency_ms` at p95 (`PERFORMANCE-PLAN.md` §1, §2); `U-708` asserts only that the first frame precedes the provider stream's completion and is labelled structural, never a timing proof (decision 16)|
|The four refusal strings also live inside the `ai_prompts` templates|PARTIAL — the drift check is M04's|Does not block. The module-side strings are pinned verbatim by `U-709`; the template copy is versioned and the drift check runs when M04 lands (`R-711`)|
|The `/api/v1/tutor/stream` route adapter, the panel components `CMP-53..CMP-57`, the `RD-AI-03` page and `E-701`..`E-703`|DEFERRED (`owner: M00 scaffold, 2026-12-08`)|Does not block (`TEST-PLAN.md` §4). The pipeline, the transport guards and the panel's data plane are implemented and tested at module level|
|`I-701`..`I-716`|`NOT RUN` at plan time (`owner: Research Student, 2026-12-08`)|Does block. They are the only evidence for persistence, the guardrail order, the frame contract and scope isolation, and they must run before `G8` is signed; the future command is `npx vitest run tests/integration/tutor`|

No other blocker is opened by M07. `docs/00-governance/BLOCKERS.md` states the same three project
blockers; M07 adds no new id and does not change their state.

---

Status: APPROVED (pending human decision on this proposal)
Owner: Research Student
Last Updated: 2026-12-08
