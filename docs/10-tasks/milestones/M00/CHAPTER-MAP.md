# M00 — Chapter Map

Milestone: M00 — Project Foundation
Purpose: the chapter boundaries of M00, each independently executable, each with a clear
entry and exit. Chapters follow `MILESTONE-ROADMAP.md` §3 and the physical layout of
`PROJECT-STRUCTURE.md` §1.

## 1. Chapter Table

| Chapter | Name | Entry (must already exist) | Exit (done when) | Files touched |
| :--- | :--- | :--- | :--- | :--- |
| C00-01 | Repository scaffold | Node LTS toolchain | `npm run build` succeeds; strict TS clean; engine dirs exist with `.gitkeep` | scaffold files of `IMPLEMENTATION-PLAN.md` §6 |
| C00-02 | Governance skeleton | C00-01 | 6 governance docs present with footer triple; prompts byte-identical; `.env*` ignored | `docs/00-governance/` (verify), `.gitignore`, `.env.example` |
| C00-03 | CI pipeline | C00-01 | `.github/workflows/ci.yml` green on push: typecheck, lint, unit, build | `.github/workflows/ci.yml` |

## 2. Chapter Boundaries

| Chapter | Includes | Excludes |
| :--- | :--- | :--- |
| C00-01 | scaffolding, configs, tooling, empty layout dirs, platform skeleton | any `modules/*` code, `platform/db`, `platform/auth`, migrations, seeds |
| C00-02 | governance verification, prompt immutability, env-file hygiene | editing approved docs, adding governance documents |
| C00-03 | CI workflow file, script wiring in `package.json` | deployment, preview environments, caching beyond workflow defaults |

## 3. Executability Notes

- Chapters are ordered but C00-02 and C00-03 depend only on C00-01, so each can run in one
  session without reopening another chapter.
- C00-02 is a verification chapter: it changes nothing in `docs/00-governance/` unless a
  footer or file is missing, which then becomes a task finding.

## 4. Traceability

| Chapter | Roadmap section | Tasks | Acceptance criterion |
| :--- | :--- | :--- | :--- |
| C00-01 | §3 Chapters | T00-001 | `npm run build` passes |
| C00-02 | §3 Chapters | T00-002 | 6 docs with footer triple; prompts read-only |
| C00-03 | §3 Chapters | T00-003 | CI green on push |

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-06