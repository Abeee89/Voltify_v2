# M13 — Deployment Readiness Acceptance Criteria

Milestone: M13 — Deployment Readiness (G11 at exit)
Stage: 9 — Implementation Planning (prompt `9_plan_implementation.md`)
Scope: the six acceptance criteria `AC-01`..`AC-06` of M13 — each with its evidence test ids and
its requirement — plus the definition of done and the blockers and partial legs of the milestone.
Related: `IMPLEMENTATION-PLAN.md` (this set, lead doc); `TEST-PLAN.md` §5; `TASK-BREAKDOWN.md` §3;
`GOVERNANCE.md` §4, §8, §10; `docs/11-quality/ACCEPTANCE-CRITERIA.md` §2, §4;
`docs/00-governance/BLOCKERS.md`; `docs/10-tasks/BLOCKERS.md`; `MILESTONE-ROADMAP.md` §16;
`DEPLOYMENT.md`; `ENVIRONMENT-VARIABLES.md`; `DATABASE-MIGRATION.md`; `BACKUP-RESTORE.md`;
`MONITORING.md`; `RUNBOOK.md`; `INCIDENT-RESPONSE.md`; `SEED-DATA-STRATEGY.md` §5, §7, §8;
`SUCCESS-METRICS.md` §2.

## 1. Criteria AC-01..AC-06

| ID | Criterion | Evidence | Requirement |
| :--- | :--- | :--- | :--- |
| AC-01 | The three environments are declared, validated and secret-clean: `platform/config/env.ts` validates every row of the variable register per environment, the key set is identical across dev, staging and prod with values only differing, `.env.example` matches the register, and no secret value is committed | `U-1301`, `U-1302`, `I-1303`; `ENVIRONMENT-VARIABLES` §1-§3; `SM-11` | `ENVIRONMENT-VARIABLES` §1-§3 |
| AC-02 | The promotion `dev → staging → prod` is scripted and rehearsed in the `DATABASE-MIGRATION` §4 order; the staging verification `DV-04` and `DV-05` is green; the production smoke `DV-06` is green; the do-not-deploy list is enforced by the script | `U-1303`, `E-1301`, `E-1302`; `DEPLOYMENT` §5 | `DEPLOYMENT` §3, §5, §7 |
| AC-03 | Migrations apply to a fresh Neon branch and the seed is idempotent (`DV-03`): zero pending migrations and no generated diff, and two seed runs produce identical checksums and the §8 reference counts | `I-1301`, `I-1302`; `SEED-DATA-STRATEGY` §8 | `DEPLOYMENT` §5; `SEED-DATA-STRATEGY` §5, §8 |
| AC-04 | The ops set is complete and self-consistent: one `RUNBOOK` §5 entry per alert id of `MONITORING` §3, a recovery entry per severity class of `INCIDENT-RESPONSE` §1, and the seven `docs/12-deployment/` documents carry the drill results | `U-1304`; the seven `docs/12-deployment/` documents | `MONITORING` §3; `RUNBOOK` §5; `INCIDENT-RESPONSE` §1 |
| AC-05 | The backup/restore drill and the rollback drill are executed on scratch branches with measured durations recorded, the restore meets `RTO` ≤ 1 hour, and the `DV-07` log records the procedure and the timing | `I-1304`, `E-1303`; `BACKUP-RESTORE` §4, §5 | `BACKUP-RESTORE` §4, §5; `DEPLOYMENT` §5 |
| AC-06 | The milestone closes at `G11 (M13)`: `docs/13-reports/M13-DEPLOYMENT-REPORT.md` exists with §1-§5, `PROGRESS.md` §2 gains the row, `MILESTONE-ROADMAP.md` §16 is marked closed, and the `G14 (deployment readiness)` row of `docs/11-quality/ACCEPTANCE-CRITERIA.md` §4 is graded | the closure report; `GOVERNANCE` §8 | `GOVERNANCE` §8, §10 |

Every cited test id exists in `TEST-PLAN.md` §5, and every criterion id appears in exactly one row
of this table. Criteria `AC-01`..`AC-05` also appear in the trace tables of
`IMPLEMENTATION-PLAN.md` §4, `TASK-BREAKDOWN.md` §3 and `TEST-PLAN.md` §5; no task row cites the
closure criterion, which the closure bullet of §2 below carries.

## 2. Definition of Done

- `U-1301`..`U-1304`, `I-1301`..`I-1304` and `E-1301`..`E-1303` green per status; every leg that
  cannot run recorded `BLOCKED` with its owner or `DEFERRED` with owner and date, never `PASS`.
- `DV-01`..`DV-07` each recorded with its evidence: `npm ci` and `npm run build` on the release
  candidate, the fresh-branch migration and seed run, the staging HTTPS and health checks, the
  production student-path smoke, and the rollback drill log naming the procedure and the timing.
- The seven `docs/12-deployment/` documents carry the real branch names, the deployment URLs and
  the measured drill timings, and the ops set is self-consistent per `U-1304` (AC-04).
- The drill log records every drill with its artifact, date, machine, operator and elapsed time;
  the restore drill meets `RTO` ≤ 1 hour or records the miss as a miss (AC-05).
- `SM-11` is clean: no secret in the repository, in `.env.example`, in a client bundle or in a
  response (AC-01).
- Deferred items are recorded with owner and date and never block closure.
- The milestone closes at `G11 (M13)`: `docs/13-reports/M13-DEPLOYMENT-REPORT.md` exists with
  §1-§5, `PROGRESS.md` §2 gains the row, `MILESTONE-ROADMAP.md` §16 is marked closed, and the
  `G14 (deployment readiness)` row of `docs/11-quality/ACCEPTANCE-CRITERIA.md` §4 is graded
  (AC-06).

## 3. Blockers and Partial Legs

| Row | Status | Note |
| :--- | :--- | :--- |
| the eleven test ids `U-1301`..`U-1304`, `I-1301`..`I-1304`, `E-1301`..`E-1303` | `NOT RUN` | no scaffold, no Neon project and no deployment exists at plan time; the catalogue of `TEST-PLAN.md` §5 is the run schedule |
| the unit rows `U-1301`..`U-1304` | `BLOCKED` | the M00 scaffold, which provides `package.json` and the `platform/config/env.ts` base that `T13-001` extends |
| the integration rows `I-1301`..`I-1304` | `BLOCKED` | the unnumbered `Environment readiness` row of `docs/10-tasks/BLOCKERS.md`; no Neon project and no branch to run against |
| the e2e rows `E-1301`..`E-1303` | `BLOCKED` | the same row; no Vercel account and no deployment base URL |
| the catalog count inside `I-1302` | `BLOCKED` | the eight catalog simulation rows are the content milestone's seed, so the count names `T14-002` as its owner rather than reporting a pass |
| `DV-06` on production | `DEFERRED` | M15 runs the production promotion and its student-path smoke after the human release decision |
| `BLK-001` | `OPEN` | CP rows stay `provisional`; no criterion of this milestone asserts an official CP code |
| `BLK-002` | `OPEN` | no effect on this milestone: the drill seeds platform-authored content only |
| `BLK-003` | `OPEN` | `AI_PROVIDER_ACTIVE=stub` in all three environments and no provider key is committed |
| Environment readiness (unnumbered, `docs/10-tasks/BLOCKERS.md` row 4) | `OPEN` | the Vercel account and the Neon project are not provisioned; M13 records the status and never closes the row, because closing it needs provisioning evidence |

No blocker id is invented above: the numbered ids come from `docs/00-governance/BLOCKERS.md`, and
the environment row is quoted by its own description because it carries no id
(`DOCUMENTATION-STANDARDS.md` §3).

---

Status: APPROVED (pending human decision on this proposal)
Owner: Research Student
Last Updated: 2026-12-12
