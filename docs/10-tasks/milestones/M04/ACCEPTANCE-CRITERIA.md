# M04 — Acceptance Criteria

Milestone: M04 — AI Core
Purpose: the measurable criteria the human reviews to close M04 (G5) and the exit gate G5.
Criteria follow `MILESTONE-ROADMAP.md` §7 and `docs/11-quality/ACCEPTANCE-CRITERIA.md` §1
(verified by a named method; a failing criterion blocks closure).
Related: `IMPLEMENTATION-PLAN.md` §8, `CHAPTER-MAP.md`, `TASK-BREAKDOWN.md`,
`docs/04-api/API-SPEC.md` §8, `docs/11-quality/TEST-PLAN.md` §2, §5,
`docs/11-quality/AI-QUALITY-TEST.md`, `docs/06-ai/AI-EVALUATION-PLAN.md` §2, §8.

## 1. Criteria

|ID|Criterion|Method|Passes when|
|:---|:---|:---|:---|
|AC-01|FR-AI-001/002 verified: provider swap needs no change outside the registry|config-swap review + U-404 + contract suite on the stub|changing `provider`/`model` in config leaves the same test suite green (stub run); no feature names a provider/model|
|AC-02|FR-AI-012 verified: prompt registry + versioning|U-405 + seed assertions|`key` resolves to the single active version; a retired version is never resolved by a new call; editing creates a new version with a `change_note` and keeps the old readable|
|AC-03|FR-AI-003 verified: RAG retrieval restricted to enrolled approved content|I-403..I-405 + I-407|Recall@k = 100 % on seeded fixtures; zero cross-topic hits; foreign/outside-enrollment module returns nothing; HNSW index present|
|AC-04|FR-AI-011 verified: schema-invalid response is never stored|I-402 + U-406..U-408|out-of-schema and cross-check-failing output is discarded, falls back, and writes no evaluation-shaped row; `ai_calls.outcome = 'invalid_output'`|
|AC-05|FR-AI-013 verified: quota + rate limits per student/class|U-409 + I-406|refused when either window is exhausted, before any provider call, with honest `retry_after_seconds`; no provider call on refusal|
|AC-06|NFR-OBS-001 verified: `recordCall` carries the six fields|U-410 + E-401 (SM-15 query)|zero `ai_calls` rows missing any of the six fields over the fixture runs; `prompt_key`/`prompt_version` null only for embedding rows|
|AC-07|FR-AI-014 verified: fallback path + outcome agreement|I-408|a provider failure (after one retry) or a rejected output stores the fallback marked `generated_without_ai` with a matching `fallback` call row; never presented as AI output|
|AC-08|NFR-SEC-001: no provider key in any bundle|bundle scan + config audit (`AUTH-RBAC.md` §9)|no key, no `NEXT_PUBLIC_` AI variable, no model identifier in any client bundle; credentials exist only in `platform/config`|
|AC-09|Contracts unchanged|`git diff` on `API-SPEC.md`, `API-ENDPOINT-MAP.md`, `DATABASE-DESIGN.md`, `DATA-DICTIONARY.md`, `SEED-DATA-STRATEGY.md`, `MODULE-MAP.md`, `ADR-0005`, `ADR-0006`|byte-identical; implementation only fills them (the ai-core migration is M04's own file)|
|AC-10|Progress records|`PROGRESS.md`, `PROJECT-STATUS.md` read|M04 row `DONE`; G5 outcome recorded|
|AC-11|M04 test report exists|`docs/13-reports/` file audit|suites, PASS/FAIL table, findings captured per `TEST-PLAN.md` §3; non-runs recorded with owning milestone|

## 2. Definition of Done (from MILESTONE-ROADMAP.md §7 + user decision)

- All AI-core contract tests green on the stub adapter (T04-008, U-401..U-403, I-401/402),
  plus the full §7 suite of `IMPLEMENTATION-PLAN.md`.
- `recordCall` carries all six `NFR-OBS-001` fields on every row; the SM-15 query returns
  zero missing-field rows.
- A schema-invalid response triggers the fallback path and is never stored; the fallback is
  marked `generated_without_ai` with an agreeing `fallback` call row.
- Provider swap = configuration + the adapter contract suite; no code change outside
  `platform/ai` (FR-AI-001/FR-AI-002).
- `ai_prompts` seeds exactly the three templates, each with one active version, resolvable,
  with `change_note` (FR-AI-012).
- No provider key or model identifier in any client bundle (NFR-SEC-001).
- G5 signed by the human owner (the roadmap §7 "G3" literal is a typo; roadmap §1 table row
  for M04 says G5 — recorded in `TASKS.md` §3 and `PROGRESS.md`).

## 3. Blockers

A criterion that cannot be measured because a blocker is open is reported `BLOCKED` with the
blocker id, never as passed (`SUCCESS-METRICS.md` §3). `BLK-003` applies to M04: the
production provider is not selected, so AC-01's live-provider leg and the staging smoke are
recorded `BLOCKED (BLK-003)` — the stub adapter, contract suite and fallback floor make every
other AC measurable today. `BLK-002` does not block M04: the corpus is platform-authored
module content (`KNOWLEDGE-BASE-STRATEGY.md` §1); `SM-03` records the corpus limitation.
`BLK-001` does not block M04: chunk topic tags come from the module, whose CP references
remain provisional.

---

Status: APPROVED (pending human decision on this proposal)
Owner: Research Student
Last Updated: 2026-12-07