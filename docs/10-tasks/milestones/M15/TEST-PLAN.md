# M15 — Release and Acceptance Test Plan

Milestone: M15 — Release and Acceptance (G11 at exit)
Stage: 9 — Implementation Planning (prompt `9_plan_implementation.md`)
Scope: the verification of the three M15 chapters — the seven-id catalogue, the fixture and
isolation contract, the result vocabulary, the non-run and deferred rows, the runbook execution
order and the `SM-01`..`SM-16` readout columns — culminating in the `G11 (M15)` closure evidence.
Related: `TEST-STRATEGY.md` §1, §5, §6, §7; `SUCCESS-METRICS.md` §1, §2, §3;
`docs/11-quality/ACCEPTANCE-CRITERIA.md` §1, §2, §4, §5; `docs/11-quality/TEST-PLAN.md` §2, §4, §5;
`PERFORMANCE-PLAN.md` §1, §2; `ACCESSIBILITY-TEST.md`; `SECURITY-CHECKLIST.md`; `DEPLOYMENT.md` §5,
§7; `GOVERNANCE.md` §4, §8, §10; `IMPLEMENTATION-PLAN.md` (this set, lead doc);
`TASK-BREAKDOWN.md` §3; `docs/10-tasks/BLOCKERS.md`; `docs/13-reports/`.

## 1. Scope and Levels

| Level | Tool | Location | Status |
| :--- | :--- | :--- | :--- |
| Unit | Vitest (node) | `tests/unit/release/` | `NOT RUN` — no `package.json` and no toolchain exists at plan time |
| Integration | Vitest against a scratch Neon branch seeded with the fixture class | `tests/integration/release/` | `BLOCKED` — no Neon project and no seeded fixture class exists at plan time (environment row) |
| E2E | Playwright against the staged release candidate | `tests/e2e/release/` | `BLOCKED` — no deployment exists at plan time (environment row) |
| Command legs | `npm run release:metrics`, `npm run release:verdict`, `npm run verify:closure` | the repository root in CI | `NOT RUN` — no `package.json` and no script wiring exists at plan time |
| Readout evidence | the reused M11 and M12 instruments, the M12 runbook assembler, the four report artifacts | `docs/13-reports/` and the audit logs | `BLOCKED` — the environment row and the school dataset are both open |

The only executable suite at plan time is the accepted M03 engine suite (`tests/unit/engine/`, 13
files, 81 tests green on 2026-12-12); it is re-run as evidence and catalogued nowhere as a new test
id.

## 2. Fixtures and Isolation

- The frozen dataset is exported once, after the posttest window closes, and frozen by checksum; it
  is taken from a scratch Neon branch seeded with the fixture class, and no run may depend on the
  production branch (`SUCCESS-METRICS.md` §3 item 2, `docs/11-quality/TEST-PLAN.md` §3).
- The fixture class carries fixed identifiers and a fixed enrollment, so the completion rate of
  `SM-01` and the engagement ratio of `SM-06` are reproducible from the same rows.
- No production credential and no production data enters any test of this milestone; the e2e specs
  hold no session secret and read the release candidate only through its public URLs.
- Windows matter in exactly one place and are overridden by a fixed clock asserted in the test
  setup (`docs/11-quality/TEST-PLAN.md` §3), so a code-expiry or throttling window cannot make a run
  flaky.
- No test writes into `docs/13-reports/`: the instruments print, and `--out` is an explicit,
  documented flag. A report row never changes after it is written; a re-run appends a new row
  (`docs/11-quality/TEST-PLAN.md` §4).
- The metric run never edits a threshold. An observed value that contradicts a target is an
  approved revision of `docs/01-discovery/SUCCESS-METRICS.md` with the reason recorded
  (`SUCCESS-METRICS.md` §3 item 5).
- The readout is deterministic by construction: two runs over the same frozen dataset produce an
  identical checksum, which is what `I-1501` asserts.
- A leg whose environment is missing is recorded `BLOCKED` or `NOT RUN` with its owner in §4; it is
  never reported `PASS` and never pre-filled with an expected value.

## 3. Result Vocabulary and Evidence

Outcomes use exactly `PASS`, `FAIL`, `PARTIAL`, `BLOCKED`, `NOT RUN`, `DEFERRED`
(`GOVERNANCE.md` §10, `TEST-STRATEGY.md` §6). A test is reported passed only when it was executed
and its result was observed.

| Claim | Evidence required |
| :--- | :--- |
| PASS | Tool output captured in this milestone's report with the command that produced it |
| FAIL | Reproducer, the failing assertion, and the task id it blocks |
| BLOCKED | The blocker id or the environment row, and the exact missing input |
| DEFERRED | The owner, the date and the milestone that will run it |
| NOT RUN | The reason the row has not started, recorded while the milestone plan is still open |
| PARTIAL | The executed legs with their output and the unexecuted legs with their owner, in the same row |

A failing `MUST` row blocks the release (`SM-07` of `SUCCESS-METRICS.md` §1, and the release row of
`docs/11-quality/ACCEPTANCE-CRITERIA.md` §4), so it is never waived without an owner and a date. A
leg that cannot run is never reported `PASS`: it is reported `BLOCKED` or `NOT RUN` with the reason
of §4.

## 4. Deferred and Non-Runs

| Row | Reason | Owner / Milestone |
| :--- | :--- | :--- |
| Unit rows `U-1501`..`U-1503` | no `package.json` and no Vitest runner exists at plan time | M00 scaffold |
| Integration rows `I-1501`, `I-1502` | no Neon project and no branch seeded with the fixture class | the unnumbered `Environment readiness` row of `docs/10-tasks/BLOCKERS.md` |
| E2E rows `E-1501`, `E-1502` | no deployed release candidate to run the eight journeys against | a deployed candidate, owned by the unnumbered `Environment readiness` row |
| The command legs `npm run release:metrics`, `npm run release:verdict`, `npm run verify:closure` | no script wiring and no lockfile exists at plan time | M00 scaffold |
| The `SM-01`..`SM-07` computation | the school's pretest and posttest records are not in the repository, so no stored row carries a research value yet | the frozen dataset, owned by the school contact of `BLK-001` and by the M14 closure |
| The `SM-03` manual review | the review needs the frozen dataset and the rubric dated before the sample is drawn | `docs/13-reports/SM-03-REVIEW-RUBRIC.md`, owned by `T15-001` |
| The `SM-08`..`SM-16` readout | no staging build and no deployment exist to measure a gate against | the unnumbered `Environment readiness` row |
| The sixteen `SM` rows | each row names its own blocker above and none of them may be reported `PASS` while that blocker is open | the blockers of `docs/00-governance/BLOCKERS.md` and the unnumbered environment row |
| The `SM-07` requirement review | the review re-runs the M12 assembler `scripts/acceptance-runbook.ts` against a deployable candidate | `T15-003`, Research Student |

## 5. Required Test Catalogue

Unit (`tests/unit/release/`, Vitest node, no network and no database):

| ID | Test file (planned) | Asserts | Requirement |
| :--- | :--- | :--- | :--- |
| `U-1501` | `tests/unit/release/metrics.test.ts` | `nGain(pre, post)` returns the normalized gain on the 0-1 scale with its category band, `rate(part, whole)` is exact and refuses a zero denominator, `metricStatus(target, value)` honours the target's direction (a `≥` target and a zero-tolerance target behave differently), and a row with a missing input reports `BLOCKED` instead of a number | `SUCCESS-METRICS` §1 |
| `U-1502` | `tests/unit/release/verdict.test.ts` | `releaseVerdict(input)` returns `NOT ACCEPTED` when a `MUST` row is not `PASS`, when any agreed `SM` row is missing, or when a gate row is breached, and `ACCEPTED` only when every row is green; every reason names the row id that caused it | `docs/11-quality/ACCEPTANCE-CRITERIA.md` §1 |
| `U-1503` | `tests/unit/release/closure-set.test.ts` | the expected set equals the eighteen-path inventory of `TASK-BREAKDOWN.md` §2 under `T15-002`; `lintReport(text)` flags a missing footer line, a missing required section and an unsigned `Status:`; an annex entry whose path does not resolve is a violation; a report present under an explicitly recorded alternative name passes with its reason | `docs/13-reports/`; `T15-002`, `T15-004` |

Integration (`tests/integration/release/`, Vitest against a scratch Neon branch seeded with the
fixture class):

| ID | Test file (planned) | Asserts | Requirement |
| :--- | :--- | :--- | :--- |
| `I-1501` | `tests/integration/release/metrics-frozen-dataset.test.ts` | on a scratch branch seeded with the fixture class the run produces the `SM-01`..`SM-07` rows from stored rows, `SM-04`'s gain recomputes from the stored pretest and posttest scores, two runs over the same frozen dataset produce an identical readout checksum, and a row whose input is absent reports `BLOCKED` with its blocker | `SUCCESS-METRICS` §1, §3 |
| `I-1502` | `tests/integration/release/closure-report-set.test.ts` | over the shipped repository `npm run verify:closure` reports every path of the inventory as present-and-signed or as missing with its owner, exits non-zero while one is missing, and writes no file | `docs/13-reports/`; `GOVERNANCE.md` §8 |

E2E (`tests/e2e/release/`, Playwright against the staged release candidate):

| ID | Test file (planned) | Asserts | Requirement |
| :--- | :--- | :--- | :--- |
| `E-1501` | `tests/e2e/release/acceptance-regression.spec.ts` | on the staged release candidate the eight journeys of `TEST-STRATEGY.md` §5 (student join, module read, simulate, assess, feedback, tutor, teacher review, admin) run green on a seeded fixture class, and the run writes one graded row per runbook step `AC-01`..`AC-08` of `docs/11-quality/ACCEPTANCE-CRITERIA.md` §2 | the runbook steps `AC-01`, `AC-02`, `AC-04`, `AC-07` of `docs/11-quality/ACCEPTANCE-CRITERIA.md` §2 |
| `E-1502` | `tests/e2e/release/gate-readout.spec.ts` | on the staged release candidate the reused M11 and M12 instruments report `P-01`..`P-04`, the `A-*` rows of `ACCESSIBILITY-TEST.md`, the pinned browser matrix, the `ai_calls` completeness of `NFR-OBS-001`, the secret scan of `NFR-SEC-001` and the score-integrity check of `NFR-DATA-001`, each filling its `SM-08`..`SM-16` row | the runbook steps `AC-03`, `AC-05`, `AC-06` of `docs/11-quality/ACCEPTANCE-CRITERIA.md` §2 |

Runbook execution. Each row is a step of the runbook of `docs/11-quality/ACCEPTANCE-CRITERIA.md`
§2; the step cell carries that qualifier because a bare `AC-0N` in this set is this set's criterion
of `ACCEPTANCE-CRITERIA.md` §1 (decision 6 of `IMPLEMENTATION-PLAN.md` §1).

| Step | What M15 executes | Producing leg | Sign-off |
| :--- | :--- | :--- | :--- |
| the runbook step `AC-01` of `docs/11-quality/ACCEPTANCE-CRITERIA.md` §2 | full e2e regression on staging with the fixture class | `E-1501` | Research Student |
| the runbook step `AC-02` of `docs/11-quality/ACCEPTANCE-CRITERIA.md` §2 | requirement-by-requirement review of `PRD.md` §3 | the M12 assembler `scripts/acceptance-runbook.ts` re-run (`U-1204`, `I-1206`) | Research Student |
| the runbook step `AC-03` of `docs/11-quality/ACCEPTANCE-CRITERIA.md` §2 | NFR gate readout of `SUCCESS-METRICS.md` §2 | `E-1502` | Research Student |
| the runbook step `AC-04` of `docs/11-quality/ACCEPTANCE-CRITERIA.md` §2 | success-metric computation on the frozen thesis dataset | `I-1501` | Research Student |
| the runbook step `AC-05` of `docs/11-quality/ACCEPTANCE-CRITERIA.md` §2 | accessibility and compatibility gates | `E-1502` plus the M12 `A-*` and matrix rows | Research Student |
| the runbook step `AC-06` of `docs/11-quality/ACCEPTANCE-CRITERIA.md` §2 | security checklist final pass | `E-1502` plus the M12 `SEC-*` rows | Research Student |
| the runbook step `AC-07` of `docs/11-quality/ACCEPTANCE-CRITERIA.md` §2 | thesis readiness check | `T15-004` and `docs/13-reports/M15-THESIS-ANNEX.md` | Research Student |
| the runbook step `AC-08` of `docs/11-quality/ACCEPTANCE-CRITERIA.md` §2 | release decision | `scripts/release/verdict.ts` (`U-1502`) with the signed runbook | Human owner |

Metrics readout. The `Target` cell is copied verbatim from `SUCCESS-METRICS.md` §1 for `SM-01`..
`SM-07` and from its §2 for `SM-08`..`SM-16`, and is never edited to match an observed value; the
`SM-08`..`SM-10` rows also carry their budget row of `PERFORMANCE-PLAN.md` §1.

| Metric | Target (verbatim, never edited) | Requirement | Input | Evidence | Status at plan time |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `SM-01` | ≥ 80 % of enrolled students submit the quiz | `FR-ANALYTICS-004` | stored attempt rows, exported once from the frozen dataset | `I-1501` | `BLOCKED` |
| `SM-02` | ≥ 98 % of attempts that need feedback receive AI-generated prose; a fallback response counts as failure | `FR-AI-*` feedback path | the `ai_calls` rows joined to the assessment rows | `I-1501` | `BLOCKED` |
| `SM-03` | ≥ 90 % of reviewed answers cite approved material and contain no unsupported curriculum claim | grounded-answer rate | the fixed 30-answer manual review against the dated rubric | `docs/13-reports/SM-03-REVIEW-RUBRIC.md` | `BLOCKED` |
| `SM-04` | N-Gain ≥ 0.3 (medium category) for the research class | N-Gain | the stored pretest and posttest scores | `I-1501` | `BLOCKED` |
| `SM-05` | ≥ 60 % of teachers open the diagnostic dashboard in a teaching week | `FR-ANALYTICS-002` | the teacher access records | `I-1501` | `BLOCKED` |
| `SM-06` | ≥ 70 % of students perform at least one simulation interaction per module visit | `FR-ANALYTICS-003` | the simulation engagement rows | `I-1501` | `BLOCKED` |
| `SM-07` | 100 % of `MUST` requirements pass their PRD acceptance criteria | the `MUST` set of `PRD.md` §3 | the requirement-by-requirement review table | `U-1502`, `E-1501` | `NOT RUN` |
| `SM-08` | LCP ≤ 2.5 s at p75 on the school 10 Mbps link | `NFR-PERF-001` (`P-01`) | the student-path LCP readout on staging | `E-1502` | `NOT RUN` |
| `SM-09` | Input-to-frame ≤ 16 ms at p95 on a mid-range Android phone | `NFR-PERF-002` (`P-02`) | the simulation frame-timing trace | `E-1502` | `NOT RUN` |
| `SM-10` | First streamed token ≤ 3 s at p95 | `NFR-PERF-003` (`P-03`) | the `ai_calls` first-token latency | `E-1502` | `NOT RUN` |
| `SM-11` | Zero provider keys or secrets in client bundles, HTML or responses | `NFR-SEC-001` | the secret scan and the security audit re-run | `E-1502` | `NOT RUN` |
| `SM-12` | Zero endpoints or actions relying on client-side role state | `NFR-SEC-002` | the security checklist final pass | `E-1502` | `NOT RUN` |
| `SM-13` | Zero critical or serious WCAG 2.1 AA violations on student-facing pages | `NFR-A11Y-001` | the accessibility audit report | `E-1502` | `NOT RUN` |
| `SM-14` | Student path passes on Chrome/Edge ≥ 120 and Android Chrome ≥ 120 | `NFR-COMPAT-001` | the browser matrix run | `E-1502` | `NOT RUN` |
| `SM-15` | 100 % of AI calls log provider, model, prompt version, token counts and latency | `NFR-OBS-001` | the call-log completeness check | `E-1502` | `NOT RUN` |
| `SM-16` | Zero client-derived scores; every displayed score equals the stored value | `NFR-DATA-001` | the score-integrity check | `E-1502` | `NOT RUN` |

Every row above is owned by the task that produces it: `T15-001` owns `U-1501`, `I-1501` and the
`SM-01`..`SM-07` rows, `T15-002` owns `U-1503` and `I-1502`, `T15-003` owns `U-1502`, `E-1501`,
`E-1502` and the eight runbook rows, and `T15-004` owns the annex lint of `U-1503`. The rows of §4
name their own owner while they are blocked.

Task trace (byte-identical in `IMPLEMENTATION-PLAN.md` §4 and `TASK-BREAKDOWN.md` §3):

| Task | Chapter | Requirement | Tests | Criterion |
| :--- | :--- | :--- | :--- | :--- |
| T15-001 | C15-01 | SUCCESS-METRICS | U-1501, I-1501 | AC-01 |
| T15-002 | C15-02 | docs/13-reports/ | U-1503, I-1502 | AC-05 |
| T15-003 | C15-01 | ACCEPTANCE-CRITERIA §2 | U-1502, E-1501, E-1502 | AC-03 |
| T15-004 | C15-03 | SCOPE §1 | U-1503 | AC-07 |

Every `U-`/`I-`/`E-` id above appears in exactly one catalogue row of this §5 and in at least one
row of this trace; the criteria `AC-02`, `AC-04`, `AC-06`, `AC-08` and `AC-09` are claimed by no
task row. 3 unit, 2 integration, 2 e2e, 0 replaced — 7 new test rows, plus the reused runbook
assembler, the four M11/M12 gate readouts and the M03 engine suite re-run (13 files, 81 tests green
on 2026-12-12).

---

Status: APPROVED (pending human decision on this proposal)
Owner: Research Student
Last Updated: 2026-12-12
