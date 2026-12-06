# M01 — Risks and Blockers

Milestone: M01 — Identity, Roles and Classes
Purpose: the risks that could stop or degrade M01 and the status of project blockers as they
apply to this milestone.
Related: `docs/00-governance/BLOCKERS.md`, `docs/10-tasks/MILESTONE-ROADMAP.md` §4 (risks),
`docs/02-architecture/adr/ADR-0004`, `docs/04-api/AUTH-RBAC.md` §7, `docs/11-quality/TEST-PLAN.md` §3.

## 1. Milestone Risks

| ID | Risk | Likelihood | Impact | Mitigation |
| :--- | :--- | :--- | :--- | :--- |
| R-101 | Better Auth's username capability does not cover a non-email identifier with a custom hash policy | medium | C01-01 blocked until resolved | ADR-0004 pre-decides the thin credential adapter inside `platform/auth`; the capability check runs first and the finding is recorded before proceeding |
| R-102 | Session lifetimes treated as constants instead of configuration | low | SDD.md §10 contract violated | `env.ts` exposes the three values; U-102 asserts three distinct values |
| R-103 | Throttle state held in memory | medium | serverless instances share no memory; lock bypassed | counters persist in `login_attempts` (`AUTH-RBAC.md` §7); A-05 asserts retained hashed rows |
| R-104 | Identifier/secret comparison leaks account existence | medium | enumeration of student or staff accounts | unknown identifier and wrong secret return the same code, message and latency class (AUTH-RBAC.md §7.4); asserted in I-103 |
| R-105 | Env schema drift vs `ENVIRONMENT-VARIABLES.md` | low | deploy-time misconfiguration | `.env.example` updated in C01-01; U-101 names the missing key |

## 2. Project Blockers

| Blocker | Applies to M01? | State |
| :--- | :--- | :--- |
| `BLK-001` (school curriculum validation) | no — identity, roles and classes carry no curriculum content | open |
| `BLK-002` (school materials for RAG) | no — no retrieval in M01 | open |
| `BLK-003` (LLM provider decision) | no — no provider code in M01 | open |

None of the three project blockers touches M01; M01 proceeds without them.

## 3. Escalation

A risk that materializes stops only its chapter: the issue, its impact and the proposed
recovery are recorded here and in `docs/10-tasks/PROGRESS.md`, then the human decides
(`AGENTS.md` §8 — blocking ambiguity). A materialized `R-101` is resolved by the adapter
fallback before C01-01 exits.

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-06
