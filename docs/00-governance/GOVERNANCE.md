# Project Governance

Stage: 0 — Initialization
Scope: the rules that govern how this repository produces documentation, plans, code and tests.

## 1. Normative Source and Authority Order

`AGENTS.md` at the repository root is the single normative source for this project. This
document links to it and paraphrases each rule in one sentence; where the two ever disagree,
`AGENTS.md` wins and this file MUST be corrected in the same change.

Authority order for resolving conflicts:

1. `AGENTS.md` (project rules, including the technology and AI engineering constraints).
2. Approved Architecture Decision Records under `docs/02-architecture/adr/`.
3. Approved specifications under `docs/00-governance/` … `docs/13-reports/` with
   `Status: APPROVED` (see `DOCUMENTATION-STANDARDS.md` §6).
4. Workflow prompts `0_Initialize Project.md` … `17_Simulation implementation workflow.md`
   (read-only inputs; see §7).

## 2. Language and Content Split (AGENTS.md §2)

Technical documentation, source code, identifiers and commit messages are English. User-facing
educational content and AI Tutor responses are Indonesian by default. Indonesian curriculum
terms are never translated: `Capaian Pembelajaran` (CP), `Tujuan Pembelajaran` (TP),
`Asesmen`, `Fase E`, `Kelas X`.

## 3. Technology Baseline and Deviations (AGENTS.md §3)

The approved baseline is Next.js App Router, TypeScript, Tailwind CSS, shadcn/ui, Neon
PostgreSQL, Drizzle ORM, Better Auth, a multi-provider LLM layer, Vercel AI SDK or compatible
provider adapters, RAG, Motion, SVG/React simulations, Vitest, Playwright, deployed on Vercel.

- Neon PostgreSQL, multi-provider LLM support, server-side RBAC, server-only AI credentials,
  and deterministic electrical calculation and scoring are mandatory and not open to silent
  substitution.
- Any deviation from the baseline MUST be recorded as an ADR in `docs/02-architecture/adr/`
  and MUST receive human approval before the deviating code is written. An unapproved
  deviation is a build-mode blocker, not a design choice.

## 4. Workflow Stages and Approval Gates (AGENTS.md §6)

The pipeline is ten stages: Discovery → Specification → Planning → Approval → Implementation →
Testing → Code Review → Documentation Update → Acceptance → Progress Update. Approval gates
are the `STOP` statements of the workflow prompts; a gate is satisfied only by an explicit
human decision, never by time passing or by an agent's own judgement.

| # | Gate | Prompt that raises it | Decision recorded in |
| :--- | :--- | :--- | :--- |
| G1 | Discovery review and approval | `1_Product Discovery & PRD.md` | `Status:` of `docs/01-discovery/PRD.md` and its siblings |
| G2 | Architecture approval | `2_System Architecture & SDD.md` | `Status:` of `docs/02-architecture/SDD.md` and ADRs |
| G3 | Database design approval | `3_Database Design.md` | `Status:` of `docs/03-data/DATABASE-DESIGN.md` |
| G4 | API and security review | `4_API & Security Planning.md` | `Status:` of `docs/04-api/` documents |
| G5 | UX approval | `5_UX_UI Planning.md` | `Status:` of `docs/05-ux/` documents |
| G6 | AI architecture approval | `6A_AI & Simulation Planning.md` | `Status:` of `docs/06-ai/` documents |
| G7 | Simulation approval | `6B_AI & Simulation Planning.md` | `Status:` of `docs/07-simulation/` documents |
| G8 | Complete planning review | `7_Workflow, Task & Specification Planning.md` | `Status:` of `docs/10-tasks/MILESTONE-ROADMAP.md` |
| G9 | Final planning approval | `8_Quality & Deployment Planning.md` | `Status:` of `docs/11-quality/` and `docs/12-deployment/` documents |
| G10 | Per-milestone implementation plan approval | `9_plan_implementation.md` | `docs/10-tasks/milestones/<MILESTONE_ID>/` plan status |
| G11 | Milestone closure approval | `14_Milestone Closure.md` | `docs/13-reports/` completion report status |

Gate G1 is the gate this stage delivers against. No implementation prompt (`10`–`17`) may run
before G9, and no milestone may start before its own G10 approval.

## 5. Planning-Mode Rules (AGENTS.md §7)

Planning mode inspects files, reads documentation, identifies dependencies, blockers and
risks, writes or updates specifications, decomposes work, and defines acceptance criteria and
test cases. Planning mode MUST NOT implement application features, modify production source
code, run database migrations, install dependencies without approval, or start the next
milestone on its own initiative.

## 6. Build-Mode Rules (AGENTS.md §8)

Build mode implements exactly the approved milestone and chapter, follows the approved
specification, keeps changes small and reviewable, uses strict TypeScript, validates external
input with schemas, adds tests, and updates affected documentation. Unrelated refactoring and
silent architectural change are prohibited. On a blocking ambiguity the affected work stops,
the issue and its impact are documented, and clarification is requested.

## 7. Prompt Files Are Read-Only Inputs

Files `0_Initialize Project.md` … `17_Simulation implementation workflow.md` and `AGENTS.md`
are repository inputs. They MUST NOT be edited, renamed, moved or deleted by an agent working
a stage. If a prompt appears to conflict with `AGENTS.md`, `AGENTS.md` governs and the
conflict is recorded as a row in `BLOCKERS.md`.

## 8. Milestone Management (AGENTS.md §13)

Every milestone has an implementation plan, a `M00`–`M15` identifier, bounded chapters, tasks
with unique IDs and acceptance criteria, a test report and a completion report. A milestone is
never marked complete while required tests or acceptance criteria are unresolved. Milestone
identifiers are created by prompt `7`; no downstream document may invent one.

## 9. Security and Data Governance (AGENTS.md §4, §5, §10)

Authorization is enforced at the server layer for every request that touches protected data;
UI-level restriction is never a security control. AI provider credentials stay server-side.
Assessment scoring and all electrical calculations are deterministic and computed in
TypeScript, never delegated to a model. AI prompts are versioned and AI call metadata is
logged without unnecessary personal data.

## 10. Delivery and Reporting Discipline

A stage reports the actual repository state with the AGENTS.md §15 ten-part response format.
Test outcomes use the vocabulary `PASS`, `FAIL`, `PARTIAL`, `BLOCKED`, `NOT RUN`, `DEFERRED`,
and a test is never reported as passed unless it was executed and its result observed.

## 11. Changing This Document

A change to this file requires human approval and an update to the `Last Updated:` field.
Governance changes that alter an approved architectural decision additionally require an ADR.

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-05
