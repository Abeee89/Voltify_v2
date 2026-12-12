# M13 — Deployment Readiness Task Breakdown

Milestone: M13 — Deployment Readiness (G11 at exit)
Stage: 9 — Implementation Planning (prompt `9_plan_implementation.md`)
Scope: the register, the detail, the trace and the status of the five M13 tasks `T13-001`..
`T13-005` — the environment declaration, the promotion pipeline, the migration and seed pipeline,
the ops documentation close-out, and the backup and rollback drills.
Related: `TASKS.md` §M13 (titles verbatim); `MILESTONE-ROADMAP.md` §16; `IMPLEMENTATION-PLAN.md`
(this set, lead doc); `GOVERNANCE.md` §8, §10; `docs/10-tasks/BLOCKERS.md`; `DEPLOYMENT.md`;
`ENVIRONMENT-VARIABLES.md`; `DATABASE-MIGRATION.md`; `BACKUP-RESTORE.md`; `RUNBOOK.md`;
`MONITORING.md`; `INCIDENT-RESPONSE.md`; `SEED-DATA-STRATEGY.md` §5, §7, §8; `TEST-PLAN.md` §5.

## 1. Task Register

Chapter ↔ task statement (byte-identical in `IMPLEMENTATION-PLAN.md` §3 and `CHAPTER-MAP.md` §1):

> `C13-01` Environment setup and CI/CD ← T13-001, T13-002 | `C13-02` Migration and seed pipeline ← T13-003 | `C13-03` Ops documentation set ← T13-004, T13-005

| Task | Chapter | Title (from `TASKS.md` §M13) | Requirement | Dependencies | Deliverables |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `T13-001` | `C13-01` | Vercel + Neon dev/staging/prod environments | 8_Quality & Deployment Planning | M00 scaffold (`package.json`, `platform/config/env.ts`); the unnumbered `Environment readiness` row | `platform/config/env.ts` parity rule; three environment manifests; `.env.example`; `U-1301`, `U-1302`, `I-1303`; report §1 |
| `T13-002` | `C13-01` | CI/CD promotion pipeline (drizzle-kit migrations) | 8_Quality & Deployment Planning | `T13-001`; M00 `T00-003` CI shell | `.github/workflows/deploy.yml`; `scripts/promote.ts`; `U-1303`, `E-1301`, `E-1302`; report §2 |
| `T13-003` | `C13-02` | Migration + seed pipeline on fresh branch | SEED-DATA-STRATEGY §5 | `T13-002`; Neon project (environment row); M03 engine catalog fixtures | `db:migrate` / `db:seed:*` script wiring; `I-1301`, `I-1302`; report §3 |
| `T13-004` | `C13-03` | Ops docs: DEPLOYMENT, ENV, MIGRATION, BACKUP, MONITOR, RUNBOOK, INCIDENT | docs/12-deployment/ | `T13-001`..`T13-003` (real commands, URLs and timings) | the seven `docs/12-deployment/` documents updated with the drill results; `U-1304`; report §4 |
| `T13-005` | `C13-03` | Backup/restore drill | BACKUP-RESTORE §4 | `T13-003`, `T13-004`; Neon + Vercel (environment row) | `scripts/restore-drill.ts`; `I-1304`, `E-1303`; report §5 |

The five titles above are copied verbatim from `TASKS.md` §M13 (`:116-120`), including the `+` in
the `T13-001` and `T13-003` titles. That register gives `—` as the `Req.` cell for `T13-001`,
`T13-002`, `T13-004` and `T13-005`, and `SEED-DATA-STRATEGY §5` for `T13-003`; the `Requirement`
column therefore carries the requirement source that `MILESTONE-ROADMAP.md` §16 assigns to the
chapter, and the five `—` cells are recorded here verbatim so the traceability claim is not
faked. No task is added, split or renumbered (decision 2), and the `report §n` cells point at
`docs/13-reports/M13-DEPLOYMENT-REPORT.md` §1-§5, which the closure writes.

## 2. Task Detail

### T13-001 — Vercel + Neon dev/staging/prod environments

**Implementation steps:**

1. Extend `platform/config/env.ts` so the Zod schema validates every row of
   `ENVIRONMENT-VARIABLES.md` §1 — `DATABASE_URL`, `AUTH_SECRET`, `AI_PROVIDER_ACTIVE`,
   `AI_PROVIDER_API_KEY_*`, `AI_QUOTA_STUDENT_DAILY`, `AI_QUOTA_CLASS_DAILY`,
   `EXPORT_LIMIT_PER_HOUR`, `PUBLIC_SITE_URL`, `LOG_LEVEL` — and fails the build on a missing or
   malformed value (fail-fast, never a silent default).
2. Add the parity assertion of `ENVIRONMENT-VARIABLES.md` §3: the validated key set is identical
   across the three environments and only the secret values and `PUBLIC_SITE_URL` differ.
3. Write `.env.example` with the register's non-secret keys and placeholder values; confirm
   `.gitignore` still ignores `.env` and `.env.*` and still allows `!.env.example`.
4. Declare the three environment manifests under `tests/fixtures/env/` and declare the three
   Neon branches (`dev`, `staging`, `prod`) of `DEPLOYMENT.md` §2 in the Vercel project.
5. Record the provisioning state: branches created or the row `BLOCKED` with the unnumbered
   `Environment readiness` row of `docs/10-tasks/BLOCKERS.md` as its owner.
6. Write report §1.

**Files:** `platform/config/env.ts`; `.env.example`; `tests/fixtures/env/dev.env`;
`tests/fixtures/env/staging.env`; `tests/fixtures/env/prod.env`; `tests/unit/config/env.test.ts`;
`tests/unit/config/env-example.test.ts`; `tests/integration/deploy/env-parity.test.ts`.

**Acceptance:** `U-1301` rejects a missing or malformed value for every register row and validates
exactly the register key set; `U-1302` proves the example file and the ignore rules; `I-1303`
proves the three manifests yield identical key sets with values only differing; `SM-11` is clean.

**Documentation touched:** `.env.example` (created); `docs/12-deployment/ENVIRONMENT-VARIABLES.md`
§1-§3 (the environment column values, at `T13-004`); report §1.

**Risks:** `R-1301`, `R-1304`, `R-1305`.

### T13-002 — CI/CD promotion pipeline (drizzle-kit migrations)

**Implementation steps:**

1. Implement `scripts/promote.ts` with `promotionPlan(env)` returning exactly
   `backup → migrate → verify-schema → deploy → smoke → log`, the `DATABASE-MIGRATION.md` §4
   application order realised as `DEPLOYMENT.md` §3 steps.
2. Make the script refuse production when the parity check of `ENVIRONMENT-VARIABLES.md` §3 fails
   or when a `MUST` requirement's acceptance criterion is open, and refuse a deploy from a dirty
   working tree or with a pending destructive migration that lacks an ADR
   (`DEPLOYMENT.md` §7).
3. Author `.github/workflows/deploy.yml` on the M00 `T00-003` CI shell: merge CI runs the unit and
   integration suites plus the migration-idempotency job; the release-candidate tag deploys to
   staging; promotion to production is gated on the staging verification rows.
4. Add the migration-idempotency job to `.github/workflows/ci.yml`
   (`DATABASE-MIGRATION.md` §2, §5).
5. Rehearse the staging deployment and record `DV-01` and `DV-02` with their command output.
6. Write report §2.

**Files:** `scripts/promote.ts`; `.github/workflows/deploy.yml`; `.github/workflows/ci.yml`;
`tests/unit/deploy/promotion-order.test.ts`; `tests/e2e/deploy/staging-smoke.spec.ts`;
`tests/e2e/deploy/prod-smoke.spec.ts`.

**Acceptance:** `U-1303` returns the six-step plan for `dev`, `staging` and `prod` and refuses
`prod` on a failed parity check or an open `MUST` criterion; `E-1301` proves `DV-04` and `DV-05`
on staging; `E-1302` proves `DV-06` on production.

**Documentation touched:** `docs/12-deployment/DEPLOYMENT.md` §3, §5 (`DV-01`, `DV-02`, `DV-04`,
`DV-05`, `DV-06` results, at `T13-004`); report §2.

**Risks:** `R-1301`, `R-1305`.

### T13-003 — Migration + seed pipeline on fresh branch

**Implementation steps:**

1. Wire the migration and seed commands: `drizzle-kit migrate` for the application of the
   generated migrations under `platform/db/migrations/`, and `npm run db:seed:reference`,
   `npm run db:seed:demo`, `npm run db:seed:demo -- --reset-demo` and
   `npm run db:seed:demo -- --dry-run` for the two tiers of `SEED-DATA-STRATEGY.md` §2 and §7.
2. Keep the demo guards: the demo script refuses to run when `NODE_ENV = production` and,
   independently, when the connection string host is not a development or staging Neon branch;
   the reference script requires an explicit `--confirm` in production and prints the affected
   rows.
3. Create a fresh scratch branch `br-m13-md` and prove `DV-03`'s first half: migrate, then
   `drizzle-kit generate` produces no diff and zero migrations stay pending (`I-1301`).
4. Prove `DV-03`'s second half on the same branch: `db:seed:reference` then `db:seed:demo` twice,
   compare the row-count and identifier-set checksum of the two runs, assert the reference counts
   of `SEED-DATA-STRATEGY.md` §8 (one active academic year, one subject, eight simulations, five
   badges, three active prompts), and assert the answer-key invariant (`I-1302`).
5. Report the catalog count of the eight simulation rows as `BLOCKED` while the catalog seed is
   `T14-002`'s: the fixture path seeds platform-authored reference rows only, and the catalog
   check names M14 as its owner rather than reporting a pass (`R-1307`).
6. Keep the `cp_mappings` rows `provisional` while `BLK-001` is open; no assertion in this task
   names an official CP code (`R-1306`).
7. Drop the scratch branch after the run and write report §3.

**Files:** the migration and seed script wiring in `package.json`; `drizzle.config.ts`;
`tests/integration/deploy/migrate-fresh.test.ts`;
`tests/integration/deploy/seed-idempotent.test.ts`.

**Acceptance:** `I-1301` leaves zero pending migrations and no generated diff; `I-1302` yields
identical checksums across two seed runs, the §8 reference counts, the answer-key invariant and
the production guard refusal.

**Documentation touched:** `docs/12-deployment/DATABASE-MIGRATION.md` §2, §5 (`DV-03` result and
the idempotency run, at `T13-004`); `docs/03-data/SEED-DATA-STRATEGY.md` §8 (the run row);
report §3.

**Risks:** `R-1302`, `R-1306`, `R-1307`.

### T13-004 — Ops docs: DEPLOYMENT, ENV, MIGRATION, BACKUP, MONITOR, RUNBOOK, INCIDENT

**Implementation steps:**

1. Update `docs/12-deployment/DEPLOYMENT.md` §2 and §5 with the real Vercel project, the three
   branch names, the environment URLs and the `DV-01`..`DV-07` results.
2. Update `docs/12-deployment/ENVIRONMENT-VARIABLES.md` §1 with the environment column values
   actually injected, and record any rotation in the ops log of `MONITORING.md` §5.
3. Update `docs/12-deployment/DATABASE-MIGRATION.md` §2 and §5 with the executed migration
   lifecycle rows and the idempotency run.
4. Update `docs/12-deployment/BACKUP-RESTORE.md` §2-§5 with the weekly export artifact, its
   storage location, the restore drill record and the measured `RPO`/`RTO` values.
5. Update `docs/12-deployment/MONITORING.md` §3 and §5 with the alert routing actually
   configured and the opened ops log.
6. Update `docs/12-deployment/RUNBOOK.md` §1-§6 so every alert id of `MONITORING.md` §3 has
   exactly one entry and every severity class of `INCIDENT-RESPONSE.md` §1 has at least one
   recovery entry; `U-1304` fails on a gap in either direction.
7. Update `docs/12-deployment/INCIDENT-RESPONSE.md` §4 with the review of any incident the drills
   produced, or the recorded decision that none occurred.
8. Write report §4 and refresh each document's `Last Updated:` field.

**Files:** the seven `docs/12-deployment/` documents (modify);
`tests/unit/ops/runbook-coverage.test.ts` (create).

**Acceptance:** `U-1304` proves one `RUNBOOK.md` §5 entry per alert id of `MONITORING.md` §3 and
at least one recovery entry per severity class of `INCIDENT-RESPONSE.md` §1; no document keeps a
placeholder where a measured value belongs; a duration is recorded with its date and its machine,
never rounded or averaged (`R-1303`).

**Documentation touched:** all seven `docs/12-deployment/` documents, as listed in the steps
above; report §4.

**Risks:** `R-1303`, `R-1306`.

### T13-005 — Backup/restore drill

**Implementation steps:**

1. Implement `scripts/restore-drill.ts`: back up the fixture database, apply a deliberately
   broken migration on a scratch branch, restore the artifact, and assert the fixture data is
   intact and the application serves (`BACKUP-RESTORE.md` §4).
2. Restore into a new Neon branch only, never over an existing branch, and verify the restored
   branch with row counts, the latest assessment attempt and one sign-in
   (`BACKUP-RESTORE.md` §3).
3. Time the drill from the first action to the verified restored branch and fail the drill when
   the elapsed time exceeds `RTO` ≤ 1 hour; record a miss as a miss, with the date and the
   machine, never rounded to the target.
4. Rehearse the rollback of `DEPLOYMENT.md` §6: redeploy the previous build on a scratch branch,
   read the previous `commit` from `/api/v1/health`, and record the procedure and the timing as
   `DV-07` (`E-1303`).
5. Confirm that no drill touched the `prod` branch: the demo seed refuses `NODE_ENV = production`
   and every drill names its scratch branch in the log.
6. Record the drill log entry — artifact, branch, date, machine, operator, elapsed time, outcome
   — and write report §5.

**Files:** `scripts/restore-drill.ts` (create);
`tests/integration/deploy/restore-drill.test.ts` (create);
`tests/e2e/deploy/rollback-drill.spec.ts` (create).

**Acceptance:** `I-1304` reproduces the row counts per table from the weekly export artifact and
records the elapsed time against `RTO` ≤ 1 hour; `E-1303` reports the previous `commit` and
records the `DV-07` log with procedure and timing; the drill log carries every field of step 6.

**Documentation touched:** `docs/12-deployment/BACKUP-RESTORE.md` §4, §5 (the drill record and the
measured `RTO`); `docs/12-deployment/RUNBOOK.md` §2, §3 (any correction the drill proves
necessary); `docs/12-deployment/` `MONITORING.md` §5 (the ops log entry); report §5.

**Risks:** `R-1302`, `R-1303`.

## 3. Task Summary

| Task | Chapter | Requirement | Tests | Criterion |
| :--- | :--- | :--- | :--- | :--- |
| T13-001 | C13-01 | 8_Quality & Deployment Planning | U-1301, U-1302, I-1303 | AC-01 |
| T13-002 | C13-01 | 8_Quality & Deployment Planning | U-1303, E-1301, E-1302 | AC-02 |
| T13-003 | C13-02 | SEED-DATA-STRATEGY §5 | I-1301, I-1302 | AC-03 |
| T13-004 | C13-03 | docs/12-deployment/ | U-1304 | AC-04 |
| T13-005 | C13-03 | BACKUP-RESTORE §4 | I-1304, E-1303 | AC-05 |

4 unit, 4 integration, 3 e2e, 0 replaced — 11 new test rows, plus two recorded command legs
(`npm ci`, `npm run build`, `DV-01`/`DV-02`) and the M03 engine suite re-run (13 files, 81 tests
green on 2026-12-12).

## 4. Task Status

| Task | Status |
| :--- | :--- |
| `T13-001` | OPEN |
| `T13-002` | OPEN |
| `T13-003` | OPEN |
| `T13-004` | OPEN |
| `T13-005` | OPEN |

Nothing of M13 is implemented: `TASKS.md` §M13 carries `OPEN` for all five rows, and this
plan-set does not change it. A task becomes `IN PROGRESS` only while this milestone's plan is
executing it and `DONE` only when its acceptance criteria hold; the statuses move in
`PROGRESS.md` §1 as the build proceeds, and M13 planning never edits that file.

---

Status: APPROVED (pending human decision on this proposal)
Owner: Research Student
Last Updated: 2026-12-12
