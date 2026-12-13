# Deployment

Stage: 8 — Quality and Deployment Planning
Scope: the deployment architecture and promotion procedure of version 1 across the three
environments of `SDD.md` §14 — local development, preview/staging, production — with the
verification each promotion must pass. No deployment happens in this stage
(`8_Quality & Deployment Planning.md` prompt rule); this document is the plan the milestone
M13 executes.
Related: `ENVIRONMENT-VARIABLES.md`, `DATABASE-MIGRATION.md`, `BACKUP-RESTORE.md`,
`MONITORING.md`, `RUNBOOK.md`, `INCIDENT-RESPONSE.md`, `SDD.md` §14, `PERFORMANCE-PLAN.md`.

## 1. Architecture

| Concern | Decision |
| :--- | :--- |
| Runtime | One Vercel project; Next.js App Router with Server Components |
| Node runtime | Node 24 LTS pinned by `.nvmrc` (`24`) and `package.json` `engines` (`>=24.0.0 <25`); the Vercel project must select the same major, and `tests/unit/platform/node-pin.test.ts` (U-001) asserts the pin agrees |
| Database | Neon PostgreSQL with three branches: `dev`, `staging`, `prod` |
| Migrations | Applied by `drizzle-kit` before each deployment; forward-only |
| Secrets | Environment variables injected per environment, never committed |
| Rollback | Vercel redeploy of the previous build plus a forward-only corrective migration |
| Destructive change | Requires an ADR before any irreversible migration |

## 2. Environments

| Environment | URL pattern | Neon branch | Data | Purpose |
| :--- | :--- | :--- | :--- | :--- |
| Local development | `http://localhost:3000` | developer-local Neon branch (or a local branch of the dev branch) | seed fixtures only | Authoring and unit/integration work |
| Preview/staging | `https://staging.<project>.vercel.app` | `staging` | fixture class + copied anonymised rows for the audit | e2e, performance, audit, acceptance rehearsal |
| Production | `https://<domain>.vercel.app` (school domain) | `prod` | real school data | the release target |

Promotion is always forward: `dev → staging → prod`. A hotfix follows the same path with the
full test gate, never a direct prod deploy.

## 3. Promotion Procedure

| Step | Action | Gate |
| :--- | :--- | :--- |
| 1 | Merge to `dev`; CI runs unit + integration + migration idempotency | Merge CI green |
| 2 | Nightly + deploy gate on `dev`: e2e journeys | e2e green |
| 3 | Tag a release candidate; deploy to staging | Deploy gate: e2e + P-01 + P-04 |
| 4 | Run the staging verification of `DEPLOYMENT.md` §5 | All DV-* rows green |
| 5 | Human release decision (`ACCEPTANCE-CRITERIA.md` runbook) | Runbook signed |
| 6 | Promote to prod; apply migrations; smoke the student path | Smoke green; monitor §4 |

## 4. Migration Order

Migrations run **before** the application build is promoted, so no request ever hits new code
against an old schema. The `DATABASE-MIGRATION.md` §4 sequence is the only allowed order:
apply → verify → deploy code. A failed migration aborts the promotion; the database is left in
the pre-migration state by the backup of `BACKUP-RESTORE.md`.

## 5. Deployment Verification (DV-*)

| ID | Check | Expected |
| :--- | :--- | :--- |
| DV-01 | `npm ci` from the lockfile in a clean checkout | Succeeds; no lockfile drift |
| DV-02 | `npm run build` on the release candidate | Succeeds; strict TS clean |
| DV-03 | Migrations apply to a fresh Neon branch | Schema equals committed migrations; seed idempotent |
| DV-04 | Staging serves HTTPS; `__Host-sid` cookie has `Secure` | Header inspection per `SEC-SC-03/04` |
| DV-05 | `GET /api/v1/health` returns `{ ok, data: { status, version, commit } }` | No config or row count exposed (`SEC-SC-05`) |
| DV-06 | Student path smoke on prod after promotion | Dashboard loads; a module and a simulation render |
| DV-07 | Rollback drill: redeploy the previous build on a scratch branch | The drill log records the procedure and timing |

## 6. Rollback and Forward-Only Rule

A schema change is never rolled back by a destructive statement; the corrective migration is
forward-only (`SDD.md` §14, `DATABASE-MIGRATION.md` §3). Application rollback is the previous
Vercel build. The drill of DV-07 is rehearsed at M13 and re-run before any prod release.

## 7. Do-Not-Deploy List

- No deploy while a `MUST` requirement's acceptance criterion fails (SM-07).
- No deploy with a pending destructive migration that lacks an ADR.
- No deploy from a dirty working tree or with environment drift between the environments
  (`ENVIRONMENT-VARIABLES.md` parity rule).

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-14