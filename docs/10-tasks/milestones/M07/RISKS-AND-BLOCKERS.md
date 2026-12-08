# M07 — Risks and Blockers

Milestone: M07 — AI Tutor
Purpose: the milestone risks with their mitigations, the project blockers that touch M07, and the
escalation path. Risk ids are `R-701`..`R-712` and are unique to this milestone; no id outside that
band exists.
Related: `IMPLEMENTATION-PLAN.md` §5, §9, §10, `CHAPTER-MAP.md` §3, `TEST-PLAN.md` §3, §4,
`ACCEPTANCE-CRITERIA.md` §3, `docs/00-governance/BLOCKERS.md`, `docs/10-tasks/PROGRESS.md` §4,
`docs/06-ai/AI-TUTOR-SPEC.md` §3, §4, §6, `docs/06-ai/AI-SAFETY-GUARDRAILS.md` §1, §3, §6,
`docs/06-ai/AI-ARCHITECTURE.md` §4, §7, `docs/06-ai/PROMPT-ENGINEERING.md` §6,
`docs/02-architecture/MODULE-MAP.md` §2, §4, `docs/04-api/AUTH-RBAC.md` §8, §10,
`docs/03-data/INDEXING-STRATEGY.md` §6, `docs/11-quality/AI-QUALITY-TEST.md` §5, §6,
`docs/11-quality/PERFORMANCE-PLAN.md` §1, §2, `docs/05-ux/SITEMAP.md` §5.

## 1. Milestone Risks

|ID|Risk|Likelihood|Impact|Mitigation|
|:---|:---|:---|:---|:---|
|R-701|`modules/assessment` (M05), `modules/ai-core` (M04), `modules/learning` (M02) and the analytics module (M08) do not exist at plan time (verified: `modules/` holds only `simulation/`), so the seams have no implementation|High (verified: no `app/`, no `package.json`, no Drizzle client)|Medium — the milestone would stall if the module imported them directly|the four ports of decision 6 are declared in `ports.ts` with fake and throwing implementations and the integration fixture creates the parent rows; if the modules exist at execution time each port becomes a thin adapter over their exported functions and every signature delta is recorded in the milestone test report and `IMPLEMENTATION-LOG.md`|
|R-702|Upstream stale literals get copied: `MILESTONE-ROADMAP.md` §10 says "Gate at exit: G4" and "T07-001..T07-010", and `PROGRESS.md` §1 carries the `G9` blocker literal for M07|Medium (all three literals verified present)|Low for the round trip, high for an implementer who reads only the roadmap|`G8` is stated in `IMPLEMENTATION-PLAN.md` §1/§10, `CHAPTER-MAP.md` §4, `TEST-PLAN.md` §1, `ACCEPTANCE-CRITERIA.md` §2, `§3` and `RISKS-AND-BLOCKERS.md` §3, and the register `TASKS.md` §M07 (six tasks) is authoritative over the roadmap's count; every stale literal is quoted as stale at least once and none is adopted|
|R-703|A later milestone or the M00 scaffold creates `chat_sessions`/`chat_messages` too, producing two disagreeing migrations|Medium|High — a conflicting migration on a shared branch blocks every later chapter|M07 owns the `chat_role` enum and the two tables (decision 4) and touches no other table; a parent schema at execution time means a **diff-only** follow-up migration; `I-701` applies the migration twice and asserts that no foreign table is altered|
|R-704|M05's exported `getAttemptState(actor, { assessmentId })` cannot answer "is any attempt open", so the guardrail would need a re-implementation and the tutor and the attempt page could disagree|High (the signature is verified in `MODULE-MAP.md` §3)|Medium — two disagreeing state sources would break `FR-AI-009`|M07 requires the student-scoped `getOpenAttempt(actor)` and `getGuardedOptionLabels(actor, { attemptId })` as M05 contracts (decision 8), declares them in `ports.ts`, and records the addition in `MODULE-MAP.md` §3; one state source keeps the tutor and the attempt page in agreement|
|R-705|`student_progress` belongs to M08 and its threshold is not M06's attempt-scoped mastery, so a local derivation would drift|High (`student_progress` is M08's table)|Medium — a second mastery definition would contradict the displayed judgement|decision 15: weak topics arrive as `{ tag, masteryPercent }[]` from `ProgressPort`, M07 derives nothing, and the `Kelemahan: …` line is omitted when the list is empty; the leg is `PARTIAL` with owner M08 until the threshold lands|
|R-706|`NFR-PERF-003` (≤ 3 s p95 time-to-first-token) cannot be measured without staging, so a plan could claim it|High (no staging deploy exists at plan time)|Low for the gate, high for an unbacked claim|recorded `DEFERRED` with the method (`ai_calls.latency_ms` p95, `PERFORMANCE-PLAN.md` §1/§2) and owner in `TEST-PLAN.md` §4 and `ACCEPTANCE-CRITERIA.md` §3; the only automatic assertion is structural (`U-708`: the first frame precedes the provider stream's completion) and is labelled as such|
|R-707|`AI-SAFETY-GUARDRAILS.md` §1 draws quota before the attempt guardrail while `AI-TUTOR-SPEC.md` §4 and `AI-ARCHITECTURE.md` §4 draw the attempt guardrail first — an implementer could re-order the pipeline and assemble before the guardrail|Medium (the divergence is verified)|High — an open assessment could reach a context block or a count|decision 7 fixes one numbered sequence and states the divergence; `U-703`, `I-705` and `I-706` fail if the prompt key is chosen after retrieval or assembly, and no M07 document quotes the other order|
|R-708|A guarded answer names an option of the live assessment, or item text leaks into a block or a frame|Medium|High — `FR-AI-009`, `SEC-AI-01` and `SEC-AI-09` are `MUST` requirements|`getGuardedOptionLabels` returns labels only (never item text), the guarded answer is checked against that set before persistence (`U-707`), and the disclosure probe of `I-714` searches every assembled block and every stored row|
|R-702|Upstream stale literals get copied: `MILESTONE-ROADMAP.md` §10 says "Gate at exit: G4" and "T07-001..T07-010", and `PROGRESS.md` §1 carries the `G9` blocker literal for M07|Medium (all three literals verified present)|Low for the round trip, high for an implementer who reads only the roadmap|`G8` is stated in `IMPLEMENTATION-PLAN.md` §1/§10, `CHAPTER-MAP.md` §4, `TEST-PLAN.md` §1, `ACCEPTANCE-CRITERIA.md` §2 and §3, and `RISKS-AND-BLOCKERS.md` §3, and the register `TASKS.md` §M07 (six tasks) is authoritative over the roadmap's count; every stale literal is quoted as stale at least once and none is adopted|
|R-710|The stream loses text on interruption or duplicates a turn on retry|Medium|Medium — a lost or duplicated turn breaks the conversation model and `SM-03`|decision 10 fixes what is persisted for each of the four endings; decision 13 makes a retry idempotent through `chat_messages_client_key`; `I-709`, `I-711`, `I-712` and `I-713` assert all of it|
|R-711|The four refusal strings exist in `policy.ts` and again inside the `ai_prompts` templates, so a phrasing change could desynchronise them|Medium (both copies are required by the frozen documents)|Medium — a student could see two different refusals for one rule|`U-709` pins the module-side strings verbatim and asserts they are the only Indonesian module-side refusals; the template copy is versioned (`PROMPT-ENGINEERING.md` §6) and the drift check runs as a recorded follow-up when M04 lands (decision 16)|
|R-712|The panel, the route adapter and the e2e journeys are deferred, so the milestone could be reported as complete with no visible surface|High (verified: no `app/`, no `components/`)|Medium — a milestone reported done without its user-visible surface|the deferral is an explicit `TEST-PLAN.md` §4 row with owner and date, the panel's data plane is implemented and tested here (`U-712`, `I-715`), `ACCEPTANCE-CRITERIA.md` §3 states that the deferrals do not block `G8` and are not claimed as done, and `TASK-BREAKDOWN.md` §4 keeps `T07-004` OPEN until its module-level evidence is green|

## 2. Project Blockers

|Blocker|Affects M07?|Detail|
|:---|:---|:---|
|`BLK-003` no live LLM provider credential/target|Yes — the live-provider leg only|The stub `AiCorePort` plus the frozen frame contract is the acceptance floor; the live leg is recorded `BLOCKED` and does not block `G8` (`ACCEPTANCE-CRITERIA.md` §3)|
|`BLK-002` no ingestion/RAG pipeline|Yes for retrieval-quality claims only|`SEC-AI-08` is satisfied by the port contract and the recorded `chunk_ids`; the retrieval-empty path is M07's page-only refusal branch (`I-716`) and a real retrieval leg is exercised only once M04's pipeline exists|
|`BLK-001` Neon database provisioning|No|A disposable Neon branch is the integration target and no seeded production data is needed; the branch is dropped after the run (`TEST-PLAN.md` §2)|

No new blocker id is introduced by M07. `docs/00-governance/BLOCKERS.md` remains the single
register.

## 3. Escalation

1. A blocker that stops a chapter is recorded per `AGENTS.md` §8 with the affected task id, the
   impact and the options — in that order — and the chapter stops there (`CHAPTER-MAP.md` §3).
2. `R-701` and `R-704` resolve by executing the documented option; `R-703` resolves by the diff-only
   migration rule. Neither needs a human decision before work continues.
3. `R-707` is resolved by the single numbered sequence of decision 7: the guardrail runs before
   quota, retrieval and assembly, and a re-ordering is a defect, not a design choice.
4. Any change that would alter a frozen contract (`OP-AI-04`, the frame vocabulary of decision 9,
   `RD-AI-03`, the schema rows of `DATA-DICTIONARY.md` §7, the two indexes of
   `INDEXING-STRATEGY.md` §6) is escalated before the code is written: this set fixes what must not
   move, and `AC-11`/`AC-12` verify that the delta is limited to the approved rows.
5. The milestone closes at `G8` (`MILESTONE-ROADMAP.md` §1); the `G4` literal in §10 and the `G9`
   literal in `PROGRESS.md` §1 are stale and are never used to gate M07.
6. `G8` is raised by the human owner only, after the §1 criteria and the Definition of Done hold;
   until then `PROGRESS.md` §1 `M07` stays `NOT STARTED`/`IN PROGRESS` and no chapter is reported
   complete.

---

Status: APPROVED (pending human decision on this proposal)
Owner: Research Student
Last Updated: 2026-12-08
