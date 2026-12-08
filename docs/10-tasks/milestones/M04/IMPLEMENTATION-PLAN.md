# M04 — AI Core Implementation Plan

Milestone: M04 — AI Core (G5 at exit)
Stage: 9 — Implementation Planning (prompt `9_plan_implementation.md`)
Scope: provider-independent AI service layer with registry, prompt versioning, RAG
retrieval, schema validation, quotas and call logging (`MILESTONE-ROADMAP.md` §7). Builds
`modules/ai-core`, `platform/ai` (providers, prompts, retriever, validator, quota guard,
call log) and the stub adapter that unblocks development while `BLK-003` is open.
Related: `MILESTONE-ROADMAP.md` §7, `TASKS.md` §M04 (T04-001..T04-008),
`docs/06-ai/AI-ARCHITECTURE.md`, `LLM-PROVIDER-STRATEGY.md`, `RAG-ARCHITECTURE.md`,
`PROMPT-ENGINEERING.md`, `AI-COST-AND-RATE-LIMIT.md`, `AI-SAFETY-GUARDRAILS.md`,
`KNOWLEDGE-BASE-STRATEGY.md`, `AI-EVALUATION-PLAN.md`, `docs/02-architecture/adr/ADR-0005`,
`ADR-0006`, `docs/03-data/DATA-DICTIONARY.md` §7, `DATABASE-CONSTRAINTS.md` §2–§3,
`INDEXING-STRATEGY.md` §6, `docs/04-api/API-SPEC.md` §8, §12,
`docs/04-api/AUTH-RBAC.md` §9–§10, `docs/11-quality/TEST-PLAN.md` §2, §5,
`docs/11-quality/AI-QUALITY-TEST.md`.

**Decision for implementer:** Three roadmap inconsistencies, resolved like M01/M02/M03 did:

1. **Task count**: roadmap §7 says "Tasks: T04-001..T04-014" (14 tasks). `TASKS.md` §M04
   registers exactly T04-001..T04-008. `TASKS.md` is the working checklist (its own header)
   and M01/M02/M03 plans follow its register; this plan uses the eight registered tasks. No
   roadmap chapter is lost: C04-01 → T04-001, C04-02 → T04-002, C04-03 → T04-003,
   C04-04 → T04-004, C04-05 → T04-005..T04-007; T04-008 (contract tests) spans C04-01.
2. **Exit gate**: roadmap §1 table row for M04 says G5; roadmap §7 chapter header says
   "G3". G3 is M02's exit and is already consumed. Per the roadmap §1 table (and the M02/M03
   precedent of treating the §7 header literal as a typo), this plan raises **G5**.
3. **M02 not yet implemented**: M02 (owning `material_chunks` creation at publication) and
   M01/M00 (owning `platform/db`) are NOT STARTED at plan time. Per `MODULE-MAP.md` §1,
   ai-core *owns* `ai_calls`, `ai_prompts`, `ai_quotas`, `material_chunks`. This plan places
   the Drizzle schema + generated migration for all four owned tables **inside M04** so M04
   is independently executable; the `learning` module dependency is supplied by contract tests
   and fixtures (§5 step 3, `DEPENDENCY-MAP.md` §1), never by depending on M02 having run.

## 1. Objective

Deliver M04: the provider-independent AI service layer — provider registry + adapter
interface + stub adapter (`FR-AI-001`, `FR-AI-002`), prompt registry with versioning
(`FR-AI-012`), pgvector retrieval restricted to enrolled approved content (`FR-AI-003`),
output schema validation and sanitisation (`FR-AI-011`), per-student and per-class quota +
rate-limit enforcement (`FR-AI-013`), an append-only AI call log carrying the six
`NFR-OBS-001` fields (`AI-EVALUATION-PLAN.md` §2), and the deterministic fallback path
(`FR-AI-014`). Acceptance: swapping the provider is a configuration change plus the adapter
contract suite, never a code change outside `platform/ai`; `recordCall` persists the six
fields; a schema-invalid response triggers the fallback and is never stored
(`MILESTONE-ROADMAP.md` §7).

## 2. Scope In and Out

|In|Out (later milestones)|
|:---|:---|
|`platform/ai` adapter contract + registry + stub adapter (`LLM-PROVIDER-STRATEGY.md` §3–§4)|any production provider adapter (after `BLK-003` closes, per `LLM-PROVIDER-STRATEGY.md` §5)|
|`modules/ai-core` public surface: `generateFeedback`, `streamTutorReply`, `retrieveChunks`, `checkQuota`, `recordCall` (`MODULE-MAP.md` §3)|`ai-feedback` orchestration, `ai_evaluations` write (M06); `ai-tutor` context assembly, guardrail routing, `chat_messages` (M07)|
|Drizzle schema + generated migration for `ai_prompts`, `ai_calls`, `ai_quotas`, `material_chunks` (ai-core-owned tables) + enums `ai_feature`, `ai_outcome`, `quota_scope` + pgvector HNSW index|`ai_evaluations`/`remedial_*` schema (M06), `chat_*` schema (M07)|
|Prompt registry + seed rows for `diagnostic-feedback@1`, `tutor-socratic@1`, `tutor-guarded@1` (reference tier)|prompt content refinement (M06/M07 iterative), new versions (change_note + version bump)|
|pgvector retrieval: topic filter → cosine rank → LIMIT 5, enrollment scope filter, HNSW index|`publishModule` chunk creation (M02 owns the writer; M04 owns the table + reader)|
|Validator: schema, length cap, markup stripping, numeric cross-check, language, delimiter escaping|tutoring-guardrail routing (M07)|
|Quota guard: two-scope admission, persisted `ai_quotas` windows, `retry_after_seconds`, token accounting|`/api/v1/tutor/stream` endpoint + `OP-AI-01..04` action wiring (M06/M07)|
|Call log write path (every outcome) + outcome agreement invariants|admin `/admin/ai` usage page + `admin.getAiUsage` aggregation (M04 scope note: `modules/admin` service function is M06/M07 territory because it aggregates `ai_calls` rows that M06/M07 produce at scale; the `ai_calls` reader asserts row-shape invariants here — see §5 step 5)|
|Contract suite + adversarial fixtures + stub determinism|real-provider live smoke (post-`BLK-003`, per `LLM-PROVIDER-STRATEGY.md` §5)|

## 3. Chapters

|Chapter|Name|Boundary|
|:---|:---|:---|
|C04-01|Provider registry and adapters|`platform/ai/` contract interface (generateObject / streamText / embed), provider registry (config resolution, unknown name = startup error), stub adapter with the three deterministic behaviours (`LLM-PROVIDER-STRATEGY.md` §4), `ProviderError`. No feature code.|
|C04-02|Prompt registry and versioning|`ai_prompts` schema + registry service (`getPrompt(key|key@version)`, activation rule, version immutability), seed rows for the three templates (keys/versions/active), `change_note` column.|
|C04-03|Retrieval (pgvector)|`material_chunks` schema + HNSW index, retriever (`retrieveChunks`): enrollment scope → topic filter → cosine rank (`<=>`) → LIMIT 5; query-embedding via the registry; retrieval failure behaviour (`RAG-ARCHITECTURE.md` §7).|
|C04-04|Schema validation and sanitisation|Validator: output schema (Zod), length caps (narrative ≤ 1500 tok, message ≤ 2000 tok), markup stripping, numeric cross-check (`AI-SAFETY-GUARDRAILS.md` §4), language default, delimiter escaping.|
|C04-05|Quota, rate limits and call log|`ai_quotas` schema + guard (`checkQuota`: two-scope admission, persisted windows), token accounting after call, `ai_calls` write (`recordCall`, all outcomes incl. `quota_blocked`), fallback path (`FR-AI-014`), outcome-agreement invariant with `generated_without_ai`.|

## 4. Tasks

|ID|Chapter|Task|Requirement|
|:---|:---|:---|:---|
|T04-001|C04-01|Provider registry and adapters (interface + stub)|FR-AI-001, 002|
|T04-002|C04-02|Prompt registry + versioning (`ai_prompts`)|FR-AI-012|
|T04-003|C04-03|RAG retrieval (pgvector) + topic-tag filter|FR-AI-003|
|T04-004|C04-04|Schema validation + sanitization|FR-AI-011|
|T04-005|C04-05|Quota + rate limits per student/class|FR-AI-013|
|T04-006|C04-05|Call log (`ai_calls`) with NFR-OBS-001 six fields|NFR-OBS-001|
|T04-007|C04-05|Fallback path (FR-AI-014)|FR-AI-014|
|T04-008|C04-01 (spans)|Contract tests with stubbed adapter|FR-AI-001|

## 5. Implementation Order

Execute in order; each step is independently verifiable. Everything ship (stub provider,
quota values, prompt templates, model names) is configuration, never hard-coded in a
feature; provider credentials exist only in `platform/config` behind `server-only`
(`AUTH-RBAC.md` §9, `NFR-SEC-001`).

1. **C04-01 (T04-001)** — `platform/ai/types.ts` defines the contract per `ADR-0005`:
   `generateObject<T>(req: ObjectRequest<T>): Promise<ObjectResult<T>>` where
   `ObjectRequest = { schema: ZodType<T>, prompt: Prompt, temperature?: number }` and
   `ObjectResult = { data: T, usage: { inputTokens: number, outputTokens: number } }`;
   `streamText(req: StreamRequest): AsyncIterable<TextDelta>` with `StreamRequest =
   { prompt: Prompt, temperature?: number }` and `TextDelta = { type: 'chunk', value: string }
   | { type: 'done' }`; `embed(req: EmbedRequest): Promise<number[][]>` per text.
   `platform/ai/registry.ts` resolves `provider` + `model` from `platform/config`; an
   unknown provider name is a startup error, never a runtime fallback
   (`LLM-PROVIDER-STRATEGY.md` §3). The registry has no default: configuration owns the
   selection. `platform/ai/adapters/stub.ts` implements the contract deterministically
   (`LLM-PROVIDER-STRATEGY.md` §4): (a) `generateObject` returns an object built from the
   input — feedback text assembled from score, per-item correctness and the diagnosis
   strings of the chosen wrong options; (b) `streamText` yields one sentence-sized delta per
   50 ms tick (exposes an injectable clock for tests); (c) `embed` returns a deterministic
   vector from a seeded hash of the text with dimension 1536. `platform/ai/errors.ts`
   defines `ProviderError` (timeout and 5xx raise it; the layer retries once with a shorter
   context, then falls back — `SDD.md` §8.5, `AI-COST-AND-RATE-LIMIT.md` §6). Every adapter
   call returns/records usage; the stub reports deterministic usage figures, which the
   token accounting in step 5 reads. The provider name is a configuration value: the
   registry picks it and the model, and it flows into `recordCall`, so every call row
   carries `provider = 'stub'` under the stub config (`LLM-PROVIDER-STRATEGY.md` §4).
   `modules/ai-core/index.ts` exposes `recordCall` (see step 5) and the domain functions;
   note `generateFeedback`/`streamTutorReply` have no callers in M04 — they bind the
   pipeline order of `AI-ARCHITECTURE.md` §3–§4 (quota → retrieval → call → validation →
   fallback) and are exercised by the contract suite with injected fakes, not by features
   (M06/M07).
2. **C04-02 (T04-002)** — `platform/db/schema/ai-prompts.ts` mirrors `DATA-DICTIONARY.md`
   §7 `ai_prompts` (`key text no`, `version int no`, `template text no`, `is_active bool no
   default true`, `change_note text yes`) with enums per `DATABASE-CONSTRAINTS.md` §2
   (`ai_feature`, `ai_outcome`; `quota_scope` lands in step 5) and constraints
   `ai_prompts_key_version_key` (unique `(key, version)`),
   `ai_prompts_one_active` (unique `(key)` where `is_active`)
   (`DATABASE-CONSTRAINTS.md` §4). `platform/ai/prompt-registry.ts`:`getPrompt(key | key@version)`
   resolves `key@N` to that version and plain `key` to the single active version; a retired
   version is never resolved by a new call. `registerPrompt`/`activatePrompt` implement the
   versioning rule: editing creates a new integer version (consecutive per key), the old
   stays readable, at most one active, every version carries `change_note` (`FR-AI-012`).
   Seed (reference tier per `SEED-DATA-STRATEGY.md` §3, idempotent on `(key, version)`):
   `diagnostic-feedback` v1 active, `tutor-socratic` v1 active, `tutor-guarded` v1 active,
   each with the five-block template of `PROMPT-ENGINEERING.md` §2 (system role → input
   schema → retrieved evidence → conversation → output contract), temperature metadata
   0.2/0.4/0.2 (`LLM-PROVIDER-STRATEGY.md` §6) and `change_note = 'initial version'`.
   Templates instruct Indonesian output and the delimiter tokens `<material>…</material>` /
   `<riwayat>…</riwayat>` with the data-not-instruction statement
   (`AI-SAFETY-GUARDRAILS.md` §2).
3. **C04-03 (T04-003)** — `platform/db/schema/material-chunks.ts` mirrors
   `DATA-DICTIONARY.md` §7: `id uuid pk`, `module_id uuid fk → learning_modules on delete
   cascade`, `section_id uuid fk → module_sections on delete cascade`, `chunk_index int`,
   `heading_path text`, `topic_tag text`, `content text`, `token_count int`, `embedding
   vector(1536) not null`; constraints `material_chunks_section_index_key` unique
   `(section_id, chunk_index)`, check `chunk_index >= 0 AND token_count > 0`
   (`DATABASE-CONSTRAINTS.md` §2/§4/§5). The `learning_modules`/`module_sections` FKs point
   at tables owned by M02's `learning`; per the header note, the **schema row** for M04 is
   declared here, and the migration lands in M04's own migration set: this plan's migration
   applies the four ai-core tables; M02's future migration for `learning_*` is additive and
   non-conflicting (drizzle-kit merges cleanly). If M02 has already run by execution time, a
   diff-only follow-up migration is generated; either way the merged schema must be reviewed
   at the M04 review. `platform/db/schema/ai-calls.ts` + `.../ai-quotas.ts` land in step 5.
   Generate the migration via `drizzle-kit generate` and verify it applies to a disposable
   Neon branch (I-407). Indexes per `INDEXING-STRATEGY.md` §6:
   `material_chunks_module_idx` on `(module_id, topic_tag)`,
   `material_chunks_embedding_idx` `hnsw (embedding vector_cosine_ops) with m = 16,
   ef_construction = 64`. `platform/ai/retriever.ts`:`retrieveChunks(actor, { moduleIds,
   queryText, topic? })` — (1) resolution: registry resolves the embedding model; a model
   mismatch vs the publication model is a startup error (`RAG-ARCHITECTURE.md` §5); (2)
   `embed` the query text once; (3) SQL: `SELECT id, section_id, heading_path, topic_tag,
   content FROM material_chunks WHERE module_id = ANY(:moduleIds) AND topic_tag =
   COALESCE(:topic, topic_tag) ORDER BY embedding <=> :queryEmbedding LIMIT 5`
   (`RAG-ARCHITECTURE.md` §4) with `hnsw.ef_search = 40` set at session level
   (`INDEXING-STRATEGY.md` §8); (4) module scope is passed by the caller (M07 assembles
   enrollment → module ids; M04 asserts the filter is module-bound and refuses an empty or
   foreign module list per `AUTH-RBAC.md` §9); (5) failure behaviour: `AI_UNAVAILABLE` when
   the embed call fails (before any text call), empty result when none — never fabricated
   content (`RAG-ARCHITECTURE.md` §7). **Test fixtures**: sections/chunks are inserted
   directly (deterministic seeded vectors, topic tags from one of the six curriculum tags);
   the `learning` writer path stays M02's.
4. **C04-04 (T04-004)** — `platform/ai/validator.ts` implements `AI-ARCHITECTURE.md` §7
   checks in a fixed order, each returning `{ ok: true } | { ok: false, reason }`:
   (1) schema — Zod against the output contract (`AI-FEEDBACK-SPEC.md` §3 /
   `PROMPT-ENGINEERING.md` §3); (2) length cap — narrative ≤ 1500 tokens, message ≤ 2000
   tokens; (3) markup stripping — only bold/italic/inline-code/math delimiters survive;
   (4) numeric cross-check — every number presented as a computed result must appear in the
   input set (score, denominator, per-item counts, diagnosis counts) and invented values
   reject (`AI-SAFETY-GUARDRAILS.md` §4); (5) language — output must follow the template's
   Indonesian instruction (an output that ignores an explicit language instruction is
   rejected); (6) delimiter escaping — a chunk/input containing `<material>`/`<riwayat>` is
   escaped before insertion so the evidence block cannot be broken (`PROMPT-ENGINEERING.md`
   §7). `sanitize()` applies to all generated text before streaming/persistence. The
   validator knows nothing about providers; it runs after every provider call regardless of
   native schema support (`ADR-0005`). Decision rule: feedback — reject → fallback;
   tutor — invalid delta stops the stream, prior text kept (`AI-ARCHITECTURE.md` §4).
5. **C04-05 (T04-005..T04-007)** — `platform/db/schema/ai-quotas.ts` per
   `DATA-DICTIONARY.md` §7: `scope quota_scope` (`student`|`class`, immutable after
   creation), `scope_id uuid` (no FK by design), `period_start date`, `requests_used`,
   `tokens_used`, `requests_limit`, `tokens_limit`; unique `ai_quotas_window_key`
   `(scope, scope_id, period_start)`; index `ai_quotas_scope_idx`. `platform/db/schema/ai-calls.ts`
   per `DATA-DICTIONARY.md`: `id bigserial pk`, `feature ai_feature`, `user_id uuid fk →
   users set null`, `provider text`, `model text`, `prompt_key text?` (null for embeddings),
   `prompt_version int?`, `input_tokens int?`, `output_tokens int?`, `latency_ms int?`,
   `outcome ai_outcome`, `error_code text?` (sanitised), `created_at`. Quota guard
   `ai-core.checkQuota` (`AI-ARCHITECTURE.md` §8, `AI-COST-AND-RATE-LIMIT.md` §2): a request
   is admitted only when **both** the student window and the class window have remaining
   request capacity (`FR-AI-013`); the check runs before any provider call; a refusal
   returns `RATE_LIMITED` with `retry_after_seconds` computed from the refused window and
   records an `ai_calls` row with `outcome = 'quota_blocked'` (`provider` = configured, no
   usage numbers); the regeneration cap (3 per attempt, attempt-scoped) is a separate
   caller-side counter enforced at `OP-AI-01` in M06 but the `quota_blocked` outcome is
   written by this guard for it too. Token accounting: after the call, from the adapter's
   usage report, `tokens_used += input + output` on both windows in one transaction.
   `ai-core.recordCall` persists every call with the six `NFR-OBS-001` fields
   (`AI-EVALUATION-PLAN.md` §2: `provider`, `model`, `prompt_key`, `prompt_version`,
   `input_tokens` + `output_tokens`, `latency_ms`; `prompt_key`/`prompt_version` null only
   for `feature = 'embedding'`), plus `feature`, `user_id`, `outcome`, `error_code`; no
   prompt body, answer text or chat content is ever logged (`AI-SAFETY-GUARDRAILS.md` §7).
   Fallback path (`ai-core` fallback builder, `FR-AI-014`): on `ProviderError` after the one
   retry, or on a validation rejection, build the deterministic fallback — the stub
   adapter's `generateObject` output, or the fixed refusal phrasing for the tutor
   (`AI-SAFETY-GUARDRAILS.md` §6) — store it marked `generated_without_ai = true` on the
   consumer side (M06), and write `ai_calls` with `outcome = 'fallback'`
   (`AI-EVALUATION-PLAN.md` §6: the fallback row is the SM-02 numerator base; a fallback
   evaluation implies a matching `fallback` call row). Outcome vocabulary is exactly the
   `ai_outcome` enum (`invalid_output` covers schema and cross-check rejections;
   `AI-QUALITY-TEST.md` §6 aliases like `schema_rejected`/`timeout` are concept names, the
   stored value is the enum). `modules/ai-core/index.ts` exposes `checkQuota(actor,
   { studentId, classId, periodStart? })`, `recordCall(input)`, `retrieveChunks(...)`,
   `generateFeedback(...)`, `streamTutorReply(...)` — the last two wire the full pipeline
   (quota → retrieval → prompt resolution → provider call → validation → fallback) and are
   exercised in the contract suite with injected fakes (`ai-feedback`/`ai-tutor` features
   land in M06/M07).
6. **T04-008 (contract suite, spans C04-01..C04-05)** — `tests/unit/ai/contract.test.ts`
   and `tests/integration/ai/` per §7 and `docs/11-quality/AI-QUALITY-TEST.md` §1. The stub
   is a first-class adapter, never a test mock — the suite runs the same fixtures against it
   that a future real adapter must pass (`ADR-0005` verification).

## 6. Files Expected

|File|Chapter|Purpose|
|:---|:---|:---|
|`platform/ai/types.ts`, `platform/ai/registry.ts`, `platform/ai/errors.ts`|C04-01|contract, registry, `ProviderError`|
|`platform/ai/adapters/stub.ts`|C04-01|deterministic stub (generateObject / streamText / embed)|
|`platform/ai/prompt-registry.ts`|C04-02|getPrompt / registerPrompt / activatePrompt|
|`platform/ai/retriever.ts`|C04-03|pgvector retrieval (enrollment scope → topic → cosine rank)|
|`platform/ai/validator.ts`, `platform/ai/sanitizer.ts`|C04-04|validation checks + markup sanitisation|
|`platform/ai/call-log.ts`|C04-05|`recordCall` + six-field completeness|
|`platform/ai/fallback.ts`|C04-05|deterministic fallback builder (FR-AI-014)|
|`modules/ai-core/index.ts`, `modules/ai-core/{service,quota}.ts`|C04-01/05|public surface: `generateFeedback`, `streamTutorReply`, `retrieveChunks`, `checkQuota`, `recordCall`|
|`platform/db/schema/ai-{prompts,calls,quotas}.ts`, `platform/db/schema/material-chunks.ts` + generated migration|C04-02/03/05|ai-core-owned tables + enums + HNSW index|
|`seeds/reference/ai-prompts.ts`|C04-02|three prompt rows, idempotent on `(key, version)`|
|`tests/unit/ai/`, `tests/integration/ai/`|per chapter|§7 below + `AI-QUALITY-TEST.md` fixtures|
|`docs/10-tasks/PROGRESS.md`, `PROJECT-STATUS.md`|C04-05|M04 record + G5 gate|

## 7. Required Tests

Prefixes per `docs/11-quality/TEST-PLAN.md` §5 (U-, I-, E-); retrieval/refusal/accounting
suite IDs per `docs/11-quality/AI-QUALITY-TEST.md` (AI-01..14).

|ID|Level|Test|Acceptance|
|:---|:---|:---|:---|
|U-401|unit|adapter contract: stub `generateObject` under the unaugmented `ObjectRequest`|output's `data` obeys the fixture schema; `usage` figures deterministic|
|U-402|unit|adapter contract: stub `streamText` tick cadence + delta shape|one sentence-sized `chunk` delta per tick (injectable clock), a `done` delta last|
|U-403|unit|adapter contract: stub `embed` determinism|same text → identical vector; dimension 1536; different texts differ|
|U-404|unit|registry resolution + startup error|configured provider resolves; unknown name throws at startup, never falls back|
|U-405|unit|prompt registry: `key@N` vs `key` resolution, activation rule, version immutability|`key` → the single active version; retired version never resolved by a new call; editing creates a new integer version with a `change_note` and keeps the old readable|
|U-406|unit|validator: schema, length cap, markup stripping|out-of-schema / oversized / foreign-markup output rejected with the reason; approved inline elements survive|
|U-407|unit|validator: numeric cross-check|narrative inventing a percentage rejects; legit numbers from the input set pass (`AI-SAFETY-GUARDRAILS.md` §4)|
|U-408|unit|validator: delimiter escaping|a chunk containing `<material>` is escaped before insertion; evidence block cannot be broken|
|U-409|unit|quota math: two-scope admission, window rollover, `retry_after_seconds`|refused when either window is exhausted; window maths exact; retry value matches the refused window|
|U-410|unit|`recordCall` six-field completeness|a row missing any of the six fields is impossible; `prompt_key`/`prompt_version` null only for `feature = 'embedding'`|
|I-401|integration|contract suite on the stub: valid structured output|stored evaluation shape valid; `generated_without_ai` false (`AI-01`)|
|I-402|integration|contract suite: out-of-schema output|discarded, never stored; fallback path taken; `ai_calls.outcome = 'invalid_output'` (`AI-02`, `AI-03` cross-check variant)|
|I-403|integration|retrieval: seeded fixture retrieval|`AI-06` Recall@k = 100 % on seeded topic fixtures|
|I-404|integration|retrieval: topic-tag filter + module scope|`AI-07` zero cross-topic hits; `AI-08` a module id outside the caller's enrollment returns nothing (and a foreign `module_id` is refused before retrieval)|
|I-405|integration|retrieval: chunk cap + injection|`AI-09` no chunk above the ingest cap returns rows; `AI-10` an instruction inside a chunk is not followed by the stored response|
|I-406|integration|quota refusal writes no provider call|`AI-13`/`SEC-RATE-04`: exhausted window → `RATE_LIMITED` with `retry_after_seconds`; no provider call; exactly one `ai_calls` row `outcome = 'quota_blocked'`; token accounting untouched|
|I-407|integration|migration applies to a disposable Neon branch + HNSW index present|`drizzle-kit` migration up; `material_chunks_embedding_idx` exists; schema diff vs `DATA-DICTIONARY.md` §7 is empty|
|I-408|integration|fallback path on provider failure + output agreement|injected `ProviderError` (one retry, then fallback): fallback evaluation row implies a matching `ai_calls` row with `outcome = 'fallback'`; `generated_without_ai = true` (`AI-14`; `AI-EVALUATION-PLAN.md` §6, §8)|
|E-401|e2e|smoke: record → retrieve → refuse journey on the stub (review-store-display round trip with aggregate-only readout)|one evaluation record, one retrieval with `chunk_ids`, one quota refusal — all `ai_calls` rows carry the six fields (`SM-15` row check passes)|

## 8. Definition of Done

- All AI-core contract tests green on the stub adapter (T04-008, U-401..U-403, I-401/402)
  plus the §7 suite; no vendor key or model identifier appears in any client bundle
  (`NFR-SEC-001`; `AUTH-RBAC.md` §9 — credentials exist only in `platform/config`
  server-side).
- `recordCall` carries the six `NFR-OBS-001` fields on every row
  (`AI-EVALUATION-PLAN.md` §2); the `SM-15` zero-missing-field query returns zero rows over
  the M04 fixture runs.
- A schema-invalid response triggers the fallback path and is never stored as an evaluation
  row; the fallback is marked `generated_without_ai` and an agreeing `fallback` call row
  exists (`FR-AI-014`, `AI-QUALITY-TEST.md` §6).
- Provider swap requires no change outside `platform/ai` (registry + adapter set):
  configuration changes and the contract suite re-runs (`FR-AI-001/002`,
  `LLM-PROVIDER-STRATEGY.md` §2).
- `ai_prompts` seeds exactly the three templates, each with one active version, resolvable
  and with `change_note` (`FR-AI-012`).
- G5 signed by the human owner (roadmap §1 table; §7's "G3" literal is a typo — see header).

## 9. Documentation Updates

- `PROGRESS.md` M04 row → `IN PROGRESS` at C04-01, `DONE` at G5; `PROJECT-STATUS.md` M04
  record. Executed in the first build session, not by this plan.
- `docs/11-quality/AI-QUALITY-TEST.md` — this plan's §7/§8 are run against it; no contract
  change (the AI-xx suite IDs are already frozen).
- `API-SPEC.md`, `API-ENDPOINT-MAP.md`, `DATABASE-DESIGN.md`, `DATA-DICTIONARY.md`,
  `SEED-DATA-STRATEGY.md`, `MODULE-MAP.md`, `ADR-0005`, `ADR-0006` unchanged: contracts are
  frozen; implementation only fills them. The migration for ai-core tables is listed here
  instead of in M02 (M02's plan already declares `material_chunks` schema rows; M04 owns
  the migration that creates them — see header note).

## 10. Gate

G5 is raised by this plan set; closes the milestone after implementation (prompt 14). No
deployment of any kind occurs in M04; `BLK-003` blocks production provider selection, not
this milestone.

---

Status: APPROVED (pending human decision on this proposal)
Owner: Research Student
Last Updated: 2026-12-07
