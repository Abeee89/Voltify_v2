# M02 — Dependency Map

Milestone: M02 — Learning and Curriculum
Purpose: what M02 consumes from prior milestones and from its own chapters, and what later
milestones consume from M02. Dependencies follow `MILESTONE-ROADMAP.md` §5 (depends on M01)
and `docs/02-architecture/adr/ADR-0006` (RAG/pgvector).
Related: `IMPLEMENTATION-PLAN.md`, `CHAPTER-MAP.md`, `TASK-BREAKDOWN.md`,
`docs/02-architecture/MODULE-MAP.md` §3, `docs/03-data/DATABASE-DESIGN.md` §7, §10–§11.

## 1. Inbound (M02 consumes)

| Dependency | Source | Consumed by | Notes |
| :--- | :--- | :--- | :--- |
| Drizzle client + migration runner | M01 C01-01 (`platform/db`) | C02-01 (schema + migrations) | M02 tables extend the same client |
| Identity actor + `requireRole` | M01 C01-02 (`modules/identity`) | C02-01 (ownership: `author_id` = actor), C02-03, C02-04 (guards) | uniform `FORBIDDEN`/`NOT_FOUND` per `AUTH-RBAC.md` §5 |
| `classes.isEnrolled(studentId, classId)` | M01 C01-04 (`modules/classes`) | C02-01 (`listModulesForStudent`/`getModuleForStudent`), C02-04 (reading guard) | FR-CLASS-005 enrollment/last-activity read |
| Subject DDTK + academic year rows | M01 C01-05 (seeds) | C02-01 (`learning_modules.subject_id`), C02-05 (seed modules) | subject 2025/2026 |
| Seed runner + demo tier | M01 C01-05 | C02-05 (six module seeds) | demo tier stays in the M01 runner; M02 adds module seeds |
| Better Auth session cookie | M01 C01-02 (`platform/auth`) | C02-03, C02-04 (authenticated routes) | route groups `(teacher)`, `(student)`, `(admin)` |

## 2. Intra-M02 (chapter → chapter)

| Dependency | Required by | Provides |
| :--- | :--- | :--- |
| C02-01 → C02-02 | C02-02 | `cp_mappings` table in schema |
| C02-01 → C02-03 | C02-03 | service functions (save/publish), payload schemas |
| C02-01 → C02-04 | C02-04 | `getModuleForStudent`, `getModuleSequence` |
| C02-02 → C02-05 | C02-05 | provisional `cp_mappings` reference rows for seeds |
| C02-03 → C02-04 | C02-04 | published modules to read |
| C02-01 → C02-05 | C02-05 | `publishModule`/`archiveModule` service seams |

## 3. Outbound (later milestones consume)

| Dependency | Consumer | Notes |
| :--- | :--- | :--- |
| `material_chunks` rows (text + metadata) | M04 C04-03 (pgvector retrieval, FR-AI-003) | embedding column filled in M04 per `BLK-003` |
| `module_simulation_links` + embed contract | M03 (harness honors snapshot ≤ 8 KB, state survives deep link) | M02 declares the contract; M03 verifies it |
| `learning_modules.topic_tag`, ordering | M05 (assessment link shares the topic tag), M08 (progress projection) | |
| `student_progress`/`learning_events` rows | M08 C08-01 (event logging + projection) | completion rows written once per student in M02 |
| CP mapping rows (`cp_mappings`) | M14 (content/seed data, `BLK-001` validation) | provisional until school validation |

## 4. Verification Gate

C02-01 cannot exit before its migrations apply to a disposable branch and U-201/U-202 pass;
C02-04 cannot exit before E-202/E-203 pass; C02-05 cannot exit before I-204/I-205 pass
(`TEST-PLAN.md` §1).

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-07
