# M15 — Release and Acceptance Chapter Map

Milestone: M15 — Release and Acceptance (G11 at exit)
Stage: 9 — Implementation Planning (prompt `9_plan_implementation.md`)
Scope: the chapter boundaries of M15 — Acceptance run against metrics (`C15-01`), Closure reports
and documentation pass (`C15-02`) and Thesis deliverable assembly (`C15-03`) — what each includes,
what each excludes, when each is executable, and how the whole traces to `TASKS.md` §M15, the
requirements, the test catalogue and the acceptance criteria.
Related: `MILESTONE-ROADMAP.md` §1, §18; `TASKS.md` §M15; `GOVERNANCE.md` §4, §8, §10;
`SUCCESS-METRICS.md` §1, §2, §3; `docs/11-quality/ACCEPTANCE-CRITERIA.md` §1, §2, §4;
`IMPLEMENTATION-PLAN.md` (this set, lead doc); `TASK-BREAKDOWN.md` §1, §2; `TEST-PLAN.md` §5;
`ACCEPTANCE-CRITERIA.md` §1; `DEPENDENCY-MAP.md` §2; `docs/10-tasks/BLOCKERS.md`;
`docs/13-reports/`.

## 1. Chapter Table

Chapter to task statement (byte-identical in the other two documents of this set):

> `C15-01` Acceptance run against metrics ← T15-001, T15-003 | `C15-02` Closure reports and documentation pass ← T15-002 | `C15-03` Thesis deliverable assembly ← T15-004

| Chapter | Name | Tasks | Depends on | Exit evidence | Files |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `C15-01` | Acceptance run against metrics | T15-001, T15-003 | `T15-001` needs the M08 `analytics` functions, a seeded fixture class and the frozen dataset; `T15-003` needs a deployed release candidate, the M11 and M12 readouts and the human sign-off | `U-1501`, `I-1501`, `U-1502`, `E-1501` and `E-1502` green or blocked with an owner; the `SM-01`..`SM-16` rows reported; the runbook signed by the human owner | `scripts/release/metrics.ts`, `scripts/release/verdict.ts`, `tests/unit/release/metrics.test.ts`, `tests/unit/release/verdict.test.ts`, `tests/integration/release/metrics-frozen-dataset.test.ts`, `tests/e2e/release/acceptance-regression.spec.ts`, `tests/e2e/release/gate-readout.spec.ts`, `docs/13-reports/M15-METRICS-READOUT.md`, `docs/13-reports/SM-03-REVIEW-RUBRIC.md` |
| `C15-02` | Closure reports and documentation pass | T15-002 | the milestone sets under `docs/10-tasks/milestones/`; `PROGRESS.md` §1; the graded outcome of `C15-01` | `U-1503` and `I-1502`; the eighteen-path inventory reported present-and-signed or missing-with-owner; `docs/13-reports/M15-RELEASE-REPORT.md` written | `scripts/release/closure-set.ts`, `tests/unit/release/closure-set.test.ts`, `tests/integration/release/closure-report-set.test.ts`, `docs/13-reports/M15-RELEASE-REPORT.md` |
| `C15-03` | Thesis deliverable assembly | T15-004 | the metrics readout of `T15-001`, the signed runbook of `T15-003` and the closure inventory of `T15-002` | the annex list complete and every path of it resolving inside the repository or `docs/13-reports/`; `U-1503` green on the annex lint | `docs/13-reports/M15-THESIS-ANNEX.md` |

## 2. Chapter Boundaries

| Chapter | Includes | Excludes |
| :--- | :--- | :--- |
| `C15-01` | the metric instrument with its discipline rules, the verdict instrument, the execution of the runbook and its sign-off, the `SM-01`..`SM-16` readout table, and the regression and gate-readout legs | the closure paperwork and the thesis annex (Closure reports and documentation pass (`C15-02`), Thesis deliverable assembly (`C15-03`)), and any product behaviour: a defect the run finds is fixed in the owning milestone, never here |
| `C15-02` | the closure-set instrument, the eighteen-path inventory with its lint, M15's own completion report, and the tracking-row updates the closure performs | the measurement run and the sign-off (Acceptance run against metrics (`C15-01`)), the thesis annex (Thesis deliverable assembly (`C15-03`)), and the closure reports of M00..M14, which belong to their own closure sessions |
| `C15-03` | the annex list, the resolution of every path in it, and the separation-of-concerns note | any new measurement, report or runbook step: the chapter assembles what the other two chapters produced and certifies the paths that carry it |

A chapter never re-scopes another chapter's task: a change needed outside the boundary is a new
milestone decision recorded on `RISKS-AND-BLOCKERS.md` §3, not a silent widening of a task.

## 3. Executability Notes

- The closure-set instrument of `C15-02` needs only the repository: it reads `docs/13-reports/` and
  the milestone sets, writes nothing, and is the one instrument that can be built and exercised
  before any environment exists (`U-1503`, `I-1502`).
- The metric run of `C15-01` needs a Neon branch seeded with the fixture class plus the frozen
  dataset; without them `I-1501` and every `SM-01`..`SM-07` row is `BLOCKED` with the unnumbered
  `Environment readiness` row of `docs/10-tasks/BLOCKERS.md` or the school contact as its owner.
- The regression and the gate readouts of `C15-01` need a deployed release candidate; without one
  `E-1501` and `E-1502` are `BLOCKED` and no `SM-08`..`SM-16` row carries a value.
- The thesis annex of `C15-03` needs the outputs of the other two chapters: its lint runs on the
  repository at any time, but its list is incomplete while a report or a measurement is missing.
- The verdict instrument of `C15-01` is pure and needs no environment, but its input is the graded
  runbook: a verdict computed before the run would be a verdict on nothing.
- Decision 12 posture: at plan time every suite and every `SM` row is `BLOCKED` or `NOT RUN` with a
  named owner and the missing input, or `DEFERRED` with an owner and a date, never `PASS`.
- The only executed evidence at plan time is the M03 engine suite (13 files, 81 tests green on
  2026-12-12) and the M14 plan-set battery of the same date.

## 4. Traceability

| Chapter | Roadmap | Task | Requirement | Tests | Criteria |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `C15-01` | `MILESTONE-ROADMAP.md` §18 | T15-001, T15-003 | `SUCCESS-METRICS` for `T15-001`; the register's `—` cell for `T15-003`, whose chapter source is `ACCEPTANCE-CRITERIA §2` | `U-1501`, `I-1501`, `U-1502`, `E-1501`, `E-1502` | `AC-01`, `AC-02`, `AC-03`, `AC-04`, `AC-06`, `AC-09` |
| `C15-02` | `MILESTONE-ROADMAP.md` §18 | T15-002 | `docs/13-reports/` (register cell `—`) | `U-1503`, `I-1502` | `AC-05`, `AC-08` |
| `C15-03` | `MILESTONE-ROADMAP.md` §18 | T15-004 | `SCOPE §1` (register cell `—`) | `U-1503` | `AC-07` |

The seven new test ids are catalogued in exactly one row each of `TEST-PLAN.md` §5 and cited in at
least one row of the task trace of `TASK-BREAKDOWN.md` §3; the nine criteria are catalogued in
`ACCEPTANCE-CRITERIA.md` §1. `AC-02`, `AC-04`, `AC-06`, `AC-08` and `AC-09` are claimed by no task
row: they are the chapter-level and closure criteria that the milestone as a whole discharges, and
`AC-09` is cited only in `ACCEPTANCE-CRITERIA.md` §1 and in the closure bullet of its §2. The three
chapter names and the four task ids are `MILESTONE-ROADMAP.md` §18 and `TASKS.md` §M15 verbatim; no
id is invented here (`GOVERNANCE.md` §8).

---

Status: APPROVED (pending human decision on this proposal)
Owner: Research Student
Last Updated: 2026-12-12
