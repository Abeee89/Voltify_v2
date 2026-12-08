# M04 — Risks and Blockers

Milestone: M04 — AI Core
Purpose: the risks that could stop or degrade M04 and the status of project blockers as they
apply to this milestone.
Related: `docs/00-governance/BLOCKERS.md`, `docs/10-tasks/MILESTONE-ROADMAP.md` §7 (risks),
`docs/02-architecture/adr/ADR-0005`, `ADR-0006`, `docs/06-ai/LLM-PROVIDER-STRATEGY.md` §3,
`AI-COST-AND-RATE-LIMIT.md` §6, `docs/06-ai/AI-SAFETY-GUARDRAILS.md` §7,
`docs/11-quality/TEST-PLAN.md` §4.

## 1. Milestone Risks

|ID|Risk|Likelihood|Impact|Mitigation|
|:---|:---|:---|:---|:---|
|R-401|`BLK-003` never resolves a live provider, so real adapter behaviour stays under-specified|certain (blocker open)|live latency/cost/quality unknown; production selection deferred|the stub is a first-class adapter that exercises every pipeline path; contract suite + fallback floor (FR-AI-014) are the acceptance bar; `LLM-PROVIDER-STRATEGY.md` §5 lifecycle stands ready|
|R-402|provider swap breaks a caller (feature names a provider/model)|medium|FR-AI-001/002 violated|registry resolution only from config; the contract suite re-runs on every swap; no feature names a provider (`LLM-PROVIDER-STRATEGY.md` §3)|
|R-403|`material_chunks` FK targets (`learning_modules`, `module_sections`) or an embedding model mismatch silently mis-answers retrieval|medium (M02 not built at plan time)|wrong-context retrieval; startup/`CONFLICT` failures at execution|M04 owns the chunk table schema + migration; fixture inserts avoid the M02 writer dependency; model identity is registry-config and a mismatch is a startup error (`RAG-ARCHITECTURE.md` §5); I-407 asserts the schema diff|
|R-404|prompt versioning drift: a stored response loses its producing version, or a template edit rewrites history|medium|FR-AI-012 and SM-15 broken; traceability lost|immutable integer versions, `change_note` per version, activation rule; a stored response always records `prompt_key`/`prompt_version`; U-405/I-402 assert both|
|R-405|quota bypass or torn window ledger (double spend, restart reset, partial writes)|medium|budget overrun; FR-AI-013 violated|persisted `ai_quotas` with unique `(scope, scope_id, period_start)`; admission before any provider call; token accounting in one transaction; I-406 asserts no provider call on refusal|
|R-406|call-log leak: prompt body, answer text or chat content ends up logged|medium|NFR-OBS-001/SDD privacy violation|`recordCall` signature accepts only the eleven metadata fields; sanitised `error_code` only; `AI-SAFETY-GUARDRAILS.md` §7 rule enforced by review and the U-410 shape test|
|R-407|fallback path unreachable when providers are absent (single-provider mindset)|medium|FR-AI-014 floor not exercised|failure-injection fixtures (timeout, HTTP error) run against the stub in the contract suite; I-408 asserts the fallback row + outcome agreement|
|R-408|pgvector availability or HNSW tuning on Neon blocks retrieval|low|retrieval unavailable in production|Neon supports pgvector; HNSW params fixed by `INDEXING-STRATEGY.md` §6; I-407 verifies the index on a disposable branch|
|R-409|M02 publishes later and its own `material_chunks` migration conflicts with M04's|medium (M02 not built)|duplicate table / schema diff noise|M04's migration is the single creator of the four ai-core tables; if M02 runs first, a diff-only follow-up migration is generated and reviewed (plan header note); `DEPENDENCY-MAP.md` §1 records the split|

## 2. Project Blockers

|Blocker|Applies to M04?|State|
|:---|:---|:---|
|`BLK-001` (school curriculum validation)|no — chunk topic tags come from the module; CP references stay provisional and never assert an unsupplied fact|open|
|`BLK-002` (school materials for RAG)|no — corpus is platform-authored module content; `SM-03` records the limitation|open|
|`BLK-003` (LLM provider decision)|yes — blocks production provider selection and the live staging smoke, **not** the adapter interface, contract suite or stub|open|

`BLK-003` is handled as configuration, not a stop: the stub is the always-on default
(`LLM-PROVIDER-STRATEGY.md` §3), the contract suite defines the acceptance bar every real
adapter must pass, and a provider swap re-runs the suite with nothing else changing
(`ADR-0005` verification).

## 3. Escalation

A risk that materializes stops only its chapter: the issue, its impact and the proposed
recovery are recorded here and in `docs/10-tasks/PROGRESS.md`, then the human decides
(`AGENTS.md` §8 — blocking ambiguity). A materialized `R-409` is recorded as a task finding
and the conflicting migration is re-generated as a diff — a schema conflict is resolved at
the migration layer, never by editing `DATA-DICTIONARY.md`.

---

Status: APPROVED (pending human decision on this proposal)
Owner: Research Student
Last Updated: 2026-12-07