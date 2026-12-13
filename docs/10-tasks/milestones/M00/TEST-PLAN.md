# M00 — Test Plan

Milestone: M00 — Project Foundation
Purpose: the test run for M00. It follows `docs/11-quality/TEST-PLAN.md` §1 (push CI) and
§5 (test IDs); the foundation has no module code, so the suite is the CI shell itself plus
the foundation unit tests of `IMPLEMENTATION-PLAN.md` §7.
Related: `IMPLEMENTATION-PLAN.md` §7, `docs/11-quality/TEST-PLAN.md`,
`docs/11-quality/TEST-STRATEGY.md`, `docs/02-architecture/PROJECT-STRUCTURE.md` §5.

## 1. Suite

| ID | Level | What | Tool | Runs |
| :--- | :--- | :--- | :--- | :--- |
| T-001 | build | production build from clean checkout | `next build` | CI push |
| L-001 | lint | eslint over `app/ components/ modules/ platform/ tests/` | `npm run lint` | CI push |
| T-002 | type | strict TS over the tree | `tsc --noEmit` | CI push |
| U-001 | unit | Node LTS pin + engines range present | Vitest (node) | CI push |
| U-002 | unit | `env.ts` rejects a missing required variable and names it | Vitest (node) | CI push |
| U-003 | unit | `AppError` maps a known code to the documented HTTP status | Vitest (node) | CI push |
| I-001 | integration | import-boundary rule smoke: `platform/**` does not import `modules/**` | Vitest | CI push |
| U-004 | unit | `.env.example` and `envSchema` describe the same keys; the two secrets are empty and fail fast | Vitest (node) | CI push |
| I-002 | integration | governance documents and reports carry the footer triple; `.env` spellings ignored, template committable | Vitest | CI push |

## 2. Fixtures and Isolation

- U-002 constructs the env schema with a cleared `process.env`; the test restores the prior
  value in `afterAll` so the suite is order-independent.
- No database, no network, no provider. U-001..U-004 and I-001..I-002 are pure-node; I-002
  also asks `git`, and its environment-file half is skipped outside a work tree.

## 3. Reporting

The CI log for each job is captured into the M00 milestone test report in `docs/13-reports/`
at closure (prompt 14), with the PASS/FAIL vocabulary of `TEST-STRATEGY.md` §6. A job that
fails blocks T00-001..T00-003 until green.

## 4. Non-Runs

No e2e, no performance, no accessibility, no security-suite runs in M00: the surfaces they
exercise do not exist yet. They are recorded `NOT RUN (no surface)` in the closure report,
never silently omitted.

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-14