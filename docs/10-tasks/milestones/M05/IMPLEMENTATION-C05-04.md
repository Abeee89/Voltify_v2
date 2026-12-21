# C05-04 Implementation Report: Deterministic Server Scoring

**Chapter:** C05-04 (T05-006; `FR-ASSESS-006`, `NFR-DATA-001`)
**Milestone:** M05 — Assessment
**Date:** 2026-12-21
**Status:** IMPLEMENTED — unit/local verification PASS; I-507 remains BLOCKED on the disposable
Neon branch. C05-05 review/key projections and C05-06 bank/distribution are not claimed. M05 is
not complete.

## 1. Implementation summary

| Task | Delivered |
| :--- | :--- |
| T05-006 | `modules/assessment/scoring.ts`: pure `scoreAttempt` over stored item/answer rows with integer-hundredths arithmetic, `max_score` at scoring time, counts, integer half-up two-decimal percentage, `ALGORITHM_VERSION`, and per-item detail; `scoreStoredAttempt` reads ordered stored rows and calls it; `writeAttemptResult` is the single `assessment_results` writer |
| Integration | `submitAttempt` still owns one locked transaction, now calls the scoring module for both normal and expiry-with-saved-answers branches, and persists through `writeAttemptResult` |

`scoreAttempt` accepts the stored question columns (`question_id`, `points`, `correct_option_id`)
and stored answer columns (`question_id`, `selected_option_id`). It has no clock, database or
client input. `computed_at` is added only by `writeAttemptResult`, so recomputing from the same
rows produces the identical pure result object (U-503).

## 2. Files created

| File | Purpose |
| :--- | :--- |
| `modules/assessment/scoring.ts` | Pure scorer, stored-row reader and result-row writer |
| `tests/unit/scoring/score.test.ts` | U-501..U-505; 8 tests |
| `docs/10-tasks/milestones/M05/IMPLEMENTATION-C05-04.md` | This report |

No migration was generated: C05-04 adds no database object.

## 3. Files modified

| File | Change | Reason |
| :--- | :--- | :--- |
| `modules/assessment/service.ts` | Removed the C05-03 minimum scorer; `ScoreAttempt` now returns `AttemptScore`; submission calls `writeAttemptResult`; re-exports `AttemptResultView`/`AssessmentTransaction`/`AttemptScore` from scoring | Single scoring implementation |
| `modules/assessment/index.ts` | Exported `scoreAttempt`, `writeAttemptResult`, `AttemptScore`, `ScoredItem`, `ScoringAnswer`, `ScoringItem` | Public module surface (`MODULE-MAP.md` §5) |
| `docs/10-tasks/PROGRESS.md` | M05 row moved to 4 of 6 chapters; next C05-05/C05-06 | Progress log |
| `docs/10-tasks/TASKS.md` | T05-006 marked IN PROGRESS with C05-04 evidence; T05-005 note updated | Task register |
| `docs/10-tasks/IMPLEMENTATION-LOG.md` | Appended L-018 and updated the date | Chronological record |

## 4. Technical decisions

### 4.1 Pure scoring contract

`scoreAttempt(items, answers)` returns:

```ts
interface AttemptScore {
  score: string;            // e.g. '2.50'
  max_score: string;        // e.g. '3.50'
  percentage: string;       // e.g. '71.43'
  correct_count: number;
  total_count: number;
  algorithm_version: string;
  items: readonly ScoredItem[];
}

interface ScoredItem {
  question_id: string;
  selected_option_id: string | null;
  correct: boolean;
  earned_points: string;
}
```

- Every item contributes its points to `max_score`, whether answered or not.
- A correct answer earns its item’s points; incorrect or unanswered answers earn `0.00`.
- `correct` is true only when a selected option exists, the item has a correct option, and the
  two identifiers match. An unanswered item never matches a null key.
- Only the item set is iterated; duplicate or foreign answer rows cannot double-count.
- Malformed point text or a non-positive `max_score` answers `AppError('INTERNAL')`.

### 4.2 Integer arithmetic and rounding

`pointsToHundredths` parses `numeric(5,2)` strings (or finite two-decimal numbers) into integer
hundredths before adding anything. The percentage uses integer half-up rounding:

```
floor((scoreHundredths * 20000 + maxScoreHundredths) / (2 * maxScoreHundredths))
```

This is equivalent to `round(score_hundredths * 10000 / max_score_hundredths)` for positive
values, renders with two decimals, and avoids floating-point accumulation in the score. U-502
pins the 0.50 / 16.00 = 3.125% half boundary to `3.13`.

### 4.3 Stored rows and result writing

`scoreStoredAttempt(tx, attemptId)` reads:

- the attempt’s `assessment_id`;
- question rows joined to their single correct option, ordered by `questions.order_index`;
- `student_answers` rows for the attempt.

It returns the pure `AttemptScore` including per-item detail. `writeAttemptResult(tx, attemptId,
scored)` inserts the one aggregate `assessment_results` row with `computed_at = new Date()` and
returns the stored-view shape (`AttemptResultView`). The existing submit branches replay the
stored row on the same key, return `CONFLICT` with the stored result on a different key, and
retain the expiry-with-saved-answers path. Per-item detail is recomputed from stored rows when
C05-05 builds review projections rather than being duplicated into `assessment_results`.

`AttemptResultView` was moved to `scoring.ts`; `service.ts` re-exports it and
`AssessmentTransaction` so existing imports remain valid. `index.ts` exports the new scoring
surface.

## 5. Tests executed

| Command | Result |
| :--- | :--- |
| `npx vitest run tests/unit/scoring` | **PASS** — 1 file, 8 tests |
| `npx vitest run tests/unit/assessment` | **PASS** — 3 files, 42 tests |
| `npx vitest run tests/integration/assessment/attempts.test.ts` | **BLOCKED** — 1 file, 8 tests skipped; collection succeeds |
| `npx vitest run tests/unit/assessment tests/unit/scoring tests/integration/assessment` | **PARTIAL** — 4 files passed / 3 skipped; 50 passed, 21 skipped |
| `npx tsc --noEmit` | **PARTIAL** — the same five pre-existing errors outside M05; no C05-04 file appears |
| `npx eslint modules/assessment/scoring.ts modules/assessment/service.ts modules/assessment/index.ts tests/unit/scoring/score.test.ts` | **PASS** — 0 errors, 0 warnings |
| `npm run lint` | **PARTIAL** — the same four pre-existing `platform/ai/adapters/stub.ts` errors and six warnings; no C05-04 finding |
| `npx drizzle-kit check` | **PASS** — `Everything's fine` |

### Unit coverage (8 tests)

- **U-501** exact score, `max_score`, counts and percentage with unit points.
- **U-502** weighted 0.5–10 points summed in integer hundredths, plus the exact half-boundary
  rounding case.
- **U-503** two calls over the same rows and a reordered answer array return an identical result.
- **U-504** unanswered items earn zero while staying in `total_count`; an empty answer set returns
  `0.00`/`0.00` with `max_score > 0`; an empty item set is refused.
- **U-505** `algorithm_version` is `scoring@1.0.0` and the per-item detail has exactly
  `question_id`, `selected_option_id`, `correct`, `earned_points`.

### Integration status

The existing I-507 attempt suite is collected but not executed in this checkout: no
`DATABASE_URL`/`AUTH_SECRET`. Its assertions cover the submitted result `2.50 / 3.50 / 71.43`,
counts, algorithm version, replay identity, the different-key conflict and the scoring rollback
branch. The suite remains **BLOCKED**, not passed.

## 6. Test results

```
tests/unit/scoring/score.test.ts                 8 passed
tests/unit/assessment/{schema,publication,policy}.test.ts 42 passed
tests/integration/assessment/attempts.test.ts    8 skipped (BLOCKED: no DATABASE_URL/AUTH_SECRET)
```

```
Test Files  4 passed | 3 skipped (7)
     Tests  50 passed | 21 skipped (71)
```

`npx tsc --noEmit` exits 2 with exactly the five pre-existing errors: the missing
`@/platform/auth` import in the simulation action, `module_id` on the simulation read, and the
three `platform/db/seed/reference.ts` errors. No C05-04 file appears.

## 7. Known issues

1. **I-507 not executed.** The integration suite is collected and self-skips; no disposable Neon
   branch is configured. The transactional submission, persistence and replay claims remain
   database-unverified. Recorded **BLOCKED**, not passed.
2. **Per-item detail is not stored in `assessment_results`.** The row stores only the aggregate
   columns required by the schema; `AttemptScore.items` is available to the submission caller
   and can be recomputed from stored answer rows for C05-05 review. No re-scoring of a submitted
   attempt is performed (`SDD.md` §9.3).
3. **C05-05 and C05-06 are not implemented.** Review projections, answer-key gating, tamper
   closure, bank filters/reuse and per-item distribution remain for the following chapters.
4. **Audit gap remains from prior chapters.** `audit_logs` is absent (F-126); this chapter adds
   no audit write and does not change the PARTIAL status of prior audit rows.
5. **`ScoreAttempt` seam shape changed.** It now returns `AttemptScore` (pure result) rather
   than `AttemptResultView`; `writeAttemptResult` adds `computed_at` and persists the row. The
   in-repo throwing dependency test only throws, so it remains compatible; external callers of
   the seam must use the new return shape.

## 8. Documentation updates

- This report.
- `docs/10-tasks/PROGRESS.md`: M05 row now records C05-01..C05-04, 4 of 6 chapters.
- `docs/10-tasks/TASKS.md`: T05-006 evidence and T05-005 scoring note.
- `docs/10-tasks/IMPLEMENTATION-LOG.md`: L-018.
- No schema, API endpoint or migration documentation changed because C05-04 adds no table,
  route or column; `API-SPEC.md` §7 and `SDD.md` §9.3 already describe the contract.

## 9. Remaining tasks

- Apply `0007_careless_mephistopheles` to a disposable Neon branch and run I-507 and the rest of
  I-501..I-511.
- C05-05: review projections, `keysRevealed` gating and tamper closure.
- C05-06: question bank filters/reuse and per-item distribution.
- M07: add `getOpenAttempt` and `getGuardedOptionLabels` when that milestone starts (`R-704`).
- Do not mark M05 complete until the integration evidence and remaining chapters exist.

## 10. Recommended next chapter

Proceed to **C05-05 — Review before and after closure, answer-key projection**, using the stored
result and recomputable `AttemptScore.items` detail from this chapter. Do not claim C05-05 or
M05 completion from this work.