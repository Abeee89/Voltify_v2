# C04-04 Implementation Report: Schema Validation and Sanitisation

**Chapter:** C04-04 (T04-004, `FR-AI-011`)
**Milestone:** M04 — AI Core
**Date:** 2026-12-20
**Status:** COMPLETE for C04-04 scope; the M04 gate remains open

## 1. Summary

Implemented the provider-independent output validator and sanitiser specified by
`AI-ARCHITECTURE.md` §7 and `IMPLEMENTATION-PLAN.md` §5 step 4. The validator runs six checks
in a fixed order and returns a discriminated result:

| Order | Check | Failure reason | Behaviour |
| :--- | :--- | :--- | :--- |
| 1 | Schema | `schema` | Zod parses the feedback contract of `AI-FEEDBACK-SPEC.md` §2; unknown keys are stripped (AI-05) |
| 2 | Length | `length` | narrative ≤ 1500 tokens, tutor message ≤ 2000 tokens, `summary` ≤ 300, map row ≤ 80, recommendations ≤ 5 |
| 3 | Markup | `markup` | raw HTML, script/style, comments and images reject; bold/italic/inline code/math survive |
| 4 | Numeric cross-check | `numeric_cross_check` | every number in the narrative must exist in the attempt input set (`AI-SAFETY-GUARDRAILS.md` §4) |
| 5 | Language | `language` | a section that ignores the Indonesian instruction is rejected |
| 6 | Grounding | `misconception_grounding`, `recommendation_grounding` | optional: map rows must match a recorded diagnosis, targets must be readable ids |

Delimiter integrity is an input-side check: `buildDelimitedBlock` escapes `<material>` /
`<riwayat>` tokens with `escapeDelimiters` and verifies the assembled block has exactly one
opening and one closing tag. The tutor decision rule is executable through
`TutorStreamValidator`: an invalid delta stops the stream and the prior accepted text remains.

Validated output is sanitised before persistence/streaming (`sanitizeGeneratedText`).

## 2. Files Created

| File | Purpose |
| :--- | :--- |
| `platform/ai/sanitizer.ts` | `escapeDelimiters`, `stripDisallowedMarkup`, `hasDisallowedMarkup`, `sanitizeGeneratedText`, `estimateTokens`, `isIndonesian` |
| `platform/ai/validator.ts` | `feedbackOutputSchema`, `validateFeedbackOutput`, `validateTutorMessage`, `TutorStreamValidator`, `buildNumericContext`, `extractNumbers`, `buildDelimitedBlock`, limits and result types |
| `tests/unit/ai/validator.test.ts` | U-406 (schema/length/markup), U-407 (numeric cross-check), U-408 (delimiter escaping), plus language, grounding and stream-stop cases |

## 3. Files Modified

| File | Change | Reason |
| :--- | :--- | :--- |
| `platform/ai/retriever.ts` | `db.execute` with row mapping; `ChunkResult.moduleId`; `embed()[0]`; static `StubAdapter` import; typed UUID/vector parameters | C04-03 residue blocked `npm run typecheck` (TS2352/TS2339) |
| `tests/integration/retrieval.test.ts` | All raw SQL through `db.execute`; typed `queryRows`; vector serialisation; static adapter import | The prior file awaited `sql` templates directly (TS7053/TS2339) |
| `platform/ai/registry.ts` | `require('./adapters/stub')` and `require('@/platform/config/env')` → static imports | The stub-contract suite could not load (`Cannot find module './adapters/stub'`) |
| `tests/unit/ai/stub-adapter.test.ts` | Added `import { z } from 'zod'`; replaced the non-existent `toBeString` matcher | C04-01 residue reported by typecheck |
| `docs/10-tasks/PROGRESS.md` | M04 row → 4 implemented chapters; malformed row repaired | Progress log |

## 4. Files Deleted

- `platform/db/schema/material-chunks.ts` — duplicate `material_chunks` definition with invalid
  FK placeholders (`{ __type: … }`). The authoritative table already lives in
  `platform/db/schema/index.ts` (with real FKs, HNSW index and check constraint), which is what
  `drizzle.config.ts` loads.

## 5. Implementation Details

### 5.1 Sanitiser

- `escapeDelimiters` is case-insensitive and whitespace-tolerant (`< MATERIAL >`,
  `</ Riwayat>`), producing `&lt;material&gt;` etc. The escaped text cannot reopen or close an
  evidence block.
- `stripDisallowedMarkup` removes script/style blocks, HTML comments, images and HTML tags;
  Markdown links are reduced to their label because the URL is never fetched (AI-04).
- `estimateTokens` uses the repository convention `Math.ceil(text.length / 4)`, matching the
  stub adapter's usage figures.
- `isIndonesian` ignores code, math and URLs, then rejects prose that has English function
  words and no Indonesian marker. Text shorter than three prose words passes (too little
  signal), so technical terms (`MCB`, `KVL`) and short headings are safe.

### 5.2 Validator

- `validateFeedbackOutput` validates per narrative section, so an Indonesian diagnosis cannot
  mask an English summary.
- `buildNumericContext` admits score, denominator, total/correct/wrong counts, per-item order
  numbers, counts per diagnosis, numbers quoted inside diagnosis strings and caller extras.
  The cross-check normalises Indonesian `60,5` and `1.000`.
- Grounding and numeric checks are opt-in: without caller data the validator does not invent
  an allow-list. M06/M07 supply the stored diagnoses and readable target ids.
- Extras are stripped by Zod rather than rejected (AI-05).

### 5.3 Scope boundary

Per `IMPLEMENTATION-PLAN.md` §5 step 5, the full `generateFeedback` / `streamTutorReply`
pipeline (quota → retrieval → prompt → provider → validation → fallback) and the fallback
builder are C04-05. C04-04 supplies the decision primitives those functions consume; the
feature wiring remains M06/M07.

## 6. Tests Executed

| Command | Result |
| :--- | :--- |
| `npx vitest run tests/unit/ai/validator.test.ts` | **PASS** — 20/20 tests |
| `npx eslint platform/ai/sanitizer.ts platform/ai/validator.ts tests/unit/ai/validator.test.ts platform/ai/retriever.ts platform/ai/registry.ts tests/integration/retrieval.test.ts tests/unit/ai/stub-adapter.test.ts` | **PASS** — 0 errors, 0 warnings |
| `npm run typecheck` | **PARTIAL** — C04-04, C04-01, C04-03 and registry files are clean; 5 errors remain, all outside M04 (listed below) |
| `npx vitest run tests/unit/ai/stub-adapter.test.ts` | **FAIL** — 9/12 pass; 3 C04-01 fixtures fail (details below) |
| `npx vitest run tests/unit/ai/prompt-registry.test.ts` | **BLOCKED** — module-scope `db` import throws `EnvError` without `DATABASE_URL`/`AUTH_SECRET`/`AI_API_KEY` |
| `npx vitest run tests/integration/retrieval.test.ts` | **BLOCKED** — no `DATABASE_URL`; the suite's module-scope env import prevents collection |

### U-406..U-408 coverage

| ID | Cases |
| :--- | :--- |
| U-406 | valid payload, extras dropped, missing field, wrong enum, out-of-range remedial count, oversized summary, > 5 recommendations, tutor message > 2000 tokens, raw HTML, image, approved inline elements preserved, English narrative rejected, stream stops and keeps prior text, grounding pass/reject |
| U-407 | input-set construction, legitimate numbers pass, invented percentage rejects, invented class average rejects, Indonesian decimal comma accepted |
| U-408 | delimiter escaping (exact output, case/whitespace, no raw tokens), evidence block has one open/close tag, `riwayat` block |

## 7. Test Results

```
Test Files  1 passed (1)
     Tests  20 passed (20)
```

### Remaining typecheck errors (pre-existing, outside M04)

| File | Error |
| :--- | :--- |
| `app/(student)/siswa/simulasi/[simId]/actions.ts:3` | `TS2307` — cannot find `@/platform/auth` |
| `modules/simulation/service.ts:115` | `TS2339` — `module_id` does not exist on the `simulations` row |
| `platform/db/seed/reference.ts:424,430` | `TS2304` — cannot find `simulations` |
| `platform/db/seed/reference.ts:426` | `TS2554` — expected 1 argument, got 0 |

### C04-01 stub-contract failures (not changed by this chapter)

| Test | Failure |
| :--- | :--- |
| U-401 feedback assembly | `perItemCorrectness` is empty for `'Test prompt'`; the fixture expects 5 items |
| U-401 determinism | `Math.random()` in `buildDeterministicOutput` makes repeated calls differ |
| U-402 cadence | `splitIntoSentences` strips `.`, so a delta is `'This is a test'` and the fixture's `toContain('.')` fails |
| U-404 resolution | `resolveProvider()` needs env values that the test environment lacks |

## 8. Known Issues

1. `KI-2` remains: no `DATABASE_URL`, so the prompt-registry and retrieval suites cannot run or
   even collect. They are BLOCKED, not PASS.
2. The C04-01 stub contract has 3 failing fixtures (above); the C04-01 report's "all passing"
   claim does not match the current repository. The stub's non-determinism must be fixed before
   the M04 contract suite can be trusted.
3. `platform/db/migrations/0006_nebulous_moon.sql` is hand-written and unapplied; its check
   constraint name (`material_chunks_positive_token_count`) differs from the Drizzle schema
   (`material_chunks_positive_index_and_size`). Resolve when a database is available (I-407).
4. The retriever's embedding-model resolution still reads the diagnostic prompt rather than a
   dedicated embedding configuration; that is C04-03 follow-up, not C04-04.
5. `platform/ai/fallback.ts` and `ai_calls` wiring are C04-05.

## 9. Documentation Updates

- Added this report.
- Updated the M04 row of `docs/10-tasks/PROGRESS.md` to C04-01..C04-04, repaired the malformed
  row, and recorded the remaining C04-05 action.

## 10. Remaining Tasks

- C04-05: `ai_quotas` / `ai_calls` schema, `checkQuota`, token accounting, `recordCall`, the
  deterministic fallback builder, and the full `generateFeedback` / `streamTutorReply`
  pipeline wiring.
- M04 test report, completion report, and G5 after C04-05.
- Fix the C04-01 stub determinism and the U-402 fixture before the contract suite runs.
- Apply migration 0006 to a disposable Neon branch and run I-403..I-407, U-405.

## 11. Recommended Next Step

Implement C04-05 (quota, rate limits, call log, fallback), then run the M04 suite with a
database. The validator API is frozen for callers: `validateFeedbackOutput` returns a reason
that maps to `ai_calls.outcome = 'invalid_output'`, and `TutorStreamValidator` implements the
stop-and-keep-prior-text rule of `AI-ARCHITECTURE.md` §4.

---

**Status:** COMPLETE (C04-04 scope)
**Owner:** Research Student
**Next Review:** C04-05 completion / M04 suite