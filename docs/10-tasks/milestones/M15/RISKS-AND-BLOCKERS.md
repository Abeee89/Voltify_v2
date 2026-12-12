# M15 — Release and Acceptance Risks and Blockers

Milestone: M15 — Release and Acceptance (G11 at exit)
Stage: 9 — Implementation Planning (prompt `9_plan_implementation.md`)
Scope: the seven milestone risks `R-1501`..`R-1507`, the three numbered blockers with the
unnumbered environment row and their effect on the release, and the escalation rows that need a
human decision before the affected work runs.
Related: `IMPLEMENTATION-PLAN.md` (this set, lead doc); `TASK-BREAKDOWN.md` §2;
`ACCEPTANCE-CRITERIA.md` §3; `DEPENDENCY-MAP.md` §1, §4; `docs/00-governance/BLOCKERS.md`;
`docs/10-tasks/BLOCKERS.md`; `MILESTONE-ROADMAP.md` §18; `GOVERNANCE.md` §4, §8, §10;
`SUCCESS-METRICS.md` §1, §2, §3; `docs/11-quality/ACCEPTANCE-CRITERIA.md` §1, §2, §4, §5;
`TEST-PLAN.md` §4, §5; `DEPLOYMENT.md` §7; `docs/13-reports/`.

## 1. Milestone Risks R-1501..R-1507

| ID | Risk | Likelihood / Impact | Effect on gate | Mitigation |
| :--- | :--- | :--- | :--- | :--- |
| `R-1501` | The frozen thesis dataset never materialises: the school's pretest and posttest records are not delivered or are unusable | Medium / High | `SM-01`..`SM-07` report `BLOCKED`; `AC-01` and `AC-06` still grade the instrument, but the readout holds no measured value | collection starts at M14 closure with a named school contact, a delivery date and the consent note; the export path is rehearsed on the fixture class so only the real rows are missing |
| `R-1502` | A `MUST` requirement fails at the release run | Medium / High | `NOT ACCEPTED`; `SM-07` fails; the gate stays open | fix the requirement, re-run `AC-01`..`AC-08` of `docs/11-quality/ACCEPTANCE-CRITERIA.md` §2, and reissue the runbook; a failed row is never re-labelled to pass |
| `R-1503` | `BLK-003` forces the stub-adapter basis for `SM-02` and `SM-03` | High / Medium | both rows are reported on the stub-provider basis and labelled as such; `AC-01` and `AC-06` depend on the label being present | every affected row states its basis; the run repeats against the live provider once the credential exists, appending a new row rather than editing the old one |
| `R-1504` | `BLK-001` keeps every curriculum and assessment claim provisional | High / Low | `AC-06` records the provisional marker; no claim is presented as validated | the release report and the thesis annex carry the marker; the school validation note closes the blocker |
| `R-1505` | An earlier milestone's closure report is missing or unsigned at release time | High / Medium | `AC-05` fails and the closure set is incomplete | `npm run verify:closure` prints each missing report with its owner and date; the owning milestone's session writes it and M15 never does |
| `R-1506` | The `M00`..`M04` report names were unfixed, so a closure inventory could cite files that never existed | Medium / Medium | `AC-05` and `AC-07` report a path that does not resolve | decision 9 of `IMPLEMENTATION-PLAN.md` §1 fixes the five names; a milestone that chose another name is recorded with that name and its reason instead of being renamed |
| `R-1507` | The release instruments duplicate M12's runbook assembler or M11's gates, so one readout has two sources of truth | Medium / Medium | `AC-03` and `AC-05` grade the assembler that actually ran | decision 8 of `IMPLEMENTATION-PLAN.md` §1: three new modules only, every borrowed instrument re-run rather than re-implemented; a duplicate discovered in review is removed, never merged |

Every `R-150n` cited in `TASK-BREAKDOWN.md` §2 exists here, and every risk above is cited by at
least one task of that section.

## 2. Project Blockers

| Row | Status | M15 handling | Owner |
| :--- | :--- | :--- | :--- |
| `BLK-001` | OPEN | the school validation of curriculum and assessment content is pending; M15 refuses the word "validated" for those artifacts and carries the provisional marker of `DOCUMENTATION-STANDARDS.md` §5 into the release report and the thesis annex | Kepala Sekolah / Guru pengampu |
| `BLK-002` | OPEN | the school materials for the RAG corpus are absent, so the grounding basis of `SM-03` is the platform-authored corpus; the readout states that basis beside the value | Guru pengampu |
| `BLK-003` | OPEN | the provider credential situation recorded in `docs/00-governance/BLOCKERS.md` decides whether `SM-02` and `SM-03` are measured live or on the stub-adapter basis; M15 labels the basis in every affected row and appends a new row if a live run follows | Research Student |
| Environment readiness (no id) | OPEN | no Neon project, no seeded fixture class and no deployment exist at plan time; every suite and every `SM` row is `BLOCKED` or `NOT RUN` until this row closes, and M15 records the row by its own description rather than inventing an id for it | not recorded in `docs/00-governance/BLOCKERS.md` — the row carries no owner there |

M15 closes no blocker. `BLK-001`, `BLK-002` and `BLK-003` close only with the evidence their update
rule in `docs/00-governance/BLOCKERS.md` requires, and the unnumbered environment row closes when the
Vercel account and the Neon project exist; M15 records the state of each row in the release report
instead of closing it by assertion.

## 3. Escalation

| Decision | Options | Recommendation |
| :--- | :--- | :--- |
| Release report name | `docs/13-reports/M15-RELEASE-REPORT.md`; a name imposed by a school or faculty template | the name above, with a template-imposed name recorded as an alternative rather than a rename |
| Who writes the other milestones' closure reports | M15 writes them all at release time; each milestone writes its own and M15 records the gaps | each milestone writes its own; M15 records a gap with owner and date |
| Location of the `SM-03` rubric | inside the metrics readout; its own file | its own file, `docs/13-reports/SM-03-REVIEW-RUBRIC.md`, dated before the sample |
| Location of the metrics readout | inside the release report; its own file | its own file, `docs/13-reports/M15-METRICS-READOUT.md`, referenced by the release report |

An accepted recommendation becomes a recorded decision of `IMPLEMENTATION-PLAN.md` §1 and is
restated in `docs/13-reports/M15-RELEASE-REPORT.md`; an unanswered row stays open and is reported as
such rather than being decided by the implementation session.

---

Status: APPROVED (pending human decision on this proposal)
Owner: Research Student
Last Updated: 2026-12-12
