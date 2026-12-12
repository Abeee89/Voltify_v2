# M15 — Release and Acceptance Acceptance Criteria

Milestone: M15 — Release and Acceptance (G11 at exit)
Stage: 9 — Implementation Planning (prompt `9_plan_implementation.md`)
Scope: the nine acceptance criteria `AC-01`..`AC-09` of the release milestone, its Definition of
Done, and the blocker rows that hold a leg of it while they are open.
Related: `MILESTONE-ROADMAP.md` §18; `TASKS.md` §M15; `GOVERNANCE.md` §4, §8, §10;
`SUCCESS-METRICS.md` §1, §2, §3; `PRD.md` §3; `docs/01-discovery/SCOPE.md` §1;
`docs/11-quality/ACCEPTANCE-CRITERIA.md` §1, §2, §4, §5; `TEST-STRATEGY.md` §5, §6, §7;
`docs/00-governance/BLOCKERS.md`; `docs/10-tasks/BLOCKERS.md`; `TASK-BREAKDOWN.md` §2;
`TEST-PLAN.md` §5; `RISKS-AND-BLOCKERS.md` §2; `docs/13-reports/`.

## 1. Criteria AC-01..AC-09

| ID | Criterion | Evidence | Requirement |
| :--- | :--- | :--- | :--- |
| `AC-01` | The metric instrument is complete and deterministic: it computes every `SM-01`..`SM-07` value from stored rows, refuses to emit a number when an input is absent, and a re-run over the same frozen dataset is identical | `U-1501`, `I-1501` | `SUCCESS-METRICS` §1, §3 |
| `AC-02` | The NFR gate readout covers `SM-08`..`SM-16`, every row either measured or `BLOCKED` with its blocker named | `E-1502` | `SUCCESS-METRICS` §2 |
| `AC-03` | The requirement-by-requirement review table is complete and every `MUST` row is graded with its evidence | `U-1502`, `E-1501` | `PRD.md` §3 |
| `AC-04` | The full e2e regression is green on the release candidate | `E-1501` | `TEST-STRATEGY.md` §7 |
| `AC-05` | The closure-report set is verified: every expected report of the eighteen-path inventory is present, signed and section-complete, or recorded with its owner and date | `U-1503`, `I-1502` | `GOVERNANCE.md` §8 |
| `AC-06` | The readout and the review are honest: no threshold was edited to match a result, every `BLOCKED` row names its blocker, and the `SM-03` rubric is dated before the sample was drawn | `U-1501`, `I-1501`, file audit | `SUCCESS-METRICS` §3 |
| `AC-07` | The thesis annex list is complete and every path in it resolves inside the repository or `docs/13-reports/` | `U-1503` | `docs/01-discovery/SCOPE.md` §1 |
| `AC-08` | `docs/13-reports/M15-RELEASE-REPORT.md` records the measured values, the graded verdict, the open blockers and the deferred items, and the documents of `IMPLEMENTATION-PLAN.md` §9 are current | file audit | `GOVERNANCE.md` §8 |
| `AC-09` | Milestone closure: every `MUST` criterion above is `PASS`, or `DEFERRED` with an owner and a date, and the runbook of `docs/11-quality/ACCEPTANCE-CRITERIA.md` §2 is signed | `docs/13-reports/M15-RELEASE-REPORT.md` | `TASKS.md` §2 |

A bare `AC-0N` in this set is the criterion of the table above; a step of the quality runbook is
never written bare and always carries the qualifier "of `docs/11-quality/ACCEPTANCE-CRITERIA.md`
§2", so the two `AC-0N` shapes cannot be confused. `AC-09` is the closure criterion: it is cited
only in this §1 and in the closure bullet of §2, and is claimed by no task row of
`TASK-BREAKDOWN.md` §3.

## 2. Definition of Done

- `AC-01` is met when the `SM-01`..`SM-07` rows are computed from stored data by the metric
  instrument or reported `BLOCKED` with their blocker, `SM-04`'s N-Gain recomputes from the stored
  pretest and posttest scores, and a re-run over the frozen dataset is identical.
- `AC-02` is met when every row of `SM-08`..`SM-16` carries a measured value with its gate evidence
  or a `BLOCKED` status naming its blocker.
- `AC-03` is met when the requirement review covers `PRD.md` §3 row by row and every `MUST` row is
  graded `PASS` or `FAIL` with the test id that observed it.
- `AC-04` is met when the eight journeys of `TEST-STRATEGY.md` §5 run green on the release candidate
  with the seeded fixture class.
- `AC-05` is met when `npm run verify:closure` reports every path of the eighteen-path inventory as
  present-and-signed or as missing with its owner, and exits zero only in the first case.
- `AC-06` is met when no threshold differs from `SUCCESS-METRICS.md` §1 or §2, every `BLOCKED` row
  names its blocker, and the `SM-03` rubric predates the sample.
- `AC-07` is met when the annex list is complete and every path it lists resolves.
- `AC-08` is met when the release report carries the measured values, the verdict, the open blockers
  and the deferred items, and the documents updated at closure are current.
- `AC-09` is met when every `MUST` criterion above is `PASS`, or `DEFERRED` with an owner and a
  date, and the runbook of `docs/11-quality/ACCEPTANCE-CRITERIA.md` §2 is signed as `ACCEPTED` by
  the human owner; the row discharged is `G16 (acceptance)` of
  `docs/11-quality/ACCEPTANCE-CRITERIA.md` §4 and the artifact is
  `docs/13-reports/M15-RELEASE-REPORT.md`.

Deferred items are listed with their owner and date in `TEST-PLAN.md` §4 before the milestone
closes; an unexecuted criterion is never marked `PASS` to close the milestone.

## 3. Blockers and Partial Legs

| Row | Status | M15 handling | Owner |
| :--- | :--- | :--- | :--- |
| `BLK-001` | OPEN | the school validation of curriculum and assessment content is pending; M15 refuses the word "validated" for those artifacts and carries the provisional marker of `DOCUMENTATION-STANDARDS.md` §5 into the release report and the thesis annex | Kepala Sekolah / Guru pengampu |
| `BLK-002` | OPEN | the school materials for the RAG corpus are absent, so the grounding basis of `SM-03` is the platform-authored corpus; the readout states that basis beside the value | Guru pengampu |
| `BLK-003` | OPEN | the provider credential situation recorded in `docs/00-governance/BLOCKERS.md` decides whether `SM-02` and `SM-03` are measured live or on the stub-adapter basis; M15 labels the basis in every affected row and appends a new row if a live run follows | Research Student |
| Environment readiness (no id) | OPEN | no Neon project, no seeded fixture class and no deployment exist at plan time; every suite and every `SM` row is `BLOCKED` or `NOT RUN` until this row closes, and M15 records the row by its own description rather than inventing an id for it | not recorded in `docs/00-governance/BLOCKERS.md` — the row carries no owner there |

No id is invented, redefined or renumbered in this table: the three numbered rows are `BLK-001`,
`BLK-002` and `BLK-003` of `docs/00-governance/BLOCKERS.md`, and the fourth row is quoted by its own
description because it carries no id (`DOCUMENTATION-STANDARDS.md` §3).

---

Status: APPROVED (pending human decision on this proposal)
Owner: Research Student
Last Updated: 2026-12-12
