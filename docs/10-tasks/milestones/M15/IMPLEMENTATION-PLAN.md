# M15 — Release and Acceptance Implementation Plan

Milestone: M15 — Release and Acceptance (G11 at exit)
Stage: 9 — Implementation Planning (prompt `9_plan_implementation.md`)
Scope: the release and acceptance work of version 1 — the `SM-01`..`SM-16` measurement run on the
frozen thesis dataset, the acceptance runbook of `docs/11-quality/ACCEPTANCE-CRITERIA.md` §2
executed and signed, the closure-report pass over `docs/13-reports/`, and the thesis deliverable
annex — as the three chapters `C15-01`..`C15-03` and the four tasks `T15-001`..`T15-004`.
Related: `TASKS.md` §M15; `MILESTONE-ROADMAP.md` §1, §18; `GOVERNANCE.md` §4, §8, §10;
`DOCUMENTATION-STANDARDS.md` §5, §6, §8; `SUCCESS-METRICS.md` §1, §2, §3; `PRD.md` §3;
`docs/01-discovery/SCOPE.md` §1; `docs/11-quality/ACCEPTANCE-CRITERIA.md` §1, §2, §4, §5;
`TEST-STRATEGY.md` §1, §5, §6, §7; `docs/11-quality/TEST-PLAN.md` §2, §4, §5;
`PERFORMANCE-PLAN.md` §1, §2; `DEPLOYMENT.md` §5, §7; `docs/00-governance/BLOCKERS.md`;
`docs/10-tasks/BLOCKERS.md`; `PROGRESS.md` §1, §2; `IMPLEMENTATION-LOG.md`.

## 1. Objective and Gate

M15 accepts the platform. It measures every target of `SUCCESS-METRICS.md` §1 and §2 from stored
data, runs and signs the acceptance runbook of `docs/11-quality/ACCEPTANCE-CRITERIA.md` §2, closes
the outstanding milestone reports of `docs/13-reports/`, and hands the thesis deliverable annex.
It adds no product behaviour: its deliverables are three pure instruments, their tests, four report
artifacts and the documentation delta of §9 (decision 12 of this plan set).

| Milestone | Gate | Chapter | Requirement source |
| :--- | :--- | :--- | :--- |
| M15 | `G11 (M15)` | Acceptance run against metrics (`C15-01`), Closure reports and documentation pass (`C15-02`), Thesis deliverable assembly (`C15-03`) | `SUCCESS-METRICS.md` §1, §2, §3; the runbook of `docs/11-quality/ACCEPTANCE-CRITERIA.md` §2; `docs/13-reports/` |

Entry condition: this plan set is approved at `G10 (M15)`, M13 and M14 are closed, and the
directory `docs/10-tasks/milestones/M15/` holds exactly these seven documents. M15 never edits
`PROGRESS.md` or `MILESTONE-ROADMAP.md` while it runs; the closure session writes those rows.

The exit gate of every header in this set is the milestone-closure gate of `GOVERNANCE.md` §4,
written `G11 (M15)`, exactly as the M13 and M14 sets write theirs. Three gate numbering systems
coexist and this set keeps them apart: `GOVERNANCE.md` §4 numbers the workflow stages (`G10` plan
approval, `G11` closure); `MILESTONE-ROADMAP.md` §1 numbers milestone exit gates and gives M15
`G16`; the quality ladder of `TEST-STRATEGY.md` §7 labels its release row `G14 (release)`. Roadmap
§18's DoD line "G16 exit — release signed" agrees with the §1 row; its trailing gate line and the
§2 heading of `docs/11-quality/ACCEPTANCE-CRITERIA.md` are both stale, and each is quoted once, in
decision 1 of this §1, and nowhere else in this set. The closure of M15 corrects both under §9. The
row this milestone discharges is `G16 (acceptance)` of
`docs/11-quality/ACCEPTANCE-CRITERIA.md` §4: "This runbook signed; SM-01..SM-16 reported; no open
`MUST` failure".

**Decision for implementer:** the thirteen decisions below are fixed at plan time and
non-negotiable during build. Deviating from any of them requires a new human decision recorded in
`RISKS-AND-BLOCKERS.md` §3 and in `docs/13-reports/M15-RELEASE-REPORT.md`.

1. **Gate `G11 (M15)` in the headers, `G16 (acceptance)` as the row discharged.** The exit gate of
   every M15 header is the milestone-closure gate of `GOVERNANCE.md` §4, written `G11 (M15)`,
   exactly as M13 and M14 write theirs. Three gate numbering systems coexist and the set keeps them
   apart: `GOVERNANCE.md` §4 numbers workflow stages (`G10` plan approval, `G11` closure);
   `MILESTONE-ROADMAP.md` §1 numbers milestone exit gates and gives M15 `G16`; the quality ladder
   of `TEST-STRATEGY.md` §7 labels its release row `G14 (release)`. Roadmap §18's own DoD line
   "G16 exit — release signed" agrees with the §1 row, while its trailing `Gate at exit: G9` is
   stale (`G9` in roadmap numbering is M08's exit gate) and the §2 heading of
   `docs/11-quality/ACCEPTANCE-CRITERIA.md` carries the stale label "(M15, G14)". Both stale
   literals are quoted once, in this §1, and nowhere else. The row the closure discharges is
   `G16 (acceptance)` of `docs/11-quality/ACCEPTANCE-CRITERIA.md` §4: "This runbook signed;
   SM-01..SM-16 reported; no open `MUST` failure". M15 never edits `PROGRESS.md` or
   `MILESTONE-ROADMAP.md` while it runs; the closure writes those rows.
2. **Exactly four tasks, `T15-001`..`T15-004`.** `TASKS.md` §M15 is authoritative and roadmap §18
   states the same range, so this is the only milestone of the set whose roadmap range is not
   stale; the set still records that the register wins if the two ever diverge (`GOVERNANCE.md` §8
   forbids inventing a task id).
3. **Chapter-to-task mapping.** Acceptance run against metrics (`C15-01`) maps to `T15-001` and
   `T15-003`; Closure reports and documentation pass (`C15-02`) maps to `T15-002`; Thesis
   deliverable assembly (`C15-03`) maps to `T15-004`. The three names are roadmap §18 verbatim.
   `T15-003` (the acceptance run and its sign-off) lands in `C15-01` because it is the execution of
   the run against the metrics that chapter measures; `C15-02` is the closure paperwork and
   `C15-03` the thesis handover. No task is added, split or renumbered.
4. **Requirement cells.** `TASKS.md` §M15 gives `SUCCESS-METRICS` for `T15-001` and `—` for the
   other three. The register's `Requirement` column therefore carries `SUCCESS-METRICS` verbatim
   for `T15-001` and, for the three `—` cells, the requirement source that roadmap §18 assigns to
   the chapter: `docs/13-reports/` (`T15-002`), `ACCEPTANCE-CRITERIA §2` (`T15-003`) and
   `SCOPE §1` (`T15-004`). The closing paragraph of `TASK-BREAKDOWN.md` §1 records the three `—`
   cells verbatim so traceability is not faked, and `ACCEPTANCE-CRITERIA §2` and `SCOPE §1` are
   spelled in prose as `docs/11-quality/ACCEPTANCE-CRITERIA.md` §2 and `docs/01-discovery/SCOPE.md`
   §1.
5. **Seven new test ids** — three unit (`U-1501`..`U-1503`), two integration (`I-1501`, `I-1502`),
   two e2e (`E-1501`, `E-1502`) — catalogued in `TEST-PLAN.md` §5. No id is minted for the runbook
   steps, the success metrics or the gate readouts: those ids already exist and are owned by their
   documents (`AC-01`..`AC-08`, `SM-01`..`SM-16`, `P-01`..`P-04`, `A-01`..`A-10`, `SIM-01`..
   `SIM-18`, `DV-01`..`DV-07`). Each new id appears in exactly one catalogue row and in at least
   one trace-table row.
6. **Nine criteria, `AC-01`..`AC-09`, and the disambiguation rule.** `AC-01`..`AC-08` appear in the
   criteria table; `AC-09` is the closure criterion, cited only in `ACCEPTANCE-CRITERIA.md` §1 and
   in the closure bullet of its §2, the convention of the M12 and M13 sets. Because the quality
   runbook uses the same `AC-0N` shape for its own steps, a bare `AC-0N` inside this set always
   means this set's criterion and a runbook step always carries the qualifier "of
   `docs/11-quality/ACCEPTANCE-CRITERIA.md` §2".
7. **Seven risks `R-1501`..`R-1507`**, each cited by at least one `**Risks:**` line of
   `TASK-BREAKDOWN.md` §2.
8. **Reuse, never re-implement.** M12 already owns the acceptance-runbook assembler
   `scripts/acceptance-runbook.ts` (`T12-006`, with `U-1204` and `I-1206`) and the audit
   instruments `scripts/a11y-audit.ts`, `scripts/compat-matrix.ts` and `scripts/security-audit.ts`;
   M08 owns the `analytics` functions and the CSV export; M11 owns the four budget and log gates
   (`scripts/lcp-gate.ts`, `scripts/frame-budget.ts`, `scripts/ttfb-gate.ts`,
   `scripts/call-log-audit.ts`) and the secret scan (`scripts/secret-scan.ts`); M13 owns
   `scripts/promote.ts` and `scripts/restore-drill.ts`. M15 runs those instruments and records
   their output as evidence. It adds exactly three new modules — `scripts/release/metrics.ts`,
   `scripts/release/verdict.ts` and `scripts/release/closure-set.ts` — and no fourth instrument.
9. **The closure-report inventory is fixed here.** The naming rule is `docs/13-reports/` joined to
   a file name of the form `M` + the two-digit milestone number + `-` + the artifact kind +
   `-REPORT.md`; where a milestone set already names its report, that name wins; the five names no
   set has fixed yet are fixed here as `M00-TEST-REPORT.md` through
   `M04-TEST-REPORT.md`, one per milestone row of that range, and the two additional audit
   artifacts `M11-ROUTE-REVIEW.md` and `M12-AUDIT-REPORT.md` stay beside their milestone's test
   report. The full inventory of eighteen paths is embedded in `TASK-BREAKDOWN.md` §2 under
   `T15-002`. M15 writes only its own report; every other report belongs to its own milestone's
   closure session, and a missing one is recorded in the release report with its owner and date,
   never written by M15.
10. **M15 artifact names, fixed here.** `docs/13-reports/M15-RELEASE-REPORT.md` (M15's completion
    report, the `G11 (M15)` artifact), `docs/13-reports/M15-METRICS-READOUT.md` (the `SM-01`..
    `SM-16` readout the metrics instrument writes), `docs/13-reports/SM-03-REVIEW-RUBRIC.md` (the
    manual review rubric `SUCCESS-METRICS.md` §3 item 3 requires before the sample is drawn) and
    `docs/13-reports/M15-THESIS-ANNEX.md` (the annex list of the runbook step `AC-07` of
    `docs/11-quality/ACCEPTANCE-CRITERIA.md` §2). The build session creates none of them at plan
    time and does not create `docs/13-reports/` itself until then; that session creates the
    directory if it is still absent.
11. **Metric discipline is a deliverable, not a formality.** No threshold is edited to match an
    observed result (`SUCCESS-METRICS.md` §3 item 5); a metric that cannot be measured reports
    `BLOCKED` with the blocker that prevents it (§3 item 4); `SM-01`, `SM-02`, `SM-04` and `SM-06`
    are computed once on the frozen dataset (§3 item 2); `SM-03`'s rubric is dated before the
    sample is drawn (§3 item 3). The verdict rule of `scripts/release/verdict.ts` follows the
    acceptance model: any failing `MUST` row yields `NOT ACCEPTED`, a single NFR breach fails its
    gate, and a missing `SM` row yields `NOT ACCEPTED`
    (`docs/11-quality/ACCEPTANCE-CRITERIA.md` §1).
12. **Honest cold start and no runtime behaviour.** At plan time there is no M00 scaffold, no Neon
    project, no seeded class, no deployment and no `docs/13-reports/` file, so every suite and
    every `SM` row is recorded `BLOCKED` or `NOT RUN` with a named owner and the missing input, or
    `DEFERRED` with owner and date, never `PASS`. The set adds no product behaviour: its
    deliverables are three pure instruments, their tests, four report artifacts and the
    documentation delta. The only executed evidence it cites is the M03 engine suite (13 files, 81
    tests green on 2026-12-12) and the M14 plan-set battery of the same date.
13. **Section counts.** The set holds 32 `##` sections in total: this plan 9, `TASK-BREAKDOWN.md`
    4, `TEST-PLAN.md` 5, `CHAPTER-MAP.md` 4, `DEPENDENCY-MAP.md` 4, `ACCEPTANCE-CRITERIA.md` 3 and
    `RISKS-AND-BLOCKERS.md` 3.

## 2. Scope

**In scope**

| Area | Deliverable | Source |
| :--- | :--- | :--- |
| Metric instrument | `scripts/release/metrics.ts` — `nGain`, `rate`, `metricStatus`, `readout`, `main`; the `SM-01`..`SM-16` readout | `SUCCESS-METRICS.md` §1, §2, §3 |
| Verdict instrument | `scripts/release/verdict.ts` — `releaseVerdict`; `ACCEPTED` / `NOT ACCEPTED` with one reason per offending row | `docs/11-quality/ACCEPTANCE-CRITERIA.md` §1, §4 |
| Closure instrument | `scripts/release/closure-set.ts` — `expectedReports`, `requiredSections`, `lintReport`, `annexPaths`, `main` | `GOVERNANCE.md` §8; `DOCUMENTATION-STANDARDS.md` §6; `TASKS.md` §M15 |
| Test catalogue | `tests/unit/release/` (3 files), `tests/integration/release/` (2 files), `tests/e2e/release/` (2 files) | `TEST-PLAN.md` §5 of this set |
| Acceptance run | the runbook steps `AC-01`..`AC-08` of `docs/11-quality/ACCEPTANCE-CRITERIA.md` §2 executed, graded and signed | `docs/11-quality/ACCEPTANCE-CRITERIA.md` §2 |
| Closure reports | `docs/13-reports/M15-RELEASE-REPORT.md` and the eighteen-path inventory verified by `npm run verify:closure` | `GOVERNANCE.md` §8; `TASKS.md` §M15 |
| Thesis artifacts | `docs/13-reports/M15-METRICS-READOUT.md`, `docs/13-reports/SM-03-REVIEW-RUBRIC.md`, `docs/13-reports/M15-THESIS-ANNEX.md` | `MILESTONE-ROADMAP.md` §18; `docs/01-discovery/SCOPE.md` §1 |
| Command legs | `npm run release:metrics`, `npm run release:verdict`, `npm run verify:closure`; one recorded entry per task in `docs/10-tasks/IMPLEMENTATION-LOG.md` | `MILESTONE-ROADMAP.md` §18; `IMPLEMENTATION-LOG.md` |

**Out of scope**

| Area | Reason | Owner |
| :--- | :--- | :--- |
| The school's pretest and posttest records and the frozen thesis dataset | the rows are school-owned and are not in the repository; their absence is `BLK-001` and `BLK-002` posture, never a value this milestone invents | the school contact named at M14 closure |
| The closure reports of M00..M14 | each is the artifact of its own milestone's closure session; M15 verifies presence and signature and records a gap | the owning milestone session |
| Product features, pages and UI | M15 adds no product behaviour (decision 12); a defect found at the release run is fixed in the owning milestone's scope | the owning milestone |
| The LLM provider account, keys and budget | `BLK-003` is open, so `SM-02` and `SM-03` are measured on the stub basis and labelled as such | Research Student |
| M14 content, seed data and the curriculum validation pass | built by M14; M15 measures it and never re-authors it | M14 |

## 3. Chapters

M15 is three chapters: Acceptance run against metrics (`C15-01`), Closure reports and documentation
pass (`C15-02`) and Thesis deliverable assembly (`C15-03`). No chapter re-scopes another chapter's
task; the three names are `MILESTONE-ROADMAP.md` §18 verbatim. Chapter to task statement
(byte-identical in the other two documents of this set):

> `C15-01` Acceptance run against metrics ← T15-001, T15-003 | `C15-02` Closure reports and documentation pass ← T15-002 | `C15-03` Thesis deliverable assembly ← T15-004

| Chapter | Name | Task | Entry | Exit |
| :--- | :--- | :--- | :--- | :--- |
| `C15-01` | Acceptance run against metrics | T15-001, T15-003 | `TASKS.md` §M15, T15-001 | `U-1501`, `I-1501`, `U-1502`, `E-1501` and `E-1502` green or blocked with an owner; the `SM-01`..`SM-16` rows reported; the runbook signed by the human owner |
| `C15-02` | Closure reports and documentation pass | T15-002 | `TASKS.md` §M15, T15-002 | `U-1503` and `I-1502`; the eighteen-path inventory reported present-and-signed or missing-with-owner; `docs/13-reports/M15-RELEASE-REPORT.md` written |
| `C15-03` | Thesis deliverable assembly | T15-004 | `TASKS.md` §M15, T15-004 | the annex list of `docs/13-reports/M15-THESIS-ANNEX.md` complete and every path of it resolving inside the repository or `docs/13-reports/` |

## 4. Tasks and Order

| # | Step | Files | Exit evidence |
| :--- | :--- | :--- | :--- |
| 1 | Build the metric instrument and its readout path | `scripts/release/metrics.ts`, `tests/unit/release/metrics.test.ts`, `tests/integration/release/metrics-frozen-dataset.test.ts` | `U-1501`, `I-1501`; the `SM-01`..`SM-07` rows computed from stored rows, or `BLOCKED` with the blocker that prevents them |
| 2 | Build the closure-set instrument and its lint | `scripts/release/closure-set.ts`, `tests/unit/release/closure-set.test.ts`, `tests/integration/release/closure-report-set.test.ts` | `U-1503`, `I-1502`; the eighteen-path inventory reported present-and-signed or missing-with-owner; nothing written to disk |
| 3 | Build the verdict instrument | `scripts/release/verdict.ts`, `tests/unit/release/verdict.test.ts` | `U-1502`; `ACCEPTED` returned only when every `MUST`, gate and `SM` row is green, and one named reason per offending row otherwise |
| 4 | Re-run the borrowed instruments for the gate readouts | `tests/e2e/release/gate-readout.spec.ts` plus the M11 and M12 instruments of `TASK-BREAKDOWN.md` §2 | `E-1502`; `SM-08`..`SM-16` filled from the readouts of `PERFORMANCE-PLAN.md` §1, `ACCESSIBILITY-TEST.md` and `SECURITY-CHECKLIST.md` |
| 5 | Run the acceptance regression and the runbook | `tests/e2e/release/acceptance-regression.spec.ts` and the assembler `scripts/acceptance-runbook.ts` of `T12-006` | `E-1501`; one graded row per runbook step `AC-01`..`AC-08` of `docs/11-quality/ACCEPTANCE-CRITERIA.md` §2 |
| 6 | Write the report artifacts and verify the closure set | `docs/13-reports/M15-RELEASE-REPORT.md`, `docs/13-reports/M15-METRICS-READOUT.md`, `docs/13-reports/SM-03-REVIEW-RUBRIC.md`, `docs/13-reports/M15-THESIS-ANNEX.md` | the signed runbook; `npm run verify:closure` exiting zero; every annex path resolving |

Task trace (byte-identical in `TASK-BREAKDOWN.md` §3 and `TEST-PLAN.md` §5):

| Task | Chapter | Requirement | Tests | Criterion |
| :--- | :--- | :--- | :--- | :--- |
| T15-001 | C15-01 | SUCCESS-METRICS | U-1501, I-1501 | AC-01 |
| T15-002 | C15-02 | docs/13-reports/ | U-1503, I-1502 | AC-05 |
| T15-003 | C15-01 | ACCEPTANCE-CRITERIA §2 | U-1502, E-1501, E-1502 | AC-03 |
| T15-004 | C15-03 | SCOPE §1 | U-1503 | AC-07 |

All seven new test ids appear in exactly one row above and in exactly one catalogue row of
`TEST-PLAN.md` §5. `AC-02`, `AC-04`, `AC-06`, `AC-08` and `AC-09` are claimed by no task row, so
this table never credits a task with a criterion it does not discharge; a bare `AC-0N` in this set
is this set's criterion of `ACCEPTANCE-CRITERIA.md` §1, while a runbook step always carries the
qualifier "of `docs/11-quality/ACCEPTANCE-CRITERIA.md` §2" (decision 6).

## 5. Implementation Order

1. **Metric instrument and readout (step 1; C15-01/T15-001).** `scripts/release/metrics.ts` exposes
   `nGain(pre, post)`, `rate(part, whole)`, `metricStatus(target, value)`, `readout(rows)` and
   `main(argv)`. It computes every `SM-01`..`SM-07` value from stored rows — the attempt table
   behind `FR-ANALYTICS-004` for `SM-01` and `SM-04`, the `ai_calls` rows joined to the assessment
   rows for `SM-02`, the fixed manual review for `SM-03`, the access records of `FR-ANALYTICS-002`
   for `SM-05` and the engagement log of `FR-ANALYTICS-003` for `SM-06` — through the M08
   `analytics` functions rather than a second reader, prints by default, writes only with an
   explicit `--out`, and never edits a threshold (`SUCCESS-METRICS.md` §3). It adds no dependency:
   `node:fs`, `node:path` and the existing test toolchain only. Evidence: `U-1501`, `I-1501`.
2. **Closure-set instrument (step 2; C15-02/T15-002).** `scripts/release/closure-set.ts` returns the
   eighteen paths of the inventory embedded in `TASK-BREAKDOWN.md` §2 under `T15-002`, the required
   section set of each report kind, the footer lint of `DOCUMENTATION-STANDARDS.md` §6, and the
   annex paths of a thesis annex list. It writes nothing — the instruments only print — and it
   exits non-zero while any expected path is missing or unsigned. Evidence: `U-1503`, `I-1502`.
3. **Verdict instrument (step 3; C15-01/T15-003).** `scripts/release/verdict.ts` exposes
   `releaseVerdict(input)` over the `MUST` rows, the `SM` rows and the gate rows: it returns
   `NOT ACCEPTED` when a `MUST` row is not `PASS`, when an agreed `SM` row is missing, or when a
   gate row is breached, and `ACCEPTED` only when every row is green, with one reason naming the row
   that caused the verdict (`docs/11-quality/ACCEPTANCE-CRITERIA.md` §1). The command exits
   non-zero on `NOT ACCEPTED` so the release decision cannot be taken on a red run. Evidence:
   `U-1502`.
4. **Gate readouts from the borrowed instruments (step 4; C15-01/T15-003).** M15 re-runs rather
   than re-implements (`T12-006`'s `scripts/acceptance-runbook.ts` with `U-1204` and `I-1206`,
   `scripts/a11y-audit.ts`, `scripts/compat-matrix.ts`, `scripts/security-audit.ts`,
   `scripts/lcp-gate.ts`, `scripts/frame-budget.ts`, `scripts/ttfb-gate.ts`,
   `scripts/call-log-audit.ts`, `scripts/secret-scan.ts`) and records their output as the evidence
   of `SM-08`..`SM-16`. Evidence: `E-1502`.
5. **Runbook execution, report artifacts and thesis annex (steps 5-6; C15-01/T15-003,
   C15-02/T15-002, C15-03/T15-004).** The eight journeys of `TEST-STRATEGY.md` §5 run on the
   release candidate (`E-1501`), the runbook steps `AC-01`..`AC-08` of
   `docs/11-quality/ACCEPTANCE-CRITERIA.md` §2 are graded and signed, the four artifacts of
   decision 10 are written, and `npm run verify:closure` must exit zero before the closure report
   is signed.

At plan time the metric run is blocked by the unnumbered `Environment readiness` row (no Neon
project, no seeded fixture class) and by the school's pretest and posttest records, which no task
of this milestone can create; the regression and the gate readouts are blocked by the same row (no
deployment); `SM-02` and `SM-03` are measured on the stub basis under `BLK-003`; and every
curriculum and assessment claim stays provisional under `BLK-001`. Each blocked row names its owner
in `TEST-PLAN.md` §4 and `DEPENDENCY-MAP.md` §1 and is never pre-filled with an expected value
(decision 12).

## 6. Files Expected

| File | Kind | Contents |
| :--- | :--- | :--- |
| `scripts/release/metrics.ts` | create | `nGain`, `rate`, `metricStatus`, `readout`, `main`; the `SM-01`..`SM-16` readout printed by default and written only with an explicit `--out` |
| `scripts/release/verdict.ts` | create | `releaseVerdict`; `ACCEPTED` / `NOT ACCEPTED` with one reason per offending row; non-zero exit on `NOT ACCEPTED` |
| `scripts/release/closure-set.ts` | create | `expectedReports`, `requiredSections`, `lintReport`, `annexPaths`, `main`; non-zero exit while a path of the inventory is missing or unsigned; writes nothing |
| `tests/unit/release/metrics.test.ts` | create | `U-1501` |
| `tests/unit/release/verdict.test.ts` | create | `U-1502` |
| `tests/unit/release/closure-set.test.ts` | create | `U-1503` |
| `tests/integration/release/metrics-frozen-dataset.test.ts` | create | `I-1501` |
| `tests/integration/release/closure-report-set.test.ts` | create | `I-1502` |
| `tests/e2e/release/acceptance-regression.spec.ts` | create | `E-1501` |
| `tests/e2e/release/gate-readout.spec.ts` | create | `E-1502` |
| `docs/13-reports/M15-METRICS-READOUT.md` | create | the `SM-01`..`SM-16` readout as measured, in the columns of `TEST-PLAN.md` §5 |
| `docs/13-reports/M15-RELEASE-REPORT.md` | create | the `G11 (M15)` completion report: the measured values, the graded verdict, the open blockers, the deferred items and the documentation delta |
| `docs/13-reports/SM-03-REVIEW-RUBRIC.md` | create | the manual review rubric, dated before the 30-answer sample is drawn |
| `docs/13-reports/M15-THESIS-ANNEX.md` | create | the annex list of the runbook step `AC-07` of `docs/11-quality/ACCEPTANCE-CRITERIA.md` §2 |
| `docs/13-reports/` | create (directory) | created by the build session if it is still absent; the four artifacts above live here |
| `docs/10-tasks/IMPLEMENTATION-LOG.md` | modify | one appended entry per task id with its change summary, evidence and status; M15's is the final entry roadmap §18 requires |
| `docs/10-tasks/TASKS.md` | modify at closure | the four `T15-*` rows `OPEN` to `DONE`, in the same step as `PROGRESS.md` |
| `docs/10-tasks/PROGRESS.md` | modify at closure | the M15 row, the next action, the blocker column and the `G11` row |
| `docs/00-governance/PROJECT-STATUS.md` | modify at closure | the stage line, the milestone status and the `docs/13-reports/` count |
| `docs/10-tasks/MILESTONE-ROADMAP.md` | modify at closure | the §1 row, the §18 status and the correction of the stale trailing gate line |
| `docs/10-tasks/BLOCKERS.md` | modify at closure | the four rows restated with their post-release posture |
| `docs/11-quality/ACCEPTANCE-CRITERIA.md` §2 heading | modify at closure | the stale label corrected once the run is signed |
| `scripts/acceptance-runbook.ts`, `scripts/a11y-audit.ts`, `scripts/compat-matrix.ts`, `scripts/security-audit.ts` | modify: none — reused as built | the M12 assembler and audit instruments re-run by `E-1501` and `E-1502` |
| `scripts/lcp-gate.ts`, `scripts/frame-budget.ts`, `scripts/ttfb-gate.ts`, `scripts/call-log-audit.ts`, `scripts/secret-scan.ts` | modify: none — reused as built | the M11 budget, log and secret gates re-run by `E-1502` |
| `scripts/promote.ts`, `scripts/restore-drill.ts` | modify: none — reused as built | the M13 promotion and drill drivers, re-run only if the release decision requires them |

## 7. Required Tests

Unit (`tests/unit/release/`, Vitest node, no network and no database): `U-1501` proves `nGain(pre,
post)` returns the normalized gain on the 0-1 scale with its category band, `rate(part, whole)` is
exact and refuses a zero denominator, `metricStatus(target, value)` honours the direction of a
target, and a row with a missing input reports `BLOCKED` instead of a number; `U-1502` proves
`releaseVerdict(input)` returns `NOT ACCEPTED` when a `MUST` row is not `PASS`, when an agreed `SM`
row is missing, or when a gate row is breached, and `ACCEPTED` only when every row is green, with
one reason naming the offending row; `U-1503` proves the expected set equals the eighteen-path
inventory, that `lintReport(text)` flags a missing footer line, a missing required section and an
unsigned `Status:`, that an annex entry whose path does not resolve is a violation, and that a
report present under a recorded alternative name passes with its reason.

Integration (`tests/integration/release/`, Vitest against a scratch Neon branch seeded with the
fixture class): `I-1501` proves the run produces the `SM-01`..`SM-07` rows from stored rows, that
`SM-04`'s gain recomputes from the stored pretest and posttest scores, that two runs over the same
frozen dataset produce an identical readout checksum, and that a row whose input is absent reports
`BLOCKED` with its blocker; `I-1502` proves that over the shipped repository
`npm run verify:closure` reports every inventory path as present-and-signed or as missing with its
owner, exits non-zero while one is missing, and writes no file.

E2E (`tests/e2e/release/`, Playwright against the staged release candidate): `E-1501` proves the
eight journeys of `TEST-STRATEGY.md` §5 (student join, module read, simulate, assess, feedback,
tutor, teacher review, admin) run green on a seeded fixture class and that the run writes one
graded row per runbook step `AC-01`..`AC-08` of `docs/11-quality/ACCEPTANCE-CRITERIA.md` §2;
`E-1502` proves the reused M11 and M12 instruments report `P-01`..`P-04`, the `A-*` rows of
`ACCESSIBILITY-TEST.md`, the pinned browser matrix, the `ai_calls` completeness of
`NFR-OBS-001`, the secret scan of `NFR-SEC-001` and the score-integrity check of `NFR-DATA-001`,
each filling its `SM-08`..`SM-16` row.

Command legs: `npm run release:metrics` (print by default, `--out` to write the readout),
`npm run release:verdict` (non-zero exit on `NOT ACCEPTED`) and `npm run verify:closure` (non-zero
exit while an inventory path is missing or unsigned) are recorded as command evidence, together
with the re-run of the M12 runbook assembler `scripts/acceptance-runbook.ts` (`U-1204`, `I-1206`)
and the M03 engine suite (13 files, 81 tests green on 2026-12-12).

The reserved unfinished-work markers (`TODO`, `TBD`, `FIXME`, `XXX`) and square-bracket slot notes
appear on this line only and nowhere else in this set. Every test row of `TEST-PLAN.md` §5 is
recorded with its observed outcome, and a leg that cannot run is reported `NOT RUN` or `BLOCKED`
with its owner rather than `PASS` (`GOVERNANCE.md` §10).

## 8. Definition of Done

- `AC-01` — the metric instrument is complete and deterministic: it computes every `SM-01`..`SM-07`
  value from stored rows, refuses to emit a number when an input is absent, and a re-run over the
  same frozen dataset is identical (`U-1501`, `I-1501`).
- `AC-02` — the NFR gate readout covers `SM-08`..`SM-16`, every row either measured or `BLOCKED`
  with its blocker named (`E-1502`).
- `AC-03` — the requirement-by-requirement review table is complete and every `MUST` row is graded
  with its evidence (`U-1502`, `E-1501`).
- `AC-04` — the full e2e regression is green on the release candidate (`E-1501`).
- `AC-05` — the closure-report set is verified: every expected report is present, signed and
  section-complete, or recorded with its owner and date (`U-1503`, `I-1502`).
- `AC-06` — the readout and the review are honest: no threshold was edited to match a result, every
  `BLOCKED` row names its blocker, and the `SM-03` rubric is dated before the sample was drawn
  (`U-1501`, `I-1501`, file audit).
- `AC-07` — the thesis annex list is complete and every path in it resolves inside the repository
  or `docs/13-reports/` (`U-1503`).
- `AC-08` — `docs/13-reports/M15-RELEASE-REPORT.md` records the measured values, the graded
  verdict, the open blockers and the deferred items, and the documents of §9 are current (file
  audit).
- `AC-09` — milestone closure: every `MUST` criterion above is `PASS`, or `DEFERRED` with an owner
  and a date, and the runbook of `docs/11-quality/ACCEPTANCE-CRITERIA.md` §2 is signed by the human
  owner; the row discharged is `G16 (acceptance)` of `docs/11-quality/ACCEPTANCE-CRITERIA.md` §4
  and the artifact is `docs/13-reports/M15-RELEASE-REPORT.md`.

Deferred items at plan time: the metric run, the acceptance regression, the gate readouts and every
`SM` row are deferred to the session that closes the unnumbered `Environment readiness` row of
`docs/10-tasks/BLOCKERS.md`, and each deferred row carries its owner and date in `TEST-PLAN.md` §4
before the milestone closes.

## 9. Documentation Updates

| Document | Update | Owner |
| :--- | :--- | :--- |
| `docs/10-tasks/IMPLEMENTATION-LOG.md` | one appended entry per task id — change summary, evidence, status — M15's being the final entry roadmap §18 requires | M15 |
| `docs/13-reports/M15-RELEASE-REPORT.md` | created as the `G11 (M15)` completion report, recording the measured values, the verdict, the open blockers, the deferred items and the documentation delta | M15 |
| `docs/13-reports/M15-METRICS-READOUT.md` | created by the metric run; the readout table of `TEST-PLAN.md` §5 as measured | M15 |
| `docs/13-reports/SM-03-REVIEW-RUBRIC.md` | created before the sample is drawn, dated and referenced by the readout | M15 |
| `docs/13-reports/M15-THESIS-ANNEX.md` | created as the annex list of the runbook step `AC-07` of `docs/11-quality/ACCEPTANCE-CRITERIA.md` §2 | M15 |
| `docs/10-tasks/TASKS.md` | the four `T15-*` rows `OPEN` to `DONE`, in the same step as `PROGRESS.md` and only after the DoD is met | M15 closure |
| `docs/10-tasks/PROGRESS.md` | the M15 row `NOT STARTED` to `DONE`, the next action, the blocker column, and the `G11` row raised and closed | M15 closure |
| `docs/00-governance/PROJECT-STATUS.md` | the stage line, the milestone status and the `docs/13-reports/` count | M15 closure |
| `docs/10-tasks/MILESTONE-ROADMAP.md` | the §1 row and the §18 status, including the correction of the stale trailing gate line | M15 closure |
| `docs/10-tasks/BLOCKERS.md` | the four rows restated with their post-release posture | M15 closure |
| `docs/11-quality/ACCEPTANCE-CRITERIA.md` §2 heading | the stale label corrected once the run is signed | M15 closure |
| `docs/01-discovery/SUCCESS-METRICS.md` | nothing — measured values are recorded in the readout and the release report, never edited into the thresholds | none |

This set reads `TASKS.md`, `MILESTONE-ROADMAP.md`, `PROGRESS.md`, `PROJECT-STATUS.md`,
`IMPLEMENTATION-LOG.md`, `docs/00-governance/BLOCKERS.md`, `docs/10-tasks/BLOCKERS.md`,
`SUCCESS-METRICS.md`, `PRD.md`, `SCOPE.md`, the eight documents of `docs/11-quality/`,
`DEPLOYMENT.md` and the M08, M11, M12, M13 and M14 plan sets; it edits none of them. The closure
session of M15 is the session that updates the rows above, in the step that signs
`docs/13-reports/M15-RELEASE-REPORT.md`.

---

Status: APPROVED (pending human decision on this proposal)
Owner: Research Student
Last Updated: 2026-12-12
