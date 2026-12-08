# M07 — Test Plan

Milestone: M07 — AI Tutor
Purpose: the test run for M07. It follows `docs/11-quality/TEST-PLAN.md` §2 (the milestone suite
"tutor context assembly, guard pipeline and streaming contract"), `TEST-STRATEGY.md` §3 (unit
areas), §4 (integration obligations), §5 (the "Tutor" journey) and §6 (result vocabulary), and it
uses the U-7xx / I-7xx / E-7xx band. A green §5 is the evidence for `G8`; `E-701`..`E-703` are
recorded `DEFERRED` and do not block it.
Related: `IMPLEMENTATION-PLAN.md` §7, `CHAPTER-MAP.md` §4, `TASK-BREAKDOWN.md` §3,
`docs/11-quality/TEST-PLAN.md` §2, §3, §4, §5, `docs/11-quality/TEST-STRATEGY.md` §3, §4, §5, §6,
`docs/11-quality/AI-QUALITY-TEST.md` §2, §3, §5, §6, `docs/11-quality/SECURITY-CHECKLIST.md` §6, §8,
§10, `docs/04-api/AUTH-RBAC.md` §8, §9, §10 (`A-03`, `A-09`),
`docs/03-data/DATABASE-CONSTRAINTS.md` §2, §3, §4, §5, §8,
`docs/06-ai/AI-TUTOR-SPEC.md` §4, §6, §7, `docs/06-ai/AI-SAFETY-GUARDRAILS.md` §6,
`docs/07-simulation/SIMULATION-ARCHITECTURE.md` §8, `docs/12-deployment/DATABASE-MIGRATION.md`.

## 1. Scope and Levels

|Level|Scope|Runner|Status at plan time|
|:---|:---|:---|:---|
|Unit (`U-701`..`U-712`)|the pure functions of `IMPLEMENTATION-PLAN.md` §5 steps 2, 4, 5, 7 and 8: body validation, the transport-guard predicates, prompt-key selection, the five-block assembly with its caps and drop order, the history window, `acceptSnapshot`, the guarded-answer label check, the frame mapping, the refusal strings, the replay planner, session resolution and the panel state|`node --test` with type stripping, files under `tests/unit/tutor/`; the same assertions run under Vitest once the M00 scaffold installs it|runnable now|
|Integration (`I-701`..`I-716`)|the schema audit and the route-facing functions of `service.ts` against a disposable Neon branch, with the four ports injected as fakes — including a throwing `AssessmentPort`/`AiCorePort` variant and a stub `AiCorePort.streamTutorReply` that emits N sentence chunks|Vitest + `drizzle-kit migrate` on a disposable branch, files under `tests/integration/tutor/`|`NOT RUN` — no `package.json`, no Drizzle client, no Neon connection string|
|E2E (`E-701`..`E-703`)|the Playwright journeys of `TEST-STRATEGY.md` §5 on staging: open the panel → ask → stream → collapse; the guarded chip with an attempt open; the quota and provider-failure states|`npx playwright test tests/e2e/tutor.spec.ts`|`DEFERRED` — no Next.js scaffold (`decision 14`)|

The unit level is the only one that executes today. The integration level is the acceptance evidence
for persistence, the guardrail order, the frame contract and scope isolation and must run before
`G8` can be signed; the e2e level moves with the M00 scaffold. A level that cannot run is reported
with its own status — never as passed.

## 2. Fixtures and Isolation

Every integration run builds the same fixture on a disposable Neon branch and drops it afterwards
(`TEST-PLAN.md` §3, `TEST-STRATEGY.md` §4). The rows are deterministic (fixed uuids, fixed clock) and
idempotent (a re-insert on the same branch changes nothing).

|Group|Rows the fixture creates|Why M07 cannot create them|
|:---|:---|:---|
|Identity|one student enrolled in the class, the owner teacher, one foreign student|`users` is M01's table|
|Classes|one `classes` row plus the `class_enrollments` row of the enrolled student (`removed_at` null)|`classes`, `class_enrollments` are M01's tables|
|Learning|one published `learning_modules` row with its `module_sections`, its topic-tagged `material_chunks`, one `simulations` row and the `module_simulation_links` row joining them, plus one module with **no** simulation link for the unlinked-key refusal|`learning` (M02/M04) owns these tables; M07 reads them only through `LearningPort`|
|Assessment|one open `assessment_attempts` row with its `questions` and `question_options` labels, one submitted attempt, and one attempt submitted *during* a session for the mode-flip case|`assessment` (M05) owns these tables; M07 reads them only through `AssessmentPort`|
|Progress|`student_progress` rows carrying two weak topic tags for the `Kelemahan: …` case, and an empty set for the no-line case|`student_progress` is M08's table (decision 15)|
|Quota|one exhausted `ai_quotas` row for the `RATE_LIMITED` case|`ai_quotas` is M04's table; the fixture row exists so the port fake returns the refusal|

- **Fixed clock**: the fixture pins `now`, so `started_at`, `last_message_at` and `created_at` are
  asserted exactly; no test sleeps.
- **Throwing variants**: one `AssessmentPort` implementation throws on `getOpenAttempt` and one
  `AiCorePort` implementation throws on `recordCall`, so the failure legs of decision 10 can be
  proved without a provider.
- **Stub provider**: `AiCorePort.streamTutorReply` emits a fixed sentence-chunk sequence, so frame
  cadence, partial persistence and the structural first-frame assertion are deterministic.
- **No `ai_calls` writes by M07**: `ai_calls` is M04's table, so every call assertion in this plan is
  made on the recorded `recordCall` payloads (`I-703`, `I-708`, `I-711`, `I-712`, `I-713`).
- **No test writes to a shared branch**; the migration is applied from scratch and then re-applied to
  prove idempotence (`I-701`).

## 3. Result Vocabulary and Evidence

Outcomes use exactly `PASS`, `FAIL`, `PARTIAL`, `BLOCKED`, `NOT RUN`, `DEFERRED`
(`GOVERNANCE.md` §10). Evidence per claim follows `TEST-STRATEGY.md` §6:

|Claim|Evidence required|
|:---|:---|
|PASS|the command and its captured output in `docs/13-reports/M07-TEST-REPORT.md`|
|FAIL|the reproducer, the failing assertion and the task id it blocks|
|PARTIAL|the covered leg, the uncovered leg, and the owner and date of the remainder (used for `FR-AI-008`'s weak-topic leg until M08 lands and for the live-provider leg)|
|BLOCKED|the blocker id (`BLK-00x`) and the exact missing input|
|NOT RUN|the reason and the future command (`§4`)|
|DEFERRED|the owner, the date and the milestone that will run it|

The artifact is `docs/13-reports/M07-TEST-REPORT.md`, created at closure and referenced by
`PROGRESS.md` §2 as the `G8` decision artifact. The directory does not exist at plan time, so no
report is claimed now. A failing `MUST` requirement (`FR-AI-007`, `FR-AI-008`, `FR-AI-009`,
`FR-SIM-007`) blocks closure; the `SHOULD` rows (`FR-AI-013`, `FR-AI-014`) are recorded with owner
and date.

## 4. Deferred and Non-Runs

|Test|Status|Reason|Owner and date|Runs in|
|:---|:---|:---|:---|:---|
|`E-701`, `E-702`, `E-703`|DEFERRED|no Next.js scaffold (`app/`, `components/`, `package.json` absent; M00 C00-01 pending), so the panel does not exist and no Playwright runner is configured|Research Student, 2026-12-08|the M00 scaffold (C00-01); the future command is `npx playwright test tests/e2e/tutor.spec.ts`|
|the `/api/v1/tutor/stream` route adapter|DEFERRED|the route file is a thin adapter over `service.ts`; the pipeline and its transport guards are implemented and tested at module level (`U-702`, `I-707`)|Research Student, 2026-12-08|the M00 scaffold (C00-01)|
|the panel components `CMP-53..CMP-57` and the `RD-AI-03` page|DEFERRED|same scaffold gap; the panel's data plane is implemented and tested meanwhile (`U-712`, `I-715`) and its guard predicate is recorded in `AUTH-RBAC.md` §4/§5|Research Student, 2026-12-08|the M00 scaffold (C00-01)|
|`NFR-PERF-003` (`P-03`, time-to-first-token ≤ 3 s p95)|DEFERRED|measurable only on staging, from `ai_calls.latency_ms` at p95 (`PERFORMANCE-PLAN.md` §1, §2); `U-708` asserts only the structural property that the first frame precedes the provider stream's completion|Research Student, 2026-12-08|the staging deploy; method `ai_calls.latency_ms` p95 for streamed requests|
|`FR-AI-008`'s weak-topic leg|PARTIAL|`student_progress` belongs to M08 and its threshold is not M06's attempt-scoped mastery, so M07 derives nothing (decision 15); the line is proven with a fake `ProgressPort` returning rows|M08, 2026-12-08|once M08 lands|
|the live-provider leg|BLOCKED (`BLK-003`)|no provider credential or target is decided; the stub provider plus the frame contract is the acceptance floor|Research Student, 2026-12-08|`BLK-003` closure|
|`I-701`..`I-716`|NOT RUN at plan time|no `package.json`, no Drizzle client, no Neon connection string in the repository|Research Student, 2026-12-08|once M00 C00-01 and the M07 migration exist; the future command is `npx vitest run tests/integration/tutor`|
|`U-701`..`U-712`|runnable now|`node --test tests/unit/tutor/*.test.ts`|Research Student, 2026-12-08|the M07 implementation session|

`E-701`..`E-703`, the route adapter, the panel components and the TTFB measurement do not block
`G8`; the integration level does, because it is the only evidence for persistence, the guardrail
order and scope isolation.

## 5. Required Test Catalogue

Unit (`node --test`, no network, no database):

|ID|Level|Test|Acceptance / trace|
|:---|:---|:---|:---|
|U-701|unit|body validation: `question` trimmed 1..1000 with control characters stripped and an empty-after-trim `VALIDATION_FAILED`; `client_message_id` 16..64; a malformed `module_id`; nothing is truncated and sent|FR-AI-007, `SEC-AI-03`|
|U-702|unit|transport guards: non-JSON content type, cross-origin `Origin`, missing session each refuse with the code of `SEC-CSRF-02`/`A-09` before any port is touched|`A-09`, `AUTH-RBAC.md` §8|
|U-703|unit|prompt-key selection: open attempt → `tutor-guarded@1`, `null` → `tutor-socratic@1`, a just-submitted attempt → `tutor-socratic@1`|FR-AI-009|
|U-704|unit|assembly: the fixed block order instruction→page→chunks→history→question, every cap of `AI-ARCHITECTURE.md` §6, drop chunks first then history, question and instruction never dropped|FR-AI-007, FR-AI-008|
|U-705|unit|history window: the last six turns (six user + six assistant rows) oldest first, truncation to 1 200 tokens from the oldest end, an empty conversation yields no history block|FR-AI-007|
|U-706|unit|`acceptSnapshot`: a key outside `Object.keys(BOUNDARIES)` rejected, non-plain/non-finite/over-deep payloads rejected, a `> 8 KB` canonical `snapshotBytes` rejected, an `engineVersion` that differs from the exported one rejected, the `toSnapshot()` shape accepted|FR-SIM-007, `SEC-AI-03`|
|U-707|unit|guarded output check: an option label from `getGuardedOptionLabels` in a guarded answer stops the stream; the assembled context and the recorded frames contain no string returned by that member (identity set, so item text can never appear)|FR-AI-009, `SEC-AI-09`|
|U-708|unit|frame mapping: one `{delta}` per sentence chunk, exactly one terminal `{done:true,message_id,chunk_ids}`, `RATE_LIMITED` carries `retry_after_seconds`, `AI_UNAVAILABLE` closes the stream, the first frame is emitted before the provider stream completes|FR-AI-007, `NFR-PERF-003`|
|U-709|unit|the four refusal strings of `AI-SAFETY-GUARDRAILS.md` §6 are exported once, verbatim, and are the only Indonesian module-side refusals|FR-AI-009|
|U-710|unit|replay planner: an existing `(session_id, client_message_id)` assistant row yields the stored terminal frame, zero deltas, no `streamTutorReply` call|FR-AI-007|
|U-711|unit|session resolution: one session per student, `last_message_at` advanced per persisted turn, no second session for a second module|FR-AI-007|
|U-712|unit|panel state: `mode` agrees with the guardrail decision for the same fixture, turns are the last six in order, suggestions ≤ 3 and only for an empty conversation, `snapshot` present only for a snapshot turn|FR-AI-007|

Integration (Vitest + a disposable Neon branch, port fakes, fixed clock):

|ID|Level|Test|Acceptance / trace|
|:---|:---|:---|:---|
|I-701|integration|schema audit: `chat_role` values, `chat_sessions_student_key`, `chat_messages_client_key`, the three checks, `S-11`, the two indexes, the foreign-key delete rules of `IMPLEMENTATION-PLAN.md` §5 step 1; the migration applies twice idempotently and alters no foreign table|decisions 4, 5|
|I-702|integration|direct-insert refusals: a `tutor-guarded` row with a null `guarded_attempt_id`, a duplicate `(session_id, client_message_id)`, a second `chat_sessions` row for one student, a 5-character `client_message_id`|decision 5, `S-11`|
|I-703|integration|happy turn: one `chat_messages` pair plus exactly one recorded `recordCall` with `feature: 'tutor'`, the prompt key/version and a non-empty `chunk_ids`; `last_message_at` advanced|FR-AI-007, `SEC-AI-08`|
|I-704|integration|context assembly on a stored row: the snapshot turn carries `simulation_snapshot`, a module turn carries the page context, weak topics appear as `Kelemahan: …` when `ProgressPort` returns rows and the line is absent when it returns `[]`|FR-AI-008, FR-SIM-007|
|I-705|integration|guardrail open: `prompt_key = 'tutor-guarded'`, `guarded_attempt_id` = the open attempt, no option label in the stored answer, a hint present|FR-AI-009, `SEC-AI-01`|
|I-706|integration|guardrail closed: `prompt_key = 'tutor-socratic'`, `guarded_attempt_id` null, an attempt submitted during the session flips the mode on the next turn|FR-AI-009|
|I-707|integration|transport refusals end to end: `BAD_REQUEST`, `FORBIDDEN`, `AUTH_REQUIRED` before any provider call, no `recordCall`, no `chat_messages` row (`A-09`)|`A-09`, `SEC-CSRF-02`|
|I-708|integration|quota refused: `RATE_LIMITED` frame with `retry_after_seconds`, no `streamTutorReply`, one `recordCall` with outcome `quota_blocked`, no `chat_messages` row|FR-AI-013, `SEC-AI-06`|
|I-709|integration|replay: a second request with the same `client_message_id` returns the stored frame, writes nothing, calls nothing|FR-AI-007, decision 13|
|I-710|integration|resume: `getConversation` returns the last six turns verbatim in order, including a partial turn, and never another student's turns|FR-AI-007|
|I-711|integration|interruption (`Hentikan`): the partial assistant text is persisted with the chunk ids received and `prompt_key`/`prompt_version` populated; exactly one pair, one call record|`AI-TUTOR-SPEC.md` §4|
|I-712|integration|mid-stream validation failure: the stream stops, the text received is stored, the call outcome is `invalid_output` (`SM-02` counter)|FR-AI-011, `SM-02`|
|I-713|integration|provider failure: before the first delta no `chat_messages` row and outcome `provider_error`; after the first delta the partial pair is stored; both return the `AI_UNAVAILABLE` frame and no retry is attempted|FR-AI-014, `SEC-AI-07`|
|I-714|integration|scope isolation: a foreign or unpublished `module_id` yields `FORBIDDEN`, a foreign student's conversation is not readable, no foreign row reaches any assembled prompt (disclosure probe), no provider call|`SEC-DATA-02`, `A-03`, FR-AI-008|
|I-715|integration|snapshot handoff: an unlinked simulation key is refused `FORBIDDEN`; a linked one is stored on the assistant turn and exposed to the panel state as the `Simulasi saat ini` data|FR-SIM-007|
|I-716|integration|the six refusal cases of `AI-TUTOR-SPEC.md` §6 each trigger their fixed answer text, and a retrieval-empty turn stores `chunk_ids = '{}'` while a grounded turn stores ≥ 1 id (`SM-03`)|FR-AI-009, `SM-03`|

E2E (Playwright, `DEFERRED` — §4):

|ID|Level|Test|Acceptance / trace|
|:---|:---|:---|:---|
|E-701|e2e|the tutor journey of `TEST-STRATEGY.md` §5: open the launcher → ask → tokens render progressively → collapse; focus moves into the composer and back to the launcher|FR-AI-007|
|E-702|e2e|guarded mode: with an attempt open, the panel shows `Mode asesmen: petunjuk saja` and the answer holds a hint and no option label|FR-AI-009|
|E-703|e2e|quota reached and provider failure: the wait is stated in minutes; the provider-failure state links the page's own material and offers no retry loop|FR-AI-013, FR-AI-014|

Task trace — identical to `IMPLEMENTATION-PLAN.md` §4, `TASK-BREAKDOWN.md` §3 and
`ACCEPTANCE-CRITERIA.md` §1:

| Task | Chapter | Requirement | Tests | Criterion |
|:---|:---|:---|:---|:---|
|T07-001|C07-01|FR-AI-007, FR-AI-008|U-701, U-704, U-705, I-703, I-704, I-714|AC-02, AC-08, AC-09|
|T07-002|C07-02|FR-AI-007, AUTH-RBAC §8|U-702, U-708, I-705, I-706, I-707, I-708, I-711, I-712, I-713, I-716|AC-01, AC-04, AC-05, AC-10|
|T07-003|C07-03|FR-AI-009|U-703, U-707, U-709, I-705, I-706, I-716|AC-03, AC-08, AC-09|
|T07-004|C07-04|FR-AI-007, NFR-PERF-003|U-712, E-701, E-702, E-703|AC-02, AC-03|
|T07-005|C07-01|FR-SIM-007, FR-AI-008|U-706, I-715|AC-02, AC-09|
|T07-006|C07-01|FR-AI-007|U-710, U-711, I-701, I-702, I-709, I-710|AC-01, AC-06, AC-07|

---

Status: APPROVED (pending human decision on this proposal)
Owner: Research Student
Last Updated: 2026-12-08
