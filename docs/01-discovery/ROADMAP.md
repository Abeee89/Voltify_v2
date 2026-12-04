# Roadmap

Stage: 1 — Discovery
Scope: the documentation and delivery phases of version 1, in the order the workflow prompts
impose. This roadmap names phases and gates; it does not define milestones. The `M00`–`M15`
milestone roadmap, with objectives, chapters, tasks, test strategies and Definition of Done, is
produced by phase P7 and owned by `docs/10-tasks/MILESTONE-ROADMAP.md` from that point on.

## 1. Phase Table

| Phase | Prompt | Output directory | Exit gate | Blocked by |
| :--- | :--- | :--- | :--- | :--- |
| P1 Discovery | `1_Product Discovery & PRD.md` | `docs/01-discovery/` (9 documents) | Human approval of the PRD, scope and curriculum mapping (G1) | — |
| P2 Architecture and ADRs | `2_System Architecture & SDD.md` | `docs/02-architecture/` + `adr/` | Architecture approval (G2) | G1; `BLK-003` for the provider ADR |
| P3 Data | `3_Database Design.md` | `docs/03-data/` | Database design approval (G3) | G2 |
| P4 API and Security | `4_API & Security Planning.md` | `docs/04-api/` | API and security review (G4) | G2, G3 |
| P5 UX | `5_UX_UI Planning.md` | `docs/05-ux/` | UX approval (G5) | G1; benefits from G2 |
| P6 AI and Simulation | `6A_AI & Simulation Planning.md`, `6B_AI & Simulation Planning.md` | `docs/06-ai/`, `docs/07-simulation/` | AI architecture approval (G6), simulation approval (G7) | G2, G3, G4; `BLK-002` for RAG content, `BLK-003` for providers |
| P7 Workflows, Specifications and Milestones | `7_Workflow, Task & Specification Planning.md` | `docs/08-workflow/`, `docs/09-specifications/`, `docs/10-tasks/` (including `M00`–`M15`) | Complete planning review (G8) | G2–G7 |
| P8 Quality and Deployment | `8_Quality & Deployment Planning.md` | `docs/11-quality/`, `docs/12-deployment/` | Final planning approval (G9) | G7, G8 |
| P9 Implementation | `9_plan_implementation.md` through `17_Simulation implementation workflow.md` | application source, tests, `docs/10-tasks/milestones/<MILESTONE_ID>/`, `docs/13-reports/` | Per-milestone plan approval (G10) and closure approval (G11) | G9; `BLK-001` for curriculum acceptance |

Gate identifiers G1–G11 are defined in `docs/00-governance/GOVERNANCE.md` §4.

## 2. Delivery Order Inside P9

Milestone order is set by the P7 roadmap, not here. The constraint this document does fix is
dependency order between capability clusters, because it follows from the architecture:

```mermaid
flowchart LR
    A[Identity, roles, class codes] --> B[Modules and curriculum mapping]
    B --> C[Deterministic simulation engine]
    C --> D[Assessment authoring and scoring]
    D --> E[AI diagnostic feedback]
    C --> F[AI tutor with retrieval]
    E --> G[Teacher analytics and export]
    F --> G
    G --> H[Enrichment: notes, flashcards, badges, notifications]
```

Rationale: feedback cannot be diagnosed before scoring exists; the tutor cannot cite a
simulation state before the engine exists; analytics cannot aggregate before scoring and
feedback are stored. Enrichment features are last because they consume data the earlier
clusters produce.

## 3. Gate Discipline

1. A phase starts only after the previous gate is signed. The gate is signed by changing the
   `Status:` footer of the phase's governing document to `APPROVED`; nothing else counts.
2. A phase may be re-opened by a later discovery of a wrong assumption; the re-opened document
   returns to `DRAFT` and the dependent gates are re-signed.
3. Blockers do not move a phase earlier or later by themselves. They constrain what the phase
   may finalize: `BLK-001` keeps curriculum rows provisional, `BLK-002` keeps RAG content
   provisional, `BLK-003` keeps provider choice provisional.
4. No phase in this table may be skipped, reordered, or merged, and no implementation work may
   begin during P1–P8.

## 4. Current Position

P1 is approved. Phase state and the next action are recorded only in
`docs/00-governance/PROJECT-STATUS.md` §1–§2 and §5; this roadmap deliberately does not repeat
them, because two copies of a gate state drift apart.

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-05