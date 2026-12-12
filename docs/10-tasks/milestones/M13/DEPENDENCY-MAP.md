# M13 — Deployment Readiness Dependency Map

Milestone: M13 — Deployment Readiness (G11 at exit)
Stage: 9 — Implementation Planning (prompt `9_plan_implementation.md`)
Scope: what M13 receives, what it builds internally, what it hands out, and the verification gate
of the milestone — the promotion, the migration and seed pipeline, the ops documentation set and
the drill evidence the platform owes at its closure.
Related: `IMPLEMENTATION-PLAN.md` (this set, lead doc); `MILESTONE-ROADMAP.md` §16; `TASKS.md`
§M13; `GOVERNANCE.md` §4, §10; `docs/00-governance/BLOCKERS.md`; `docs/10-tasks/BLOCKERS.md`;
`TEST-STRATEGY.md` §4, §7; `DEPLOYMENT.md`; `ENVIRONMENT-VARIABLES.md`;
`DATABASE-MIGRATION.md`; `BACKUP-RESTORE.md`; `MONITORING.md`; `RUNBOOK.md`;
`INCIDENT-RESPONSE.md`; `SEED-DATA-STRATEGY.md` §5, §7; `PROJECT-STRUCTURE.md` §1, §5.

## 1. Inbound Dependencies

| Dependency | Source | Used for | Status at plan time |
| :--- | :--- | :--- | :--- |
| the M00 scaffold (`package.json`, `tsconfig.json`) | M00 (C00-01) | every unit run, the two command legs and the workflow shell | absent |
| the accepted M03 engine suite (`tests/unit/engine/`) | M03, accepted at the human G4 decision 2026-12-07 | the re-run recorded as evidence; the catalog fixtures the seed asserts against | **present and green** (13 files, 81 tests, 2026-12-12) |
| the M11 observation layer and the `AppError` map (`platform/obs`, `platform/errors`) | M11 | the `request_id` correlation and the health route contract the smoke specs read | absent |
| the M12 audit report and its closure evidence | M12 | the audit rows the readiness set references as prior-milestone evidence | absent (`docs/13-reports/` does not exist) |
| the M01-M07 routes the smoke paths walk (dashboard, module view, simulation page, health route) | M01-M07 | the staging and production smoke journeys of `DV-04`..`DV-06` | absent |
| a Neon project with the `dev`, `staging` and `prod` branches | the school and the human owner | `DV-03`, the seed runs, and the restore drill | absent; the unnumbered `Environment readiness` row of `docs/10-tasks/BLOCKERS.md` |
| a Vercel project with the staging and production deployments | the human owner | `DV-04`, `DV-05`, `DV-06` and the rollback drill | absent; the same row |

## 2. Intra-M13 Dependencies

| From | To | Edge |
| :--- | :--- | :--- |
| step 1, environment schema, example file and manifests (`T13-001`) | step 2, promotion plan and workflow (`T13-002`) | the validated environment schema and the three manifests the promotion script reads for its parity check |
| step 2, promotion plan and workflow (`T13-002`) | step 3, deployment verification (`T13-002`) | the workflow that produces the staging deployment the smoke specs run against |
| step 3, deployment verification (`T13-002`) | step 4, migration and seed pipeline (`T13-003`) | the staging deployment and its branch, on which the fresh-branch migration and seed run is rehearsed |
| step 4, migration and seed pipeline (`T13-003`) | step 5, ops documentation close-out (`T13-004`) | the executed migration and seed rows, plus the real branch names, that the documents record |
| step 5, ops documentation close-out (`T13-004`) | step 6, drills (`T13-005`) | the documented restore and rollback procedures the drills execute and report back into |

## 3. Outbound Dependencies

| Dependency | Consumer | Note |
| :--- | :--- | :--- |
| the drill log and the updated `docs/12-deployment/` set | M15 | the release runbook of `docs/11-quality/ACCEPTANCE-CRITERIA.md` §2 is rehearsed against these procedures, and the `G14 (deployment readiness)` row is graded from them |
| the promotion script and the deploy workflow | M14, M15 | every later promotion runs through `scripts/promote.ts` and the same order, so a change to the order is a milestone decision, not a build detail |
| the fresh-branch migration and seed proof (`DV-03`) | M14 | the content and catalog seeds are applied through the same pipeline the drill proved, and the catalog count that reports `BLOCKED` today is `T14-002`'s to fill |
| the ops log opened by this milestone | every later incident | `MONITORING.md` §5 makes the log the change history of operations, reviewed at each closure |

## 4. Verification Gate

- `G11 (M13)` needs the eleven test ids green, or recorded `BLOCKED`/`DEFERRED` with an owner and
  a date, and never `PASS` without an executed observation.
- `DV-01`..`DV-07` each need their evidence recorded: the two command legs, the fresh-branch
  migration and seed run, the staging header and health checks, the production student-path
  smoke, and the rollback drill log.
- The drill log needs every entry with its artifact, date, machine, operator and measured
  duration; the restore drill's duration is compared against `RTO` ≤ 1 hour and a miss is
  recorded as a miss.
- The `G14 (deployment readiness)` row of `docs/11-quality/ACCEPTANCE-CRITERIA.md` §4 is graded in
  `docs/13-reports/M13-DEPLOYMENT-REPORT.md`, which is the readiness-content evidence of this
  milestone's closure.

---

Status: APPROVED (pending human decision on this proposal)
Owner: Research Student
Last Updated: 2026-12-12
