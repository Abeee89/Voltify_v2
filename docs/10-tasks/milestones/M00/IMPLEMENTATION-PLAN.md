# M00 — Project Foundation Implementation Plan

Milestone: M00 — Project Foundation (G1 at exit)
Stage: 9 — Implementation Planning (prompt `9_plan_implementation.md`)
Scope: a running Next.js repository with the governance skeleton, CI and the documentation
tree that every later milestone fills. This plan raises gate G10; the human decision is the
`Status:` of the `docs/10-tasks/milestones/M00/` plan set.
Related: `MILESTONE-ROADMAP.md` §3, `TASKS.md` (T00-001..T00-003),
`docs/02-architecture/PROJECT-STRUCTURE.md`, `docs/02-architecture/TECH-STACK.md`,
`docs/00-governance/GOVERNANCE.md` §5, `docs/00-governance/DOCUMENTATION-STANDARDS.md`,
`0_Initialize Project.md`.

## 1. Objective

A repository that typechecks, lints, builds and runs CI for every later milestone. The
foundation is the physical contract of `PROJECT-STRUCTURE.md` §1: `app/`, `components/`,
`modules/`, `platform/`, `content/`, `tests/`, `docs/` — created as empty, boundary-bearing
directories (no application feature code).

## 2. Scope In and Out

| In | Out (later milestones) |
| :--- | :--- |
| Next.js + TS + Tailwind + shadcn/ui scaffold | any `modules/*` service logic (M01+) |
| `platform/` skeleton: `config/env.ts`, `errors/app-error.ts`, `obs/logger.ts` | `platform/db` schema, `platform/auth` (M01) |
| Drizzle + Vitest + Playwright tooling wired and configured | any migration or seed (M01) |
| Empty `tests/unit/`, `tests/integration/`, `tests/e2e/` layout | any test content beyond the foundation suite |
| CI pipeline (typecheck, lint, unit, build) | deployment, previews (M13) |
| `docs/00-governance/` 6-doc skeleton check and `PROJECT-STATUS.md` update | any new governance document |

## 3. Chapters

| Chapter | Name | Boundary |
| :--- | :--- | :--- |
| C00-01 | Repository scaffold | Next.js, TS strict, Tailwind, shadcn/ui, Drizzle config, Vitest, Playwright, ESLint — no module code |
| C00-02 | Governance skeleton | `docs/00-governance/` six docs verified present with footer triple; prompts read-only; `.gitignore` covers env files |
| C00-03 | CI pipeline | typecheck, lint, unit, build on push; lockfile-install (`npm ci`) |

## 4. Tasks

| ID | Chapter | Task | Requirement |
| :--- | :--- | :--- | :--- |
| T00-001 | C00-01 | Repository scaffold (Next.js, TS, Tailwind, shadcn/ui) | — |
| T00-002 | C00-02 | Governance skeleton `docs/00-governance/` (6 docs) | — |
| T00-003 | C00-03 | CI pipeline shell (typecheck, lint, unit, build) | — |

## 5. Implementation Order

1. C00-01 (scaffold) — creates the tree, configs and scripts the later chapters run against.
2. C00-02 (governance) — verifies the 6 governance docs and the read-only prompt files.
3. C00-03 (CI) — wires the scripts into a pipeline; depends on C00-01.

## 6. Files Expected

| File | Chapter | Purpose |
| :--- | :--- | :--- |
| `package.json`, `tsconfig.json`, `next.config.ts`, `tailwind.config.ts`, `postcss.config.mjs`, `eslint.config.mjs`, `.nvmrc` | C00-01 | build and lint entry points; Node LTS pin |
| `app/layout.tsx`, `app/page.tsx` | C00-01 | minimal root shell (Indonesian copy) |
| `components/ui/` (shadcn/ui primitives) | C00-01 | owned component baseline |
| `drizzle.config.ts`, `vitest.config.ts`, `playwright.config.ts` | C00-01 | tooling wiring |
| `platform/config/env.ts`, `platform/errors/app-error.ts`, `platform/obs/logger.ts` | C00-01 | server-only configuration and error/obs skeleton |
| `tests/unit/.gitkeep`, `tests/integration/.gitkeep`, `tests/e2e/.gitkeep` | C00-01 | test layout per `PROJECT-STRUCTURE.md` §5 |
| `.github/workflows/ci.yml` | C00-03 | push pipeline |
| `.env.example` | C00-02 | documented env keys, no secrets |
| `docs/00-governance/*` (6 existing), `PROJECT-STATUS.md` | C00-02 | verified, not rewritten |

## 7. Required Tests

| ID | Test | Where | Acceptance |
| :--- | :--- | :--- | :--- |
| U-001 | Node LTS pin and engine range present | `package.json` + `.nvmrc` check | one active LTS major recorded in `DEPLOYMENT.md` context |
| U-002 | Config env schema rejects a missing required variable | `platform/config/env.ts` | `parse()` throws with the key named |
| U-003 | `AppError` shape carries `code` and maps to HTTP | `platform/errors` | one known code maps to the documented status |
| B-001 | `npm run build` (CI) | CI | production build succeeds |
| L-001 | `npm run lint` (CI) | CI | zero errors |
| T-001 | `npm run typecheck` (CI) | CI | strict TS clean |

## 8. Definition of Done

- `npm run build` passes in CI and locally.
- `docs/00-governance/` has exactly 6 documents, each with the footer triple
  (`DOCUMENTATION-STANDARDS.md` §6); prompt files are unmodified (`GOVERNANCE.md` §7).
- CI runs typecheck + lint + unit + build on push; `npm ci` installs from the committed
  lockfile (`SECURITY-CHECKLIST.md` SEC-SC-02).
- `PROJECT-STATUS.md` records M00 as the implemented foundation and G1 status.

## 9. Documentation Updates

- `PROJECT-STATUS.md` (stage 5 Implementation row; M00 done).
- `docs/10-tasks/PROGRESS.md` (M00 row → DONE after G11-style evidence).
- `docs/13-reports/` M00 test report (created at closure, prompt 14).
- `ENVIRONMENT-VARIABLES.md` (local `DATABASE_URL` placeholder — no secrets).

## 10. Gate

G10 is raised by this plan set; G11 closes the milestone after implementation (prompt 14).
No deployment of any kind occurs in M00.

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-06