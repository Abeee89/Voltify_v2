# C04-05 Implementation Report: Quota, Rate Limits and Call Log

**Chapter:** C04-05 (T04-005..T04-007, `FR-AI-013`, `NFR-OBS-001`, `FR-AI-014`)
**Milestone:** M04 — AI Core
**Date:** 2026-12-20
**Status:** COMPLETE for C04-05 scope; the M04 gate remains open

## 1. Summary

Implemented the persisted quota guard, the append-only AI call log and the deterministic fallback,
then wired the two ai-core pipelines around them:

| Task | Delivered |
| :--- | :--- |
| T04-005 | `ai_quotas` schema and `checkQuota`: two-scope admission, one UTC-day window, request reservation at admission, `quota_blocked` call row, post-call token accounting |
| T04-006 | `ai_calls` schema and `recordCall`: six `NFR-OBS-001` fields enforced by one constructor, `prompt_key`/`prompt_version` null only for embeddings |
| T04-007 | Deterministic feedback fallback (`FR-AI-014`), fixed tutor refusal phrases, feedback and tutor pipelines with retry, validation and fallback ordering |

The user decision point is recorded in §8: `API-SPEC.md` §12 and
`AI-COST-AND-RATE-LIMIT.md` §1 freeze hourly tutor buckets, while the approved schema stores a
`date` window and the approved environment names are `AI_QUOTA_STUDENT_DAILY` /
`AI_QUOTA_CLASS_DAILY`. The implementation follows the schema and environment (one UTC day) and
flags the conflict rather than changing either contract silently.

## 2. Files Created

| File | Purpose |
| :--- | :--- |
| `platform/db/schema/ai-quotas.ts` | `quota_scope` enum; `ai_quotas` table, `ai_quotas_window_key`, `ai_quotas_scope_idx` |
| `platform/db/schema/ai-calls.ts` | `ai_feature`/`ai_outcome` enums; `ai_calls` table, three indexes, `user_id` FK `ON DELETE SET NULL` |
| `platform/ai/quota.ts` | Pure window maths: `utcPeriodStart`, `nextPeriodStart`, `retryAfterSeconds`, `quotaTokenLimit`, `admitQuota`, `remainingRequests` |
| `platform/ai/call-log.ts` | Pure six-field constructor: `callLogInputSchema`, `buildCallLogRow`, `sanitizeErrorCode`, `AiCallRow` |
| `platform/ai/fallback.ts` | `buildFeedbackFallback`, `TUTOR_REFUSALS`, `tutorRefusal` |
| `modules/ai-core/types.ts` | `AiActor`, `RetrievedChunk`, `PromptTemplate`, `QuotaFeature` |
| `modules/ai-core/quota.ts` | DB guard `checkQuota`, `accountQuotaTokens` |
| `modules/ai-core/call-log.ts` | DB `recordCall` |
| `modules/ai-core/service.ts` | `generateFeedback`, `streamTutorReply` pipelines over injected `AiCoreDeps` |
| `platform/db/migrations/0006_normal_marvel_apes.sql` + `meta/0006_snapshot.json` | Generated migration: AI enums, `ai_calls`, `ai_prompts`, `ai_quotas`, plus the missing `simulations` / `simulation_attempts` tables |
| `tests/unit/ai/quota.test.ts` | U-409 |
| `tests/unit/ai/call-log.test.ts` | U-410 |
| `tests/unit/ai/fallback.test.ts` | `FR-AI-014`, fixed refusals |
| `tests/unit/ai/pipeline.test.ts` | I-406/I-408 contract shapes with injected fakes |
| `docs/10-tasks/milestones/M04/IMPLEMENTATION-C04-05.md` | This report |

## 3. Files Modified

| File | Change | Reason |
| :--- | :--- | :--- |
| `platform/db/schema/index.ts` | Exported `aiQuotas`, `aiCalls` and their enums/types | `db` and `drizzle-kit` load through this barrel |
| `platform/db/schema/ai-prompts.ts` | `id` → `uuid`, real `ai_prompts_key_version_key`, `ai_prompts_one_active`, `ai_prompts_active_idx` | The C04-02 file deviated from `DATA-DICTIONARY.md` §7 and `INDEXING-STRATEGY.md` §6; generating the migration would have frozen the deviation |
| `platform/ai/prompt-registry.ts` | `key` resolution filters `is_active = true` | `key` must resolve the active version (`PROMPT-ENGINEERING.md` §1); the prior query took an arbitrary row |
| `modules/ai-core/index.ts` | Public surface re-bound to the DB guard, call log, retriever, prompt registry and pipelines; optional complete `AiCoreDeps` for the contract suite | C04-05 wiring |
| `platform/db/migrations/meta/_journal.json` | Added migration 0006 entry | `drizzle-kit generate` |
| `docs/10-tasks/PROGRESS.md` | M04 row → 5 of 5 chapters implemented; next action is the M04 report and G5 | Progress log |

## 4. Implementation Details

### 4.1 Schema

- `ai_quotas` follows `DATA-DICTIONARY.md` §7 exactly: `uuid` PK, `scope quota_scope`,
  `scope_id uuid` with no FK by design, `period_start date`, four counters/limits. The unique
  `ai_quotas_window_key (scope, scope_id, period_start)` is the concurrency guard; the
  `ai_quotas_scope_idx` matches `INDEXING-STRATEGY.md` §6.
- `ai_calls` uses `bigserial`, the five-value `ai_outcome` enum, the four-value `ai_feature`
  enum, `created_at timestamptz default now()`, and `user_id → users.id ON DELETE SET NULL`
  (`DATABASE-CONSTRAINTS.md` §3). Its three indexes match `INDEXING-STRATEGY.md` §6, including
  the partial `ai_calls_outcome_idx` for non-success rows.
- `ai_prompts` now uses a `uuid` primary key and the two documented unique constraints plus the
  active-key index. The column property names stay `isActive`/`changeNote` so the existing seed
  and registry keep working.

### 4.2 Quota guard

`checkQuota(actor, { studentId, classId, feature, periodStart?, now? })`:

1. A student may only check their own quota; a teacher or administrator may check any student.
   A student on another id is `FORBIDDEN`.
2. The window key is the current UTC day. A caller-supplied `periodStart` is accepted only when
   it equals that day, so an old window cannot buy capacity.
3. One transaction upserts the student and class rows (`ON CONFLICT DO NOTHING`), selects both
   `FOR UPDATE`, and applies `admitQuota`.
4. Admitted: one request is added to both `requests_used` counters. Reserving at admission is
   what stops two concurrent requests from both taking the last slot.
5. Refused: one `ai_calls` row is written in the same transaction with
   `outcome = 'quota_blocked'`, the configured provider/model, `error_code = 'RATE_LIMITED'`,
   the student as `user_id`, and no usage numbers. Both counters stay untouched.

`admitQuota` checks the student window first, then the class window; a stale `period_start`
counts as zero used. `retry_after_seconds` is `ceil` of the time to the next UTC midnight, with
a floor of 1 second.

`accountQuotaTokens` adds `input_tokens + output_tokens` to both rows of the period in a single
`UPDATE`, requiring exactly two updated rows. Token capacity is not an admission check
(`AI-COST-AND-RATE-LIMIT.md` §2).

### 4.3 Call log

`buildCallLogRow` is the only constructor of an `ai_calls` row and rejects every partial row:

| Feature / outcome | Prompt fields | Token fields + latency |
| :--- | :--- | :--- |
| `embedding` | must be absent (stored null) | required |
| `quota_blocked` | optional, but key and version together | must be absent (stored null) |
| every other outcome | required, together | required |

`error_code` is reduced to one machine token: control characters and newlines collapse to
spaces, the value is trimmed and capped at 120 characters. `.strict()` rejects unknown keys, so
a prompt body, answer text or chat content cannot be added to the log silently
(`AI-SAFETY-GUARDRAILS.md` §7).

### 4.4 Fallback

`buildFeedbackFallback` assembles the summary from stored numbers only (score, maximum, correct
count, total, derived wrong count), quotes each recorded wrong-option diagnosis verbatim, copies
the derived weak topics, and builds at most two recommendations from caller-supplied targets
(module covering the weakest topic, then its simulation). The output passes
`validateFeedbackOutput` with the same numeric set. Tutor refusals are the four fixed sentences
of `AI-SAFETY-GUARDRAILS.md` §6.

### 4.5 Pipelines

`generateFeedback` and `streamTutorReply` run quota → retrieval → prompt → provider → validation
→ fallback over `AiCoreDeps`, so the contract suite injects a programmable provider and captures
the call rows without a database.

- Feedback: quota refusal returns `RATE_LIMITED` with the refused scope and retry, before
  retrieval or provider. A provider failure retries once with the attempt block only (the
  material block is dropped), then writes `provider_error` and a matching `fallback` row and
  returns the deterministic payload. A rejected output writes `invalid_output` and a matching
  `fallback` row; the rejected payload is never returned.
- Tutor: quota refusal closes before retrieval. No retrieved chunk yields the fixed
  no-retrieval refusal and one `fallback` row. A provider failure retries once only if nothing
  reached the student; otherwise the stream stops. `TutorStreamValidator` stops and keeps prior
  text on an invalid delta. A completed stream is finalized for language, then records `success`.
- Provider-reported usage is accounted after the call. Streaming has no usage field in the
  provider contract (`platform/ai/types.ts`), so tutor token figures use `estimateTokens`; this
  limitation is recorded in §8.

## 5. Tests Executed

| Command | Result |
| :--- | :--- |
| `npx vitest run tests/unit/ai/quota.test.ts tests/unit/ai/call-log.test.ts tests/unit/ai/fallback.test.ts tests/unit/ai/pipeline.test.ts` | **PASS** — 4 files, 42 tests |
| `npx vitest run tests/unit/ai` | **PARTIAL** — 5 files passed, 2 failed, 70/74 tests passed; the four failures are the pre-existing C04-01 stub fixtures and the prompt-registry collection failure |
| `npx tsc --noEmit` | **PARTIAL** — the same five pre-existing errors outside M04; no error in a C04-05 file |
| `npx eslint` on every changed TypeScript file | **PASS** — 0 errors, 0 warnings |
| `npx drizzle-kit generate` | **PASS** — created `0006_normal_marvel_apes.sql` |
| `npx drizzle-kit check` | **PASS** — `Everything's fine` |
| Database-backed I-406 / I-408 | **BLOCKED** — no `DATABASE_URL`; the pipeline contract shapes run with fakes instead |

### U-409 (9 tests)

Two-scope admission, student-first refusal, class-only refusal, zero limits, stale-window
rollover, current-window exhaustion with a rolled class window, exact UTC retry seconds, and the
`OP-ADMIN-07` token floor.

### U-410 (18 tests)

Complete row mapping; each of the six fields rejected when missing; fallback prompt identity;
embedding null prompt fields and rejection of prompt identity; `quota_blocked` without usage and
rejection of usage; prompt key/version pairing; non-positive version; unknown key rejection;
error-code sanitisation; outcome enum rejection.

### I-406 / I-408 contract shapes (7 tests)

Quota refusal returns `RATE_LIMITED` with no provider/retrieval call; a tutor stream closes with
a `rate_limited` frame; success records one row and accounts usage; provider failure retries once
then writes `provider_error` + `fallback`; invalid output writes `invalid_output` + `fallback`
and returns the fallback; no-retrieval refusal writes one `fallback` row; a valid stream yields
the accepted chunks and records `success`.

## 6. Test Results

```
tests/unit/ai/quota.test.ts       9 passed
tests/unit/ai/call-log.test.ts   18 passed
tests/unit/ai/fallback.test.ts    8 passed
tests/unit/ai/pipeline.test.ts    7 passed
                                 42 passed
```

```
Test Files  2 failed | 5 passed (7)
     Tests  4 failed | 70 passed (74)
```

The four failures are unchanged from C04-04:

| Test | Failure |
| :--- | :--- |
| U-401 feedback assembly | `perItemCorrectness` is empty for the fixture prompt |
| U-401 determinism | `Math.random()` in the stub output builder |
| U-402 cadence | `splitIntoSentences` removes the full stop the fixture asserts |
| U-404 resolution | `resolveProvider()` needs environment values absent from the test process |

`prompt-registry.test.ts` remains BLOCKED at collection: its module-scope `db` import throws
`EnvError` for `DATABASE_URL`, `AUTH_SECRET` and `AI_API_KEY`.

## 7. Typecheck Errors (Pre-existing, Outside M04)

| File | Error |
| :--- | :--- |
| `app/(student)/siswa/simulasi/[simId]/actions.ts:3` | `TS2307` — cannot find `@/platform/auth` |
| `modules/simulation/service.ts:115` | `TS2339` — `module_id` does not exist on the simulations row |
| `platform/db/seed/reference.ts:424,430` | `TS2304` — cannot find `simulations` |
| `platform/db/seed/reference.ts:426` | `TS2554` — expected 1 argument, got 0 |

## 8. Known Issues and Decisions

1. **Hourly vs daily quota window (needs a human decision).**
   `API-SPEC.md` §12 and `AI-COST-AND-RATE-LIMIT.md` §1 freeze 20 tutor requests per hour per
   student plus a class hourly bucket. The approved `ai_quotas.period_start` is a `date`
   (`DATA-DICTIONARY.md` §7), which cannot represent an hour, and the approved configuration
   names are `AI_QUOTA_STUDENT_DAILY` / `AI_QUOTA_CLASS_DAILY`. The implementation uses one UTC
   day with those configured limits. Either the documents move to daily buckets or the schema
   and environment move to an hourly key; the current code is consistent with schema + env, not
   with the prose. This is recorded as an open ambiguity, not a silent contract change.
2. **Token budgets are derived.** No environment variable defines a token limit. Each new window
   stores `tokens_limit = requests_limit × 200`, the `OP-ADMIN-07` floor, so
   `tokens_used >= requests_used × 200` remains possible after any admitted request. A real
   provider budget needs approved configuration.
3. **Fallback row semantics.** A failed provider attempt writes its `provider_error` or
   `invalid_output` row and a separate `fallback` row. This satisfies both I-402
   (`invalid_output`) and the `AI-EVALUATION-PLAN.md` §6 outcome agreement (a fallback evaluation
   implies a matching `fallback` call row). M06 must not write a second fallback row for the same
   evaluation.
4. **Streaming token usage is estimated.** `streamText` returns only text deltas, so tutor
   accounting uses `estimateTokens` for input and output. A future provider contract with usage
   would replace the estimate.
5. **Migration sequence.** `0006_normal_marvel_apes.sql` also creates `ai_prompts` (missing from
   the journal) and `simulations` / `simulation_attempts` (schema present, migration absent).
   The hand-written `0006_nebulous_moon.sql` remains unjournaled and shares the `0006` prefix; it
   also declares `material_chunks.embedding NOT NULL` while the schema is nullable. It must be
   reconciled or removed before any migration run (I-407).
6. **Database integration is unverified.** I-406's exact-row assertion and I-408's stored
   evaluation agreement need a disposable Neon branch. They are BLOCKED, not passed.
7. **C04-01 residue.** The stub determinism and cadence fixtures still fail; the contract suite
   cannot be treated as green for the M04 gate until those are fixed.

## 9. Documentation Updates

- Added this report.
- Updated the M04 row of `docs/10-tasks/PROGRESS.md` to 5 of 5 chapters and the next action
  (M04 test/completion reports, then G5).
- Fixed the `ai_prompts` schema documentation mismatch that this chapter's migration would
  otherwise have frozen; the active-version filter is now implemented.

## 10. Remaining Tasks

- M04 test report and completion report, then G5.
- Human decision on the hourly vs daily quota window and on token-budget configuration.
- Apply `0006_normal_marvel_apes.sql` to a disposable branch and run I-406, I-407, I-408,
  U-405 and the SM-15 missing-field query.
- Fix the C04-01 stub determinism/cadence fixtures.
- Reconcile the unjournaled `0006_nebulous_moon.sql`.

## 11. Recommended Next Step

Run the M04 suite against a disposable Neon branch (I-401..I-408), decide the quota-window
question in §8, then write the M04 test and completion reports for G5.

---

**Status:** COMPLETE (C04-05 scope)
**Owner:** Research Student
**Next Review:** M04 test report / G5