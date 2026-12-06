# M00 — Acceptance Criteria

Milestone: M00 — Project Foundation
Purpose: the measurable criteria the human reviews to close M00 (G11) and the exit gate G1.
Criteria follow `MILESTONE-ROADMAP.md` §3 and `docs/11-quality/ACCEPTANCE-CRITERIA.md` §1
(verified by a named method; a failing criterion blocks closure).
Related: `IMPLEMENTATION-PLAN.md` §8, `CHAPTER-MAP.md`, `TASK-BREAKDOWN.md`,
`docs/01-discovery/PRD.md` §4 (NFR baseline).

## 1. Criteria

| ID | Criterion | Method | Passes when |
| :--- | :--- | :--- | :--- |
| AC-01 | Repository builds from a clean checkout | `npm ci && npm run build` in CI and locally | production build succeeds; lockfile unchanged by `npm ci` (SEC-SC-02) |
| AC-02 | Strict TypeScript is clean | `npm run typecheck` | zero errors, strict mode on |
| AC-03 | Governance skeleton complete | file audit | exactly 6 docs in `docs/00-governance/`, each with the footer triple |
| AC-04 | Prompts are read-only inputs | `git diff` against HEAD | `0_Initialize Project.md`..`17_…` byte-identical (`GOVERNANCE.md` §7) |
| AC-05 | Env-file hygiene | `git check-ignore -v .env` + `git status --short -uall` | `.env*` ignored; `.env.example` committed with placeholder values only (SEC-SECR-03) |
| AC-06 | CI pipeline green | CI run on push | typecheck, lint, unit, build jobs all PASS |
| AC-07 | Test layout matches the contract | directory audit | `tests/unit|integration|e2e` present per `PROJECT-STRUCTURE.md` §5 |
| AC-08 | M00 record in status docs | `PROJECT-STATUS.md`, `PROGRESS.md` read | M00 marked implemented; G1 outcome recorded |

## 2. Definition of Done (from MILESTONE-ROADMAP.md §3)

- `npm run build` passes.
- `docs/00-governance/` 6 docs with footer triple.
- CI runs unit + lint + typecheck on push.
- G1 signed by the human owner.

## 3. Blockers

A criterion that cannot be measured because a blocker is open is reported `BLOCKED` with the
blocker id, never as passed (`SUCCESS-METRICS.md` §3). M00 has no open blockers; if one
appears it is added to `RISKS-AND-BLOCKERS.md` §2 before closure.

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-06