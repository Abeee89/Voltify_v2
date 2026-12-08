# M04 — Chapter Map

Milestone: M04 — AI Core
Purpose: the chapter boundaries of M04, each independently executable, each with a clear
entry and exit. Chapters follow `MILESTONE-ROADMAP.md` §7 and the task register `TASKS.md`
§M04 (T04-001..T04-008).
Related: `IMPLEMENTATION-PLAN.md`, `TASK-BREAKDOWN.md`, `DEPENDENCY-MAP.md`,
`docs/02-architecture/MODULE-MAP.md` §1, §3, `docs/06-ai/AI-ARCHITECTURE.md`,
`docs/02-architecture/adr/ADR-0005`, `ADR-0006`.

## 1. Chapter Table

|Chapter|Name|Entry (must already exist)|Exit (done when)|Files touched|
|:---|:---|:---|:---|:---|
|C04-01|Provider registry and adapters|`platform/config` (env validated, server-only), `platform/errors/app-error.ts` (M00/M01 contract)|contract interface `generateObject`/`streamText`/`embed` + registry + stub adapter in place; unknown provider name is a startup error; U-401..U-404 green|`platform/ai/{types,registry,errors}.ts`, `platform/ai/adapters/stub.ts`, `modules/ai-core/index.ts`, `tests/unit/ai/`|
|C04-02|Prompt registry and versioning|C04-01 (registry provider config), `platform/db` client (M00/M01 contract)|`ai_prompts` schema + migration generated and applied; `key@N`/`key` resolution, activation and immutability rules U-405 green; three seed rows present|`platform/db/schema/ai-prompts.ts` + migration, `platform/ai/prompt-registry.ts`, `seeds/reference/ai-prompts.ts`, `tests/`|
|C04-03|Retrieval (pgvector)|C04-01 (embed via registry), C04-02 (no hard dependency — retrieval seed integration), `platform/db`|`material_chunks` schema + HNSW index + migration; `retrieveChunks` enrollment-scoped topic-filtered cosine-rank LIMIT 5; I-403..I-405, I-407 green|`platform/db/schema/material-chunks.ts` + migration, `platform/ai/retriever.ts`, `tests/integration/ai/`|
|C04-04|Schema validation and sanitisation|none (pure functions)|six checks in fixed order, each `{ ok }|{ ok: false, reason }`; U-406..U-408 green; `sanitize()` applied to all generated text|`platform/ai/validator.ts`, `platform/ai/sanitizer.ts`, `tests/unit/ai/`|
|C04-05|Quota, rate limits and call log|C04-01 (provider call surfaces), C04-02 (prompt version in the log), C04-04 (fallback on rejected output), `platform/db`|`ai_quotas` + `ai_calls` schema + migration applied; two-scope admission + `retry_after_seconds`; `recordCall` six-field completeness; fallback path (FR-AI-014); U-409, U-410, I-406, I-408 green|`platform/db/schema/ai-{quotas,calls}.ts` + migration, `platform/ai/{call-log,fallback}.ts`, `modules/ai-core/{quota,service}.ts`, `tests/`|

## 2. Chapter Boundaries

|Chapter|Includes|Excludes|
|:---|:---|:---|
|C04-01|contract interface, registry, stub adapter, `ProviderError`, retry-once outer layer|every real provider adapter (post-`BLK-003`); feature code; AI pipeline stitches (M06/M07)|
|C04-02|`ai_prompts` table + enums/constraints, registry service, three seed templates|prompt content iteration after seed (M06/M07); new versions (version bump + `change_note`)|
|C04-03|`material_chunks` table + indexes + migration, retriever, query embedding, failure behaviour|chunk *creation* at publication (M02 writer) and `publishModule` (M02); context builder budget assembly (M07)|
|C04-04|six validation checks, sanitise, decision rule wiring (feedback reject → fallback; tutor delta → stream stop)|guardrail routing/session (M07); tutor context assembly (M07)|
|C04-05|quota guard + `ai_quotas`, `recordCall` + `ai_calls`, token accounting, fallback builder|`/api/v1/tutor/stream` route + OP-AI-01..04 action plumbing + `chat_*` persistence (M07); `ai_evaluations` + `generated_without_ai` persistence on the consumer side (M06); admin `/admin/ai` page and `admin.getAiUsage` aggregation (M06/M07)|

## 3. Executability Notes

- Chapters run C04-01 → C04-02 → C04-03 → C04-04 → C04-05. C04-04 (validator) is
  dependency-free and may run in parallel with C04-02/C04-03 in any session.
- C04-01 is the only provider chapter: every later chapter consumes its contract and
  registry, so it ends with the stub green.
- C04-02 and C04-03 are schema chapters; each ends with its migration generated and applied
  to a disposable branch. The schema steps are ordered so `ai_prompts` (C04-02) and
  `material_chunks` (C04-03) migrations merge into one applyable set.
- C04-05 is the last chapter: it needs the provider call surface (C04-01), the prompt
  version (C04-02) and the validator's reject decision (C04-04).
- M04 is independently executable: it owns the schema rows and migration for its four tables
  (`MODULE-MAP.md` §1); the `learning` writer dependency is provided by fixtures
  (`DEPENDENCY-MAP.md` §1), not by M02 having run. If M02 has run by execution time, a
  diff-only migration is generated instead (plan header note).
- A chapter that hits a blocking ambiguity stops and records it per `AGENTS.md` §8 before
  the human decides.

## 4. Traceability

|Chapter|Roadmap section|Tasks|Acceptance criterion|
|:---|:---|:---|:---|
|C04-01|§7 Chapters, C04-01|T04-001, T04-008|FR-AI-001, 002 verified; provider swap = config + contract suite|
|C04-02|§7 Chapters, C04-02|T04-002|FR-AI-012 verified; three templates seeded with one active version each|
|C04-03|§7 Chapters, C04-03|T04-003|FR-AI-003 verified; retrieval restricted to enrolled approved content|
|C04-04|§7 Chapters, C04-04|T04-004|FR-AI-011 verified; invalid output rejected and never stored|
|C04-05|§7 Chapters, C04-05|T04-005, T04-006, T04-007|FR-AI-013 + NFR-OBS-001 + FR-AI-014 verified|

---

Status: APPROVED (pending human decision on this proposal)
Owner: Research Student
Last Updated: 2026-12-07
