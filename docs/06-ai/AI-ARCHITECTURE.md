# AI Architecture

Stage: 6 — AI
Scope: the runtime shape of the AI subsystem — the service layer, the three modules that consume
it, the retrieval and validation pipeline, and the call lifecycle. This document binds the
decisions of ADR-0005 and ADR-0006 to concrete modules, tables and flows; it re-decides nothing.
Related: `SDD.md` §8, `MODULE-MAP.md` §3, `DATA-FLOW.md` §5–§7, `API-SPEC.md` §8, `AUTH-RBAC.md`
§9, `AI-SAFETY-GUARDRAILS.md`, `RAG-ARCHITECTURE.md`, `PROMPT-ENGINEERING.md`.

## 1. Responsibilities

| Component | Responsibility | Contract | Owner |
| :--- | :--- | :--- | :--- |
| Provider registry | Resolves the configured provider and model from server configuration; no feature names a provider | `FR-AI-001`, `FR-AI-002` | `platform/ai` |
| Adapter | Implements `generateObject`, `streamText` and `embed` over one provider SDK | `FR-AI-001`, ADR-0005 | `platform/ai` |
| Prompt registry | Versioned templates under `diagnostic-feedback`, `tutor-socratic`, `tutor-guarded`; a change creates a version | `FR-AI-012` | `platform/ai` |
| Context builder | Assembles module text, simulation snapshot, weak topics, guardrail flag under a token budget | `FR-AI-008` | `ai-tutor`, `ai-feedback` |
| Retriever | Cosine search over `material_chunks` restricted to approved sources | `FR-AI-003`, ADR-0006 | `platform/ai` |
| Validator | Schema validation, length caps, markup stripping, numeric cross-check | `FR-AI-011` | `platform/ai` |
| Quota guard | Pre-call counter check per student and per class | `FR-AI-013` | `platform/ai` |
| Call log | Provider, model, prompt version, token counts, latency, outcome | `NFR-OBS-001` | `platform/ai` |

Every capability is exposed as a function of `platform/ai`, which `ai-core` calls. `ai-core`
owns the domain-facing entry points; `platform/ai` owns the transport. `MODULE-MAP.md` §3 names
the public functions; this document names the pipeline inside them.

## 2. Layering

```mermaid
flowchart TD
    F[ai-feedback] --> C[ai-core]
    T[ai-tutor] --> C
    C --> P[platform/ai]
    P --> A1[Adapter: provider A]
    P --> A2[Adapter: provider B]
    P --> R[Retriever: pgvector]
    P --> V[Validator]
    P --> Q[Quota guard]
    C --> D[(Neon)]
    P --> D
    A1 -->|HTTPS, server-side| L[LLM]
    A2 -->|HTTPS, server-side| L
    R --> D
```

Rules, copied from `MODULE-MAP.md` §4 without change:

1. `ai-feedback` and `ai-tutor` never call `platform/ai` directly; they call `ai-core`, and
   `ai-core` is the only importer of `platform/ai`.
2. `platform/ai` never imports `modules/`; it is domain-agnostic (`SDD.md` §5).
3. `analytics` reads AI records through service functions only, never by joining across ownership
   boundaries.
4. Provider credentials exist only inside `platform/ai` configuration; nothing else holds them.

## 3. Call Pipeline (Feedback)

```mermaid
flowchart TD
    A[Attempt submitted and scored] --> B[ai-core.checkQuota]
    B -->|quota blocked| FB[Store fallback evaluation]
    B -->|allow| C[ai-core.retrieveChunks]
    C --> D[ai-core.generateFeedback]
    D --> E[Validator: schema + numeric cross-check]
    E -->|valid| S[Store evaluation with chunk ids and prompt version]
    E -->|invalid| FB
    FB --> N[notifications.notifyFeedbackReady]
    S --> N
```

The score is committed before this pipeline starts, so a failure here can never take the score
away (`DATA-FLOW.md` §6). A rejected response is never stored as an evaluation; the fallback
row is stored and counted against `SM-02`.

## 4. Call Pipeline (Tutor)

```mermaid
flowchart TD
    H[POST /api/v1/tutor/stream] --> G[Guardrail: attempt open?]
    G -->|open| G1[tutor-guarded-v1, hints only]
    G -->|closed| G2[tutor-socratic-v1]
    G1 --> Q[ai-core.checkQuota]
    G2 --> Q
    Q -->|blocked| RATE[Rate-limit frame, stream closes]
    Q -->|allow| C[Retrieve chunks by topic filter]
    C --> S[streamText with context]
    S --> V[Validate and sanitise deltas]
    V -->|invalid| STOP[Stop stream, keep prior text]
    S -->|done| PERSIST[Persist message pair + call record]
```

The guardrail query runs before prompt assembly (`API-SPEC.md` §8), so an open assessment's item
text never reaches a prompt. Streaming is persisted after completion so a conversation can be
resumed and `SM-03` can sample it (`DATA-FLOW.md` §7).

## 5. Adapter Contract

| Capability | Signature | Notes |
| :--- | :--- | :--- |
| Structured generation | `generateObject<T>({ schema, prompt, temperature? }) → { data, usage }` | Schema validated locally regardless of provider support (`ADR-0005`) |
| Streaming | `streamText({ prompt, temperature? }) → AsyncIterable<TextDelta>` | One delta per token or sentence chunk; the UI frames at sentence boundaries |
| Embedding | `embed({ texts }) → number[][]` | Called only at publication time, never per request (`ADR-0006`) |
| Failure | Provider timeout and 5xx raise the layer's `ProviderError` | One retry with a shorter context; then fallback (`SDD.md` §8.5) |

The interface is the lowest common denominator across providers. A provider-specific advanced
feature is used only inside its own adapter and only when it does not change the contract.

## 6. Context Budget

| Source | Upper bound | Rationale |
| :--- | :--- | :--- |
| Current module sections (rendered text) | 2 000 tokens | One page of the module a student is reading |
| Current simulation snapshot | 800 tokens | Parameter and result JSON, truncated to the active quantities |
| Retrieved chunks | 1 500 tokens | Five chunks at ≤ 300 tokens each |
| Weak topics list | 150 tokens | Topic tags plus mastery share per topic |
| Conversation history | 1 200 tokens | Last six turns, oldest-first truncation |
| Instruction and schema | fixed by the prompt | `PROMPT-ENGINEERING.md` §2 |

The budget is enforced by the context builder before the call. If the sum exceeds the model's
context window minus the output allowance, chunks are dropped first, then history; the current
page content and the question are never dropped.

## 7. Validation and Sanitisation

| Check | Applied to | Behaviour |
| :--- | :--- | :--- |
| Schema | Feedback narrative and remedial proposal | Reject; fallback |
| Length cap | Narrative ≤ 1 500 tokens, message ≤ 2 000 tokens | Reject; fallback for feedback, stop the stream for the tutor |
| Markup stripping | All generated text | Only the approved inline elements survive (bold, italic, inline code, math delimiters) |
| Numeric cross-check | Feedback narrative | Every number presented as a computed result must appear in the input set (`SDD.md` §8.2) |
| Prompt-injection defence | All retrieved and user text | Delimited as data; instructions in the system role (`AI-SAFETY-GUARDRAILS.md` §3) |
| Language | Feedback and tutor text | Indonesian by default; the validator rejects an answer that ignores an explicit language instruction |

## 8. Quota Guard

| Scope | Checked when | Blocked response |
| :--- | :--- | :--- |
| Student | Every tutor request and every evaluation | `RATE_LIMITED` with `retry_after_seconds` |
| Class | Every tutor request for a student of the class | Same, with the class window |
| Evaluation regeneration | Per attempt, 3 max | `RATE_LIMITED`, regeneration refused (`OP-AI-01`) |

The counter is persisted (`ai_quotas`) and the block happens before any provider call
(`FR-AI-013`). Token accounting is written after the call from the adapter's usage report.

## 9. Observability

| Field | Source |
| :--- | :--- |
| `feature` | `feedback`, `tutor`, `embedding`, `remedial` |
| `user_id` | Actor from the session |
| `provider`, `model` | Registry resolution |
| `prompt_key`, `prompt_version` | Prompt registry lookup |
| `input_tokens`, `output_tokens` | Adapter usage report |
| `latency_ms` | Measured around the adapter call |
| `outcome` | `success`, `invalid_output`, `provider_error`, `quota_blocked`, `fallback` |

Every AI call writes an `ai_calls` row (`NFR-OBS-001`); the evaluator reads these rows for
`SM-02` and `SM-15`. No call body, answer text or chat content is logged (`SDD.md` §11).

## 10. Test Obligations

| Test | Expectation |
| :--- | :--- |
| Adapter contract | A stub adapter passes the same fixtures as every real adapter (`ADR-0005` verification) |
| Fallback path | Injecting a provider failure stores a fallback row marked `generated_without_ai` |
| Numeric cross-check | A narrative that invents a number is rejected and never stored |
| Guardrail | An open attempt routes the tutor to `tutor-guarded@1` and the attempt id is logged |
| Quota | A quota-exhausted request is refused before the provider call, with `retry_after_seconds` |
| Prompt version | A stored response carries the exact template version that produced it |
| Chunk ids | A stored answer carries its chunk identifiers, or an explicit empty list |

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-05