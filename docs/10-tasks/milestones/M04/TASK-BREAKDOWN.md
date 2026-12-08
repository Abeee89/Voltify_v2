# M04 — Task Breakdown

Milestone: M04 — AI Core
Purpose: the executable task list for M04, derived from `TASKS.md` §M04 (T04-001..T04-008)
and the chapters of `CHAPTER-MAP.md`. Each task is one bounded unit of work with its own exit
evidence.
Related: `IMPLEMENTATION-PLAN.md`, `CHAPTER-MAP.md`, `TEST-PLAN.md`, `DEPENDENCY-MAP.md`,
`docs/06-ai/AI-ARCHITECTURE.md` §5–§9, `LLM-PROVIDER-STRATEGY.md` §3–§4,
`docs/06-ai/PROMPT-ENGINEERING.md` §1–§3, `docs/06-ai/RAG-ARCHITECTURE.md` §4–§7,
`docs/06-ai/AI-COST-AND-RATE-LIMIT.md` §2, §6, `docs/02-architecture/adr/ADR-0005`,
`ADR-0006`, `docs/03-data/DATA-DICTIONARY.md` §7, `docs/04-api/API-SPEC.md` §8, §12,
`docs/11-quality/AI-QUALITY-TEST.md`.

## 1. Task Register

|ID|Chapter|Task|Steps (summary)|Exit evidence|
|:---|:---|:---|:---|:---|
|T04-001|C04-01|Provider registry and adapters (interface + stub)|1. `platform/ai/types.ts` contract per `ADR-0005` (signatures in `IMPLEMENTATION-PLAN.md` §5 step 1); 2. `platform/ai/registry.ts` resolution from `platform/config`, unknown name = startup error; 3. `platform/ai/adapters/stub.ts`: deterministic `generateObject` (feedback from score/per-item correctness/chosen diagnosis strings), `streamText` (sentence deltas, one per 50 ms tick, injectable clock), `embed` (seeded-hash 1536-vector); 4. `platform/ai/errors.ts` `ProviderError`; 5. `modules/ai-core/index.ts` surface without feature callers|U-401..U-404 green; `npm run typecheck` green|
|T04-002|C04-02|Prompt registry + versioning (`ai_prompts`)|1. Drizzle schema `ai_prompts` + enums `ai_feature`, `ai_outcome` per `DATA-DICTIONARY.md` §7 and `DATABASE-CONSTRAINTS.md` §2; 2. constraints `ai_prompts_key_version_key`, `ai_prompts_one_active`; 3. generate migration; 4. `prompt-registry.ts`: `getPrompt(key|key@version)`, `registerPrompt`, `activatePrompt` (integer versions, immutability, `change_note`); 5. seed rows `diagnostic-feedback@1` (0.2), `tutor-socratic@1` (0.4), `tutor-guarded@1` (0.2)|U-405 green; migration applied to a disposable branch; three active seeds present on reference seed run|
|T04-003|C04-03|RAG retrieval (pgvector) + topic-tag filter|1. Drizzle schema `material_chunks` (`vector(1536)` + FKs + checks) per `DATA-DICTIONARY.md` §7; 2. indexes `material_chunks_module_idx`, `material_chunks_embedding_idx` HNSW `m=16`, `ef_construction=64` per `INDEXING-STRATEGY.md` §6; 3. generate migration; 4. `retriever.ts` `retrieveChunks({ moduleIds, queryText, topic? })`: embed once via registry → SQL `module_id = ANY(:moduleIds) AND topic_tag = COALESCE(:topic, topic_tag) ORDER BY embedding <=> :q LIMIT 5` with `ef_search=40`; 5. failure behaviour `AI_UNAVAILABLE`/empty (`RAG-ARCHITECTURE.md` §7)|I-403..I-405, I-407 green; migration applied|
|T04-004|C04-04|Schema validation + sanitization|1. `validator.ts` six checks in fixed order (schema, length caps, markup stripping, numeric cross-check, language, delimiter escaping) — `IMPLEMENTATION-PLAN.md` §5 step 4; 2. `sanitizer.ts`; 3. decision rule: feedback reject → fallback; tutor invalid delta → stream stop, prior text kept|U-406..U-408 green|
|T04-005|C04-05|Quota + rate limits per student/class|1. Drizzle schema `ai_quotas` (`quota_scope`, `scope_id` no FK, `period_start`, counters, limits) + unique `(scope, scope_id, period_start)` + index; 2. `units` and `ai-core/checkQuota`: two-scope admission before any provider call; 3. refusal `RATE_LIMITED` + `retry_after_seconds` + `ai_calls` row `quota_blocked`; 4. token accounting after call (both windows, one transaction); 5. regeneration cap (3/attempt) counter seam for OP-AI-01|U-409 green; I-406 green (refusal writes no provider call)|
|T04-006|C04-05|Call log (`ai_calls`) with NFR-OBS-001 six fields|1. Drizzle schema `ai_calls` (`feature`, `user_id` set null, `provider`, `model`, `prompt_key`/`prompt_version` nullable only for embedding, token counts, `latency_ms`, `outcome`, `error_code` sanitised); 2. `call-log.ts` `recordCall`; 3. six-field completeness invariant (SM-15); 4. no content ever logged (`AI-SAFETY-GUARDRAILS.md` §7)|U-410 green; I-406, I-408 assert exact rows with exactly the six fields; zero rows missing a field over the fixture runs|
|T04-007|C04-05|Fallback path (FR-AI-014)|1. `fallback.ts` deterministic builder (stub `generateObject` output, or fixed refusal phrasing `AI-SAFETY-GUARDRAILS.md` §6); 2. one retry with shorter context then fallback (`AI-COST-AND-RATE-LIMIT.md` §6); 3. `ai_calls` row `outcome = 'fallback'` + consumer-side `generated_without_ai` maker seam (M06 stores); 4. outcome agreement invariant|I-408 green; fallback row implies matching call row; never presented as AI output|
|T04-008|C04-01|Contract tests with stubbed adapter|1. `tests/unit/ai/contract.test.ts` (U-401..U-403) + `tests/integration/ai/contract.test.ts` (I-401, I-402, I-408); 2. same fixture set any real adapter must pass (`ADR-0005` verification); 3. adversarial fixtures: out-of-schema, score contradiction, embedded URL, extra fields, timeout, HTTP error (`AI-QUALITY-TEST.md` §2)|U-401..U-403 + I-401, I-402, I-408 green; determinism across two runs (stub)|

## 2. Acceptance per Task

|Task|Passes when|
|:---|:---|
|T04-001|the three contract capabilities run on the stub; registry throws at startup for an unknown name; no feature names a provider/model|
|T04-002|`key` resolves to the active version; `key@1` resolves to v1; a second version leaves v1 readable and v2 resolvable only after activation; seeds idempotent|
|T04-003|query for a seeded question returns its chunk among the top 5; topic filter yields zero cross-topic hits; a module outside the enrollment returns nothing|
|T04-004|each of the six checks rejects its adversarial fixture with the reason; a valid output passes all six; sanitised text keeps only approved inline elements|
|T04-005|request refused when the student or the class window is exhausted, before the provider call, with an honest `retry_after_seconds`; token accounting persists after the call|
|T04-006|every `ai_calls` row over the fixture runs carries the six fields; embedding rows are the only `prompt_key IS NULL` rows; no prompt/answer content stored|
|T04-007|injecting a provider failure stores the fallback and a `fallback` call row; the row is marked `generated_without_ai` and never presented as AI output|
|T04-008|the stub passes the same adversarial fixture matrix a real adapter must pass, deterministically on repeated runs|

## 3. Task Status

All eight tasks start `OPEN` and close only with the milestone's Definition of Done
(`IMPLEMENTATION-PLAN.md` §8). Per `TASKS.md` §2, a task becomes `DONE` only when the
milestone's DoD is met and the closure report at G5 is signed; a passing implementation
without the closure signoff is `IN PROGRESS`.

---

Status: APPROVED (pending human decision on this proposal)
Owner: Research Student
Last Updated: 2026-12-07
