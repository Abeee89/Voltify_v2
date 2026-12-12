# M15 — Release and Acceptance Task Breakdown

Milestone: M15 — Release and Acceptance (G11 at exit)
Stage: 9 — Implementation Planning (prompt `9_plan_implementation.md`)
Scope: the register, the detail, the trace and the status of the four M15 tasks `T15-001`..
`T15-004` — the success-metrics measurement run, the milestone closure reports of
`docs/13-reports/`, the final acceptance run with its sign-off, and the thesis deliverable
assembly.
Related: `TASKS.md` §M15 (titles verbatim); `MILESTONE-ROADMAP.md` §1, §18; `IMPLEMENTATION-PLAN.md`
(this set, lead doc); `GOVERNANCE.md` §4, §8, §10; `DOCUMENTATION-STANDARDS.md` §5, §6, §8;
`docs/00-governance/BLOCKERS.md`; `docs/10-tasks/BLOCKERS.md`; `SUCCESS-METRICS.md` §1, §2, §3;
`PRD.md` §3; `docs/01-discovery/SCOPE.md` §1; `docs/11-quality/ACCEPTANCE-CRITERIA.md` §1, §2, §4;
`TEST-STRATEGY.md` §5, §6, §7; `TEST-PLAN.md` §5 (this set); `PERFORMANCE-PLAN.md` §1;
`DEPLOYMENT.md` §5, §7; `docs/13-reports/`.

## 1. Task Register

Chapter to task statement (byte-identical in `IMPLEMENTATION-PLAN.md` §3 and `CHAPTER-MAP.md` §1):

> `C15-01` Acceptance run against metrics ← T15-001, T15-003 | `C15-02` Closure reports and documentation pass ← T15-002 | `C15-03` Thesis deliverable assembly ← T15-004

| Task | Chapter | Title (verbatim from `TASKS.md` §M15) | Requirement (register `Req.` cell) | Dependencies | Deliverables |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `T15-001` | `C15-01` | Success-metrics measurement run | SUCCESS-METRICS | the M08 `analytics` functions and the CSV export; a seeded fixture class and the frozen dataset; the new `scripts/release/metrics.ts` | `scripts/release/metrics.ts`; `tests/unit/release/metrics.test.ts`; `tests/integration/release/metrics-frozen-dataset.test.ts`; `docs/13-reports/M15-METRICS-READOUT.md`; `U-1501`, `I-1501` |
| `T15-002` | `C15-02` | Milestone closure reports (`docs/13-reports/`) | docs/13-reports/ (register cell `—`) | every milestone set under `docs/10-tasks/milestones/`; `PROGRESS.md` §1; the new `scripts/release/closure-set.ts` | `scripts/release/closure-set.ts`; `tests/unit/release/closure-set.test.ts`; `tests/integration/release/closure-report-set.test.ts`; `docs/13-reports/M15-RELEASE-REPORT.md`; `U-1503`, `I-1502` |
| `T15-003` | `C15-01` | Final acceptance run + signoff | ACCEPTANCE-CRITERIA §2 (register cell `—`) | the M12 runbook assembler `scripts/acceptance-runbook.ts`; the held readouts of M11, M12 and M13; the human release decision; the new `scripts/release/verdict.ts` | `scripts/release/verdict.ts`; `tests/e2e/release/acceptance-regression.spec.ts`; `tests/e2e/release/gate-readout.spec.ts`; `tests/unit/release/verdict.test.ts`; `U-1502`, `E-1501`, `E-1502` |
| `T15-004` | `C15-03` | Thesis deliverable assembly | SCOPE §1 (register cell `—`) | the metrics readout of `T15-001`; the signed runbook of `T15-003`; the closure inventory of `T15-002` | `docs/13-reports/M15-THESIS-ANNEX.md`; the annex lint of `scripts/release/closure-set.ts`; `U-1503` |

The four titles above are byte-identical to `TASKS.md` §M15, including the backticks inside the
`T15-002` title (`TASKS.md` §M15 is the authoritative register and `MILESTONE-ROADMAP.md` §18 states
the same range `T15-001..T15-004`, so no task id is inferred here; `GOVERNANCE.md` §8 forbids
inventing one downstream). That register gives `—` as the `Req.` cell for `T15-002`, `T15-003` and
`T15-004`; the `Requirement` column therefore carries the requirement source that
`MILESTONE-ROADMAP.md` §18 assigns to their chapter, and the three `—` cells are recorded here
verbatim so the traceability claim is not faked. `ACCEPTANCE-CRITERIA §2` and `SCOPE §1` are the
roadmap's own spellings of `docs/11-quality/ACCEPTANCE-CRITERIA.md` §2 and
`docs/01-discovery/SCOPE.md` §1. No task is added, split or renumbered, and the `docs/13-reports/`
paths named in the deliverable cells are the M15 artifacts of decision 10 of
`IMPLEMENTATION-PLAN.md` §1.

## 2. Task Detail

### T15-001 — Success-metrics measurement run

**Implementation steps:**

1. Export the frozen dataset once, after the posttest window closes, and freeze it by checksum: the
   attempt rows behind `FR-ANALYTICS-004`, the `ai_calls` rows joined to the assessment rows, the
   access records of `FR-ANALYTICS-002`, the engagement log of `FR-ANALYTICS-003`, and the stored
   pretest and posttest scores (`SUCCESS-METRICS.md` §3 item 2).
2. Implement `scripts/release/metrics.ts` with exactly this surface and no fourth helper that
   reads the database on its own:

```text
scripts/release/metrics.ts
  nGain(pre: number, post: number): number
  rate(part: number, whole: number): number
  metricStatus(target: { direction: 'atLeast' | 'atMost' | 'exact'; value: number },
               value: number | null): 'PASS' | 'FAIL' | 'BLOCKED'
  readout(rows: MetricRow[]): string
  main(argv: string[]): exit code
```

3. Compute `SM-01`..`SM-07` from stored rows through the M08 `analytics` functions of
   `T08-001`..`T08-005` and `admin.getAiUsage` where the call count matters; the module computes
   nothing from a screenshot, an estimate or an inspection (`SUCCESS-METRICS.md` §3 item 1).
4. Apply the direction of each target through `metricStatus`: a `≥` target passes at or above the
   threshold, a `≤` target passes at or below it, and a missing input returns `BLOCKED`, never a
   number and never `DEFERRED` without a reason (`SUCCESS-METRICS.md` §3 item 4).
5. Leave `SM-03` to the manual review: write and date `docs/13-reports/SM-03-REVIEW-RUBRIC.md`
   before the fixed 30-answer sample is drawn, so the sample cannot be selected to fit the result
   (`SUCCESS-METRICS.md` §3 item 3), and let the readout name the rubric as the evidence.
6. Print the readout in the columns of `TEST-PLAN.md` §5 and write it only with an explicit
   `--out docs/13-reports/M15-METRICS-READOUT.md`; no threshold is edited to match a result
   (`SUCCESS-METRICS.md` §3 item 5).
7. Carry the NFR rows `SM-08`..`SM-16` from the gate readouts of `E-1502`; this module never
   measures a performance, security or accessibility gate itself.
8. Append one entry to `docs/10-tasks/IMPLEMENTATION-LOG.md` with the task id, the change summary,
   the evidence and the status.

**Files:** `scripts/release/metrics.ts`; `tests/unit/release/metrics.test.ts`;
`tests/integration/release/metrics-frozen-dataset.test.ts`; `docs/13-reports/M15-METRICS-READOUT.md`
(created by the run); `docs/13-reports/SM-03-REVIEW-RUBRIC.md` (created before the sample is drawn);
`docs/10-tasks/IMPLEMENTATION-LOG.md`.

**Tests:** `U-1501` proves `nGain` returns the normalized gain on the 0-1 scale with its category
band, `rate` is exact and refuses a zero denominator, `metricStatus` honours the direction of a
target, and a missing input reports `BLOCKED`; `I-1501` proves the run produces the `SM-01`..`SM-07`
rows from stored rows on a scratch branch seeded with the fixture class, that `SM-04`'s gain
recomputes from the stored pretest and posttest scores, that two runs over the same frozen dataset
produce an identical readout checksum, and that an absent input reports `BLOCKED` with its blocker.

**Documentation touched:** `docs/13-reports/M15-METRICS-READOUT.md` and
`docs/13-reports/SM-03-REVIEW-RUBRIC.md` (created); `docs/10-tasks/IMPLEMENTATION-LOG.md` (one
appended entry). `docs/01-discovery/SUCCESS-METRICS.md` is read and never edited: an observed value
never rewrites a threshold.

**Risks:** `R-1501`, `R-1503`, `R-1504`.

**Acceptance:** the `SM-01`..`SM-07` rows are computed from stored data or reported `BLOCKED` with
their blocker; `SM-04`'s N-Gain recomputes; a re-run over the frozen dataset is identical; the
`SM-03` rubric is dated before the sample is drawn (`AC-01`, `AC-06`).

### T15-002 — Milestone closure reports (`docs/13-reports/`)

**Implementation steps:**

1. Implement `scripts/release/closure-set.ts` with exactly this surface:

```text
scripts/release/closure-set.ts
  expectedReports(): string[]
  requiredSections(kind: ReportKind): string[]
  lintReport(text: string, kind: ReportKind): Violation[]
  annexPaths(annexText: string): string[]
  main(argv: string[]): exit code
```

2. `ReportKind` is the union `'TEST' | 'RELEASE' | 'AUDIT' | 'CONTENT' | 'DEPLOYMENT' | 'ROUTE'`;
   the required sections of each kind come from the structure the milestone sets already use
   (numbered `##` sections plus the three footer lines of `DOCUMENTATION-STANDARDS.md` §6), never
   from a new scheme.
3. Return the eighteen-path inventory below from `expectedReports()`, exactly as listed, and lint
   every path as present-and-signed or missing-with-owner; the file name rule is `docs/13-reports/`
   joined to `M` + the two-digit milestone number + `-` + the artifact kind + `-REPORT.md`, with the
   name a milestone set has already fixed winning over the rule (decision 9 of
   `IMPLEMENTATION-PLAN.md` §1).
4. Prove the inventory on the shipped repository: `npm run verify:closure` exits non-zero while any
   path is missing or unsigned, prints every gap with its owner, and writes no file — a report
   belongs to the closure session of its own milestone and M15 never writes or rewrites one.
5. Write M15's own completion report `docs/13-reports/M15-RELEASE-REPORT.md` at closure, with the
   measured values, the graded verdict, the open blockers, the deferred items and the
   documentation delta.
6. Append the entry of this task to `docs/10-tasks/IMPLEMENTATION-LOG.md`.

The eighteen expected paths:

| # | Path | Owning milestone | Note |
| :--- | :--- | :--- | :--- |
| 1 | `docs/13-reports/M00-TEST-REPORT.md` | M00 | name fixed by decision 9 |
| 2 | `docs/13-reports/M01-TEST-REPORT.md` | M01 | name fixed by decision 9 |
| 3 | `docs/13-reports/M02-TEST-REPORT.md` | M02 | name fixed by decision 9 |
| 4 | `docs/13-reports/M03-TEST-REPORT.md` | M03 | name fixed by decision 9 |
| 5 | `docs/13-reports/M04-TEST-REPORT.md` | M04 | name fixed by decision 9 |
| 6 | `docs/13-reports/M05-TEST-REPORT.md` | M05 | named by its own set |
| 7 | `docs/13-reports/M06-TEST-REPORT.md` | M06 | named by its own set |
| 8 | `docs/13-reports/M07-TEST-REPORT.md` | M07 | named by its own set |
| 9 | `docs/13-reports/M08-TEST-REPORT.md` | M08 | named by its own set |
| 10 | `docs/13-reports/M09-TEST-REPORT.md` | M09 | named by its own set |
| 11 | `docs/13-reports/M10-TEST-REPORT.md` | M10 | named by its own set |
| 12 | `docs/13-reports/M11-TEST-REPORT.md` | M11 | named by its own set |
| 13 | `docs/13-reports/M11-ROUTE-REVIEW.md` | M11 | accompanying audit artifact |
| 14 | `docs/13-reports/M12-TEST-REPORT.md` | M12 | named by its own set |
| 15 | `docs/13-reports/M12-AUDIT-REPORT.md` | M12 | accompanying audit artifact |
| 16 | `docs/13-reports/M13-DEPLOYMENT-REPORT.md` | M13 | named by its own set |
| 17 | `docs/13-reports/M14-CONTENT-REPORT.md` | M14 | named by its own set |
| 18 | `docs/13-reports/M15-RELEASE-REPORT.md` | M15 | written by this milestone |

**Files:** `scripts/release/closure-set.ts`; `tests/unit/release/closure-set.test.ts`;
`tests/integration/release/closure-report-set.test.ts`; `docs/13-reports/M15-RELEASE-REPORT.md`;
`docs/10-tasks/IMPLEMENTATION-LOG.md`.

**Tests:** `U-1503` proves the expected set equals the inventory above, that `lintReport` flags a
missing footer line, a missing required section and an unsigned `Status:`, that an annex entry
whose path does not resolve is a violation, and that a report present under a recorded alternative
name passes with its reason; `I-1502` proves that over the shipped repository
`npm run verify:closure` reports every path as present-and-signed or as missing with its owner,
exits non-zero while one is missing, and writes no file.

**Documentation touched:** `docs/13-reports/M15-RELEASE-REPORT.md` (created as the `G11 (M15)`
artifact); `docs/10-tasks/IMPLEMENTATION-LOG.md` (one appended entry); the closure updates of
`docs/10-tasks/TASKS.md`, `docs/10-tasks/PROGRESS.md`, `docs/00-governance/PROJECT-STATUS.md`,
`docs/10-tasks/MILESTONE-ROADMAP.md`, `docs/10-tasks/BLOCKERS.md` and the `§2` heading of
`docs/11-quality/ACCEPTANCE-CRITERIA.md`, which the closure session performs in the same step.

**Risks:** `R-1505`, `R-1506`, `R-1507`.

**Acceptance:** the eighteen paths are reported present-and-signed or missing-with-owner with no
guessed name; `npm run verify:closure` exits non-zero while a path is missing; the release report
records the measured values, the verdict, the open blockers and the deferred items (`AC-05`,
`AC-08`).

### T15-003 — Final acceptance run + signoff

**Implementation steps:**

1. Implement `scripts/release/verdict.ts` with exactly this surface:

```text
scripts/release/verdict.ts
  releaseVerdict(input: { mustRows: Row[]; smRows: Row[]; gateRows: Row[] })
    : { verdict: 'ACCEPTED' | 'NOT ACCEPTED'; reasons: VerdictReason[] }
```

2. Run the acceptance regression first: the eight journeys of `TEST-STRATEGY.md` §5 (student join,
   module read, simulate, assess, feedback, tutor, teacher review, admin) on the staged release
   candidate with the seeded fixture class, which is `E-1501`.
3. Re-run the requirement-by-requirement review of `PRD.md` §3 through the M12 assembler
   `scripts/acceptance-runbook.ts` (`U-1204`, `I-1206`), which appends rather than rewrites a row
   (`docs/11-quality/TEST-PLAN.md` §4).
4. Execute the runbook of `docs/11-quality/ACCEPTANCE-CRITERIA.md` §2 in its own order and grade
   one row per step of it: `AC-01` (the regression of step 2), `AC-02` (the review of step 3),
   `AC-03` (the NFR readout of `SUCCESS-METRICS.md` §2), `AC-04` (the metric computation of
   `T15-001`), `AC-05` (the accessibility and compatibility gates), `AC-06` (the security checklist
   final pass), `AC-07` (the thesis readiness check of `T15-004`) and `AC-08` (the release
   decision).
5. Feed the `MUST` rows, the `SM` rows and the gate rows into `releaseVerdict`: any `MUST` row that
   is not `PASS`, any missing `SM` row and any breached gate row yields `NOT ACCEPTED` with one
   reason naming the row, and the command exits non-zero so the decision cannot be taken on a red
   run (`docs/11-quality/ACCEPTANCE-CRITERIA.md` §1).
6. Sign off: the human owner signs the runbook as `ACCEPTED` or `NOT ACCEPTED` with its findings
   (runbook step `AC-08` of `docs/11-quality/ACCEPTANCE-CRITERIA.md` §2); a row that could not run
   is signed `DEFERRED` with an owner and a date, never `PASS`.
7. Append the entry of this task to `docs/10-tasks/IMPLEMENTATION-LOG.md`.

**Files:** `scripts/release/verdict.ts`; `tests/unit/release/verdict.test.ts`;
`tests/e2e/release/acceptance-regression.spec.ts`; `tests/e2e/release/gate-readout.spec.ts`; the
signed runbook of `docs/11-quality/ACCEPTANCE-CRITERIA.md` §2; `docs/10-tasks/IMPLEMENTATION-LOG.md`.

**Tests:** `U-1502` proves `releaseVerdict` returns `NOT ACCEPTED` when a `MUST` row is not `PASS`,
when an agreed `SM` row is missing, or when a gate row is breached, and `ACCEPTED` only when every
row is green, with every reason naming the row that caused it; `E-1501` proves the eight journeys
run green on a seeded fixture class and that the run writes one graded row per runbook step
`AC-01`..`AC-08` of `docs/11-quality/ACCEPTANCE-CRITERIA.md` §2; `E-1502` proves the reused M11 and
M12 instruments report `P-01`..`P-04`, the `A-*` rows of `ACCESSIBILITY-TEST.md`, the pinned
browser matrix, the `ai_calls` completeness of `NFR-OBS-001`, the secret scan of `NFR-SEC-001` and
the score-integrity check of `NFR-DATA-001`, each filling its `SM-08`..`SM-16` row.

**Documentation touched:** the runbook of `docs/11-quality/ACCEPTANCE-CRITERIA.md` §2 (signed at
closure, with its `§2` heading corrected then); `docs/10-tasks/IMPLEMENTATION-LOG.md` (one appended
entry). A defect found by the run is fixed in the owning milestone's scope and re-run, never
silenced by a re-labelled row.

**Risks:** `R-1502`, `R-1507`.

**Acceptance:** the regression is green on the release candidate; the review table grades every
`MUST` row with its evidence; the NFR readout covers `SM-08`..`SM-16`; the verdict is `ACCEPTED`
only with every row green and the runbook is signed by the human owner (`AC-02`, `AC-03`, `AC-04`,
`AC-06`, `AC-09`).

### T15-004 — Thesis deliverable assembly

**Implementation steps:**

1. Assemble `docs/13-reports/M15-THESIS-ANNEX.md` as the annex list of the runbook step `AC-07` of
   `docs/11-quality/ACCEPTANCE-CRITERIA.md` §2, in the schema below.
2. List every item with a path that resolves inside the repository or under `docs/13-reports/`; an
   item not yet produced is listed with its expected path and its owning milestone, never with a
   path that does not exist (`AC-07`).
3. Carry the separation-of-concerns note: the engine and the assessment scoring are deterministic
   TypeScript (`modules/simulation/`, `FR-ASSESS-006`, `NFR-DATA-001`), while the tutor, the
   diagnostic feedback and the RAG retrieval are the LLM surfaces (`FR-AI-001`..`FR-AI-014`); a
   thesis claim never mixes the two.
4. Carry the deferred-items list with the owner and date of each row, taken from `TEST-PLAN.md` §4
   of this set.
5. Lint the annex with `annexPaths` and `lintReport` of `scripts/release/closure-set.ts`: a path
   that does not resolve is a violation and the lint exits non-zero (`U-1503`).
6. Append the entry of this task to `docs/10-tasks/IMPLEMENTATION-LOG.md`.

The annex schema:

```text
docs/13-reports/M15-THESIS-ANNEX.md
  table columns: Item | Path | Purpose
  required items:
    the seven planning documents of docs/10-tasks/milestones/M15/
    docs/13-reports/M15-METRICS-READOUT.md
    the signed runbook of docs/11-quality/ACCEPTANCE-CRITERIA.md §2 and its evidence
    docs/13-reports/M15-RELEASE-REPORT.md
    the eighteen-path closure inventory of §2 under T15-002
    the separation-of-concerns note (deterministic engine and scoring versus the LLM surfaces)
    the deferred-items list with owner and date per row
  rule: every path resolves in the repository or under docs/13-reports/
```

**Files:** `docs/13-reports/M15-THESIS-ANNEX.md`; the lint of `scripts/release/closure-set.ts`;
`docs/10-tasks/IMPLEMENTATION-LOG.md`.

**Tests:** `U-1503` proves the annex lint resolves every listed path and reports a violation for a
path that does not resolve, including an item recorded with its expected path and its owning
milestone before it exists.

**Documentation touched:** `docs/13-reports/M15-THESIS-ANNEX.md` (created);
`docs/10-tasks/IMPLEMENTATION-LOG.md` (one appended entry). The annex cites the documents of the
repository and re-authors none of them.

**Risks:** `R-1504`, `R-1506`.

**Acceptance:** the annex list is complete, every path resolves, and the provisional marker of
`BLK-001` travels with every curriculum or assessment claim it cites (`AC-07`).

## 3. Task Summary

Task trace (byte-identical in `IMPLEMENTATION-PLAN.md` §4 and `TEST-PLAN.md` §5):

| Task | Chapter | Requirement | Tests | Criterion |
| :--- | :--- | :--- | :--- | :--- |
| T15-001 | C15-01 | SUCCESS-METRICS | U-1501, I-1501 | AC-01 |
| T15-002 | C15-02 | docs/13-reports/ | U-1503, I-1502 | AC-05 |
| T15-003 | C15-01 | ACCEPTANCE-CRITERIA §2 | U-1502, E-1501, E-1502 | AC-03 |
| T15-004 | C15-03 | SCOPE §1 | U-1503 | AC-07 |

3 unit, 2 integration, 2 e2e, 0 replaced — 7 new test rows, plus the reused runbook assembler, the
four M11/M12 gate readouts and the M03 engine suite re-run (13 files, 81 tests green on 2026-12-12).
Every new id appears in exactly one catalogue row of `TEST-PLAN.md` §5 and in at least one row
above; `AC-02`, `AC-04`, `AC-06`, `AC-08` and `AC-09` are claimed by no task row.

## 4. Task Status

| Task | Status |
| :--- | :--- |
| `T15-001` | OPEN |
| `T15-002` | OPEN |
| `T15-003` | OPEN |
| `T15-004` | OPEN |

A task becomes `DONE` only after the milestone Definition of Done is met and the `G11 (M15)`
closure report `docs/13-reports/M15-RELEASE-REPORT.md` is signed (`TASKS.md` §2); a passing
implementation without that sign-off is `IN PROGRESS`. M15 planning never edits `PROGRESS.md`: the
closure session updates the M15 row, the next action and the `G11` row in the same step that signs
the release report.

---

Status: APPROVED (pending human decision on this proposal)
Owner: Research Student
Last Updated: 2026-12-12
