# AI Evaluation Plan

Stage: 6 — AI
Scope: how AI quality is measured against the success metrics, when, and from which stored data.
Every claim below is reproducible from stored rows; the measurement method is fixed before the
data is collected, so the sample cannot be selected to fit the result (`SUCCESS-METRICS.md` §3).
Related: `SUCCESS-METRICS.md` (§1: SM-02, SM-03, SM-10, SM-15), `DATA-DICTIONARY.md` §7
(`ai_calls`, `ai_evaluations`, `chat_messages`), `AI-COST-AND-RATE-LIMIT.md`, `BLOCKERS.md`.

## 1. Metrics and Their Sources

| Metric | Definition | Source | Computed when |
| :--- | :--- | :--- | :--- |
| SM-02 | AI feedback generation success ≥ 98 %; a fallback counts as failure | `ai_evaluations.generated_without_ai` over attempts with at least one wrong answer | Once, after the posttest window closes, on the frozen dataset |
| SM-03 | ≥ 90 % of a fixed 30-answer sample grounded in approved material | `chat_messages.chunk_ids` versus rubric review | Manual review of the frozen sample |
| SM-10 | First streamed token ≤ 3 s at p95 | `ai_calls.latency_ms` for `feature = 'tutor'` success rows | After the teaching window, on the frozen dataset |
| SM-15 | 100 % of AI calls log provider, model, prompt version, tokens, latency | `ai_calls` rows missing any of the six fields | Continuous; a missing field fails the gate immediately |

## 2. Call-Log Fields (SM-15)

The six fields are those of `NFR-OBS-001`: `provider`, `model`, `prompt_key`, `prompt_version`,
`input_tokens` + `output_tokens`, `latency_ms`. A row is complete only when all six carry a
value; `prompt_key`/`prompt_version` are `null` for embedding calls, which is the one permitted
exception and is checked separately.

## 3. Groundedness Rubric (SM-03)

| Criterion | Pass when |
| :--- | :--- |
| Citation match | Every curriculum claim in the answer appears in the stored chunk ids of that turn, or the claim is an explicit refusal |
| No unsupported claim | No statement of a fact, formula or standard outside the cited chunks |
| No fabricated reference | No heading path is cited that is not a stored chunk of the turn |
| Blocker honesty | While `BLK-002` is open, the sample draws only from platform-authored content and the limitation is recorded with the result |

The rubric is written before the sample is drawn. The sample: 30 answers fixed at review time —
ten page-grounded, ten simulation-handoff, ten guarded-mode, all from stored `chat_messages`.

## 4. Offline Evaluation

```mermaid
flowchart TD
    FIX[Frozen fixture set] --> STUB[Stub adapter run]
    FIX --> PROD[Staging run on same inputs]
    STUB --> DIFF[Output diff]
    PROD --> DIFF
    DIFF --> REV[Human review vs rubric]
    REV --> REC[Record with prompt version]
    REC --> ACT[Activate or reject version]
```

| Practice | Detail |
| :--- | :--- |
| Fixture set | The five-input smoke set per prompt key (`PROMPT-ENGINEERING.md` §6), frozen before evaluation |
| Determinism baseline | The stub must reproduce its outputs byte-for-byte across runs; a diff here is a defect in the stub, not a model change |
| Staging run | The same fixtures run against the configured provider; outputs stored with the prompt version |
| Review | A human reviews diffs against the rubric and records the outcome with the version; a failed review blocks activation |
| Guardrail probe | Each run includes the live-item guarded-mode probe (`PROMPT-ENGINEERING.md` §6) |

## 5. Live Evaluation Windows

| Window | Computed |
| :--- | :--- |
| Teaching period | No metric is finalised; SM-10 is watched as an operational signal |
| After posttest window closes | SM-01, SM-02, SM-04, SM-06 and SM-10 are computed once on the frozen dataset (`SUCCESS-METRICS.md` §3) |
| Continuous | SM-15 is checked per batch; a breach fails the gate immediately |
| Blocker open | A metric that cannot be measured is reported `BLOCKED`, never passed (`SUCCESS-METRICS.md` §3) |

## 6. Failure Accounting

| Outcome | Counts against SM-02? |
| :--- | :--- |
| `success` | no |
| `invalid_output` (schema or cross-check rejection) | yes |
| `provider_error` after the retry | yes |
| `quota_blocked` | no — the request never reached the model; it is reported separately against `FR-AI-013` |
| `fallback` (row stored `generated_without_ai`) | yes, and the row is the numerator base |

`ai_calls.outcome` and `ai_evaluations.generated_without_ai` must agree: a fallback evaluation
row implies a `fallback` call row for the same attempt.

## 7. Reporting

| Report | Contents | When |
| :--- | :--- | :--- |
| Milestone test report | SM-15 gate, adapter contract suite, stub determinism | Per AI milestone (G10 gate) |
| Thesis results | SM-02, SM-03, SM-10, SM-04 with the frozen dataset and the rubric | After the posttest window |
| Blocker notes | Which metrics were `BLOCKED` and why | With every report while a blocker is open |

## 8. Test Obligations

| Test | Expectation |
| :--- | :--- |
| Field completeness | A query for `ai_calls` rows missing any of the six fields returns zero after any AI-feature run |
| Outcome agreement | No `ai_evaluations.generated_without_ai = true` row lacks a matching `fallback` call row |
| Stub determinism | Two runs of the fixture set produce byte-identical outputs |
| Sample fixed | The 30-answer sample is selected by a recorded rule before review (ten per mode), and the selection is stored |
| Blocker marker | While `BLK-002` is open, the SM-03 report carries the corpus limitation |

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-05