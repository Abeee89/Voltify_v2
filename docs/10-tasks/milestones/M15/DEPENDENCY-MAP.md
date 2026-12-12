# M15 — Release and Acceptance Dependency Map

Milestone: M15 — Release and Acceptance (G11 at exit)
Stage: 9 — Implementation Planning (prompt `9_plan_implementation.md`)
Scope: what M15 depends on, what depends on M15, the four edges inside the milestone, and the gate
conditions and honesty rules under which the release decision is taken.
Related: `MILESTONE-ROADMAP.md` §1, §18; `TASKS.md` §M15; `GOVERNANCE.md` §4, §8, §10;
`docs/00-governance/BLOCKERS.md`; `docs/10-tasks/BLOCKERS.md`; `PROGRESS.md` §1, §2;
`SUCCESS-METRICS.md` §1, §2, §3; `docs/11-quality/ACCEPTANCE-CRITERIA.md` §1, §2, §4, §5;
`DEPLOYMENT.md` §5, §7; `PERFORMANCE-PLAN.md` §1; `IMPLEMENTATION-PLAN.md` (this set, lead doc);
`TASK-BREAKDOWN.md` §2; `TEST-PLAN.md` §4; `docs/13-reports/`.

## 1. Inbound Dependencies

| Dependency | Source | Used for | Status at plan time |
| :--- | :--- | :--- | :--- |
| The M00 scaffold (`package.json`, the script wiring, the test toolchain) | M00 | every suite of this set and the three command legs | absent — `PROGRESS.md` §1 still carries the unnumbered `Environment readiness` row; the unit rows are `NOT RUN` |
| The M08 `analytics` functions and the CSV export | M08 (`T08-001`..`T08-005`) | the stored rows behind `SM-01`, `SM-04`, `SM-05` and `SM-06`, and the export the frozen dataset is read from | planned, not built; no Neon branch exists to query |
| The M11 budget, log and secret gates (`scripts/lcp-gate.ts`, `scripts/frame-budget.ts`, `scripts/ttfb-gate.ts`, `scripts/call-log-audit.ts`, `scripts/secret-scan.ts`) | M11 (`T11-001`..`T11-004`, `T11-006`) | the `SM-08`..`SM-11` and `SM-15` readouts of `E-1502` | planned, not built; no staging build to measure |
| The M12 audit instruments and the runbook assembler (`scripts/a11y-audit.ts`, `scripts/compat-matrix.ts`, `scripts/security-audit.ts`, `scripts/acceptance-runbook.ts` with `U-1204`, `I-1206`) | M12 (`T12-001`..`T12-006`) | the `SM-12`..`SM-14` readouts, the requirement review of `PRD.md` §3 and the runbook rows | planned, not built; the review needs a deployable candidate |
| The M13 deployment, promotion and restore evidence | M13 (`T13-002`, `T13-005`) | the staged release candidate the regression runs against and the evidence the release report cites | planned, not built; no Vercel account and no Neon project exist |
| A seeded fixture class and the posttest window | M14 content and seed data plus the school's teaching calendar | the reproducibility of `SM-01`, `SM-04` and `SM-06`, and the moment the frozen dataset may be exported | the class and the window are school-side; `BLK-001` keeps the curriculum rows provisional |
| `BLK-001` — the official Fase E CP/ATP document | `docs/00-governance/BLOCKERS.md`, owner Kepala Sekolah / Guru pengampu | every curriculum and assessment claim M15 reports stays provisional, and the marker travels into the release report and the thesis annex | OPEN |
| `BLK-002` — the school materials for the RAG corpus | `docs/00-governance/BLOCKERS.md`, owner Guru pengampu | the grounding basis of `SM-03` is the platform-authored corpus only, and the readout says so | OPEN |
| `BLK-003` — the provider account, keys and budget | `docs/00-governance/BLOCKERS.md`, owner Research Student | whether `SM-02` and `SM-03` are measured live or on the stub-adapter basis | OPEN |
| The unnumbered `Environment readiness` row (no Neon project, no Vercel account) | `docs/10-tasks/BLOCKERS.md` row 4 | the metric run, the regression and every gate readout of this milestone | OPEN |
| The school's release decision | the human owner, taken on the signed runbook of `docs/11-quality/ACCEPTANCE-CRITERIA.md` §2 | the `ACCEPTED` or `NOT ACCEPTED` verdict recorded in `docs/13-reports/M15-RELEASE-REPORT.md` | not yet taken; the verdict instrument is built to carry it |

## 2. Intra-M15 Dependencies

| From | To | Edge |
| :--- | :--- | :--- |
| `T15-001` | `T15-003` | the verdict grades the readout: the metric rows of `T15-001` are the `smRows` input of `releaseVerdict`, so no verdict is computed before the readout exists |
| `T15-001`, `T15-003` | `T15-002` | the closure reports state the graded outcome: the release report records the measured rows and the verdict, so it is written after the readout and the run |
| `T15-001` | `T15-004` | the annex list cites the readout as an item, so it is incomplete until the readout exists |
| `T15-002`, `T15-004` | — | independent of each other: neither reads a file the other writes, and once the readout exists either may be assembled first |

## 3. Outbound Dependencies

| Dependency | Consumer | Note |
| :--- | :--- | :--- |
| The signed runbook and the release report | the human release decision and the thesis defence | the runbook of `docs/11-quality/ACCEPTANCE-CRITERIA.md` §2 signed, plus `docs/13-reports/M15-RELEASE-REPORT.md`, are the release evidence of version 1 |
| The `SM-01`..`SM-16` readout | the thesis results chapter | `docs/13-reports/M15-METRICS-READOUT.md` carries the measured values with their measurement method, and no threshold is edited into it |
| The closure inventory | any later audit or re-release | the eighteen-path inventory and its lint let a later session re-verify that every milestone report is present, signed and section-complete |
| `scripts/release/metrics.ts`, `scripts/release/verdict.ts`, `scripts/release/closure-set.ts` | any later release rehearsal | the three instruments are re-runnable: a re-run of the runbook appends new rows rather than rewriting the old ones |

## 4. Verification Gate

- `G11 (M15)` requires the milestone's unit, integration and e2e suites to pass and every security
  row due at that gate to be green; the artifact is `docs/13-reports/M15-RELEASE-REPORT.md`
  (`GOVERNANCE.md` §4, `TEST-STRATEGY.md` §7).
- The row this milestone discharges is `G16 (acceptance)` of
  `docs/11-quality/ACCEPTANCE-CRITERIA.md` §4: "This runbook signed; SM-01..SM-16 reported; no open
  `MUST` failure".
- The do-not-deploy list of `DEPLOYMENT.md` §7 applies unchanged: no deploy while a `MUST`
  requirement's acceptance criterion fails (`SM-07`), no deploy with a pending destructive migration
  that lacks an ADR, and no deploy from a dirty working tree or with environment drift.
- The closure-report set of `TASK-BREAKDOWN.md` §2 under `T15-002` is verified before the release
  report is signed: every expected report present, signed and section-complete, or recorded with its
  owner and date.
- The honesty rules of `SUCCESS-METRICS.md` §3 are part of the gate: a metric is computed from
  stored data or from a recorded review, `SM-01`, `SM-02`, `SM-04` and `SM-06` are computed once on
  the frozen dataset, the `SM-03` rubric is dated before the sample is drawn, a metric that cannot
  be measured is reported `BLOCKED` with its blocker, and no threshold is edited to match a result.
- A gate row that cannot run is reported `BLOCKED` or `NOT RUN` with its owner, and the milestone
  never closes on a green row that was not observed (`GOVERNANCE.md` §10).

---

Status: APPROVED (pending human decision on this proposal)
Owner: Research Student
Last Updated: 2026-12-12
