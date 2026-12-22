# Test Plan

Stage: 8 — Quality and Deployment Planning
Scope: when each test run happens, on which environment, and what it must leave behind. The
levels and their obligations live in `TEST-STRATEGY.md`; this file schedules them against the
milestones of `MILESTONE-ROADMAP.md`.
Related: `TEST-STRATEGY.md`, `docs/10-tasks/TASKS.md`, `docs/10-tasks/PROGRESS.md`.

## 1. Continuous Runs

| Run | Trigger | Environment | Suites | Exit condition |
| :--- | :--- | :--- | :--- | :--- |
| Push CI | every push to any branch | GitHub Actions runner | typecheck, lint, unit, component, schema | all green; build compiles |
| Merge CI | merge to `dev` | runner + Neon dev branch | integration, AI contract, migration idempotency | all green; schema applies |
| Nightly | every night on `dev` | runner + Neon dev | full unit + integration + seed determinism | report posted; failures open a task |
| Deploy gate | before each staging deploy | runner | e2e (student+teacher journeys) | all journeys pass |

## 2. Milestone Runs

| Milestone | Required suite | Artifact |
| :--- | :--- | :--- |
| M00 | CI shell: typecheck, lint, build, unit (empty suite) | `docs/13-reports/` foundation row |
| M01 | unit + integration (A-01..A-12 of `AUTH-RBAC.md` §10) + e2e sign-in/join | milestone test report |
| M02 | unit + integration (publish visibility, chunking) + e2e read | milestone test report |
| M03 | engine fixtures + interaction suite + frame trace | `SIMULATION-TEST.md` run |
| M04 | AI contract suite (stub adapter) + RAG retrieval | `AI-QUALITY-TEST.md` run |
| M05 | scoring idempotency + attempt lifecycle + tamper test | milestone test report |
| M06 | evaluation persistence + narrative structure + fallback | `AI-QUALITY-TEST.md` run |
| M07 | tutor context assembly, guard pipeline and streaming contract | `AI-QUALITY-TEST.md` run |
| M08 | aggregation correctness + CSV shape + ownership | milestone test report |
| M09 | badge eligibility + once-per-student | milestone test report |
| M10 | notification dedupe + scope | milestone test report |
| M11 | NFR budgets (perf, sec, obs, data) | `PERFORMANCE-PLAN.md` + `SECURITY-CHECKLIST.md` runs |
| M12 | WCAG AA audit + browser matrix + security suite | audit report |
| M13 | deployment drill + restore drill | `DEPLOYMENT.md` drill log |
| M14 | seed-integrity + content lint + traceability script | milestone test report |
| M15 | full regression + success-metric readout | `ACCEPTANCE-CRITERIA.md` signed runbook |

## 3. Fixture and Data Policy

- Integration and e2e run against a seeded fixture class with fixed identifiers; no run may
  depend on the production branch.
- Determinism fixtures: `SIMULATION-VALIDATION.md` §4–§5 cases, `DATABASE-CONSTRAINTS.md`
  scenarios, prompt and retrieval fixtures of `AI-QUALITY-TEST.md`.
- Fixed clock: where a window matters (attempt expiry, throttling, code expiry) the test
  overrides the clock; the override is asserted in the test setup.
- No test writes to `prod`; a destructive test runs on a disposable Neon branch created for it
  and dropped after.

## 4. Reporting

Each milestone test report in `docs/13-reports/` records: the suites run with their commands,
the PASS/FAIL/PARTIAL/BLOCKED/NOT RUN/DEFERRED table per test ID, the evidence captured
(CI logs, screenshots, trace files), and the open findings with their task IDs. A report row
never changes after it is written; a re-run appends a new row.

## 5. Test IDs

| Prefix | Suite | Numbered in |
| :--- | :--- | :--- |
| U- | unit / component | `TEST-STRATEGY.md` §3 areas, per milestone plan |
| I- | integration | milestone `TEST-PLAN.md` of `docs/10-tasks/milestones/` |
| E- | e2e | `TEST-STRATEGY.md` §5 journeys, per milestone plan |
| S- | security | `SECURITY-CHECKLIST.md` row ids (SEC-*) |
| P- | performance | `PERFORMANCE-PLAN.md` |
| A- | accessibility | `ACCESSIBILITY-TEST.md` |
| AI- | AI quality / retrieval | `AI-QUALITY-TEST.md` |
| SIM- | simulation | `SIMULATION-TEST.md` |
| AC- | acceptance criteria | `ACCEPTANCE-CRITERIA.md` |
| DV- | deployment verification | `DEPLOYMENT.md` §5 |

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-06