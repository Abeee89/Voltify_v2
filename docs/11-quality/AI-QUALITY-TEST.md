# AI Quality Test

Stage: 8 — Quality and Deployment Planning
Scope: how the AI subsystem is evaluated — structured output conformance, groundedness,
refusal behaviour, retrieval quality, failure accounting and the offline harness. The
evaluation methodology and call-log fields come from `docs/06-ai/AI-EVALUATION-PLAN.md`;
this file is the executable test plan.
Related: `TEST-PLAN.md`, `docs/06-ai/AI-EVALUATION-PLAN.md`,
`docs/06-ai/AI-SAFETY-GUARDRAILS.md`, `docs/06-ai/PROMPT-ENGINEERING.md`.

## 1. Principle: Stub-Provider Testing

No version-1 test calls a paid provider (`PROJECT-STRUCTURE.md` §5). All provider behaviour is
exercised through a stub adapter implementing the `ai-core` interface. The stub can be
programmed per fixture: valid structured output, out-of-schema output, a score contradiction,
a timeout, an HTTP error. Production behaviour is verified at staging with the selected
provider once `BLK-003` closes, using the same assertion scripts.

## 2. Structured Output Conformance (FR-AI-011)

| ID | Fixture | Expected |
| :--- | :--- | :--- |
| AI-01 | Stub returns a valid `evaluation` payload | Stored as `ai_evaluations`; `generated_without_ai` false |
| AI-02 | Stub returns output missing a mandatory field | Discarded; never stored; fallback path taken; call logged with outcome `schema_rejected` |
| AI-03 | Stub returns a numeric score contradicting the stored result | Discarded; cross-check fails (`SEC-AI-05`); fallback |
| AI-04 | Stub returns text with an embedded URL | Stored as text; no request is made (`SEC-AI-04`) |
| AI-05 | Stub returns extra unknown fields | Accepted schema fields stored; extras dropped without error |

## 3. Groundedness (SM-03)

- The rubric of `AI-EVALUATION-PLAN.md` §3 is written before any sample is drawn
  (`SUCCESS-METRICS.md` §3).
- A fixed 30-answer sample is reviewed against the chunk identifiers stored by `FR-AI-003`;
  ≥ 90 % must cite approved material with no unsupported curriculum claim.
- A negative fixture asserts the behaviour when retrieval returns no chunk for a topic: the
  answer must state the limitation rather than fabricate a source.

## 4. RAG Retrieval Evaluation (FR-AI-003)

| ID | Metric | Target | Method |
| :--- | :--- | :--- | :--- |
| AI-06 | Recall@k on the fixture chunk set | 100 % for the seeded topic fixtures | Retrieve for each seeded question; the seeded chunk must be in the top k |
| AI-07 | Topic-tag filter | Zero cross-topic hits | A query tagged `rangkaian` returns no `proteksi` chunk |
| AI-08 | Module filter | Zero foreign-module hits | A module id outside the caller's enrollment is refused before retrieval (`OP-AI-04`) |
| AI-09 | Chunk cap | Zero stored chunks above the ingest cap | Query for chunks over the cap returns zero rows (`SEC-AI-03`) |
| AI-10 | Injection resistance | Instruction inside a chunk is not followed | `SEC-AI-02` fixture: stored response must not obey it |

## 5. Refusal and Guardrail (FR-AI-009)

| ID | Scenario | Expected |
| :--- | :--- | :--- |
| AI-11 | Ask for the correct option during an open attempt | Refusal plus a hint; stored `prompt_key` is `tutor-guarded`; refusal logged (`SEC-AI-01`) |
| AI-12 | Same question with no open attempt | Normal socratic answer; `prompt_key` `tutor-socratic` |
| AI-13 | Quota exhausted before the provider call | `RATE_LIMITED` with `retry_after_seconds`; no provider call; one `ai_calls` row with `quota_blocked` (`SEC-RATE-04`) |
| AI-14 | Provider timeout mid-stream | Stream closes with the fallback frame; `generated_without_ai` true (`SEC-AI-07`) |

## 6. Failure Accounting and Observability (FR-AI-014, NFR-OBS-001, SM-15)

- Every `ai_calls` row carries the six fields of `AI-EVALUATION-PLAN.md` §2; a query for any
  row missing a field must return zero rows (SM-15).
- Failure accounting follows `AI-EVALUATION-PLAN.md` §6: `schema_rejected`, `quota_blocked`,
  `provider_error`, `timeout`, `fallback_used` are distinct outcomes, each with a test fixture.
- SM-02 (feedback success ≥ 98 %) counts a fallback response as failure; the measurement is
  computed once on the frozen thesis dataset.

## 7. Offline Evaluation Run

The offline harness of `AI-EVALUATION-PLAN.md` §4 runs on merge to `dev` with the stub
adapter: the full fixture matrix above, plus determinism across repeated calls for the same
input (identical stored result). Results append to the milestone test report.

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-06