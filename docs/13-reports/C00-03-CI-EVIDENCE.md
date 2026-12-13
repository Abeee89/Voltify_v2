# C00-03 — CI Pipeline Evidence

Stage: 5 — Implementation (chapter record, not a milestone closure report)
Scope: the push pipeline of chapter C00-03 (`TASK-BREAKDOWN.md` T00-003), the four jobs it
runs, the local execution of every command the workflow performs, and what a remote run still
has to confirm. It does not close M00; the milestone closure belongs to prompt 14.
Related: `.github/workflows/ci.yml`, `docs/11-quality/TEST-PLAN.md` §1,
`docs/10-tasks/milestones/M00/ACCEPTANCE-CRITERIA.md` AC-01 / AC-06, `TEST-PLAN.md` (M00),
`docs/10-tasks/IMPLEMENTATION-LOG.md` entry L-003, `PROJECT-STATUS.md` §6.

## 1. Pipeline

| Job | Steps | Why this job exists |
| :--- | :--- | :--- |
| `typecheck` | `npm ci`, `npm run typecheck` | T-002 of the M00 test plan: strict TS over the tree, tests included |
| `lint` | `npm ci`, `npm run lint` | L-001: eslint over `app/ components/ modules/ platform/ tests/`, zero warnings |
| `unit` | `npm ci`, `npm run test:unit`, `npm run test:integration` | U-001..U-004 and I-001..I-002; both suites are pure-node, so they share one job instead of paying a second install |
| `build` | `npm ci`, `npm run build` | T-001: `AC-01`, the production build from a lockfile install |

Workflow-level choices:

- Triggers `push` and `pull_request` — `TEST-PLAN.md` §1 asks for every push to any branch.
- `permissions: contents: read` — the pipeline reads the repository and nothing else.
- `concurrency` keyed by workflow and ref with `cancel-in-progress`, so a force-push does not
  leave two runs racing over the same commit.
- `node-version-file: .nvmrc`, so the runner Node is the pinned major of U-001 and cannot
  drift from `package.json` `engines` (`>=24.0.0 <25`).
- `NEXT_TELEMETRY_DISABLED=1`; no secret is injected anywhere, because the environment schema
  is validated lazily (`ENVIRONMENT-VARIABLES.md` §2.1) and `next build` needs no credential.
- `npm ci` in every job (SEC-SC-02): a `package.json` that drifts from the lockfile fails before
  a test runs. Caching is `actions/setup-node`'s npm cache only — the chapter boundary excludes
  anything beyond the workflow defaults.

## 2. Local Execution of Every Command

Executed in the order the jobs run them, on the pinned Node 24, from the repository root.

| Step | Command | Observed result | Status |
| :--- | :--- | :--- | :--- |
| install | `npm ci` | exit 0, `added 451 packages in 60s`; `sha256(package-lock.json)` `245d2167…6746` before **and** after (`AC-01`, SEC-SC-02) | PASS |
| typecheck | `npm run typecheck` | exit 0, no diagnostics | PASS |
| lint | `npm run lint` | exit 0, 0 problems | PASS |
| unit | `npm run test:unit` | 18 files, 97 tests passed | PASS |
| integration | `npm run test:integration` | 2 files, 4 tests passed | PASS |
| build | `npm run build` | exit 0, `✓ Compiled successfully in 2.2s`, `Finished TypeScript`, `/` and `/_not-found` prerendered static | PASS |
| workflow syntax | `npx js-yaml@4 .github/workflows/ci.yml` | exit 0; parsed jobs `typecheck, lint, unit, build`, triggers `push, pull_request` | PASS |
| dependency tree | `npm ls --depth=0` | every root dependency at its exact pin; one `tslib@2.9.1 extraneous` note (F-203) | PASS with note |

## 3. Acceptance Mapping

| Criterion | State |
| :--- | :--- |
| `AC-01` — build from a clean checkout, lockfile unchanged by `npm ci` | PASS — `npm ci` exit 0 with an identical lockfile hash, then a green production build |
| `AC-06` — typecheck, lint, unit, build jobs all PASS | PARTIAL — all four pass on the local equivalent of the workflow; the first remote run needs a push, which this session cannot perform (no remote) |
| `T00-003` — workflow wired to the four scripts, pipeline run once locally | PASS — `docs/13-reports/` carries this log |

## 4. Findings

| ID | Finding | Action |
| :--- | :--- | :--- |
| F-201 | `eslint@9.39.5` is deprecated upstream (`npm view eslint@9.39.5 deprecated` → "This version is no longer supported") | no change in this chapter: a major upgrade needs a compatible `eslint-config-next` pair and a re-lint of the tree. Owner: the next maintenance window or the M11 quality run |
| F-202 | `npm ci` warns that `@esbuild-kit/esm-loader` and `@esbuild-kit/core-utils` are deprecated; both arrive transitively through `drizzle-kit@0.31.11` | none — upstream packaging; revisit when M01 adopts `drizzle-orm` |
| F-203 | `npm ls --depth=0` reports `tslib@2.9.1 extraneous`: the lockfile marks it `optional: true` and it is reached only through `@emnapi/runtime` / `@tailwindcss/oxide-wasm32-wasi` edges that do not install on win32-x64 | none — a Linux runner resolves it as an ordinary edge; the lockfile hash is unchanged |
| F-204 | `AC-06` stays PARTIAL until the first push; a green local run is the strongest evidence a session without a remote can produce | owner: whoever pushes the branch |
| F-205 | `docs/11-quality/TEST-PLAN.md` §1 lists *component* and *schema* suites in Push CI; both have no runner yet (no jsdom component suite, no migration check before M01) | out of scope here — the M00 row of the same plan lists exactly the four jobs that exist |

## 5. Remaining

| Item | Owner |
| :--- | :--- |
| First remote run of the four jobs (turns `AC-06` from PARTIAL to PASS) | first push |
| Component suite (`jsdom`) and migration/schema check in the pipeline | M02 / M01 |
| M00 closure report and G11 | prompt 14 |

---

Status: DRAFT
Owner: Research Student
Last Updated: 2026-12-14