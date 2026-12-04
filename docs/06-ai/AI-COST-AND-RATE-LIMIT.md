# AI Cost and Rate Limit

Stage: 6 — AI
Scope: the frozen usage buckets that protect the shared AI budget, the quota model that enforces
them, and the cost estimates that stay provisional until `BLK-003` closes. The buckets are
copied from `API-SPEC.md` §12 without re-derivation; the estimates are configuration defaults,
not commitments.
Related: `API-SPEC.md` §8 and §12, `DATA-DICTIONARY.md` `ai_quotas`, `FR-AI-013`,
`FR-ADMIN-004`, `OP-ADMIN-07`, `BLOCKERS.md` `BLK-003`, `LLM-PROVIDER-STRATEGY.md`.

## 1. Frozen Buckets (API-SPEC.md §12)

| Operation | Bucket | Enforcement |
| :--- | :--- | :--- |
| Tutor question | 20 per hour per student | Persisted counter, `ai_quotas` student scope |
| Tutor question (class) | Class quota per hour | `ai_quotas` class scope, shared by the class |
| Evaluation regeneration | 3 per attempt | Attempt-scoped counter (`OP-AI-01`) |
| Embedding calls | Internal; counted in tokens | Publication-time only, outside the student window |
| All AI writes | Inside the general write window (60/min) | Server action layer |

Every refusal carries `retry_after_seconds` computed from the counter window (`API-SPEC.md`
§12). The counters are persisted, so a redeploy never resets a student's remaining allowance.

## 2. Quota Model

| Scope | Key | Limits |
| :--- | :--- | :--- |
| Student | `(student, period_start)` | `requests_limit` = 20/h, `tokens_limit` = per-class budget share |
| Class | `(class, period_start)` | `requests_limit` = hourly class budget, `tokens_limit` = daily class budget |
| Validation | `OP-ADMIN-07` | `tokens_used >= requests_used × 200` must hold; a row violating it is flagged |

A request is admitted only when both the student and the class window have remaining capacity
(`FR-AI-013`). The token check uses the provider's reported usage after the call; the request
check runs before it, so a token overflow never blocks a legitimate next request.

## 3. Cost Estimate (Placeholder Until BLK-003)

| Line | Assumption | Estimate |
| :--- | :--- | :--- |
| Students | 30, one class cohort | [INFERENCE] — configurable per class |
| Tutor questions | 20/h/student ceiling, realistic 3–8/day | [INFERENCE] |
| Token per tutor turn | ~1 500 input + ~300 output | [INFERENCE] |
| Embeddings | One-time per module, negligible | [INFERENCE] |
| Provider price | Depends on `BLK-003`; matrix in `LLM-PROVIDER-STRATEGY.md` §1 | [INFERENCE] |

All values are `[INFERENCE]` until `BLK-003` closes and are stored as configuration defaults in
`ai_quotas`, never hard-coded. The thesis scale (one class) is what the class quota protects.

## 4. Admin Usage View (`OP-ADMIN-07`)

| View | Data |
| :--- | :--- |
| `RD-ADMIN-01` `/admin/ai` | Per-provider request count, token totals, failures, quota-flagged accounts for a date range (`FR-ADMIN-004`) |
| Exports | Aggregates only; no question text, no chat content, no individual narratives |
| Cost display | Token totals only; never a currency figure derived from an estimated price |

The view reads `ai_calls` and `ai_quotas` through `admin.getAiUsage` (`MODULE-MAP.md` §3) and
flags any scope that exceeded its window — the same check `OP-ADMIN-07` validates.

## 5. Throttling Responses

| Frame | When | Response |
| :--- | :--- | :--- |
| Tutor stream | Student or class window exhausted | `RATE_LIMITED` frame with `retry_after_seconds`; the stream closes before any provider call |
| Evaluation | Regeneration cap or quota | `RATE_LIMITED` with `retry_after_seconds`; the stored evaluation stands |
| Embedding | Never throttled at runtime | Publication-time only; retried by the publish transaction |

A client never sees a provider price or a raw quota number; the UI renders the wait in minutes
(`WIREFRAME-SPEC.md` §8) and the retry time.

## 6. Failover and Budget Policy

| Rule | Detail |
| :--- | :--- |
| Stub as fallback | The stub adapter is the deterministic fallback when the provider is down, not a second paid provider (`LLM-PROVIDER-STRATEGY.md` §3) |
| One retry | A provider failure retries once with a shorter context, then falls back (`SDD.md` §8.5); the retry counts against the window |
| Budget overrun | When a class window is exhausted the class is blocked for the window, never silently served from a different provider |
| Provider change | A provider swap is configuration plus the adapter contract suite (`LLM-PROVIDER-STRATEGY.md` §5); estimates are re-marked `[INFERENCE]` until `BLK-003` |

## 7. Test Obligations

| Test | Expectation |
| :--- | :--- |
| Persistence | A counter survives a restart; the same student is refused with the same `retry_after_seconds` |
| Two-scope admission | A request is refused when either the student or the class window is exhausted |
| Validation rule | `OP-ADMIN-07` flags a `tokens_used` row below `requests_used × 200` |
| No client cost data | No response payload contains a price, a raw counter or a provider name |
| Retry honesty | `retry_after_seconds` matches the counter window of the refused scope |

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-05