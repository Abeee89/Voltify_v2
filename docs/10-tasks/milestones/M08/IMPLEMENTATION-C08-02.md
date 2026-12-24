# C08-02 — Misconception Heatmap Implementation Report

## 1. Summary

Implemented `[C08-02] Heatmap` (`T08-003`, `FR-ANALYTICS-002`, `RD-AI-01`, M08 decision 12)
as deterministic server-side analytics. `modules/analytics/heatmap.ts` contains the pure
builder; `getClassHeatmap` in `modules/analytics/service.ts` resolves class scope through
`ClassesPort` and reads closed attempt facts through `AssessmentPort`, with strict schema
validation. No assessment tables are queried directly, no LLM participates, and no page or
production adapter is added (decision 18). M08 remains `IN PROGRESS`; G9 is not raised.

## 2. Files Created

- `modules/analytics/heatmap.ts` — pure heatmap contract and arithmetic.
- `tests/unit/analytics/heatmap.test.ts` — U-805, U-806, U-813 and service authorization tests.
- `tests/integration/analytics/heatmap.test.ts` — I-805 and I-806 (self-skipping without env).
- `docs/09-specifications/ANALYTICS-EXPORT-SPEC.md` — DRAFT heatmap/export/admin-usage spec.
- `docs/10-tasks/milestones/M08/IMPLEMENTATION-C08-02.md` — this report.

## 3. Files Modified

- `modules/analytics/schema.ts` — added strict `getClassHeatmapSchema` and input type.
- `modules/analytics/service.ts` — added `getClassHeatmap` and result type re-export.
- `modules/analytics/index.ts` — barrel exports for the C08-02 surface.
- `docs/02-architecture/MODULE-MAP.md` — §3 analytics public surface updated.
- `docs/10-tasks/PROGRESS.md` — M08 row and C08-02 entry updated.
- `docs/10-tasks/IMPLEMENTATION-LOG.md` — appended L-029.

No schema migration or data-dictionary change was required: heatmap reads existing tables
only through the ports.

## 4. Technical Decisions

- **Closed-only twice**: the service asks `AssessmentPort.getClassAttemptFacts` for
  `statuses: ['submitted', 'expired']`, `closedOnly: true`; `computeClassHeatmap` also filters
  defensively (`assessmentClosed === true`, allowed status, optional type and inclusive
  `from <= (submittedAt ?? expiresAt) <= to`). Closure stays on the assessment side through
  `AttemptFact.assessmentClosed` (`assessment.isClosed`, R-810); analytics does not import the
  assessment module.
- **Grid shape**: rows are `topic_tag`; columns are distinct indicator codes. Cell wrong
  counts increment once per distinct indicator on a wrong answered item, so one question with
  two indicators contributes to two cells and cell shares can sum above the row share. Every
  cell uses the row `answeredCount` as denominator (decision 12). `wrongShare` is `null` when
  the row has no answered items; unanswered items are counted separately and excluded from the
  denominator.
- **Ordering**: columns by class-wide wrong count descending then code ascending; rows by
  `wrongShare` descending (`null` last) then tag ascending; drill-down items by assessment type
  `pretest < quiz < posttest`, then assessment id, `orderIndex`, question id; options in
  first-seen `optionLabels` order.
- **Drill-down**: `selectedCount` counts selections per label; `distractorDiagnosis` is
  captured from a selected wrong fact's non-null diagnosis; unselected labels stay `null`
  because `ItemFact` carries only the selected option's diagnosis.
- **Summary**: `attempts` counts scoped attempt rows; `averagePercentage` is the mean
  percentage rounded to two decimals; `insufficientData` is `attempts < 5` (U-806); `weakestTopic`
  is the first row with `answeredCount > 0` after sorting, else `null`.
- **Authorization/validation**: a non-teacher/non-admin actor receives `FORBIDDEN` before
  parsing or any port call; teacher ownership and unknown/foreign class refusal are delegated
  to `getClassScope` (uniform `FORBIDDEN`). The schema accepts a UUID class, optional
  `pretest|quiz|posttest`, and paired `from`/`to` instants with `from < to` and a 366-day cap.

## 5. Tests Executed

| Check | Scope | Result |
| --- | --- | --- |
| `npx vitest run tests/unit/analytics` | 6 files, 50 tests | PASS |
| `npx vitest run tests/unit/analytics/heatmap.test.ts` | 1 file, 14 tests | PASS |
| `npx vitest run tests/integration/analytics` | 3 files, 10 tests | BLOCKED (skipped, KI-2) |
| `npx eslint modules/analytics tests/unit/analytics tests/integration/analytics` | changed surfaces | PASS (exit 0) |
| `npx tsc --noEmit` | repository | PARTIAL (five pre-existing errors outside M08) |

The unit file covers U-805 (arithmetic, multi-indicator sum-above-row, ordering, option
counts, diagnosis), U-806 (4 vs 5 attempts, empty class), U-813 (pure closure gating plus
service authorization, scope refusal, validation and query shape). The integration file adds
I-805 (SQL window count parity and grid derived from stored answers) and I-806 (open
assessment excluded end to end).

## 6. Test Results

- `tests/unit/analytics`: **PASS** — 6 files, 50 tests.
- `tests/unit/analytics/heatmap.test.ts`: **PASS** — 14 tests.
- `tests/integration/analytics`: **BLOCKED** — 3 files, 10 tests skipped because
  `DATABASE_URL`/`AUTH_SECRET` are absent (KI-2). No integration test was executed; I-805 and
  I-806 remain unverified against a live database.
- `npx eslint`: **PASS** — exit 0, no output.
- `npx tsc --noEmit`: **PARTIAL** — only the pre-existing errors outside M08:
  `app/(student)/siswa/simulasi/[simId]/actions.ts` (`@/platform/auth` missing),
  `modules/simulation/service.ts` (`module_id`), and three errors in
  `platform/db/seed/reference.ts` (`simulations`).

## 7. Known Issues

- I-805 and I-806 are BLOCKED on KI-2 until a disposable Neon branch with
  `DATABASE_URL`/`AUTH_SECRET` is available.
- Production port adapters remain pending the M00 scaffold (decision 18); no teacher page is
  wired in this chapter.
- No window single-day UTC normalization is performed in the heatmap service; callers pass
  explicit instants (documented in `ANALYTICS-EXPORT-SPEC.md`).
- The repository has five pre-existing `tsc` errors outside M08; they were not modified.

## 8. Documentation Updates

- Created DRAFT `docs/09-specifications/ANALYTICS-EXPORT-SPEC.md` covering the heatmap
  contract, authorization, arithmetic, ordering, errors and deferred CSV/admin-usage chapters.
- Updated `docs/02-architecture/MODULE-MAP.md` §3 (`getClassHeatmap` delivered C08-02;
  `exportAttemptsCsv` remains C08-03; `assessment.getClassAttemptFacts` reader seam).
- Updated `docs/10-tasks/PROGRESS.md` M08 row and §3 C08-02 entry; updated
  `docs/10-tasks/IMPLEMENTATION-LOG.md` with L-029 and date 2026-12-24.
- No changes to `DATA-DICTIONARY.md`, `DATABASE-CONSTRAINTS.md`, `AUTH-RBAC.md` or `API-SPEC.md`
  were needed: read-only reuse of existing contracts.

## 9. Remaining Tasks

- Run the integration suite (including I-805/I-806) on a disposable Neon branch once
  credentials exist.
- Implement C08-03 (attempt CSV export), C08-04 (evaluation history) and C08-05 (admin AI
  usage), then close M08 and raise G9. TASKS.md M08 rows stay `OPEN` until closure.

## 10. Recommended Next Chapter

C08-03 — attempt CSV export (`exportAttemptsCsv`), reusing the closed-only scope,
authorization and deterministic window semantics established by C08-01/C08-02.

---

Status: DRAFT
Owner: Research Student
Last Updated: 2026-12-24
