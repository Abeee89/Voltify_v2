# M07 — AI Tutor Implementation Plan

Milestone: M07 — AI Tutor (G8 at exit)
Stage: 9 — Implementation Planning (prompt `9_plan_implementation.md`)
Scope: the streaming, collapsible tutor grounded in the page the student is reading — context
assembly over the active module, the current simulation snapshot and the student's weak topics,
the assessment guardrail that switches the prompt key while an attempt is open, the streaming
route contract of `OP-AI-04`, and the conversation persistence that lets a student resume
(`MILESTONE-ROADMAP.md` §10). Builds `modules/ai-tutor` (`askTutor`, `getConversation`,
`appendMessage`; `MODULE-MAP.md` §3), the ai-tutor-owned schema and migration for `chat_role`,
`chat_sessions` and `chat_messages`, and the panel contract of §5 step 8.
Related: `MILESTONE-ROADMAP.md` §1, §10, `TASKS.md` §M07 (T07-001..T07-006), `PRD.md` §3
(`FR-AI-007`, `FR-AI-008`, `FR-AI-009`, `FR-AI-011`, `FR-AI-013`, `FR-AI-014`), `PRD.md` §4
(`FR-SIM-007`), `AI-TUTOR-SPEC.md` §1, §2, §3, §4, §5, §6, §7, `AI-SAFETY-GUARDRAILS.md` §1,
§2, §3, §5, §6, §7, §8, `AI-ARCHITECTURE.md` §4, §6, §7, §8, §9, `PROMPT-ENGINEERING.md` §3,
§5, §6, §7, `RAG-ARCHITECTURE.md` §7, `AI-COST-AND-RATE-LIMIT.md` §1, §2, §5, `SDD.md` §8.3,
§8.5, `MODULE-MAP.md` §1, §2, §3, §4, `DATA-DICTIONARY.md` §7, `DATABASE-CONSTRAINTS.md` §2,
§3, §4, §5, §8, `INDEXING-STRATEGY.md` §6, `API-SPEC.md` §8, §11, §12, `API-ENDPOINT-MAP.md`
§1, §2, §6, `API-ERROR-HANDLING.md` §9, `AUTH-RBAC.md` §4, §5, §8, §9, §10, `DATA-FLOW.md` §7,
`USER-FLOW.md` UF-07, `WIREFRAME-SPEC.md` §8, `SITEMAP.md` §1, §3, `COMPONENT-INVENTORY.md`
CMP-04, CMP-13, CMP-53..CMP-57, `SIMULATION-ARCHITECTURE.md` §4, §8, `TEST-PLAN.md` §2,
`TEST-STRATEGY.md` §3, §4, §5, §6, `AI-QUALITY-TEST.md` §2, §3, §5, §6, `PERFORMANCE-PLAN.md`
§1, §2, `SECURITY-CHECKLIST.md` §6, §8, §10, `BLOCKERS.md`, `GOVERNANCE.md` §4, §10.

**Decision for implementer:** sixteen decisions. Every number, name and ordering below is fixed;
a fresh session builds M07 from this list without inventing a value.

1. **Exit gate `G8` (D1).** `MILESTONE-ROADMAP.md` §1 gives M07 the exit gate `G8`; §10's "Gate at
   exit: G4" is the same stale copy-paste class already resolved for M02, M04, M05 and M06 (`G4`
   is M03's consumed gate). `PROGRESS.md` §1 carries the literal `G9` in M07's next-action column;
   `G9` is M08's exit gate and cannot gate M07. Both literals are quoted as stale and neither is
   adopted. This plan set's approval is the `G10` artifact named by `GOVERNANCE.md` §4 for
   `docs/10-tasks/milestones/M07/`.
2. **Six tasks, `T07-001..T07-006` (D2).** `TASKS.md` §M07 is the working register; roadmap §10's
   "T07-001..T07-010" is a stale count. T07-001 tutor service + context assembly (FR-AI-007, 008);
   T07-002 streaming route handler with CSRF/origin checks (FR-AI-007, `AUTH-RBAC.md` §8);
   T07-003 guardrail `tutor-guarded@1` + refusal logging (FR-AI-009); T07-004 floating panel UI,
   collapsible and incrementally rendered (FR-AI-007); T07-005 snapshot handoff from a simulation
   (FR-SIM-007, FR-AI-008); T07-006 session persistence (`chat_sessions`, `chat_messages`)
   (FR-AI-007). No task id is created outside that band; all six rows stay `OPEN` until the
   milestone Definition of Done holds.
3. **Four chapters, no new chapter (D3).** `C07-01` Tutor service, context assembly and
   conversation persistence ← T07-001, T07-005, T07-006; `C07-02` Streaming contract and transport
   guards ← T07-002; `C07-03` Assessment guardrail and refusal logging ← T07-003; `C07-04` Panel
   contract and deferred UI ← T07-004. The four chapters are roadmap §10's chapters; none is added,
   merged or renumbered.
4. **M07 owns the chat schema (D4).** M07 owns the `chat_role` enum and the two chat tables
   (`DATA-DICTIONARY.md` §7), their uniques, checks, foreign keys and indexes, and one generated
   migration `<NNNN>_ai-tutor.sql`. `users`, `learning_modules` and `assessment_attempts` are
   declared as foreign-key targets only, never imported; integration fixtures create the parent
   rows. If `platform/db` or the M04/M05/M06 migrations exist at execution time, the same contract
   is used and a **diff-only** follow-up migration is generated and recorded (`R-703`) — never a
   table-owning file edited.
5. **Additive columns and constraints (D5).** The two tables are created here, so nothing is
   altered in place: `chat_messages.client_message_id text` (nullable) and
   `chat_messages.guarded_attempt_id uuid` (nullable FK → `assessment_attempts.id` on delete set
   null); unique `chat_sessions_student_key (student_id)`; unique `chat_messages_client_key
   (session_id, client_message_id)` where `client_message_id` is not null; check
   `prompt_key is null or prompt_key <> 'tutor-guarded' or guarded_attempt_id is not null`.
   Rationale: `FR-AI-009` needs the attempted identifier on the refusal record, `ai_calls` has **no**
   attempt column (`DATA-DICTIONARY.md` §7), no tutor action is listed on `SEC-AUDIT-01`
   (`SECURITY-CHECKLIST.md` §10) and `SEC-AUDIT-04` forbids chat text in application logs — so the
   evidence lives on the stored assistant row. **No new audit action, no new table, `SEC-AUDIT-01`
   untouched.**
6. **Four ports, injected never imported (D6).** `modules/ai-tutor/ports.ts` declares exactly four
   seams with the members of §5 step 2 — `AssessmentPort`, `AiCorePort`, `LearningPort`,
   `ProgressPort`. Every service function is `(actor, input, deps)` where `deps` is the port bundle;
   tests inject fakes, including a throwing implementation per port. One direct leaf import is
   allowed: `modules/simulation/index.ts` (M03, built). The `ai-tutor → simulation` edge is added to
   `MODULE-MAP.md` §1/§2 as part of the §9 delta, and `MODULE-MAP.md` §2's line "`simulation` has no
   edges" is amended to name `ai-tutor` as a second importer; `simulation` keeps no outgoing edge.
7. **Guard order fixed (D7).** One numbered pipeline, never re-ordered: actor role → transport
   (`application/json` content type, same-origin `Origin`, session present) → body validation →
   replay check → session resolution → page scope → **attempt guardrail** → **quota** → retrieval →
   assembly → provider → output validation and frames → persistence. The feature-spec order
   (guardrail before quota) is adopted on purpose: the prompt key must exist before anything is
   assembled or counted, and an open assessment must never reach a count or a context block.
   `AI-SAFETY-GUARDRAILS.md` §1's figure draws quota before the attempt guardrail; the divergence is
   recorded as `R-707` and no M07 document quotes the other order.
8. **Guardrail contract (D8).** The state source is `AssessmentPort.getOpenAttempt(actor)`,
   student-scoped, returning the open attempt or `null`. M05's exported
   `getAttemptState(actor, { assessmentId })` cannot answer \"is any attempt open\", so M07 requires
   `getOpenAttempt` plus `getGuardedOptionLabels(actor, { attemptId })` as M05 contracts and records
   the addition in `MODULE-MAP.md` §3 (`R-704`). Open → `tutor-guarded@1`; otherwise
   `tutor-socratic@1`; an attempt that was just submitted is not open. In guarded mode the answer is
   checked against **option labels only** — never item text, never a key — which keeps rule 4 of
   `AI-SAFETY-GUARDRAILS.md` §3 true in every block, every frame and every stored row.
9. **Frame contract frozen (D9).** The module speaks frames that mirror `OP-AI-04` byte for byte on
   the wire: `{ delta: string }` per sentence chunk, one terminal
   `{ done: true, message_id: number, chunk_ids: string[] }`, `{ error: 'RATE_LIMITED',
   retry_after_seconds: number }`, `{ error: 'AI_UNAVAILABLE' }`. Refusals that happen before the
   stream opens use the HTTP codes of `API-ERROR-HANDLING.md` §9: `BAD_REQUEST` 400, `AUTH_REQUIRED`
   401, `FORBIDDEN` 403, `VALIDATION_FAILED` 422. The Next.js route file is a thin adapter and is
   deferred (D14, D16).
10. **Persistence per turn (D10).** Each persisted turn writes one `chat_messages` pair (user plus
    assistant) and exactly one `AiCorePort.recordCall` invocation. The assistant row carries
    `prompt_key`, `prompt_version`, `chunk_ids`, `simulation_snapshot` when the question came with a
    snapshot, `client_message_id`, and `guarded_attempt_id` when the turn was guarded; the user row
    carries `client_message_id` only. `Hentikan` persists the partial text with the chunk ids
    received; a mid-stream validation failure stops the stream, keeps the text received and records
    `invalid_output`; a provider failure before the first delta records `provider_error` and writes
    **no** `chat_messages` row, after the first delta it persists the partial pair; a quota refusal
    records `quota_blocked` and writes no `chat_messages` row. `chat_sessions.last_message_at` is
    updated per persisted turn.
11. **Context assembly (D11).** One fixed block order — instruction → page context → chunks →
    history → question — with the numeric caps of `AI-ARCHITECTURE.md` §6 (page 2 000 tokens,
    snapshot 800, chunks 1 500 as five chunks of ≤ 300, weak topics 150, history 1 200,
    instruction 800, reply allowance 400). Drop order is chunks first, then history; the page
    content and the question are never dropped, and neither is the instruction. \"History\" is the
    last six turns = six user rows plus six assistant rows, oldest first, truncated to 1 200 tokens
    from the oldest end. Weak topics attach as the single line `Kelemahan: tag1, tag2`, capped at
    150 tokens and omitted when the list is empty.
12. **Validation, reject never truncate (D12).** `question` is trimmed, must be 1..1000 characters,
    control characters are stripped, and an empty-after-trim question is `VALIDATION_FAILED`;
    `client_message_id` 16..64 characters; `module_id` a uuid when present; `simulation` is accepted
    by `acceptSnapshot()` — `key` ∈ `Object.keys(BOUNDARIES)`, `params`/`result` rebuilt by a
    structural sanitiser (plain objects and arrays only, ≤ 3 levels deep, finite primitives,
    strings ≤ 200 characters, ≤ 40 keys per object), an optional `engineVersion` must equal the
    exported `engineVersion`, and the canonical size from `snapshotBytes()` must be ≤
    `SNAPSHOT_MAX_BYTES`. Nothing is ever truncated and sent; the snapshot is never recomputed or
    second-guessed (`SIMULATION-ARCHITECTURE.md` §8).
13. **Idempotent replay (D13).** An assistant row already stored for the same `(session_id,
    client_message_id)` is returned as the stored terminal frame with zero deltas and no provider
    call; the partial unique index makes a duplicate row impossible even under concurrency. Only the
    assistant row carries the key.
14. **Panel contract now, UI deferred (D14).** `getTutorPanelState(actor, { moduleId? })` returns
    `{ mode: 'socratic' | 'guarded', turns: [...last six turns...], snapshot: {...} | null,
    suggestions: string[], quota: { remaining, resetAt } | null }`; the suggestions are derived
    deterministically from the page context (at most three, empty conversation only) and are never
    generated. The panel components `CMP-53..CMP-57`, the `/api/v1/tutor/stream` route file and the
    Playwright journeys are deferred to the M00 scaffold. `RD-AI-03` (student layouts, the tutor
    panel) is added as the panel's named read surface, mirroring `RD-NOTIF-01`; the identifier is
    `RD-AI-03` because the M06 plan set already claims `RD-AI-02`, so the two approved sets never
    collide. Recorded finding: `SITEMAP.md` §5 hides the launcher while an attempt is open and
    `USER-FLOW.md` UF-07 step 4 shows the guarded chip; both hold, because the panel opens from
    module pages while the attempt is open elsewhere — no scope change.
15. **Weak topics come from `ProgressPort` only (D15).** M08 owns `student_progress` and its
    threshold; M06 decision 6's attempt-scoped mastery is a different computation and is not reused.
    Until M08 lands the port returns `[]`, so `FR-AI-008`'s weak-topic leg is proven at module level
    with a fake returning rows and reported `PARTIAL` with owner M08.
16. **Recorded, not implemented (D16).** `NFR-PERF-003` (`P-03`, ≤ 3 s p95 time-to-first-token) is
    measurable only on staging from `ai_calls.latency_ms` at p95, so it is recorded `DEFERRED` with
    its method and owner, plus a structural assertion in `U-708` that the first frame is emitted
    before the provider stream completes — labelled as structural, never as a timing proof. The four
    refusal strings of `AI-SAFETY-GUARDRAILS.md` §6 are exported once from `policy.ts` while the
    prompt templates carry their own copy, so the drift check runs when M04 lands (`R-711`). No new
    environment variable is added (the caps are fixed by `API-SPEC.md` §8 and §12) and no audit
    action is added (D5).

## 1. Objective and Gate

Deliver M07: the `ai-tutor` module — a streaming tutor that answers from the page the student is
reading plus the module, simulation and progress context of decision 11, under the one ordered
pipeline of decision 7, with the assessment guardrail of decision 8 in front of every provider
call, the frozen frame vocabulary of decision 9, the per-turn persistence of decision 10 and the
idempotent replay of decision 13. Every leg of `FR-AI-007`, `FR-AI-008`, `FR-AI-009` and
`FR-SIM-007` has a passing test named in §7; `AUTH-RBAC.md` §10 `A-09` and `SECURITY-CHECKLIST.md`
§6 `SEC-CSRF-02` refuse before any provider call and add no `ai_calls` row; `SEC-AI-01`,
`SEC-AI-03`, `SEC-AI-06`, `SEC-AI-08` and `SEC-AI-09` each have their test; `NFR-PERF-003` is a
staging measurement recorded `DEFERRED` with its method and owner (decision 16).

**Exit gate: `G8`** (decision 1; `MILESTONE-ROADMAP.md` §1). **Entry gate: `G10`** — this plan set
must be approved before the first chapter starts (`GOVERNANCE.md` §4). The §10 literal "Gate at
exit: G4" and the `G9` literal in `PROGRESS.md` §1 are stale and are not adopted.

## 2. Scope

| In scope | Out of scope |
|:---|:---|
|`modules/ai-tutor/{ports,policy,snapshot,context,frames,service,index}.ts` and the module-boundary types|every provider adapter, prompt template content, retrieval implementation and quota ledger (`ai-core`, M04; `BLK-003`)|
|The `chat_role` enum, `chat_sessions`, `chat_messages`, their uniques/check/foreign keys/indexes and one generated migration (decisions 4, 5)|`users`, `learning_modules`, `assessment_attempts` — declared as foreign-key targets only (M01/M02/M05 own them)|
|`askTutor`, `getConversation`, `appendMessage`, `getTutorPanelState`|the `ai_calls` writer and its outcome decision (`ai-core`, M04); M07 passes the outcome and the timings|
|The frame vocabulary of decision 9 and the ordered pipeline of decision 7|the `app/api/v1/tutor/stream/route.ts` adapter, `components/tutor/*` (`CMP-53..CMP-57`) and the Playwright journeys — deferred to the M00 scaffold (decision 14)|
|`acceptSnapshot` over the leaf `modules/simulation` import (decision 12)|the `student_progress` aggregate and its threshold (M08, decision 15)|
|RBAC/ownership enforcement inside every module function (`AUTH-RBAC.md` §4, §5, §8, §9)|`requireRole`, the session and the identity actor (M01); M07 receives the actor|
|The four ports of decision 6 with fake and throwing implementations in `tests/`|the erasure procedure that deletes chat rows on request (M01/M13; M07 contributes the cascade foreign key and a deletion test)|
|Unit and integration suites (`U-701..`, `I-701..`) and one `docs/09-specifications/` instance plus the contract delta of §9|a second mastery threshold (decision 15) and the `RD-AI-03` page itself (chrome, deferred with the panel)|

## 3. Chapters

| Chapter | Name | Tasks | Exit |
|:---|:---|:---|:---|
|C07-01|Tutor service, context assembly and conversation persistence|T07-001, T07-005, T07-006|the two tables with every constraint applied twice idempotently; the fixed-order assembly with its caps and drop order; the snapshot acceptance; session resolution, replay and resume; `I-701`, `I-702`, `I-703`, `I-704`, `I-709`, `I-710`, `I-714`, `I-715`, `U-701`, `U-704`, `U-705`, `U-706`, `U-710`, `U-711` green|
|C07-02|Streaming contract and transport guards|T07-002|the decision-7 sequence implemented, the decision-9 frames emitted, refusals before the provider with no `ai_calls` row, quota refusal with `retry_after_seconds`, partial/validation/provider failure legs persisted as decision 10 fixes them; `U-702`, `U-708`, `I-705`, `I-706`, `I-707`, `I-708`, `I-711`, `I-712`, `I-713`, `I-716` green|
|C07-03|Assessment guardrail and refusal logging|T07-003|prompt-key selection from one state source, `guarded_attempt_id` on every guarded turn, no option label in a guarded answer, no item text in any block, the six refusal cases of `AI-TUTOR-SPEC.md` §6; `U-703`, `U-707`, `U-709`, `I-705`, `I-706`, `I-716` green|
|C07-04|Panel contract and deferred UI|T07-004|`getTutorPanelState` with mode/turns/snapshot/suggestions/quota, deterministic suggestions, the panel specification instance written, the deferred surfaces recorded; `U-712` green and `E-701..E-703` recorded `DEFERRED`|

The chapter↔task mapping is one statement, identical in `CHAPTER-MAP.md` §1, `TASK-BREAKDOWN.md`
§1 and this section:

`C07-01` Tutor service, context assembly and conversation persistence ← T07-001, T07-005, T07-006 |
`C07-02` Streaming contract and transport guards ← T07-002 | `C07-03` Assessment guardrail and
refusal logging ← T07-003 | `C07-04` Panel contract and deferred UI ← T07-004.

Boundaries, entry conditions and files: `CHAPTER-MAP.md`. The four chapters are roadmap §10's
chapters; none is added, merged or renumbered.

## 4. Tasks and Order

| Step | Chapter / task | Deliverable | Exit evidence |
|:---|:---|:---|:---|
|1|C07-01 / T07-006 (schema half)|`platform/db/schema/ai-tutor.ts` (`chat_role` + two tables + constraints + indexes, §5 step 1) and the generated migration|`I-701`, `I-702`|
|2|C07-01 / T07-001 (ports half)|`modules/ai-tutor/{ports,policy}.ts` — the four seams of decision 6 with their payloads, the prompt-key policy and the refusal strings of decision 8|`U-703`, `U-709`|
|3|C07-03 / T07-003 (guardrail half)|the guardrail checks of decision 8 wired into the service pipeline|`U-707`, `I-705`, `I-706`|
|4|C07-01 / T07-005|`modules/ai-tutor/snapshot.ts` — `acceptSnapshot` of decision 12 over the leaf `modules/simulation` import|`U-706`|
|5|C07-01 / T07-001 (assembly half)|`modules/ai-tutor/context.ts` — the fixed block order, the caps and the drop order of decision 11|`U-701`, `U-704`, `U-705`, `I-704`|
|6|C07-01 / T07-006 (session half)|session resolution, replay and resume of decision 13 inside `service.ts`|`U-710`, `U-711`, `I-709`, `I-710`|
|7|C07-02 / T07-002|`modules/ai-tutor/frames.ts` and the decision-7 pipeline with the decision-9 frames and the decision-10 outcome mapping|`U-702`, `U-708`, `I-707`, `I-708`, `I-711`, `I-712`, `I-713`, `I-716`|
|8|C07-04 / T07-004|`getTutorPanelState` of decision 14 and `index.ts`'s exported contract|`U-712`, `I-714`, `I-715`|
|9|docs half (spans all)|the `docs/09-specifications/` panel instance and every contract-doc update of §9|file audit|
|10|closure preparation|the full §7 suite run, `docs/13-reports/M07-TEST-REPORT.md`, the `TASKS.md`/`PROGRESS.md`/`IMPLEMENTATION-LOG.md` rows and `G8`|`AC-11`, `AC-12`|

Step 1 is the only prerequisite for the rest; steps 2, 3 and 4 may then run in any session order,
and step 5 may run in parallel with step 4. No session implements two chapters
(`9_plan_implementation.md` token efficiency). The chapter→task→requirement→test→criterion
mapping is fixed and identical to `TASK-BREAKDOWN.md` §3 and `TEST-PLAN.md` §5:

| Task | Chapter | Requirement | Tests | Criterion |
|:---|:---|:---|:---|:---|
|T07-001|C07-01|FR-AI-007, FR-AI-008|U-701, U-704, U-705, I-703, I-704, I-714|AC-02, AC-08, AC-09|
|T07-002|C07-02|FR-AI-007, AUTH-RBAC §8|U-702, U-708, I-705, I-706, I-707, I-708, I-711, I-712, I-713, I-716|AC-01, AC-04, AC-05, AC-10|
|T07-003|C07-03|FR-AI-009|U-703, U-707, U-709, I-705, I-706, I-716|AC-03, AC-08, AC-09|
|T07-004|C07-04|FR-AI-007, NFR-PERF-003|U-712, E-701, E-702, E-703|AC-02, AC-03|
|T07-005|C07-01|FR-SIM-007, FR-AI-008|U-706, I-715|AC-02, AC-09|
|T07-006|C07-01|FR-AI-007|U-710, U-711, I-701, I-702, I-709, I-710|AC-01, AC-06, AC-07|

Every one of the twelve `U-` ids and the sixteen `I-` ids appears in exactly one row; the three
`E-` ids are the deferred rows of `T07-004` and never gate `G8`.

## 5. Implementation Order

1. **Schema, enum and migration (step 1; C07-01 / T07-006 schema half).**
   `platform/db/schema/ai-tutor.ts` declares the enum `chat_role` (`user`, `assistant`; append-only,
   `DATABASE-CONSTRAINTS.md` §2) and the two tables of `DATA-DICTIONARY.md` §7 as amended by
   decision 5:

   - `chat_sessions`: `id uuid primary key default gen_random_uuid()`; `student_id uuid not null`
     FK → `users.id` on delete **cascade**; `module_id uuid null` FK → `learning_modules.id` on
     delete **set null**; `started_at timestamptz not null default now()`; `last_message_at
     timestamptz not null default now()`; unique `chat_sessions_student_key (student_id)` — one row
     per student, `AI-TUTOR-SPEC.md` §5; index `chat_sessions_student_idx (student_id,
     last_message_at desc)`.
   - `chat_messages`: `id bigserial primary key`; `session_id uuid not null` FK → `chat_sessions.id`
     on delete **cascade**; `role chat_role not null`; `content text not null`; `chunk_ids uuid[]
     not null default '{}'`; `simulation_snapshot jsonb null`; `prompt_key text null`;
     `prompt_version integer null`; `client_message_id text null`; `guarded_attempt_id uuid null`
     FK → `assessment_attempts.id` on delete **set null**; `created_at timestamptz not null default
     now()`.
   - Checks: `prompt_version is null or prompt_version >= 1`; `prompt_key is null or prompt_key <>
     'tutor-guarded' or guarded_attempt_id is not null`; `client_message_id is null or
     length(client_message_id) between 16 and 64`.
   - Uniques and index: unique `chat_messages_client_key (session_id, client_message_id) where
     client_message_id is not null`; index `chat_messages_session_idx (session_id, id)`.

   The two indexes are exactly the two already listed in `INDEXING-STRATEGY.md` §6 — M07 adds no
   index beyond them. The parent tables are foreign-key targets only: M07 files never run SQL
   against a foreign table and import another module only through its `index.ts`
   (`MODULE-MAP.md` §4.1, §4.2). Then generate the migration and apply it **twice** to a disposable
   Neon branch (`DATABASE-MIGRATION.md`): the second run is a no-op. A new service-layer invariant
   `S-11` is added to `DATABASE-CONSTRAINTS.md` §8 by the step-9 delta: "A guarded turn stores the
   attempt it was guarded against", with the test obligation "insert a `tutor-guarded` row with a
   null `guarded_attempt_id`; expect rejection" — the check above and the invariant prove the same
   rule twice (`I-702`).
2. **Ports and policy (step 2; C07-01 / T07-001 ports half).** `modules/ai-tutor/ports.ts` declares
   exactly these four seams:

   |Port|Members|
   |:---|:---|
   |`AssessmentPort`|`getOpenAttempt(actor)` → `{ attemptId, assessmentId, classId }` or `null`; `getGuardedOptionLabels(actor, { attemptId })` → `string[]` (option labels only, never item text)|
   |`AiCorePort`|`checkQuota(actor, { studentId, classId, feature: 'tutor' })` → `{ allowed: false, retryAfterSeconds } \| { allowed: true }`; `retrieveChunks(actor, { moduleId, topicTags, query })` → `{ id, headingPath, text }[]` (≤ 5); `streamTutorReply(actor, { promptKey, promptVersion, context })` → sentence deltas then `{ provider, model, inputTokens, outputTokens }`; `recordCall(actor, { feature: 'tutor', promptKey, promptVersion, provider, model, inputTokens, outputTokens, latencyMs, outcome, errorCode? })`|
   |`LearningPort`|`getPageContext(actor, { moduleId })` → `{ ok: true, classId, moduleId, title, objectives, sections: [{ headingPath, text }], simulationLinked }` or `{ ok: false, code: 'FORBIDDEN' \| 'NOT_FOUND' }`|
   |`ProgressPort`|`getWeakTopics(actor, { studentId, classId })` → `{ tag, masteryPercent }[]`|

   `modules/ai-tutor/policy.ts` holds the pure decisions: prompt-key selection from the guardrail
   state of decision 8, the caps of decision 11, the drop order, the four refusal strings of
   `AI-SAFETY-GUARDRAILS.md` §6 exported once, the deterministic suggestion derivation of decision
   14 and the `client_message_id`/question validation predicates of decision 12. If
   `modules/assessment` (M05), `modules/ai-core` (M04), `modules/learning` (M02) or the analytics
   module (M08) exist at execution time, each port is implemented as an adapter over their exported
   functions and every signature delta is recorded in the milestone test report (`R-701`).
3. **Guardrail policy (step 3; C07-03 / T07-003 guardrail half).** The guardrail runs at its fixed
   position in the decision-7 sequence — before quota, before retrieval, before assembly. With an
   open attempt the prompt key is `tutor-guarded` at version 1 and the assembled context excludes
   every string returned by `getGuardedOptionLabels`; the answer text produced under that key is
   scanned against the same label set before it is persisted, and a hit stops the stream. The
   refusal is logged on the stored assistant row through `prompt_key`, `prompt_version` and
   `guarded_attempt_id` (decision 5) — never through application logs (`SEC-AUDIT-04`). No item
   text enters any block, any frame or any stored row (`AI-SAFETY-GUARDRAILS.md` §3 rule 4,
   `SEC-AI-09`).
4. **Snapshot acceptance (step 4; C07-01 / T07-005).** `modules/ai-tutor/snapshot.ts` exports
   `acceptSnapshot(raw)`, which returns the accepted `SimulationSnapshot` or a machine reason, and
   is the only path by which a client payload becomes a snapshot. It imports the leaf module
   `modules/simulation/index.ts` directly for `BOUNDARIES`, `SNAPSHOT_MAX_BYTES`, `snapshotBytes`
   and `engineVersion` (decision 6), validates exactly as decision 12 states, and never recomputes
   or second-guesses the engine (`SIMULATION-ARCHITECTURE.md` §8). A snapshot is accepted only when
   its `key` is linked to a module the student is enrolled in; that link is read through
   `LearningPort.getPageContext`'s `simulationLinked`, never by reading a foreign table.
5. **Context assembly (step 5; C07-01 / T07-001 assembly half).** `modules/ai-tutor/context.ts`
   builds the five blocks in the fixed order instruction → page context → chunks → history →
   question, each capped as decision 11 states; the weak-topic line is appended inside the page
   context block as `Kelemahan: tag1, tag2` and is omitted when the list is empty. Chunks are
   inserted as delimited data below the instruction, and a chunk that contains a delimiter token is
   escaped (`PROMPT-ENGINEERING.md` §7, `AI-SAFETY-GUARDRAILS.md` §2). When the sum exceeds the
   budget, chunks are dropped first and then history; the question, the instruction and the current
   page content are never dropped.
6. **Session resolution, replay and resume (step 6; C07-01 / T07-006 session half).**
   `askTutor` resolves the student's single `chat_sessions` row, creating it on first use with the
   active `module_id`; a second module does not create a second row. Before any port call it reads
   the assistant row for the incoming `(session_id, client_message_id)`; a hit returns the stored
   terminal frame with zero deltas, writes nothing and calls no provider (decision 13). `Hentikan`
   and every failure ending of decision 10 are handled by the same persistence helper, so exactly
   one pair and one call record exist per persisted turn and `last_message_at` advances once.
   `getConversation(actor, { moduleId? })` returns the last six turns verbatim, oldest first, and
   `appendMessage` is the only writer of a partial turn.
7. **Frames and the pipeline (step 7; C07-02 / T07-002).** `modules/ai-tutor/frames.ts` holds the
   four frame shapes of decision 9 and the mapping from an `AiCorePort` outcome to a terminal frame;
   the route-facing refusal codes are the `API-ERROR-HANDLING.md` §9 codes, computed before the
   stream opens. `service.ts` runs the decision-7 sequence once and in order, emits one `{ delta }`
   frame per sentence chunk, exactly one terminal frame, and persists per decision 10:
   `quota_blocked` and a pre-delta `provider_error` write no `chat_messages` row; `invalid_output`
   and a post-delta `provider_error` keep the text received. The transport guards (JSON content
   type, same-origin `Origin`, session) are checks of this step's entry function so that the
   deferred route file is a thin adapter with no logic of its own (`AUTH-RBAC.md` §8).
8. **Panel contract (step 8; C07-04 / T07-004).** `getTutorPanelState(actor, { moduleId? })`
   returns the shape of decision 14; `mode` is computed by the same guardrail call the pipeline
   uses, `turns` is the same last-six read as `getConversation`, `snapshot` is present only for a
   turn that carried one, `suggestions` are derived deterministically from the page context and are
   returned only for an empty conversation, and `quota` is `null` when the quota port returns
   nothing to report. `index.ts` exports `askTutor`, `getConversation`, `appendMessage` — the
   `MODULE-MAP.md` §3 contract — plus `getTutorPanelState` and `acceptSnapshot`.
9. **Documentation half (step 9; spans all chapters).** Write
   `docs/09-specifications/AI-TUTOR-PANEL-SPEC.md` from `FEATURE-SPEC-TEMPLATE.md` (states: empty
   with suggestions, streaming, guarded, quota reached, provider failure, sign-out; the
   `CMP-53..CMP-57` roles; the one-live-region rule of `COMPONENT-INVENTORY.md` §8; the deferred
   surfaces), reusing frozen `FR-`, `OP-`, `RD-` and table ids and defining no new one except
   `RD-AI-03` of decision 14. Then apply the contract updates of §9 in one pass, so that documents
   and code never disagree.
10. **Closure preparation (step 10).** Run the whole §7 suite, write
    `docs/13-reports/M07-TEST-REPORT.md` with one row per test id and the evidence of
    `TEST-PLAN.md` §3, append the `TASKS.md` §M07 status column, the `PROGRESS.md` §1 M07 row and
    §2 `G8` row and one `IMPLEMENTATION-LOG.md` entry, then raise `G8` for the human (`AC-11`,
    `AC-12`). The deferred panel, route and e2e rows stay `DEFERRED` with owner and date
    (`TEST-PLAN.md` §4).

## 6. Files Expected

Module and test files:

| File | Step | Purpose |
|:---|:---|:---|
|`platform/db/schema/ai-tutor.ts` + `platform/db/migrations/<NNNN>_ai-tutor.sql` (+ `meta/`)|1|`chat_role` enum, `chat_sessions`, `chat_messages`, every check/unique/index of §5 step 1|
|`modules/ai-tutor/ports.ts`|2|the four seams of decision 6 and their input/result types|
|`modules/ai-tutor/policy.ts`|2–3|prompt-key selection, the caps and drop order, the four refusal strings, the validation predicates, the deterministic suggestions|
|`modules/ai-tutor/snapshot.ts`|4|`acceptSnapshot` (decision 12) over the leaf `modules/simulation` import|
|`modules/ai-tutor/context.ts`|5|the five blocks in the fixed order with the caps of decision 11|
|`modules/ai-tutor/frames.ts`|7|the four frame shapes of decision 9 and the outcome→frame mapping|
|`modules/ai-tutor/service.ts`|6–8|`askTutor`, `getConversation`, `appendMessage`, `getTutorPanelState` and the pipeline of decision 7|
|`modules/ai-tutor/index.ts`|6–8|the `MODULE-MAP.md` §3 contract plus `getTutorPanelState` and `acceptSnapshot`|
|`tests/unit/tutor/{validation,context,guardrail,frames,session,panel}.test.ts`|2–8|`U-701`..`U-712`|
|`tests/integration/tutor/{schema,turn,guardrail,transport,session}.test.ts` + `fixtures.ts`|1–8|`I-701`..`I-716` on a disposable Neon branch|

Documentation files:

| File | Step | Purpose |
|:---|:---|:---|
|`docs/09-specifications/AI-TUTOR-PANEL-SPEC.md`|9|FEATURE-SPEC instance for the tutor panel|
|`docs/03-data/DATA-DICTIONARY.md`, `docs/03-data/DATABASE-CONSTRAINTS.md`|9|the two new columns, the two uniques, the three checks and invariant `S-11`|
|`docs/04-api/API-SPEC.md`, `docs/04-api/API-ENDPOINT-MAP.md`, `docs/04-api/AUTH-RBAC.md`|9|the replay sentence, `RD-AI-03` and its guards|
|`docs/06-ai/AI-TUTOR-SPEC.md`, `docs/02-architecture/MODULE-MAP.md`|9|the refusal-log and dedupe rows; the `simulation` edge and the new contract functions|
|`docs/05-ux/SITEMAP.md`, `docs/11-quality/TEST-PLAN.md`|9|the tutor panel row; the M07 suite row|
|`docs/10-tasks/{TASKS.md,PROGRESS.md,IMPLEMENTATION-LOG.md}`|10|register rows, milestone and `G8` records, chronological entry|

No `tests/e2e/tutor.spec.ts` and no `app/**` file is created (decision 14); both are
`TEST-PLAN.md` §4 rows.

## 7. Required Tests

Unit (`node --test`, no network, no database, files under `tests/unit/tutor/`):

|ID|Asserts|Requirement|
|:---|:---|:---|
|U-701|body validation: `question` trimmed 1..1000 with control characters stripped and an empty-after-trim `VALIDATION_FAILED`; `client_message_id` 16..64; a malformed `module_id`; nothing is truncated and sent|FR-AI-007, `SEC-AI-03`|
|U-702|transport guards: non-JSON content type, cross-origin `Origin`, missing session each refuse with the code of `SEC-CSRF-02`/`A-09` before any port is touched|`A-09`, `AUTH-RBAC.md` §8|
|U-703|prompt-key selection: open attempt → `tutor-guarded@1`, `null` → `tutor-socratic@1`, a just-submitted attempt → `tutor-socratic@1`|FR-AI-009|
|U-704|assembly: the fixed block order instruction→page→chunks→history→question, every cap of `AI-ARCHITECTURE.md` §6, drop chunks first then history, question and instruction never dropped|FR-AI-007, FR-AI-008|
|U-705|history window: the last six turns (six user + six assistant rows) oldest first, truncation to 1 200 tokens from the oldest end, an empty conversation yields no history block|FR-AI-007|
|U-706|`acceptSnapshot`: a key outside `Object.keys(BOUNDARIES)` rejected, non-plain/non-finite/over-deep payloads rejected, a `> 8 KB` canonical `snapshotBytes` rejected, an `engineVersion` that differs from the exported one rejected, the `toSnapshot()` shape accepted|FR-SIM-007, `SEC-AI-03`|
|U-707|guarded output check: an option label from `getGuardedOptionLabels` in a guarded answer stops the stream; the assembled context and the recorded frames contain no string returned by that member (identity set, so item text can never appear)|FR-AI-009, `SEC-AI-09`|
|U-708|frame mapping: one `{delta}` per sentence chunk, exactly one terminal `{done:true,message_id,chunk_ids}`, `RATE_LIMITED` carries `retry_after_seconds`, `AI_UNAVAILABLE` closes the stream, the first frame is emitted before the provider stream completes|FR-AI-007, `NFR-PERF-003`|
|U-709|the four refusal strings of `AI-SAFETY-GUARDRAILS.md` §6 are exported once, verbatim, and are the only Indonesian module-side refusals|FR-AI-009|
|U-710|replay planner: an existing `(session_id, client_message_id)` assistant row yields the stored terminal frame, zero deltas, no `streamTutorReply` call|FR-AI-007|
|U-711|session resolution: one session per student, `last_message_at` advanced per persisted turn, no second session for a second module|FR-AI-007|
|U-712|panel state: `mode` agrees with the guardrail decision for the same fixture, turns are the last six in order, suggestions ≤ 3 and only for an empty conversation, `snapshot` present only for a snapshot turn|FR-AI-007|

Integration (Vitest + a disposable Neon branch, fixed clock, files under
`tests/integration/tutor/`):

|ID|Asserts|Requirement|
|:---|:---|:---|
|I-701|schema audit: `chat_role` values, `chat_sessions_student_key`, `chat_messages_client_key`, the three checks, `S-11`, the two indexes, the foreign-key delete rules of §5 step 1; the migration applies twice idempotently and alters no foreign table|decisions 4, 5|
|I-702|direct-insert refusals: a `tutor-guarded` row with a null `guarded_attempt_id`, a duplicate `(session_id, client_message_id)`, a second `chat_sessions` row for one student, a 5-character `client_message_id`|decision 5, `S-11`|
|I-703|happy turn: one `chat_messages` pair plus exactly one recorded `recordCall` with `feature: 'tutor'`, the prompt key/version and a non-empty `chunk_ids`; `last_message_at` advanced|FR-AI-007, `SEC-AI-08`|
|I-704|context assembly on a stored row: the snapshot turn carries `simulation_snapshot`, a module turn carries the page context, weak topics appear as `Kelemahan: …` when `ProgressPort` returns rows and the line is absent when it returns `[]`|FR-AI-008, FR-SIM-007|
|I-705|guardrail open: `prompt_key = 'tutor-guarded'`, `guarded_attempt_id` = the open attempt, no option label in the stored answer, a hint present|FR-AI-009, `SEC-AI-01`|
|I-706|guardrail closed: `prompt_key = 'tutor-socratic'`, `guarded_attempt_id` null, an attempt submitted during the session flips the mode on the next turn|FR-AI-009|
|I-707|transport refusals end to end: `BAD_REQUEST`, `FORBIDDEN`, `AUTH_REQUIRED` before any provider call, no `recordCall`, no `chat_messages` row (`A-09`)|`A-09`, `SEC-CSRF-02`|
|I-708|quota refused: `RATE_LIMITED` frame with `retry_after_seconds`, no `streamTutorReply`, one `recordCall` with outcome `quota_blocked`, no `chat_messages` row|FR-AI-013, `SEC-AI-06`|
|I-709|replay: a second request with the same `client_message_id` returns the stored frame, writes nothing, calls nothing|FR-AI-007, decision 13|
|I-710|resume: `getConversation` returns the last six turns verbatim in order, including a partial turn, and never another student's turns|FR-AI-007|
|I-711|interruption (`Hentikan`): the partial assistant text is persisted with the chunk ids received and `prompt_key`/`prompt_version` populated; exactly one pair, one call record|`AI-TUTOR-SPEC.md` §4|
|I-712|mid-stream validation failure: the stream stops, the text received is stored, the call outcome is `invalid_output` (`SM-02` counter)|FR-AI-011, `SM-02`|
|I-713|provider failure: before the first delta no `chat_messages` row and outcome `provider_error`; after the first delta the partial pair is stored; both return the `AI_UNAVAILABLE` frame and no retry is attempted|FR-AI-014, `SEC-AI-07`|
|I-714|scope isolation: a foreign or unpublished `module_id` yields `FORBIDDEN`, a foreign student's conversation is not readable, no foreign row reaches any assembled prompt (disclosure probe), no provider call|`SEC-DATA-02`, `A-03`, FR-AI-008|
|I-715|snapshot handoff: an unlinked simulation key is refused `FORBIDDEN`; a linked one is stored on the assistant turn and exposed to the panel state as the `Simulasi saat ini` data|FR-SIM-007|
|I-716|the six refusal cases of `AI-TUTOR-SPEC.md` §6 each trigger their fixed answer text, and a retrieval-empty turn stores `chunk_ids = '{}'` while a grounded turn stores ≥ 1 id (`SM-03`)|FR-AI-009, `SM-03`|

E2E (Playwright on staging, `tests/e2e/tutor.spec.ts` — `DEFERRED`, decision 14):

|ID|Asserts|Requirement|
|:---|:---|:---|
|E-701|the `TEST-STRATEGY.md` §5 tutor journey: open the launcher → ask → tokens render progressively → collapse; focus moves into the composer and back to the launcher|FR-AI-007|
|E-702|guarded mode: with an attempt open (opened in another tab), the panel shows `Mode asesmen: petunjuk saja` and the answer holds a hint and no option label|FR-AI-009|
|E-703|quota reached and provider failure: `Batas pemakaian tercapai - coba lagi dalam 25 menit` with the wait in minutes; `Layanan AI sedang tidak tersedia` with the page-material link and no retry loop|FR-AI-013, FR-AI-014|

The unit suite runs now with `node --test`; the integration suite needs Vitest and a disposable Neon
branch, both absent at plan time, so `I-701`..`I-716` are recorded `NOT RUN` with the future command
(`TEST-PLAN.md` §4); the e2e suite is `DEFERRED` to the M00 scaffold.

No milestone test report is claimed now: `docs/13-reports/` does not exist at plan time, so
`M07-TEST-REPORT.md` is created at closure (step 10) and nothing here reports a result as captured.

## 8. Definition of Done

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

## 9. Documentation Updates

| Document | Change | Driver |
|:---|:---|:---|
|`docs/09-specifications/AI-TUTOR-PANEL-SPEC.md` (new)|FEATURE-SPEC instance for the panel: states (empty/suggestions, streaming, guarded, quota reached, provider failure, sign-out), `CMP-53..CMP-57` roles, the one-live-region rule (`COMPONENT-INVENTORY.md` §8), the deferred surfaces|decision 14|
|`DATA-DICTIONARY.md` §7|`chat_messages` gains `client_message_id text yes` and `guarded_attempt_id uuid yes — FK to assessment_attempts`; the `chat_sessions.last_message_at` note is restated as "Updated per turn"|decisions 5, 13|
|`DATABASE-CONSTRAINTS.md` §3, §4, §5, §8|foreign-key row for `chat_messages.guarded_attempt_id` (set null); unique rows `chat_sessions_student_key`, `chat_messages_client_key`; the three checks of §5 step 1; invariant `S-11`|decisions 4, 5|
|`API-SPEC.md` §8, §11|one sentence after the `OP-AI-04` table (a repeated `client_message_id` replays the stored turn and calls no provider); the `RD-AI-03` row in §11 (student, student layouts tutor panel, own conversation only)|decisions 13, 14|
|`API-ENDPOINT-MAP.md` §1, §6|the `RD-AI-03` row; the read-surface count and the "… indexed entries" sentence recomputed **from the file at execution time** (13 → 14, or 14 → 15 when M06's `RD-AI-02` has landed); the operation count is unchanged because M07 adds no operation|decision 14|
|`AUTH-RBAC.md` §4, §5|role-matrix row for `RD-AI-03` (admin `no`, teacher `no`, student `own`) and the predicate `chat_sessions.student_id = $actor`|decision 14|
|`MODULE-MAP.md` §1, §2, §3, §4|the `ai-tutor` dependency cell and graph edge gain `simulation` (leaf import) and §2's "`simulation` has no edges" line names `ai-tutor` as the second importer; §3 gains `getOpenAttempt()`/`getGuardedOptionLabels()` on `assessment`, `getPageContext()` on `learning`, `getWeakTopics()` on `analytics`, `getTutorPanelState()` on `ai-tutor`|decisions 6, 8, 15|
|`SITEMAP.md` §3|the page-to-operation table gains the tutor panel row (`OP-AI-04`, read source `RD-AI-03` of the student shell)|decision 14|
|`AI-TUTOR-SPEC.md` §3, §5|the refusal-log row (`prompt_key`, `prompt_version`, `guarded_attempt_id` on the stored assistant turn) and the dedupe row (`client_message_id` makes a retried question idempotent)|decisions 8, 13|
|`TEST-PLAN.md` §2|the M07 suite row: "tutor context assembly, guard pipeline and streaming contract"|scope|
|`TASKS.md` §M07, `PROGRESS.md` §1/§2, `IMPLEMENTATION-LOG.md`|task status, the milestone row, the `G8` row, the chronological entry|closure|

Unchanged and asserted byte-identical by `AC-11`: `AI-SAFETY-GUARDRAILS.md`, `AI-ARCHITECTURE.md`,
`PROMPT-ENGINEERING.md`, `RAG-ARCHITECTURE.md`, `AI-COST-AND-RATE-LIMIT.md`,
`SECURITY-CHECKLIST.md` (`SEC-AI-01/03/06/08/09` and `SEC-CSRF-02` already cover M07 — never
renumbered), `ENVIRONMENT-VARIABLES.md` (no new key, decision 16), `INDEXING-STRATEGY.md` §6 (both
indexes already listed), `WIREFRAME-SPEC.md` §8, `COMPONENT-INVENTORY.md`, `USER-FLOW.md`,
`DATA-FLOW.md`, `SDD.md`, `PERFORMANCE-PLAN.md`, `PRD.md`, `DATABASE-DESIGN.md`, `ERD.md`.

## 10. Gate and Approval

**`G8`** (milestone exit, `MILESTONE-ROADMAP.md` §1; the §10 "Gate at exit: G4" literal and the
`G9` literal in `PROGRESS.md` §1 are stale — decision 1). The human signs `G8` when §8 holds: the
§7 suite green on the stub provider and the fake ports, the migration applied and idempotent, one
session per student with one pair and one call record per persisted turn, the guardrail before
quota/retrieval/assembly with the attempt id on every guarded row, transport refusals with no call
record, the quota refusal with `retry_after_seconds` and no provider contact, the failure legs
keeping the text received, traceability on every assistant row, the panel specification instance
written, the §9 delta limited to the approved rows, and the test report present. `PROGRESS.md` §1
`M07` then moves to DONE and §2 gains the `G8` row with `docs/13-reports/M07-TEST-REPORT.md` as the
decision artifact.

No chapter starts before this plan set is approved (`G10`, `GOVERNANCE.md` §4). The deferrals that
do not block `G8` are `E-701`..`E-703`, the `/api/v1/tutor/stream` route adapter, the panel
components `CMP-53..CMP-57`, the `RD-AI-03` page and the `NFR-PERF-003` measurement — each with an
owner and a date in `TEST-PLAN.md` §4. `I-701`..`I-716` must run before `G8` is signed; they are not
a deferral.

---

Status: APPROVED (pending human decision on this proposal)
Owner: Research Student
Last Updated: 2026-12-08
