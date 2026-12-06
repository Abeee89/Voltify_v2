# M00 — Risks and Blockers

Milestone: M00 — Project Foundation
Purpose: the risks that could stop or degrade M00 and the status of project blockers as they
apply to this milestone.
Related: `docs/00-governance/BLOCKERS.md`, `docs/02-architecture/TECH-STACK.md` §2,
`docs/10-tasks/MILESTONE-ROADMAP.md` §3 (risks).

## 1. Milestone Risks

| ID | Risk | Likelihood | Impact | Mitigation |
| :--- | :--- | :--- | :--- | :--- |
| R-001 | Toolchain drift after first install | low | config churn later | versions pinned in the lockfile at install (`TECH-STACK.md` §2); `.nvmrc` records the LTS major |
| R-002 | shadcn/ui CLI network dependency at scaffold | low | scaffold blocked offline | primitives copied and owned in `components/ui/`; a blocked download is a finding, not a silent skip |
| R-003 | CI workflow misconfiguration (runner vs local env) | medium | CI red while local green | the pipeline runs the exact local scripts; CI is executed once before closure with captured logs |
| R-004 | Accidental import-boundary violation in the skeleton | low | precedent for later milestones | I-001 smoke test enforces `platform/**` not importing `modules/**` |

## 2. Project Blockers

| Blocker | Applies to M00? | State |
| :--- | :--- | :--- |
| `BLK-001` (school curriculum validation) | no — scaffolding has no curriculum content | open |
| `BLK-002` (school materials for RAG) | no — no retrieval in M00 | open |
| `BLK-003` (LLM provider decision) | no — no provider code in M00 | open |

None of the three project blockers touches the foundation; M00 proceeds without them.

## 3. Escalation

A risk that materializes stops only its chapter: the issue, its impact and the proposed
recovery are recorded here and in `docs/10-tasks/PROGRESS.md`, then the human decides
(`AGENTS.md` §8 — blocking ambiguity). A materialized `R-004` is fixed before the chapter
exits.

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-06