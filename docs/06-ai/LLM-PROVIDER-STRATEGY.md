# LLM Provider Strategy

Stage: 6 — AI
Scope: how the multi-provider requirement (`FR-AI-001`, `FR-AI-002`) is turned into a concrete
provider matrix, selection criteria, and the stub that unblocks development while `BLK-003` is
open. No provider key, model name or budget number in this document is a commitment; the values
are configuration defaults that `BLK-003` resolves, and the schema already fixed the embedding dimension
at 1536 (`DATA-DICTIONARY.md` `material_chunks.embedding`) so a provider change never touches
the table.
Related: ADR-0005, `BLOCKERS.md` `BLK-003`, `AI-COST-AND-RATE-LIMIT.md`, `TECH-STACK.md` §4.

## 1. Provider Matrix (Candidates)

| Provider | Adapter | Structured output | Streaming | Embedding (1536) | Notes |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Candidate A (e.g. OpenAI-compatible) | `openai-compatible` | Schema via JSON mode | Yes | Yes (text-embedding-3-small) | Default candidate; richest documentation |
| Candidate B (e.g. Google Gemini) | `gemini` | Schema via response schema | Yes | Yes (embedding-001) | Strong Indonesian text quality |
| Candidate C (e.g. Anthropic Claude) | `anthropic` | Schema via tool-use | Yes | No native 1536 — requires a compatible model | Prompt quality is high; embedding gap adds an adapter |
| Stub | `stub` | Yes (deterministic) | Yes (deterministic) | Yes (deterministic) | Ships always; used in dev, staging and tests |

The three candidates are deliberately named generically in this document: naming a single vendor
would contradict `FR-AI-002` and the open `BLK-003`. `AI-COST-AND-RATE-LIMIT.md` §3 re-evaluates
the matrix when the budget arrives.

## 2. Selection Criteria

| Criterion | Weight | Why |
| :--- | :--- | :--- |
| Indonesian text quality | high | Feedback and tutor prose must read naturally to Grade X students |
| Streaming latency | high | `NFR-PERF-003` (first token ≤ 3 s p95) |
| Schema support | medium | The adapter validates locally regardless; native support only saves tokens |
| Embedding availability | medium | A provider without a 1536 embedding model requires a second embedding endpoint |
| Cost per token | medium | Thesis budget; thresholds in `AI-COST-AND-RATE-LIMIT.md` §4 |
| Key management | low | Any provider satisfies `NFR-SEC-001` with server-only keys |

The decision is a server configuration value (`provider = "candidate-a"`), never a code change.
Swapping the active provider requires editing the configuration and re-running the adapter
contract suite; nothing else changes (`ADR-0005`).

## 3. Registry

```mermaid
flowchart LR
    CFG[Server configuration<br/>provider + model] --> REG[Provider registry]
    REG --> AD[A: adapter]
    REG --> BD[B: adapter]
    REG --> CD[C: adapter]
    REG --> ST[Stub adapter]
    AD --> IF[Common interface]
    BD --> IF
    CD --> IF
    ST --> IF
    IF --> F[ai-core]
```

| Rule | Detail |
| :--- | :--- |
| Resolution | One lookup by configured provider name; an unknown name is a startup error, not a runtime fallback |
| Models | Model identifiers are configuration per adapter; a feature never names a model |
| Credentials | Read only in `platform/config`, `server-only`; no `NEXT_PUBLIC_` variable exists (`TECH-STACK.md` §4) |
| Fallback across providers | Not in version 1: the stub is the fallback, and a second live provider doubles the failure surface for a thesis budget; recorded in `AI-COST-AND-RATE-LIMIT.md` §6 |

## 4. Stub Adapter

The stub is a first-class adapter with the same contract, not a mock bolted onto tests.

| Capability | Behaviour |
| :--- | :--- |
| `generateObject` | Returns a deterministic object derived from its input: feedback text assembled from the score, per-item correctness and the diagnosis strings of the chosen wrong options |
| `streamText` | Yields the text in sentence-sized deltas, one per 50 ms tick, so streaming UI, guardrail routing and persistence are exercised without a network |
| `embed` | Returns a deterministic vector from a seeded hash of the text, so publication-time indexing runs end to end |
| Marking | Every call writes `ai_calls` with `provider = 'stub'`, and demo evaluations carry `generated_without_ai = false` except where the fallback path is being demonstrated (`SEED-DATA-STRATEGY.md` §4) |

The stub satisfies `SM-15` (every call logs all six fields) in development, and it lets `SM-02`
and `SM-03` machinery run against deterministic text before a real provider exists.

## 5. Production Adapter Lifecycle

| Step | Gate |
| :--- | :--- |
| `BLK-003` closes: budget and provider account exist | Human decision, recorded in `BLOCKERS.md` |
| Adapter written against the interface; contract suite runs | Code review at the milestone that owns `ai-core` |
| Provider configuration set per environment | Deployment plan (stage 8) |
| One live smoke run of feedback and tutor on staging | G10 plan acceptance for the AI milestone |
| Old provider retired only after the new one passes the suite | `AI-COST-AND-RATE-LIMIT.md` §6 |

## 6. Prompt Model and Temperature

| Prompt key | Model role | Temperature | Notes |
| :--- | :--- | :--- | :--- |
| `diagnostic-feedback@1` | Structured generation | 0.2 | Scores and diagnoses are deterministic inputs; low temperature keeps the narrative stable |
| `tutor-socratic@1` | Streaming | 0.4 | Question-led tutoring benefits from slight variety |
| `tutor-guarded@1` | Streaming | 0.2 | Conservative by design; refusal phrasing matters more than variety |

Temperatures are prompt metadata, not adapter defaults, so they move with the version.

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-05