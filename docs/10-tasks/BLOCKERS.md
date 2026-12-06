# Blockers — Planning Impacts

Stage: 7 — Workflow, Tasks and Specifications
Scope: how the approved planning blockers constrain the milestones M00–M15 of
`MILESTONE-ROADMAP.md`. The blockers themselves are defined once, in
`docs/00-governance/BLOCKERS.md` (`BLK-001`–`BLK-003`), and are never redefined or renumbered
here (`DOCUMENTATION-STANDARDS.md` §3). This file records the milestone-level impact of each
open blocker and the exact acceptance posture for the affected milestone.

| Blocker (authoritative) | Status | Milestone impact | Acceptance posture |
| :--- | :--- | :--- | :--- |
| `BLK-001` official CP/ATP document not supplied | OPEN | M14 content seeding carries `REQUIRING SCHOOL VALIDATION` on every CP/TP/IND row; the validation pass re-runs when the document arrives. M02 module specs publish with provisional CP references (`FR-LEARN-002` marker rule). | Milestone acceptance is defined with markers allowed; markers are removed only when the official row replaces them. |
| `BLK-002` school materials for RAG corpus not supplied | OPEN | M04 retrieval and M06 remediation ground on platform-authored content only until the school materials arrive. | `FR-AI-003` acceptance uses the platform corpus (chunks created at module publication, `material_chunks`); the corpus widens when materials arrive. |
| `BLK-003` LLM provider and budget undecided | OPEN | M04 production provider selection deferred; tests use a stubbed adapter implementing the same interface. | The fallback path (`FR-AI-014`) is the acceptance floor; no production key is required to close M04. |
| Environment readiness (not a numbered blocker) | OPEN — Vercel account and Neon project not yet provisioned | M13 (Deployment Readiness) rehearses the promotion drill only once environments exist. | The `docs/12-deployment/` documentation set is written without credentials; the drill is a documented deferred verification. |

## Resolution Rule

A blocker closes only with evidence: the official Fase E document (`BLK-001`), the school
materials (`BLK-002`), or the provider decision (`BLK-003`); see the update rule of
`BLOCKERS.md`. Closing an impact here never waives a milestone's acceptance criteria — it
changes what the criteria may assert while the marker stands.

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-06