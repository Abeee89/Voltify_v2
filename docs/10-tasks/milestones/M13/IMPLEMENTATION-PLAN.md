# M13 — Deployment Readiness Implementation Plan

Milestone: M13 — Deployment Readiness (G11 at exit)
Stage: 9 — Implementation Planning (prompt `9_plan_implementation.md`)
Scope: the three M13 chapters and their five tasks (`T13-001`..`T13-005`) — the dev, staging and
production environments, the promotion pipeline with its migration and seed legs, and the ops
documentation set of `docs/12-deployment/` closed out with the drill evidence measured on scratch
branches.
Related: `TASKS.md` §M13; `MILESTONE-ROADMAP.md` §16; `PROGRESS.md` §1, §2; `GOVERNANCE.md` §4,
§8, §10; `docs/00-governance/BLOCKERS.md`; `docs/10-tasks/BLOCKERS.md`; `TEST-STRATEGY.md` §1,
§4, §6, §7; `docs/11-quality/ACCEPTANCE-CRITERIA.md` §2, §4; `SUCCESS-METRICS.md` §2;
`PROJECT-STRUCTURE.md` §1, §5; the seven `docs/12-deployment/` documents; `SEED-DATA-STRATEGY.md`
§5, §7, §8, §9.

## 1. Objective and Gate

M13 makes the platform deployable. It declares and validates the three environments, scripts the
forward promotion `dev → staging → prod` in the migration order of `DATABASE-MIGRATION.md` §4,
proves the migration and the seed pipeline on a fresh Neon branch, closes out the seven documents
of `docs/12-deployment/` with real branch names, URLs and measured timings, and rehearses the
restore and the rollback drills. It adds no product behaviour: its deliverables are
configuration, scripts, one workflow, documentation and drill evidence.

| Milestone | Gate | Chapter | Requirement source |
| :--- | :--- | :--- | :--- |
| M13 — Deployment Readiness | `G11 (M13)` | Environment setup and CI/CD (`C13-01`); Migration and seed pipeline (`C13-02`); Ops documentation set (`C13-03`) | `8_Quality & Deployment Planning`, `SEED-DATA-STRATEGY` §5, `docs/12-deployment/` |

Entry condition: this plan-set is approved at `G10 (M13)`, M12 is closed, and the directory
`docs/10-tasks/milestones/M13/` holds exactly these seven planning documents and no
implementation artifact yet. The unnumbered `Environment readiness` row of
`docs/10-tasks/BLOCKERS.md` is still `OPEN`, so every timed drill of the milestone is planned as
deferred verification with that row named as its owner.

Gate note (decision 1): roadmap §16's "Gate at exit: G7" and the `G14` cell of the milestone row
in roadmap §1 are stale legacy gate numbers. `GOVERNANCE.md` §4 defines `G11` as milestone
closure and `PROGRESS.md` §2 already writes `G10 (M00)`, `G10 (M03)` and `G11`; this set
therefore writes `G11 (M13)`. The `G14 (deployment readiness)` row of
`docs/11-quality/ACCEPTANCE-CRITERIA.md` §4 ("Drill logs recorded; ops docs complete") is the
readiness-content row this milestone's closure report discharges, not a second gate.

**Decision for implementer:** twelve decisions, fixed at plan time and non-negotiable during
build. Deviating from any of them requires a new human decision recorded in
`docs/13-reports/M13-DEPLOYMENT-REPORT.md` and on `RISKS-AND-BLOCKERS.md` §3.

1. **Gate `G11 (M13)`.** The exit gate is the milestone-closure gate of `GOVERNANCE.md` §4,
   written `G11 (M13)` in this set's headers. Roadmap §16's "Gate at exit: G7" and the `G14` cell
   of roadmap §1 carry the pre-G10 gate numbering. `PROGRESS.md` §2 gains the `G11 (M13)` row at
   closure; M13 never edits `PROGRESS.md`.
2. **Exactly five tasks, `T13-001`..`T13-005`.** `TASKS.md` §M13 (`:116-120`) is authoritative.
   Roadmap §16 claims the task range `T13-001`..`T13-006`; that sixth id does not exist in the
   task register and MUST NOT be invented (`GOVERNANCE.md` §8). The stale range is recorded here
   and nowhere else in this set.
3. **Chapter–task mapping.** Environment setup and CI/CD (`C13-01`) ← `T13-001`, `T13-002`;
   Migration and seed pipeline (`C13-02`) ← `T13-003`; Ops documentation set (`C13-03`) ←
   `T13-004`, `T13-005`. Chapter names are roadmap §16 verbatim. No task is added, removed, split
   or renumbered.
4. **Requirement cells.** `TASKS.md` §M13 gives `—` as the `Req.` cell for `T13-001`, `T13-002`,
   `T13-004` and `T13-005`, and `SEED-DATA-STRATEGY §5` for `T13-003`. The register's
   `Requirement` column therefore carries the requirement source that roadmap §16 assigns to the
   chapter, and the register's closing paragraph records the `—` cells verbatim so traceability
   is not faked. The five values are `8_Quality & Deployment Planning` (`T13-001`, `T13-002`),
   `SEED-DATA-STRATEGY §5` (`T13-003`), `docs/12-deployment/` (`T13-004`) and
   `BACKUP-RESTORE §4` (`T13-005`).
5. **Eleven new test ids** — four unit (`U-1301`..`U-1304`), four integration (`I-1301`..
   `I-1304`), three e2e (`E-1301`..`E-1303`) — catalogued in `TEST-PLAN.md` §5. The trace table
   `| Task | Chapter | Requirement | Tests | Criterion |` is byte-identical in this document §4,
   `TASK-BREAKDOWN.md` §3 and `TEST-PLAN.md` §5.
6. **Six criteria.** `AC-01`..`AC-05` plus one closure criterion: the five appear in the trace
   table, and the closure criterion is cited only in `ACCEPTANCE-CRITERIA.md` §1 and in the
   closure bullet of its §2.
7. **Seven risks `R-1301`..`R-1307`**, each cited by at least one `**Risks:**` line of
   `TASK-BREAKDOWN.md` §2.
8. **Environment work is real work; drills are evidence.** The build fixes the configuration, the
   scripts, the workflow and the documentation obligations. Every timed drill is recorded as
   evidence with its artifact, its date, its machine and its elapsed time, never as a test with
   an invented result.
9. **Blockers are quoted, never opened.** `BLK-001`..`BLK-003` and the unnumbered
   `Environment readiness` row of `docs/10-tasks/BLOCKERS.md` are cited; M13 never closes them,
   because a blocker closes only with evidence (`docs/00-governance/BLOCKERS.md`, resolution
   rule).
10. **The `docs/12-deployment/` edits are build deliverables, not planning edits.** This plan-set
    names the exact update each document receives under `T13-004`; no `docs/12-deployment/` file
    is modified while the plan-set is authored.
11. **Honest cold start.** At plan time no environment, no scaffold and no Neon project exists.
    The set therefore records every drill and every suite `BLOCKED` with the environment row as
    owner and the missing input named, and the only executed evidence it cites is the M03 engine
    suite (13 files, 81 tests green, re-verified 2026-12-12).
12. **Section counts.** The set holds 32 `##` sections in total: 9 + 4 + 4 + 5 + 4 + 3 + 3 across
    the seven documents, in the order of `CHAPTER-MAP.md` §1 through
    `RISKS-AND-BLOCKERS.md` §3.

## 2. Scope

**In scope**

| Area | Deliverable | Source |
| :--- | :--- | :--- |
| Environment schema and parity | `platform/config/env.ts` validating every row of the register; committed `.env.example` with placeholders only; `tests/fixtures/env/{dev,staging,prod}.env` | `ENVIRONMENT-VARIABLES` §1-§3 |
| Promotion workflow | `.github/workflows/deploy.yml`; `scripts/promote.ts` returning the `backup → migrate → verify-schema → deploy → smoke → log` plan and refusing `prod` on a failed parity check or an open `MUST` criterion | `DEPLOYMENT` §3, §4, §7 |
| Deployment verification | the staging smoke (`DV-04`, `DV-05`) and the production smoke (`DV-06`) as Playwright specs against the deployed base URLs | `DEPLOYMENT` §5 |
| Migration and seed pipeline | the `db:migrate` / `db:seed:reference` / `db:seed:demo` wiring proven on a fresh scratch branch (`DV-03`): zero pending migrations, no generated diff, identical seed checksums | `DATABASE-MIGRATION` §2, §5; `SEED-DATA-STRATEGY` §5, §7, §8 |
| Ops documentation close-out | the seven `docs/12-deployment/` documents updated with real branch names, URLs and measured drill timings; the runbook-coverage suite | roadmap §16 scope; `MONITORING` §3; `RUNBOOK` §5; `INCIDENT-RESPONSE` §1 |
| Drills | the restore drill (`I-1304`, `RTO` ≤ 1 hour) and the rollback drill (`E-1303`, `DV-07`) on scratch branches, each with a drill log naming the artifact, the timing and the operator | `BACKUP-RESTORE` §4, §5; `DEPLOYMENT` §5, §6 |

**Out of scope**

| Area | Reason | Owner |
| :--- | :--- | :--- |
| Product features and UI | M00-M11 own them; M13 changes no product behaviour (decision 8) | M00-M11 |
| Catalog and module seed content | `T14-001` (six topics) and `T14-002` (8 catalog rows, prompts, badges, CP rows) are the content milestone's | M14 |
| The release runbook execution | the runbook steps `AC-01`..`AC-08` of `docs/11-quality/ACCEPTANCE-CRITERIA.md` §2 are run and signed at release | M15 |
| The provider account, its keys and its budget | `BLK-003` keeps the provider undecided, so `AI_PROVIDER_ACTIVE=stub` in all three environments and no key is committed | human owner |
| The production domain and the real school data | the school domain, its DNS record and the school dataset are supplied by the school | human owner |

## 3. Chapters

M13 is three chapters: Environment setup and CI/CD (`C13-01`), Migration and seed pipeline
(`C13-02`) and Ops documentation set (`C13-03`). Chapter ↔ task statement (byte-identical in
`CHAPTER-MAP.md` §1 and `TASK-BREAKDOWN.md` §1):

> `C13-01` Environment setup and CI/CD ← T13-001, T13-002 | `C13-02` Migration and seed pipeline ← T13-003 | `C13-03` Ops documentation set ← T13-004, T13-005

| Chapter | Name | Task | Entry | Exit |
| :--- | :--- | :--- | :--- | :--- |
| `C13-01` | Environment setup and CI/CD | T13-001, T13-002 | `TASKS.md` §M13, T13-001 | `U-1301`..`U-1303` and `I-1303` green or blocked with owner; `DV-01`, `DV-02`, `DV-04` and `DV-05` recorded with their evidence |
| `C13-02` | Migration and seed pipeline | T13-003 | `TASKS.md` §M13, T13-003 | `I-1301` and `I-1302` green on a fresh scratch branch: zero pending migrations, no generated diff, identical seed checksums (`DV-03`) |
| `C13-03` | Ops documentation set | T13-004, T13-005 | `TASKS.md` §M13, T13-004 | `U-1304` green; the seven `docs/12-deployment/` documents carry the drill results; `I-1304` and `E-1303` recorded with measured durations (`DV-07`); the drill log names artifact, timing and operator |

## 4. Tasks and Order

| # | Step | Files | Exit evidence |
| :--- | :--- | :--- | :--- |
| 1 | Declare the environment schema, the example file and the three manifests | `platform/config/env.ts`, `.env.example`, `tests/fixtures/env/{dev,staging,prod}.env`, `tests/unit/config/env.test.ts`, `tests/unit/config/env-example.test.ts` | `U-1301`, `U-1302` defined; every register row parses per environment; the key set is identical across the three manifests |
| 2 | Script the promotion plan and its workflow | `scripts/promote.ts`, `.github/workflows/deploy.yml`, `.github/workflows/ci.yml`, `tests/unit/deploy/promotion-order.test.ts`, `tests/integration/deploy/env-parity.test.ts` | `U-1303`, `I-1303`; the six-step plan returned for `dev`, `staging` and `prod`; `prod` refused on a failed parity check |
| 3 | Verify the deployments | `tests/e2e/deploy/staging-smoke.spec.ts`, `tests/e2e/deploy/prod-smoke.spec.ts` | `E-1301` (`DV-04`, `DV-05`), `E-1302` (`DV-06`) |
| 4 | Wire and prove the migration and seed pipeline | `tests/integration/deploy/migrate-fresh.test.ts`, `tests/integration/deploy/seed-idempotent.test.ts` | `I-1301`, `I-1302` on a fresh scratch branch (`DV-03`) |
| 5 | Close out the ops documentation set | the seven `docs/12-deployment/` documents, `tests/unit/ops/runbook-coverage.test.ts` | `U-1304`; one runbook entry per alert id, one recovery entry per severity class, the drill results recorded in the documents |
| 6 | Rehearse the restore and the rollback drills | `scripts/restore-drill.ts`, `tests/integration/deploy/restore-drill.test.ts`, `tests/e2e/deploy/rollback-drill.spec.ts` | `I-1304` with the measured duration against `RTO` ≤ 1 hour; `E-1303` with the `DV-07` log |

Task trace (byte-identical in `TASK-BREAKDOWN.md` §3 and `TEST-PLAN.md` §5):

| Task | Chapter | Requirement | Tests | Criterion |
| :--- | :--- | :--- | :--- | :--- |
| T13-001 | C13-01 | 8_Quality & Deployment Planning | U-1301, U-1302, I-1303 | AC-01 |
| T13-002 | C13-01 | 8_Quality & Deployment Planning | U-1303, E-1301, E-1302 | AC-02 |
| T13-003 | C13-02 | SEED-DATA-STRATEGY §5 | I-1301, I-1302 | AC-03 |
| T13-004 | C13-03 | docs/12-deployment/ | U-1304 | AC-04 |
| T13-005 | C13-03 | BACKUP-RESTORE §4 | I-1304, E-1303 | AC-05 |

Every `U-`/`I-`/`E-` id above appears in exactly one catalogue row of `TEST-PLAN.md` §5 and in at
least one row of this table; the closure criterion is cited by no task row. Steps 1 and 2 are the
environment and pipeline work, step 3 verifies a deployment, step 4 proves the migration and seed
pipeline, step 5 closes the ops documents, and step 6 produces the drill evidence.

## 5. Implementation Order

1. **Environment schema, example file and the three manifests (step 1; C13-01/T13-001).**
   `platform/config/env.ts` validates every row of `ENVIRONMENT-VARIABLES.md` §1 with Zod and
   fails the build on a missing or malformed value (fail-fast, never a silent default);
   `.env.example` carries the register's non-secret keys with placeholder values and no secret;
   `tests/fixtures/env/dev.env`, `staging.env` and `prod.env` carry dummy values only, so the
   parity check is exercised without a real credential. `U-1301` proves the schema, `U-1302`
   proves the example file and the `.gitignore` rule, `I-1303` proves the parity rule of
   `ENVIRONMENT-VARIABLES.md` §3.
2. **Promotion plan and workflow (step 2; C13-01/T13-002).** `scripts/promote.ts` exposes
   `promotionPlan(env)`, which returns exactly `backup → migrate → verify-schema → deploy → smoke
   → log` — the `DATABASE-MIGRATION.md` §4 order with the `DEPLOYMENT.md` §3 steps — for each of
   `dev`, `staging` and `prod`, and refuses `prod` on a failed parity check or an open `MUST`
   criterion of the do-not-deploy list (`DEPLOYMENT.md` §7). `.github/workflows/deploy.yml` runs
   the plan; `.github/workflows/ci.yml` gains the migration-idempotency job of
   `DATABASE-MIGRATION.md` §2, §5.
3. **Deployment verification (step 3; C13-01/T13-002).** `E-1301` asserts the staging smoke:
   HTTPS, the `__Host-sid` cookie carrying `Secure` (`DV-04`) and `GET /api/v1/health` returning
   `{ ok, data: { status, version, commit } }` with no configuration or row count exposed
   (`DV-05`). `E-1302` asserts the production smoke of `DV-06`: the student dashboard loads, one
   module renders and one simulation renders.
4. **Migration and seed pipeline (step 4; C13-02/T13-003).** On a fresh Neon branch
   `drizzle-kit migrate` applies and leaves zero pending migrations, and `drizzle-kit generate`
   produces no diff (`I-1301`, `DV-03` first half). `npm run db:seed:reference` followed by
   `db:seed:demo` twice on the same branch yields the reference counts of
   `SEED-DATA-STRATEGY.md` §8 (one active academic year, one subject, eight simulations, five
   badges, three active prompts), an identical row-count and identifier-set checksum across the
   two runs, a holding answer-key invariant, and a demo guard that refuses when
   `NODE_ENV = production` (`I-1302`, `DV-03` second half).
5. **Ops documentation close-out (step 5; C13-03/T13-004).** The seven `docs/12-deployment/`
   documents receive the real branch names, the deployment URLs and the measured drill timings,
   and `U-1304` proves the set is self-consistent: one `RUNBOOK.md` §5 entry per alert id of
   `MONITORING.md` §3 and at least one recovery entry per severity class of
   `INCIDENT-RESPONSE.md` §1.
6. **Drills (step 6; C13-03/T13-005).** `scripts/restore-drill.ts` restores the weekly export
   artifact into a scratch branch and records the elapsed time against `RTO` ≤ 1 hour
   (`I-1304`, `BACKUP-RESTORE.md` §4, §5); `E-1303` redeploys the previous build on a scratch
   branch, reads the previous `commit` from `/api/v1/health` and records the procedure and the
   timing in the drill log (`DV-07`, `DEPLOYMENT.md` §6).

Step 1 needs only the M00 scaffold (`package.json`) and the `platform/config/env.ts` base; steps
2 to 4 additionally need a Neon project and its `dev`, `staging` and `prod` branches; step 6
needs everything, including the Vercel account. While that environment work is unavailable, each
step's evidence is recorded `BLOCKED` with the unnumbered `Environment readiness` row of
`docs/10-tasks/BLOCKERS.md` as its owner — never as a pass (decision 11).

## 6. Files Expected

| File | Kind | Contents |
| :--- | :--- | :--- |
| `platform/config/env.ts` | modify | the Zod schema of every register row plus the parity assertion of `ENVIRONMENT-VARIABLES` §3 |
| `tests/unit/config/env.test.ts` | create | `U-1301` |
| `tests/unit/config/env-example.test.ts` | create | `U-1302` |
| `.env.example` | create | the register's non-secret keys with placeholder values and no secret |
| `tests/fixtures/env/dev.env` | create | the development manifest, dummy values only |
| `tests/fixtures/env/staging.env` | create | the staging manifest, dummy values only |
| `tests/fixtures/env/prod.env` | create | the production manifest, dummy values only |
| `scripts/promote.ts` | create | `promotionPlan(env)`; the six-step order and the `prod` refusal rules |
| `tests/unit/deploy/promotion-order.test.ts` | create | `U-1303` |
| `.github/workflows/deploy.yml` | create | the promotion workflow of `DEPLOYMENT` §3 |
| `.github/workflows/ci.yml` | modify | the migration-idempotency job of `DATABASE-MIGRATION` §2, §5 |
| `tests/e2e/deploy/staging-smoke.spec.ts` | create | `E-1301` (`DV-04`, `DV-05`) |
| `tests/e2e/deploy/prod-smoke.spec.ts` | create | `E-1302` (`DV-06`) |
| `tests/integration/deploy/migrate-fresh.test.ts` | create | `I-1301` |
| `tests/integration/deploy/seed-idempotent.test.ts` | create | `I-1302` |
| `tests/integration/deploy/env-parity.test.ts` | create | `I-1303` |
| `scripts/restore-drill.ts` | create | the restore drill driver and its timing record |
| `tests/integration/deploy/restore-drill.test.ts` | create | `I-1304` |
| `tests/e2e/deploy/rollback-drill.spec.ts` | create | `E-1303` (`DV-07`) |
| `tests/unit/ops/runbook-coverage.test.ts` | create | `U-1304` |
| the seven `docs/12-deployment/` documents | modify | the drill results, the real branch names, the URLs and the measured timings (`T13-004`) |
| `docs/13-reports/M13-DEPLOYMENT-REPORT.md` | create | §1-§5; written at closure only, not by the build |

## 7. Required Tests

Unit (`tests/unit/`, Vitest node, no network and no database): `U-1301` proves the environment
schema accepts a complete environment object, rejects a missing or malformed value for every one
of the ten register rows, and validates exactly the register's key set; `U-1302` proves
`.env.example` carries exactly the register's non-secret keys with placeholder values, that no
secret value is committed, and that `.gitignore` keeps `.env` and `.env.*` untracked while
allowing `!.env.example`; `U-1303` proves `promotionPlan(env)` returns exactly
`backup → migrate → verify-schema → deploy → smoke → log` for `dev`, `staging` and `prod` and
refuses `prod` on a failed parity check or an open `MUST` criterion; `U-1304` proves the ops set
is self-consistent, with one `RUNBOOK.md` §5 entry per alert id of `MONITORING.md` §3 and at
least one recovery entry per severity class of `INCIDENT-RESPONSE.md` §1.

Integration (`tests/integration/deploy/`, Vitest against a scratch Neon branch): `I-1301` the
fresh-branch migration run; `I-1302` the seed idempotency run; `I-1303` the three-manifest parity
run; `I-1304` the restore drill against the weekly export artifact.

E2E (`tests/e2e/deploy/`, Playwright against the deployment base URLs): `E-1301` the staging
smoke, `E-1302` the production smoke, `E-1303` the rollback drill.

Command legs recorded as evidence, not as test ids: `npm ci` (`DV-01`) and `npm run build`
(`DV-02`) on the release candidate. Re-run recorded as evidence: the M03 engine suite
(`node --experimental-strip-types --test tests/unit/engine/*.test.ts`, 13 files, 81 tests green on
2026-12-12), which is still the only executable suite of the repository. A leg that cannot run is
`BLOCKED` with its owner or `DEFERRED` with owner and date, never `PASS`
(`TEST-STRATEGY.md` §6, `GOVERNANCE.md` §10).

## 8. Definition of Done

- `U-1301`..`U-1304`, `I-1301`..`I-1304` and `E-1301`..`E-1303` green per status; every leg that
  cannot run recorded `BLOCKED` with its owner or `DEFERRED` with owner and date, never `PASS`.
- `DV-01`..`DV-07` each recorded with its evidence: the two command legs, the fresh-branch
  migration and seed run, the staging header and health checks, the production student-path
  smoke, and the rollback drill log naming the procedure and the timing.
- The seven `docs/12-deployment/` documents carry the real branch names, the deployment URLs and
  the measured drill timings; no document is left with a placeholder.
- The drill log records every drill with its artifact, its date, its machine, its operator and
  its elapsed time; the restore drill meets `RTO` ≤ 1 hour or records the miss as a miss.
- `SM-11` is clean: no secret in the repository, in `.env.example`, in a client bundle or in a
  response.
- `G11 (M13)` is passed with `docs/13-reports/M13-DEPLOYMENT-REPORT.md` (§1-§5) written,
  `PROGRESS.md` §2 gaining the `G11 (M13)` row, `MILESTONE-ROADMAP.md` §16 marked closed and the
  `G14 (deployment readiness)` row of `docs/11-quality/ACCEPTANCE-CRITERIA.md` §4 graded.
- Deferred items are recorded with owner and date and never block closure.

## 9. Documentation Updates

| Document | Change | Reason |
| :--- | :--- | :--- |
| the seven `docs/12-deployment/` documents | the real branch names, the deployment URLs, the measured drill timings and the drill-log references | `T13-004`; roadmap §16 "Required documentation: the `docs/12-deployment/` set" |
| `.env.example` | created with the register's non-secret keys and placeholder values | `T13-001`; `ENVIRONMENT-VARIABLES` §2 rule 3 |
| `docs/10-tasks/BLOCKERS.md` | the status cell of the unnumbered `Environment readiness` row only; M13 records that status and never closes the row | the row is open at plan time and its closure needs provisioning evidence |
| `PROGRESS.md` §1/§2, `MILESTONE-ROADMAP.md` §16, `TASKS.md` §M13 | at closure only: the milestone row, the `G11 (M13)` gate row and the five task statuses | the `G11 (M13)` decision artifacts; M13 never edits `PROGRESS.md` during the build |
| `docs/13-reports/M13-DEPLOYMENT-REPORT.md` | created at closure with §1-§5 | the milestone completion report of `GOVERNANCE` §8 |

---

Status: APPROVED (pending human decision on this proposal)
Owner: Research Student
Last Updated: 2026-12-12
