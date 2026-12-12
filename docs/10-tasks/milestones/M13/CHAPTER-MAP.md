# M13 — Deployment Readiness Chapter Map

Milestone: M13 — Deployment Readiness (G11 at exit)
Stage: 9 — Implementation Planning (prompt `9_plan_implementation.md`)
Scope: the chapter boundaries of M13 — Environment setup and CI/CD (`C13-01`), Migration and seed
pipeline (`C13-02`) and Ops documentation set (`C13-03`) — what each includes, what each excludes,
when each is executable, and how the whole traces to `TASKS.md` §M13, the requirements, the test
catalogue and the acceptance criteria.
Related: `MILESTONE-ROADMAP.md` §16; `TASKS.md` §M13; `GOVERNANCE.md` §4, §10;
`IMPLEMENTATION-PLAN.md` (this set, lead doc); `TASK-BREAKDOWN.md` §1; `TEST-PLAN.md` §5;
`ACCEPTANCE-CRITERIA.md` §1; `DEPLOYMENT.md`; `ENVIRONMENT-VARIABLES.md`;
`DATABASE-MIGRATION.md`; `BACKUP-RESTORE.md`; `MONITORING.md`; `RUNBOOK.md`;
`INCIDENT-RESPONSE.md`; `SEED-DATA-STRATEGY.md` §5, §7, §8.

## 1. Chapter Table

Chapter ↔ task statement (byte-identical in `IMPLEMENTATION-PLAN.md` §3 and
`TASK-BREAKDOWN.md` §1):

> `C13-01` Environment setup and CI/CD ← T13-001, T13-002 | `C13-02` Migration and seed pipeline ← T13-003 | `C13-03` Ops documentation set ← T13-004, T13-005

| Chapter | Name | Entry | Exit | Files touched |
| :--- | :--- | :--- | :--- | :--- |
| `C13-01` | Environment setup and CI/CD | `TASKS.md` §M13, T13-001 | `U-1301`..`U-1303` and `I-1303` green or blocked with owner; `DV-01`, `DV-02`, `DV-04` and `DV-05` recorded with their evidence | `platform/config/env.ts`, `.env.example`, `tests/fixtures/env/`, `tests/unit/config/`, `tests/unit/deploy/promotion-order.test.ts`, `scripts/promote.ts`, `.github/workflows/deploy.yml`, `.github/workflows/ci.yml`, `tests/e2e/deploy/staging-smoke.spec.ts`, `tests/e2e/deploy/prod-smoke.spec.ts`, `tests/integration/deploy/env-parity.test.ts` |
| `C13-02` | Migration and seed pipeline | `TASKS.md` §M13, T13-003 | `I-1301` and `I-1302` green on a fresh scratch branch: zero pending migrations, no generated diff, identical seed checksums (`DV-03`) | the `db:migrate` and `db:seed:*` script wiring, `drizzle.config.ts`, `tests/integration/deploy/migrate-fresh.test.ts`, `tests/integration/deploy/seed-idempotent.test.ts` |
| `C13-03` | Ops documentation set | `TASKS.md` §M13, T13-004 | `U-1304` green; the seven `docs/12-deployment/` documents carry the drill results; `I-1304` and `E-1303` recorded with measured durations (`DV-07`) | the seven `docs/12-deployment/` documents, `tests/unit/ops/runbook-coverage.test.ts`, `scripts/restore-drill.ts`, `tests/integration/deploy/restore-drill.test.ts`, `tests/e2e/deploy/rollback-drill.spec.ts`, `docs/13-reports/M13-DEPLOYMENT-REPORT.md` (closure) |

## 2. Chapter Boundaries

| Chapter | Includes | Excludes |
| :--- | :--- | :--- |
| `C13-01` | the environment schema of `platform/config/env.ts`, the parity rule across the three environments, the committed `.env.example`, `scripts/promote.ts` with its six-step plan and its production refusals, the deploy and CI workflows, and the staging and production smoke specs | the migration and seed commands (Migration and seed pipeline (`C13-02`)), the ops document close-out and both drills (Ops documentation set (`C13-03`)), and any product behaviour |
| `C13-02` | the migration and seed command wiring, the fresh-branch run of `DV-03`, and its two integration suites | the eight catalog simulation rows and the module content (`T14-001`, `T14-002`), the promotion workflow (Environment setup and CI/CD (`C13-01`)), and the document close-out |
| `C13-03` | the close-out of the seven `docs/12-deployment/` documents, the runbook-coverage suite, and the restore and rollback drills with their logs | any new deployment capability: the chapter records what the other two chapters built and proves it with measured evidence |

A chapter never re-scopes another chapter's task: a change needed outside the boundary is a new
milestone decision recorded on `RISKS-AND-BLOCKERS.md` §3, not a silent widening of a task.

## 3. Executability Notes

- Environment setup and CI/CD (`C13-01`) is executable once the M00 scaffold provides
  `package.json` and the `platform/config/env.ts` base that `T13-001` extends.
- Migration and seed pipeline (`C13-02`) additionally needs a Neon project and a disposable
  branch to run against; without one, `I-1301` and `I-1302` are `BLOCKED` on the unnumbered
  `Environment readiness` row of `docs/10-tasks/BLOCKERS.md`.
- The document close-out of Ops documentation set (`C13-03`) needs the drill results, so it
  closes last: `T13-004` cannot record a measured timing before `T13-005` produces one, and the
  chapter therefore orders `T13-005` before the final `T13-004` pass.
- No chapter needs a Vercel account before its drill step; the configuration, the scripts and the
  workflow of `C13-01` are authorable and unit-testable without a deployment.
- While the environment row stays open, every chapter's evidence is recorded `BLOCKED` or
  `NOT RUN` with an owner, never `PASS` (`GOVERNANCE.md` §10).

## 4. Traceability

| Chapter | Roadmap | Task | Requirement | Tests | Criteria |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `C13-01` | `MILESTONE-ROADMAP.md` §16 | T13-001, T13-002 | 8_Quality & Deployment Planning | U-1301, U-1302, U-1303, I-1303, E-1301, E-1302 | AC-01, AC-02 |
| `C13-02` | `MILESTONE-ROADMAP.md` §16 | T13-003 | SEED-DATA-STRATEGY §5 | I-1301, I-1302 | AC-03 |
| `C13-03` | `MILESTONE-ROADMAP.md` §16 | T13-004, T13-005 | docs/12-deployment/; BACKUP-RESTORE §4 | U-1304, I-1304, E-1303 | AC-04, AC-05 |

Every `U-`/`I-`/`E-` id above sits in exactly one catalogue row of `TEST-PLAN.md` §5 and in at
least one trace row of `IMPLEMENTATION-PLAN.md` §4, `TASK-BREAKDOWN.md` §3 and `TEST-PLAN.md` §5;
every criterion sits in exactly one row of `ACCEPTANCE-CRITERIA.md` §1; the closure criterion is
cited by the closure bullet only.

---

Status: APPROVED (pending human decision on this proposal)
Owner: Research Student
Last Updated: 2026-12-12
