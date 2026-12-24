# Analytics Export and Misconception Heatmap Specification

Status: DRAFT
Owner: Research Student
Last Updated: 2026-12-24

This specification freezes M08 decision 12's misconception heatmap contract (`getClassHeatmap`)
delivered by C08-02. CSV export (`exportAttemptsCsv`, C08-03) and the admin AI-usage view
(C08-05) are named here but remain unimplemented; their sections stay deferred until their
chapters are approved. The document stays DRAFT until the milestone is closed.

## 1. Scope and Traceability

- `FR-ANALYTICS-002` misconception heatmap: implemented by C08-02 in `modules/analytics/heatmap.ts`
  (`computeClassHeatmap`) and `getClassHeatmap` in `modules/analytics/service.ts`.
- Entry surface: `RD-AI-01` (teacher web page, `docs/04-api/API-SPEC.md` §11) and the M08
  decision-17 documentation scope. No page or production port adapter is added by C08-02
  (decision 18; the page is wired when the M00 scaffold lands).
- Out of scope: open/in-progress assessments, client-supplied class membership or student
  identifiers, direct SQL against `assessment` tables (all reads go through `AssessmentPort`),
  and AI-generated numbers (every figure is deterministic arithmetic).
- `FR-ANALYTICS-003` (attempt CSV export, C08-03) and `FR-ANALYTICS-005` (admin AI usage,
  C08-05) are not implemented yet.

## 2. Authorization and Class Scope

1. `getClassHeatmap(actor, input, deps)` accepts only an `active` actor whose role is `teacher`
   or `admin`. Any other actor (including `student`) receives `FORBIDDEN` before input parsing
   or any port call.
2. `ClassesPort.getClassScope(actor, classId)` resolves the class once and enforces ownership:
   a teacher may read only a class they own; an administrator may read any class; an unknown or
   foreign class yields the same `FORBIDDEN` (A-11, A-13). The service propagates the port's
   error without a distinct not-found signal.
3. `AssessmentPort.getClassAttemptFacts(actor, query)` is the sole source of attempts. The
   service sends:
   - `statuses: ['submitted', 'expired']`,
   - `closedOnly: true`,
   - `assessmentType` when the caller supplied it,
   - `from`/`to` when the caller supplied the window.
4. Closure is evaluated by the assessment side through `assessment.isClosed` (R-810) and
   exposed on each `AttemptFact` as `assessmentClosed`. Analytics does not re-import the
   assessment module. `computeClassHeatmap` defensively rejects any fact whose
   `assessmentClosed` is not `true`, whose status is not `submitted`/`expired`, whose assessment
   type does not match, or whose anchor lies outside the window.

## 3. Input Contract (`getClassHeatmapSchema`)

Strict object; unknown keys fail validation.

| Field | Type | Rules |
| --- | --- | --- |
| `classId` | UUID string | Required. Malformed values yield `VALIDATION_FAILED`. |
| `assessmentType` | `pretest` \| `quiz` \| `posttest` | Optional; narrows the facts query and builder filter. |
| `from` | Date/string instant | Optional; must be paired with `to`. |
| `to` | Instant or parseable date string | Optional; must be paired with `from`, later than `from`, inclusive, and at most 366 days after `from`. |

Errors use the analytics `VALIDATION_FAILED` shape with the `analyticsFields` payload. The
window is inclusive on both ends: an attempt is in scope when
`from <= (submittedAt ?? expiresAt) <= to`. The anchor is `submittedAt` for submitted
attempts and `expiresAt` for expired attempts with no `submittedAt`. A single-day window is
not normalized by this service; callers pass explicit instants (for example the page passes the
first and last millisecond of the local day).

## 4. Response Contract (`ClassHeatmapResult`)

```ts
interface ClassHeatmapResult {
  classId: string;
  className: string;
  summary: {
    attempts: number;
    averagePercentage: number;
    insufficientData: boolean;
    weakestTopic: string | null;
  };
  columns: Array<{ indicatorCode: string; wrongCount: number }>;
  rows: Array<{
    topicTag: string;
    wrongCount: number;
    answeredCount: number;
    unansweredCount: number;
    attempts: number;
    wrongShare: number | null;
    cells: Array<{
      indicatorCode: string;
      wrongCount: number;
      answeredCount: number;
      wrongShare: number | null;
    }>;
  }>;
  items: Array<{
    questionId: string;
    orderIndex: number;
    topicTag: string;
    indicatorCodes: string[];
    indicatorTexts: string[];
    stemMarkdown: string;
    answeredCount: number;
    wrongCount: number;
    options: Array<{
      label: string;
      selectedCount: number;
      distractorDiagnosis: string | null;
    }>;
  }>;
}
```

### 4.1 Arithmetic (decision 12)

- **Rows** are grouped by `question.topic_tag`. `answeredCount` counts answered items
  (`selectedLabel !== null`) across every scoped attempt; `unansweredCount` counts items with
  `selectedLabel === null`; `wrongCount` counts answered items with `isCorrect === false`.
  `wrongShare` is `wrongCount / answeredCount`, or `null` when `answeredCount === 0` (the UI
  renders a dash, not zero). `attempts` counts distinct attempt identifiers contributing at
  least one item to that topic.
- **Columns** are the distinct `question_indicators.indicator_code` values present on any item
  in the class scope, with their class-wide wrong counts.
- **Cells** align one-to-one with `columns`. A wrong answered item increments the row wrong
  count once and increments the cell wrong count for each distinct indicator attached to that
  item. Because a question may carry multiple indicators, the sum of a row's cell shares can
  exceed the row's `wrongShare`; no normalization is applied. The cell denominator is the row's
  `answeredCount`; a cell's `wrongShare` is `null` when the row has no answered items.
- **Summary**: `attempts` is the number of scoped attempt rows (the port returns one row per
  attempt); `averagePercentage` is the arithmetic mean of the scoped attempts' `percentage`
  rounded to two decimal places (0 when there are no scoped attempts);
  `insufficientData` is `attempts < HEATMAP_MIN_ATTEMPTS` where `HEATMAP_MIN_ATTEMPTS = 5`;
  `weakestTopic` is the first row with `answeredCount > 0` in the row sort order, or `null`
  when every row is unanswered or the class has no rows.

### 4.2 Ordering

- Rows: `wrongShare` descending (`null` last), then `topicTag` ascending.
- Columns and cell order: class-wide `wrongCount` descending, then `indicatorCode` ascending.
- Drill-down items: deduplicated by `questionId`; ordered by assessment type rank
  `pretest < quiz < posttest`, then `assessmentId` ascending, then `orderIndex` ascending, then
  `questionId` ascending.
- Options within an item: first-seen order from the facts' `optionLabels`. `selectedCount`
  counts selections of the label across scoped answered items. `distractorDiagnosis` is
  captured from a selected wrong fact's non-null diagnosis for that label; otherwise `null`
  (an unselected option therefore shows `null` because `ItemFact` carries only the selected
  option's diagnosis).

### 4.3 `insufficientData`

`summary.insufficientData` is `true` when fewer than five closed submitted/expired attempts
are in scope. The grid and drill-down are still returned for teacher review; the UI uses the
flag to show the "data belum cukup" notice (wireframe §10). I-806 targets the check that an open
assessment's attempt never contributes to `attempts`, rows, cells or items.

## 5. Errors

| Code | When |
| --- | --- |
| `FORBIDDEN` | Actor role is not teacher/admin, or `getClassScope` refuses ownership/unknown class (uniform). |
| `VALIDATION_FAILED` | Schema parse fails (`classId`, `assessmentType`, `from`/`to` pairing, order or 366-day bound). Carries `analyticsFields`. |

## 6. CSV Export (C08-03, deferred)

`exportAttemptsCsv()` and its download contract are not implemented in C08-02. The future
chapter must reuse the same closed-only class scope, authorization checks and deterministic
arithmetic rules; no CSV columns or file formatting are frozen here.

## 7. Admin AI Usage (C08-05, deferred)

`FR-ANALYTICS-005` operator-only AI usage surface is not implemented in C08-02. It remains
blocked behind its chapter plan and the M00 scaffold (decision 18).

## 8. Verification

- Unit: `tests/unit/analytics/heatmap.test.ts` covers U-805 (arithmetic, multi-indicator
  sum-above-row, ordering, option counts and diagnosis), U-806 (`insufficientData` at 4 vs 5
  and empty class) and U-813 (closure gating plus service authorization, validation and query
  shape).
- Integration: `tests/integration/analytics/heatmap.test.ts` covers I-805 (SQL count parity
  and grid derived from stored answers in a window) and I-806 (open-assessment exclusion end to
  end). Both skip when `DATABASE_URL`/`AUTH_SECRET` are absent (KI-2).
- Pure arithmetic has no LLM involvement and requires no AI evaluation.

---

Status: DRAFT
Owner: Research Student
Last Updated: 2026-12-24
