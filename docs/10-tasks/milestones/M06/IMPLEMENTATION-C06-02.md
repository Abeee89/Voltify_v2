# C06-02 Implementation Report: Narrative Composition and Validation

**Chapter:** C06-02 (T06-002; `FR-AI-005`, `FR-AI-011`; AC-02, AC-07)
**Milestone:** M06 — AI Diagnostic Feedback
**Date:** 2026-12-21
**Status:** IMPLEMENTED locally — U-603/U-604/U-605 unit tests PASS and the service suite is
green; `I-603` remains **BLOCKED** on a disposable Neon branch. M06 is not complete; G7 is not
raised.

## 1. Implementation summary

| Task | Delivered |
| :--- | :--- |
| T06-002 | `modules/ai-feedback/validators.ts` exports `validateEvaluationPayload(input, candidate, options?)` running the nine checks of `IMPLEMENTATION-PLAN.md` §5 step 2 in the fixed order of `EVALUATION_VALIDATION_ORDER`, each failure carrying a machine `reason` and a `detail`; `service.ts` calls it in place of the C06-01 interim private gate and deletes that gate; `index.ts` re-exports the validator surface |
| Store-the-derived-list rule | The validator always returns `weak_topics` from `deriveWeakTopics(...)` (the derived list carried by the input record when present), never the model's echo; the service stores what it returns, so a mismatch rejects the payload (`weak_topics_mismatch`) and the stored list is the derived one |

## 2. Files created

| File | Purpose |
| :--- | :--- |
| `modules/ai-feedback/validators.ts` | Nine checks: schema (Zod, unknown members stripped), summary length (≤300 tokens and ≤4 sentences), misconception grounding (≤80 tokens per row, one row per wrong option quoting its diagnosis), recommendation targets (≤5 rows, `kind` enums, every `target_id` in the allowed set), numeric traceability against the input figures, exact derived `weak_topics`, remedial offer (weakest topic, item count 2..3), markup rejection, Indonesian language check |
| `tests/unit/feedback/validators.test.ts` | U-603 (each reason individually, fixed order, unknown-member stripping, first-failure precedence), U-604 (input figures accepted, invented evidence rejected, Indonesian decimal formats), U-605 (derived list always returned, mismatches rejected, weakest-of-list offer) — 26 tests |
| `docs/10-tasks/milestones/M06/IMPLEMENTATION-C06-02.md` | This report |

## 3. Files modified

| File | Change | Reason |
| :--- | :--- | :--- |
| `modules/ai-feedback/service.ts` | Calls `validateEvaluationPayload(inputRecord, generated.payload, { allowedTargetIds, thresholdPercent })`; `{ ok: false }` maps to `outcome: 'invalid_output'` + fallback; deleted `normalizeCandidatePayload`, `extractNumbers`, `isAllowedNumber`, `buildAllowedNumbers`, `estimatedTokens`, `hasIndonesianMarkers`, the now-unused `RECOMMENDATION_KINDS` and `RemedialOffer` import | Replace the C06-01 interim validation gate with the C06-02 contract; remove surviving dead helpers |
| `modules/ai-feedback/index.ts` | Re-exports `validateEvaluationPayload`, `EVALUATION_VALIDATION_ORDER`, `VALIDATION_LIMITS`, `estimatedTokens`, and the `ValidationReason`/`ValidationResult`/`ValidationOptions` types | Public module surface |
| `tests/unit/feedback/service.test.ts` | Added two service-level cases: echo mismatch stores the derived `weak_topics` as `invalid_output`, and an external-link summary falls back | Prove the validator is wired into orchestration |
| `docs/10-tasks/milestones/M06/IMPLEMENTATION-C06-01.md` | Marked §4.5 interim gate superseded by C06-02 and updated §7 item 3 | Documentation accuracy |

## 4. Technical decisions

### 4.1 Fixed order and reasons

Checks run in the plan's order and the first failure returns: `schema_invalid` → `summary_too_long` →
`misconception_ungrounded` → `recommendation_unresolved` → `number_untraceable` →
`weak_topics_mismatch` → `remedial_offer_invalid` → `markup_rejected` → `language_rejected`.
Check 1 uses a Zod object schema whose default strip behaviour drops unknown members instead of
rejecting them (`AI-05`). `item_count` is typed as an integer in check 1 but its 2..3 bound is
check 7, so an out-of-range count reports `remedial_offer_invalid`, not `schema_invalid`.

### 4.2 Reuse and the token-count delta

The module imports the platform AI helpers (`extractNumbers`, `buildNumericContext`,
`hasDisallowedMarkup`, `isIndonesian`) and Zod, consistent with `modules/assessment/schema.ts`
importing `@/platform/ai/sanitizer`. It does not reuse `platform/ai/validator.ts`'s
`validateFeedbackOutput` because that validator's order and its character/4 token count differ
from M06 decision 8. The M06 plan fixes the unit-suite token stand-in at **words × 1.3**; that
convention is implemented (`estimatedTokens`) and recorded here: the `ai-core` validator still
measures characters / 4, so a summary between the two measures may be judged differently by the
two layers. The service applies this validator after `ai-core`, so a candidate accepted by
`ai-core` but over the plan's stand-in falls back with `invalid_output`.

### 4.3 Empty weak topics

When no topic is weak (`weakestTopic` is `null`), there is no weakest derived topic for the offer
to name; the offer's topic-match check is skipped (`weakest !== null && ...`) and only the
`item_count` 2..3 bound applies. The deterministic fallback emits `'umum'` with a count of 2 when
there is no weakest topic; the fallback is not passed through this validator.

### 4.4 Numeric allowed set

The allowed set is the decision-7 input record: `score`, `maxScore`, `percentage`, `correctCount`,
`totalCount`, `totalCount - correctCount`, the item count, each item's `orderIndex`, every number
inside a recorded `diagnosis`, and each distinct diagnosis's occurrence count. Parsing tolerates
Indonesian thousands dots and decimal commas. Only `summary` and `evidence` are cross-checked
(not `misconception` or `reason`, whose wording may quote the recorded diagnosis verbatim).

### 4.5 Service mapping

A rejected candidate is `outcome: 'invalid_output'` with `generated_without_ai: true` and the
deterministic `buildFallbackEvaluation(inputRecord)` payload stored, preserving `I-605`'s
byte-equality contract. The validator call receives `allowedTargetIds` resolved by the service
(module, simulation and the evaluation's own remedial set id) and `thresholdPercent` from the
configured threshold, so the derived list matches what the service stores.

## 5. Tests executed

| Command | Result |
| :--- | :--- |
| `npx vitest run tests/unit/feedback --reporter=verbose` | **PASS** — 4 files, 53 tests (policy 9, fallback 7, service 11, validators 26) |
| `npx vitest run tests/integration/feedback tests/integration/import-boundary.test.ts` | **PASS (import-boundary) / BLOCKED (feedback integration)** — import-boundary 1 passed; feedback integration 8 skipped (no `DATABASE_URL`/`AUTH_SECRET`) |
| `npx eslint modules/ai-feedback tests/unit/feedback tests/integration/feedback` | **PASS** — exit 0, no errors/warnings |
| `npx tsc --noEmit` | **PARTIAL** — no errors in M06 files; pre-existing errors remain in `app/(student)/siswa/simulasi/[simId]/actions.ts`, `modules/simulation/service.ts`, `platform/db/seed/reference.ts` |
| `npm run db:generate` | **PASS** — "No schema changes, nothing to migrate"; no migration touched |

### Coverage mapping

- **U-603** — fixed order; each of the nine reasons triggered individually; unknown-member
  stripping; first-failing-check precedence.
- **U-604** — every input figure accepted; invented summary/evidence figures rejected; item count
  and order numbers accepted; Indonesian `1.000`/`60,5` parsing.
- **U-605** — the validator derives and returns the list when the input omits it; supersets,
  permutations, empties and case changes rejected; the offer uses the weakest derived topic,
  not the first list entry.
- **Service suite** — the existing C06-01 orchestration cases plus two new validator-wiring cases
  (echo mismatch → derived list stored with `invalid_output`; external-link summary → fallback).

## 6. Test results

```
npx vitest run tests/unit/feedback                               PASS (4 files, 53 tests)
npx vitest run tests/integration/import-boundary.test.ts         PASS (1 test)
tests/integration/feedback/evaluation.test.ts                    8 skipped (BLOCKED: no DATABASE_URL/AUTH_SECRET)
npx eslint modules/ai-feedback tests/unit/feedback ...           PASS (exit 0)
npx tsc --noEmit                                                 PARTIAL (pre-existing errors outside M06)
npm run db:generate                                              PASS (no schema change)
```

`I-603` (and the other feedback integration rows) are **NOT RUN / BLOCKED** without a
disposable Neon branch; they are not claimed as passed.

## 7. Known issues

1. **Integration `I-603` unverified.** No `DATABASE_URL`/`AUTH_SECRET`; the happy-path stored
   evaluation, traceability and proposal rows remain BLOCKED. The validator wiring is proven only
   by unit/service tests with the in-memory Drizzle fake.
2. **Token-count convention delta.** `validators.ts` uses words × 1.3 per the M06 plan while
   `platform/ai/validator.ts` uses characters / 4. A summary near the boundary can be judged
   differently by the two layers; the service applies the M06 validator after `ai-core`.
3. **Empty weak topics.** For an attempt with no weak topic there is no weakest derived topic
   for `remedial_offer.topic_tag` to match; the validator skips the topic-match check and only
   enforces the 2..3 count bound, while the fallback emits `'umum'`.
4. **C06-03 remains.** Lifecycle (`approveRemedialSet`, `rejectRemedialSet`) and quiz serving
   (`getRemedialQuiz`, `submitRemedialQuiz`) are not implemented.
5. **Pre-existing repository failures.** `tsc --noEmit` errors outside M06 and governance
   `env-example` failures were not touched.
6. **TASKS rows remain `OPEN`**, G7 not raised; M06 documentation half and closure remain.

## 8. Documentation updates

- Created this `IMPLEMENTATION-C06-02.md`.
- Updated `docs/10-tasks/milestones/M06/IMPLEMENTATION-C06-01.md` to mark the interim gate
  superseded and refresh known issue 3.
- Updated `docs/10-tasks/PROGRESS.md` M06 row and §3 current position for C06-02.
- Appended `docs/10-tasks/IMPLEMENTATION-LOG.md` entry L-022.
- No new schema, environment or API contract changes; `TASKS.md` untouched (plan decision 2).

## 9. Remaining tasks

- Apply migration 0008 to a disposable Neon branch and execute `evaluation.test.ts` incl. `I-603`.
- C06-03: `approveRemedialSet`, `rejectRemedialSet`, `getRemedialQuiz`, `submitRemedialQuiz`,
  lifecycle predicates, audit/notification legs, and tests U-606/U-607/U-612/U-613/U-614,
  I-608..I-610, I-613, I-614.
- M06 documentation half (`AI-FEEDBACK-VIEW-SPEC.md`, `AI-REMEDIAL-QUIZ-SPEC.md`, contract-doc
  deltas) and closure reports; then raise G7 for the human gate.

## 10. Recommended next step

Implement C06-03 (remedial set approval/rejection lifecycle and key-free micro-quiz serving),
then close M06 by running the full integration suite on a disposable Neon branch.
