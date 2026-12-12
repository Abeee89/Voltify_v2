# M13 — Deployment Readiness Test Plan

Milestone: M13 — Deployment Readiness (G11 at exit)
Stage: 9 — Implementation Planning (prompt `9_plan_implementation.md`)
Scope: the verification of all three M13 chapters — the eleven-id catalogue, the fixture and
isolation contract, the result vocabulary, and the non-run and deferred rows — culminating in the
`G11 (M13)` closure evidence.
Related: `TEST-STRATEGY.md` §1, §2, §4, §6, §7; `PROJECT-STRUCTURE.md` §1, §5; `GOVERNANCE.md`
§10; `IMPLEMENTATION-PLAN.md` (this set, lead doc); `TASK-BREAKDOWN.md` §3;
`docs/11-quality/ACCEPTANCE-CRITERIA.md` §2, §4; `SUCCESS-METRICS.md` §2; `DEPLOYMENT.md`;
`ENVIRONMENT-VARIABLES.md`; `DATABASE-MIGRATION.md`; `BACKUP-RESTORE.md`; `MONITORING.md`;
`RUNBOOK.md`; `INCIDENT-RESPONSE.md`; `SEED-DATA-STRATEGY.md` §5, §7, §8;
`docs/10-tasks/BLOCKERS.md`.

## 1. Scope and Levels

| Level | Tool | Location | Status |
| :--- | :--- | :--- | :--- |
| Unit | Vitest (node) | `tests/unit/config/`, `tests/unit/deploy/`, `tests/unit/ops/` | `NOT RUN` — no `package.json` and no toolchain exists at plan time |
| Integration | Vitest against a scratch Neon branch | `tests/integration/deploy/` | `BLOCKED` — no Neon project and no branch exists at plan time (environment row) |
| E2E | Playwright against the staging and production base URLs | `tests/e2e/deploy/` | `BLOCKED` — no Vercel account and no deployment URL exists at plan time (environment row) |
| Command legs | `npm ci`, `npm run build` on the release candidate | the repository root in CI | `NOT RUN` — no lockfile and no scaffold exists at plan time |
| Drill evidence | `I-1304`, `E-1303` plus the drill log | a scratch Neon branch pair and the previous Vercel build | `BLOCKED` — the unnumbered `Environment readiness` row of `docs/10-tasks/BLOCKERS.md` |

The only executable suite at plan time is the accepted M03 engine suite
(`tests/unit/engine/`, 13 files, 81 tests green on 2026-12-12); it is re-run as evidence and
catalogued nowhere as a new test id.

## 2. Fixtures and Isolation

- One scratch branch per integration run, named with the `br-m13-` prefix and the run id, and
  dropped after the run; no integration test writes to a branch it did not create.
- The three manifests under `tests/fixtures/env/` carry dummy values only, so the parity rule of
  `ENVIRONMENT-VARIABLES.md` §3 is exercised without a real credential.
- The restore drill reads the weekly export artifact of `BACKUP-RESTORE.md` §2 and never a live
  branch, so a drill cannot damage the data it is rehearsing against.
- No production data and no production credential enters any test of this milestone; the e2e
  specs hold no session secret and read the deployment only through its public URLs.
- The demo seed guard refuses `NODE_ENV = production` (`SEED-DATA-STRATEGY` §7), which is the
  isolation floor of the seed idempotency run.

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

A failing `MUST` requirement blocks the milestone (`TEST-STRATEGY.md` §6); a leg that cannot run
is never reported `PASS`.

## 4. Deferred and Non-Runs

| Row | Reason | Owner / Milestone |
| :--- | :--- | :--- |
| Unit rows `U-1301`..`U-1304` | no `package.json` and no toolchain exists at plan time | M00 scaffold |
| Integration rows `I-1301`..`I-1304` | no Neon project and no branch to run against | the unnumbered `Environment readiness` row |
| E2E rows `E-1301`..`E-1303` | no Vercel account and no deployment base URL | the unnumbered `Environment readiness` row |
| the catalog count inside `I-1302` | the eight simulation rows are the content milestone's seed, so the count reports `BLOCKED` rather than a pass | `T14-002` |
| `DV-06` on production | the production promotion and its student-path smoke follow the human release decision | M15 |

## 5. Required Test Catalogue

Unit (`tests/unit/`, Vitest node):

| ID | Asserts | Requirement |
| :--- | :--- | :--- |
| `U-1301` | `platform/config/env.ts` parses a complete environment object, rejects a missing or malformed value for every one of the ten register rows, and its validated key set equals the register of `ENVIRONMENT-VARIABLES.md` §1 | `ENVIRONMENT-VARIABLES` §1, §2 |
| `U-1302` | `.env.example` carries exactly the register's non-secret keys with placeholder values, no secret value is committed, and `.gitignore` keeps `.env` and `.env.*` untracked while allowing `!.env.example` | `ENVIRONMENT-VARIABLES` §2; `SM-11` |
| `U-1303` | `scripts/promote.ts` `promotionPlan(env)` returns exactly `backup → migrate → verify-schema → deploy → smoke → log` for `dev`, `staging` and `prod`, and refuses `prod` on a failed parity check or an open `MUST` criterion | `DEPLOYMENT` §3, §4, §7 |
| `U-1304` | every alert id of `MONITORING.md` §3 has exactly one entry in `RUNBOOK.md` §5, and every severity class of `INCIDENT-RESPONSE.md` §1 has at least one recovery entry in `RUNBOOK.md` §2-§5 | `MONITORING` §3; `RUNBOOK` §5; `INCIDENT-RESPONSE` §1 |

Integration (`tests/integration/deploy/`, Vitest against a scratch Neon branch):

| ID | Asserts | Requirement |
| :--- | :--- | :--- |
| `I-1301` | on a fresh branch `drizzle-kit migrate` applies and leaves zero pending migrations, and `drizzle-kit generate` produces no diff (the schema equals the committed migrations) — `DV-03` first half | `DEPLOYMENT` §5; `DATABASE-MIGRATION` §2, §5 |
| `I-1302` | `npm run db:seed:reference` then `db:seed:demo` twice on the same branch: the §8 reference counts hold (one active academic year, one subject, eight simulations, five badges, three active prompts), the row-count and identifier-set checksum is identical across runs, the answer-key invariant holds, and the demo guard refuses when `NODE_ENV = production` — `DV-03` second half | `SEED-DATA-STRATEGY` §5, §7, §8 |
| `I-1303` | the three manifests `tests/fixtures/env/{dev,staging,prod}.env` yield identical key sets through `platform/config/env.ts`, values only differing, and no value equals a committed literal — the parity rule | `ENVIRONMENT-VARIABLES` §3 |
| `I-1304` | restoring the weekly `pg_dump` artifact into a scratch branch reproduces row counts per table and records the elapsed time; the drill fails when the elapsed time exceeds `RTO` ≤ 1 hour — the M13 drill of `BACKUP-RESTORE.md` §4 | `BACKUP-RESTORE` §3, §4, §5 |

E2E (`tests/e2e/deploy/`, Playwright against the deployment base URLs):

| ID | Asserts | Requirement |
| :--- | :--- | :--- |
| `E-1301` | on staging `GET /api/v1/health` returns `{ ok, data: { status, version, commit } }` with no configuration or row count exposed, and the response is HTTPS with a `__Host-sid` cookie carrying `Secure` — `DV-04`, `DV-05` | `DEPLOYMENT` §5 |
| `E-1302` | after promotion the student dashboard loads, one module renders and one simulation renders — `DV-06` | `DEPLOYMENT` §5 |
| `E-1303` | the previous build redeployed on a scratch branch reports the previous `commit` from `/api/v1/health`, and the drill log records the procedure and the elapsed time — `DV-07` | `DEPLOYMENT` §5, §6 |

4 unit, 4 integration, 3 e2e, 0 replaced — 11 new test rows, plus two recorded command legs
(`npm ci`, `npm run build`, `DV-01`/`DV-02`) and the M03 engine suite re-run (13 files, 81 tests
green on 2026-12-12).

| Task | Chapter | Requirement | Tests | Criterion |
| :--- | :--- | :--- | :--- | :--- |
| T13-001 | C13-01 | 8_Quality & Deployment Planning | U-1301, U-1302, I-1303 | AC-01 |
| T13-002 | C13-01 | 8_Quality & Deployment Planning | U-1303, E-1301, E-1302 | AC-02 |
| T13-003 | C13-02 | SEED-DATA-STRATEGY §5 | I-1301, I-1302 | AC-03 |
| T13-004 | C13-03 | docs/12-deployment/ | U-1304 | AC-04 |
| T13-005 | C13-03 | BACKUP-RESTORE §4 | I-1304, E-1303 | AC-05 |

---

Status: APPROVED (pending human decision on this proposal)
Owner: Research Student
Last Updated: 2026-12-12
