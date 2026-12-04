# ADR-0005: Provider-Independent AI Layer with Adapter and Prompt Registries

Stage: 2 — Architecture
Date: 2026-12-05
Decision status: Accepted at G2 (2026-12-05); provider selection remains server configuration, blocked by `BLK-003`

## Context

`AGENTS.md` §3 and §5 require a provider-independent AI service layer with multiple providers,
server-only credentials, structured output, prompt versioning and graceful failure. The
provider itself is undecided (`BLK-003`), and the thesis budget is unknown, so the design must
let the provider change without touching a feature. Two features consume the layer: diagnostic
feedback (`FR-AI-004`–`FR-AI-006`) and the tutor (`FR-AI-007`–`FR-AI-009`).

## Decision

Define one interface with three capabilities, and implement it per provider:

```
generateObject<T>(req: ObjectRequest<T>): Promise<ObjectResult<T>>
streamText(req: StreamRequest): AsyncIterable<TextDelta>
embed(req: EmbedRequest): Promise<Embedding[]>
```

- A registry resolves the configured provider and model from server configuration; a feature
  never names a provider.
- A prompt registry stores templates under a versioned key (`diagnostic-feedback@1`,
  `tutor-socratic@1`, `tutor-guarded@1`); editing a template creates a new version, and every
  stored response records the version that produced it (`FR-AI-012`).
- Every call writes a row with provider, model, prompt version, input and output token counts,
  latency and outcome (`NFR-OBS-001`).
- Validation is the layer's responsibility: schema check, length cap, markup stripping and the
  numeric cross-check of `SDD.md` §8.2.
- Failure policy: one retry with a reduced context, then the deterministic fallback
  (`FR-AI-014`).

## Alternatives Considered

| Alternative | Advantages | Disadvantages | Verdict |
| :--- | :--- | :--- | :--- |
| Call one provider SDK directly from features | Least code today | Locks the thesis to one vendor; credential handling spreads; violates `FR-AI-001` | Rejected |
| Aggregate through a model gateway service | One key for many models, simple failover | Extra intermediary in the data path, extra cost, and a second place where credentials live; does not remove the need for an adapter | Rejected |
| Orchestration framework (LangChain-style) | Retrieval and agent helpers built in | Large dependency surface for two flows; obscures token accounting, which `NFR-OBS-001` requires | Rejected |
| Adapter interface plus registries (chosen) | Provider swap is configuration; prompt versions and call metadata are first-class; testable with a stub adapter | Some glue code per provider | Accepted |

## Consequences

- Positive: the blocked provider decision does not block the rest of the architecture; the stub
  adapter unblocks tests today.
- Positive: prompt changes are auditable and a regression can be traced to a version.
- Negative: the lowest common denominator across providers constrains what a specific provider's
  advanced feature can be used for; features must be designed against the interface, not a vendor.
- Negative: structured output must be validated locally even when a provider supports native
  schema enforcement, because not every provider does.

## Verification

- Contract tests run every adapter against the same fixtures; a stub adapter is used in CI.
- A failure-injection test proves the fallback row is written and marked as generated without AI.
- A prompt-version test proves that storing a response records the exact template version.
- The `SM-02` query counts fallback rows as failures, as the metric requires.

## References

`SDD.md` §8; `SYSTEM-ARCHITECTURE.md` §3.2; `PRD.md` `FR-AI-001`, `FR-AI-002`,
`FR-AI-011`–`FR-AI-014`; `BLOCKERS.md` `BLK-003`; `AGENTS.md` §5.

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-05