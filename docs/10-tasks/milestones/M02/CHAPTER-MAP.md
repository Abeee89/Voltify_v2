# M02 — Chapter Map

Milestone: M02 — Learning and Curriculum
Purpose: the chapter boundaries of M02, each independently executable, each with a clear
entry and exit. Chapters follow `MILESTONE-ROADMAP.md` §5 and the task register `TASKS.md`
§M02 (T02-001..T02-010).
Related: `IMPLEMENTATION-PLAN.md`, `TASK-BREAKDOWN.md`, `DEPENDENCY-MAP.md`,
`docs/02-architecture/MODULE-MAP.md` §3, `docs/03-data/DATABASE-DESIGN.md` §7, §10–§11,
`docs/02-architecture/adr/ADR-0006`.

## 1. Chapter Table

| Chapter | Name | Entry (must already exist) | Exit (done when) | Files touched |
| :--- | :--- | :--- | :--- | :--- |
| C02-01 | Learning module service + schema | M01 exit (G2): `platform/db` Drizzle client, `modules/classes` with `isEnrolled`, identity actor/`requireRole`, seed runner, subject DDTK + academic year rows | Zod payload schemas match `API-SPEC.md` §5; Drizzle tables + enums + generated migrations in place; the four learning public functions + `archiveModule` wired with ownership and ordering rules; U-201, U-202 green | `platform/db/schema/` additions + migrations, `modules/learning/{service,schema,index}.ts`, `tests/unit/` |
| C02-02 | CP mapping (`admin`) | M01 exit; C02-01 schema (`cp_mappings` table) | `upsertCpMapping` per OP-ADMIN-06 green (U-203 extends to the transition rule; I-206); `/admin/kurikulum` renders CMP-69 with the validation marker; audit row written | `modules/admin/{service,schema,index}.ts`, `app/(admin)/admin/kurikulum/page.tsx`, `components/admin/` (CMP-69), `tests/` |
| C02-03 | Module authoring UI (teacher) | C02-01 (service), C02-02 (CP reference rows) | author list + editor save meta/section/objective, reorder, delete, preview, publish gate; E-201 green | `app/(teacher)/guru/modul/page.tsx`, `app/(teacher)/guru/modul/[id]/page.tsx`, `components/learning/` (CMP-32, 36, 37), `tests/e2e/` |
| C02-04 | Student reading view + completion | C02-01 (service, sequence), C02-03 (published content exists), M01 (enrollment) | reading view renders objectives, CP row with marker, multimedia (formula, SVG), rail navigation, completion-once; simulation embed + deep link declared; assessment link when a published assessment shares the topic tag; E-202, E-203 green | `app/(student)/siswa/modul/[moduleId]/page.tsx`, `components/learning/` (CMP-33..39), `tests/` |
| C02-05 | RAG chunking at publication + seeds | C02-01 (publish/archive service), C02-04 (completion table usage), M01 (seed runner) | `publishModule` transaction replaces chunks (I-204, I-205); `archiveModule` deletes chunks; six seed modules with provisional CP/TP rows; task finding recorded for the missing authoring `learning_events` enum value; MODULE-SPEC instances created | `modules/learning/service.ts` (chunking), `content/modules/` (six files), seeds, `docs/09-specifications/` (MODULE-SPEC × 6), `PROGRESS.md`, `PROJECT-STATUS.md` |

## 2. Chapter Boundaries

| Chapter | Includes | Excludes |
| :--- | :--- | :--- |
| C02-01 | learning tables + enums + migrations, OP-LEARN-01..07 payload schemas, service functions with ownership/ordering | app screens, chunking, CP mapping admin surface (C02-02), seeds |
| C02-02 | `upsertCpMapping`, audit row, `/admin/kurikulum` + CMP-69 marker | subjects/academic-year admin surfaces (M02 scope note: subject rows come from M01 seeds), AI usage view (M04) |
| C02-03 | author list + editor, save/reorder/delete, preview, publish gate | assessment builder (M05), question bank (M05) |
| C02-04 | reading view, multimedia, rail navigation, completion-once, simulation embed surface + deep link, assessment link | simulation engine computation (M03), dashboard/progress projection (M08), notes/flashcards (M09) |
| C02-05 | chunk delete-then-insert on publish, chunk delete on archive, six seeds + provisional rows, MODULE-SPEC docs, progress records | pgvector retrieval + embedding model (M04), demo dataset tier (M01 seed runner) |

## 3. Executability Notes

- Chapters are ordered C02-01 → C02-02 → C02-03 → C02-04 → C02-05; no chapter depends on a
  later one, so each can run in one session without reopening another chapter.
- C02-01 is the only schema chapter: every later chapter consumes its tables and service
  functions, so it ends with migrations generated and unit tests green.
- C02-02 is independent of the learning service (its rows only reference
  `learning_modules.cp_mapping_id` later); it must land before C02-05 seeds.
- C02-05 records a task finding: the `learning_events.event_type` enum of
  `DATABASE-DESIGN.md` §7 has no authoring value, so the §10 authoring-event clause is not
  implementable without a new enum member — adding one is out of M02 scope.
- A chapter that hits a blocking ambiguity stops and records it per `AGENTS.md` §8 before the
  human decides.

## 4. Traceability

| Chapter | Roadmap section | Tasks | Acceptance criterion |
| :--- | :--- | :--- | :--- |
| C02-01 | §5 Chapters, C02-01 | T02-001 | FR-LEARN-001, 002 verified; ordering rules green |
| C02-02 | §5 Chapters, C02-02 | T02-002 | FR-ADMIN-003 verified; marker rendered |
| C02-03 | §5 Chapters, C02-03 | T02-003 | FR-LEARN-006 authoring side green |
| C02-04 | §5 Chapters, C02-04 | T02-005, T02-006, T02-007, T02-008 | FR-LEARN-003, 004, 005, 007 verified |
| C02-05 | §5 Chapters, C02-05 | T02-004, T02-009, T02-010 | FR-LEARN-006 publish side, FR-AI-003, FR-LEARN-001 seeds green |

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-07
