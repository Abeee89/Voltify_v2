# M00 — Task Breakdown

Milestone: M00 — Project Foundation
Purpose: the executable task list for M00, derived from `TASKS.md` §M00 (T00-001..T00-003)
and the chapters of `CHAPTER-MAP.md`. Each task is one bounded unit of work with its own
exit evidence.
Related: `IMPLEMENTATION-PLAN.md`, `CHAPTER-MAP.md`, `TEST-PLAN.md`, `DEPENDENCY-MAP.md`.

## 1. Task Register

| ID | Chapter | Task | Steps (summary) | Exit evidence |
| :--- | :--- | :--- | :--- | :--- |
| T00-001 | C00-01 | Repository scaffold | 1. Init Next.js App Router with TS strict + Tailwind; 2. copy shadcn/ui primitives; 3. wire Drizzle, Vitest, Playwright configs; 4. create `platform/` skeleton (config/env, errors, obs) and empty `tests/` layout; 5. pin Node LTS in `.nvmrc` + `package.json` engines | `npm run build` green; `npm run typecheck` green; configs parse |
| T00-002 | C00-02 | Governance skeleton | 1. Verify the 6 `docs/00-governance/` docs exist with the footer triple; 2. verify prompt files `0_…`..`17_…` are byte-identical to HEAD; 3. confirm `.env*` ignored and `.env.example` present; 4. update `PROJECT-STATUS.md` M00 record | audit report in `docs/13-reports/`; zero findings |
| T00-003 | C00-03 | CI pipeline shell | 1. Add `.github/workflows/ci.yml` with `npm ci`; 2. wire scripts `typecheck`, `lint`, `test:unit`, `build`; 3. run the pipeline locally once | green CI run logged in `docs/13-reports/` |

## 2. Acceptance per Task

| Task | Passes when |
| :--- | :--- |
| T00-001 | `npm run build` and `npm run typecheck` succeed from a clean checkout |
| T00-002 | the audit report lists 6 docs with footer triple and 19 prompts unchanged; `git status` shows no env file |
| T00-003 | the four CI jobs pass on a push (or the equivalent local run of the same commands) |

## 3. Task Status

All three tasks start `OPEN` and close only with the milestone's Definition of Done
(`IMPLEMENTATION-PLAN.md` §8). Per `TASKS.md` §1, `DONE` requires the milestone's DoD, so an
individual task is recorded `DONE` only at closure.

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-06