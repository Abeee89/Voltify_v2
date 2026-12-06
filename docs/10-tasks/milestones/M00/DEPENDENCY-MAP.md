# M00 — Dependency Map

Milestone: M00 — Project Foundation
Purpose: the dependency relationships inside M00 and between M00 and later milestones, so a
chapter starts only when its prerequisites hold.
Related: `CHAPTER-MAP.md`, `TASK-BREAKDOWN.md`, `docs/10-tasks/MILESTONE-ROADMAP.md` §3.

## 1. Internal Dependencies

| From | To | Edge | Evidence required |
| :--- | :--- | :--- | :--- |
| C00-02 (governance) | C00-01 (scaffold) | runs on the repo layout C00-01 creates | `docs/` tree present |
| C00-03 (CI) | C00-01 (scaffold) | scripts and configs exist | `package.json` scripts parse; configs load |
| C00-03 (CI) | C00-02 (governance) | lint scope includes `docs/` checks only if C00-02 defines them | no such check — CI is independent of C00-02 |

C00-02 and C00-03 are independent of each other; both depend only on C00-01.

## 2. External Dependencies

| Dependency | Kind | Source | State |
| :--- | :--- | :--- | :--- |
| Node LTS toolchain | runtime | `TECH-STACK.md` §2 (pinned at first install) | available; pin recorded in this plan |
| Next.js + React + Tailwind + shadcn/ui + Drizzle + Vitest + Playwright | approved baseline | `AGENTS.md` §3, `TECH-STACK.md` §1 | approved; versions pinned at install |
| ADRs | none apply to M00 | `docs/02-architecture/adr/` | no ADR change needed |

## 3. Downstream Consumers

| Milestone | Consumes | Contract M00 must keep |
| :--- | :--- | :--- |
| M01 | `platform/` skeleton, `tests/` layout, CI | `platform/config/env.ts` validates server-only vars; import boundaries hold |
| M01–M15 | repo layout of `PROJECT-STRUCTURE.md` §1 | directory names and case conventions fixed |
| M13 | CI + build | the CI pipeline is the deploy gate's base |

## 4. Blocked Items

M00 has no blockers: `BLK-001..003` do not touch scaffolding. If the toolchain itself is
unavailable (network-restricted install), the milestone stops and the issue is recorded as a
finding in `RISKS-AND-BLOCKERS.md` §2.

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-06