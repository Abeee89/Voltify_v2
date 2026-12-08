# M04 — Test Plan

Milestone: M04 — AI Core
Purpose: the test run for M04. It follows `docs/11-quality/TEST-PLAN.md` §2 (milestone
suite) and §5 (test ID prefixes U-, I-, E-), and maps the roadmap §7 test strategy —
contract tests with a stubbed adapter; integration (quota refusal writes no provider call);
adversarial schema fixtures. Retrieval and refusal/accounting suites use the frozen IDs of
`docs/11-quality/AI-QUALITY-TEST.md` (AI-01..14).
Related: `IMPLEMENTATION-PLAN.md` §7, `docs/11-quality/TEST-PLAN.md`,
`docs/11-quality/AI-QUALITY-TEST.md`, `docs/06-ai/AI-EVALUATION-PLAN.md` §2, §6, §8,
`docs/03-data/DATABASE-CONSTRAINTS.md` §4, `docs/02-architecture/adr/ADR-0005`,
`ADR-0006`.

## 1. Suite

### 1.1 Unit (U-)

|ID|What|Acceptance|
|:---|:---|:---|
|U-401|adapter contract: stub `generateObject` output obeys the fixture schema; usage deterministic|data fits the schema; usage values identical across runs for the same input|
|U-402|adapter contract: stub `streamText` cadence and delta shape|one sentence-sized `chunk` delta per injected tick; `done` last|
|U-403|adapter contract: stub `embed` determinism and dimension|same text → identical vector of length 1536; different texts differ|
|U-404|registry resolution + startup error for an unknown configured name|configured provider resolves; unknown name throws at startup, never falls back|
|U-405|prompt registry: `key@N` vs `key` resolution, activation rule, version immutability, `change_note`|`key` → active version; retired version never resolved; edit creates next integer version, old stays readable|
|U-406|validator checks: schema, length cap, markup stripping|adversarial fixtures rejected with the reason; approved inline elements survive|
|U-407|numeric cross-check|invented percentage rejected; numbers from the input set pass|
|U-408|delimiter escaping|a chunk containing `<material>` is escaped; the evidence block cannot be broken|
|U-409|quota math: two-scope admission, window rollover, `retry_after_seconds`|refused when either window exhausts; retry value matches the refused window|
|U-410|`recordCall` six-field completeness invariant|a row missing any of the six fields is impossible; `prompt_key`/`prompt_version` null only for `feature = 'embedding'`|

### 1.2 Integration (I-)

|ID|Scenario|Expected outcome|
|:---|:---|:---|
|I-401|valid structured output through the full pipeline on the stub (AI-01)|stored evaluation shape valid; `generated_without_ai` false|
|I-402|out-of-schema / score-contradicting output (AI-02, AI-03)|discarded, never stored; fallback path taken; `ai_calls.outcome = 'invalid_output'`|
|I-403|seeded fixture retrieval (AI-06)|Recall@k = 100 % for the seeded topic fixtures|
|I-404|topic-tag filter + enrollment/module scope (AI-07, AI-08)|zero cross-topic hits; a foreign `module_id` is refused before retrieval; outside-enrollment module returns nothing|
|I-405|chunk cap + injection resistance (AI-09, AI-10)|no chunk above the ingest cap returns rows; an instruction inside a chunk is not followed|
|I-406|quota refusal writes no provider call (AI-13, SEC-RATE-04)|`RATE_LIMITED` with `retry_after_seconds`; no provider call; exactly one `ai_calls` row `outcome = 'quota_blocked'`; token counters untouched|
|I-407|migration + HNSW index on a disposable Neon branch|`drizzle-kit` migration up; `material_chunks_embedding_idx` present; schema diff vs `DATA-DICTIONARY.md` §7 empty|
|I-408|fallback on provider failure / out-of-schema (AI-14)|one retry then fallback; fallback evaluation row implies a `fallback` call row; `generated_without_ai` true; agreement with `AI-EVALUATION-PLAN.md` §6|

### 1.3 E2E (E-)

|ID|Journey|Expected outcome|
|:---|:---|:---|
|E-401|record → retrieve → refuse smoke on the stub: one evaluation record (AI-01 shape), one retrieval with stored `chunk_ids`, one quota refusal|the three `ai_calls` rows exist with the six fields each and the correct `outcome`s; the SM-15 zero-missing-field query returns zero rows over the journey|

## 2. Fixtures and Isolation

- Unit tests are pure-node: validator, registry, quota math and stub contract all run on
  fixture strings/objects, never the DB (`docs/11-quality/TEST-PLAN.md` §3).
- Integration runs on a disposable Neon branch with the demo tier of
  `SEED-DATA-STRATEGY.md` §3–§4; the AI fixtures insert `material_chunks` rows directly
  (deterministic seeded vectors, six-topic tags) — M02's `publishModule` is not a
  prerequisite (`DEPENDENCY-MAP.md` §1).
- Where a window matters (quota windows, stub ticks), the test injects a clock and asserts
  the override in setup.
- The stub is programmable per fixture where a real provider behaviour is needed (valid,
  out-of-schema, contradiction, timeout, HTTP error) via a fixture-configurable failure
  mode, per `AI-QUALITY-TEST.md` §1 — determinism is itself asserted (two runs,
  byte-identical outputs).

## 3. Reporting

Each run is captured in the M04 milestone test report in `docs/13-reports/` at closure
(prompt 14) with the PASS/FAIL/PARTIAL/BLOCKED/NOT RUN/DEFERRED vocabulary of
`TEST-STRATEGY.md` §6. A failing test blocks its chapter until green. The `AI-QUALITY-TEST.md`
offline harness runs on merge to `dev` (stub adapter) as part of this milestone's suite.

## 4. Non-Runs

The live provider smoke: executed at staging after `BLK-003` closes with the selected
provider using the same assertion scripts (`AI-QUALITY-TEST.md` §1) — recorded `NOT RUN
(BLK-003, owning milestone M04-post-blocker)`. `/api/v1/tutor/stream` origin/CSRF checks
(A-09), guardrail routing (AI-11/AI-12) and `chat_*` persistence belong to M07 and are
recorded `NOT RUN (owning milestone)`; `ai_evaluations` persistence is M06's
(I-401/I-402 cover the pipeline with fakes at the ai-core seam, never the M06 table).

---

Status: APPROVED (pending human decision on this proposal)
Owner: Research Student
Last Updated: 2026-12-07
