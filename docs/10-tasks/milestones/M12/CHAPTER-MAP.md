# M12 — Quality and Security Audit Chapter Map

Milestone: M12 — Quality and Security Audit (G11 at exit)
Stage: 9 — Implementation Planning (prompt `9_plan_implementation.md`)
Scope: the chapter boundaries of M12 — Accessibility audit (`C12-01`), Compatibility smoke
(`C12-02`), Security tests (`C12-03`), AI and simulation quality tests (`C12-04`) — what each
includes, what each excludes, when it is executable, and how the whole traces to `TASKS.md`
§M12, the requirements, the test catalogue and the acceptance criteria.
Related: `MILESTONE-ROADMAP.md` §15; `TASKS.md` §M12; `PRD.md` §4; `SUCCESS-METRICS.md` §2;
`TEST-STRATEGY.md` §5, §7; `ACCESSIBILITY-TEST.md`; `SECURITY-CHECKLIST.md`;
`AI-QUALITY-TEST.md`; `SIMULATION-TEST.md`; `ACCEPTANCE-CRITERIA.md`;
`IMPLEMENTATION-PLAN.md` (this set, lead doc).

## 1. Chapter Table

Chapter ↔ task statement (byte-identical in `IMPLEMENTATION-PLAN.md` §3 and
`TASK-BREAKDOWN.md` §1):

> `C12-01` Accessibility audit ← T12-001 | `C12-02` Compatibility smoke ← T12-002 | `C12-03` Security tests ← T12-003 | `C12-04` AI and simulation quality tests ← T12-004, T12-005, T12-006

| Chapter | Name | Entry | Exit | Files touched |
| :--- | :--- | :--- | :--- | :--- |
| `C12-01` | Accessibility audit | `TASKS.md` §M12, T12-001 | zero open `critical`/`serious` automated violations on every student route (`U-1201`, `E-1201`); rows `A-05`..`A-10` recorded with browser, assistive technology and date | `scripts/a11y-audit.ts`, `tests/e2e/accessibility/axe-scan.spec.ts`, `tests/unit/audit/a11y-triage.test.ts`, audit report §1 |
| `C12-02` | Compatibility smoke | `TASKS.md` §M12, T12-002 | the three pinned projects green on the six student journeys of `TEST-STRATEGY.md` §5 (`U-1202`, `E-1202`) | `playwright.config.ts`, `tests/e2e/matrix/student-path.spec.ts`, `tests/unit/audit/matrix-config.test.ts`, `scripts/compat-matrix.ts`, audit report §2 |
| `C12-03` | Security tests | `TASKS.md` §M12, T12-003 | 66 `SEC-*` rows graded `PASS`/`FAIL` or `WAIVED(owner, date, reason)` (`U-1203`); the three integration suites green (`I-1201`..`I-1203`) | `scripts/security-audit.ts`, `tests/integration/security/`, `tests/unit/audit/security-row-coverage.test.ts`, audit report §3 |
| `C12-04` | AI and simulation quality tests | `TASKS.md` §M12, T12-004 | the AI matrix green on the stub adapter (`I-1204`); the simulation pyramid green from the M03 re-run through `I-1205` and `E-1203`; the runbook rows assembled (`U-1204`, `I-1206`) | `tests/integration/ai/quality-matrix.test.ts`, `tests/fixtures/ai/`, `tests/integration/simulation/catalog-integrity.test.ts`, `tests/e2e/simulation/interaction.spec.ts`, `scripts/acceptance-runbook.ts`, `tests/unit/audit/runbook-assembler.test.ts`, `tests/integration/audit/runbook-dry-run.test.ts`, audit report §4, §5 |

The four chapters share the seeded fixture class, the seeded student session and the pinned
browser configuration built once in step 1 of `IMPLEMENTATION-PLAN.md` §5 — that substrate
belongs to no single chapter; it is the platform prerequisite every chapter's run consumes. The
chapter split is by audit surface and enforced by the test trace in `TASK-BREAKDOWN.md` §3.

## 2. Chapter Boundaries

| Chapter | Includes | Excludes |
| :--- | :--- | :--- |
| `C12-01` | the axe harness over the student routes of `ACCESSIBILITY-TEST.md` §1; the automated rows `A-01`..`A-04` and the `critical`/`serious` triage rule; the manual records `A-05`..`A-10` with browser, assistive technology and date | the manual pass's tooling claims (the rows are records, not scripts); any CSS or component change — an accessibility defect goes to its owning milestone (decision 4) |
| `C12-02` | the three pinned Playwright projects (Chrome ≥ 120, Edge ≥ 120, Android Chrome ≥ 120 emulation) and the config assertion; the six student journeys of `TEST-STRATEGY.md` §5 | real devices and the staging deploy gate (M13); the Teacher review and Admin journeys of the same table, which stay the deploy gate's |
| `C12-03` | all 66 `SEC-*` rows of `SECURITY-CHECKLIST.md` with their statuses and evidence; the re-runs of M11's `I-1102`/`I-1108` and M01's `A-01`..`A-12`; the adversarial fixtures | product fixes for a failing row (owning milestone); the production provider audit (M13) |
| `C12-04` | the stub-adapter AI matrix `AI-01`..`AI-14`; the simulation pyramid (`SIM-01`..`SIM-18`); the runbook assembler and its dry run against the release-runbook steps of `docs/11-quality/ACCEPTANCE-CRITERIA.md` §2 | the production provider re-run (M13); the 30-answer groundedness review of `SM-03` (thesis run); the human signature on the release run (M15) |

## 3. Executability Notes

- At plan time the repository has no `app/`, `package.json`, `tsconfig.json`,
  `playwright.config.ts`, `tests/integration/`, `tests/e2e/`, Neon connection or staging deploy.
  The only runnable leg today is the re-run of the accepted M03 engine suite
  (`node --experimental-strip-types --test tests/unit/engine/*.test.ts`, 13 files, 81 tests,
  green on 2026-12-11); every other catalogue row is recorded `NOT RUN`, `BLOCKED` with its
  owning milestone or `DEFERRED` with owner and date (`TEST-PLAN.md` §4).
- `C12-01` and `C12-02` are executable once the M00 scaffold and the M03 UI chapters land; the
  rows that need a rendered student route are `BLOCKED` by M00/M03 until then.
- `C12-03` is executable once the M01–M07 modules, guards and `ai_calls` writers exist; a row
  whose verification needs the assembled app names its owning milestone and is never silently
  dropped.
- `C12-04` runs the AI matrix on the stub adapter with no provider call, and the simulation
  pyramid from the accepted engine suite plus the M00-page journeys; the deferred page-level leg
  `T03-014` stays where `TASKS.md` put it.
- No deferred surface gates `G11 (M12)`: each chapter gates through the leg it can prove, and
  every leg it cannot prove is recorded with its owner (decision 12).
- M12 changes no module signature and ships no product behaviour: the deliverable is audit
  harnesses, fixtures, report rows and the runbook assembler (decision 4).

## 4. Traceability

| Chapter | Roadmap | Task | Requirement | Tests | Criteria |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `C12-01` | `MILESTONE-ROADMAP.md` §15, `C12-01` | T12-001 | NFR-A11Y-001 | U-1201, E-1201 | AC-01, AC-02 |
| `C12-02` | §15, `C12-02` | T12-002 | NFR-COMPAT-001 | U-1202, E-1202 | AC-03 |
| `C12-03` | §15, `C12-03` | T12-003 | SECURITY-CHECKLIST, NFR-SEC-001/002 (re-run evidence) | U-1203, I-1201, I-1202, I-1203 | AC-04, AC-05 |
| `C12-04` | §15, `C12-04` | T12-004, T12-005, T12-006 | AI-QUALITY-TEST, SIMULATION-TEST, ACCEPTANCE-CRITERIA | U-1204, I-1204, I-1205, I-1206, E-1203 | AC-06, AC-07, AC-08, AC-09 |

Every `U-`/`I-`/`E-` id appears in exactly one catalogue row of `TEST-PLAN.md` §5 and in at least
one row above; every criterion id appears in exactly one row of `ACCEPTANCE-CRITERIA.md` §1;
`AC-10` is cited by the closure bullet of `ACCEPTANCE-CRITERIA.md` §2 only. The requirement cell
of `C12-03` quotes `TASKS.md` §M12 verbatim and names the NFR that the re-run evidence also
serves; no chapter inherits another's task.

Gate note: `G11 (M12)` is this milestone's gate (`GOVERNANCE.md` §4). Both roadmap literals are
stale (decision 1): the §1 row reads `G13` and §15 reads "Gate at exit: G6". The `G13 (audit)`
row of `TEST-STRATEGY.md` §7 is the audit-content row that this milestone's closure report
discharges.

---

Status: APPROVED (pending human decision on this proposal)
Owner: Research Student
Last Updated: 2026-12-11
