# M02 — Task Breakdown

Milestone: M02 — Learning and Curriculum
Purpose: the executable task list for M02, derived from `TASKS.md` §M02 (T02-001..T02-010)
and the chapters of `CHAPTER-MAP.md`. Each task is one bounded unit of work with its own exit
evidence.
Related: `IMPLEMENTATION-PLAN.md`, `CHAPTER-MAP.md`, `TEST-PLAN.md`, `DEPENDENCY-MAP.md`,
`docs/04-api/API-SPEC.md` §5, §12, `docs/03-data/DATA-DICTIONARY.md` §3, §5,
`docs/02-architecture/adr/ADR-0006`.

## 1. Task Register

| ID | Chapter | Task | Steps (summary) | Exit evidence |
| :--- | :--- | :--- | :--- | :--- |
| T02-001 | C02-01 | Learning module: module entity, sections, objectives | 1. Zod schemas for OP-LEARN-01..07 payloads per `API-SPEC.md` §5 (meta, section, objective, reorder, publish, archive); 2. Drizzle tables `learning_modules`, `module_objectives`, `module_sections`, `module_simulation_links`, `cp_mappings` + enums `module_status`, `section_content_type`, `cognitive_level`, `validation_status` per `DATABASE-DESIGN.md` §7; 3. generate migrations; 4. service functions with ownership (author_id = actor), ordering constraints (`CONFLICT` on duplicate `order_index` and objective `code`), `reorderSections` set-equality guard in one transaction | U-201, U-202 green; `npm run typecheck` green; migrations generated and reviewed |
| T02-002 | C02-02 | CP mapping service (`admin.upsertCpMapping`) | 1. Zod schema `id?`, `subject_id`, `cp_code`, `element`, `statement`, `validation_status`; 2. `CONFLICT` on duplicate `(subject_id, cp_code)`; 3. `validated` transition requires non-empty `element` else `VALIDATION_FAILED`; 4. audit row on upsert; 5. `/admin/kurikulum` page + CMP-69 row with the `REQUIRING SCHOOL VALIDATION` marker while provisional | I-206 green; page renders the marker |
| T02-003 | C02-03 | Teacher module authoring UI (draft/save/preview) | 1. `(teacher)/guru/modul` list (own modules, `ModuleCard` teacher variant, create action); 2. `[id]` editor: meta form (CMP-03/05), objectives (`ObjectiveList` authoring variant), sections with `MarkdownRenderer` live preview + add/edit/reorder/delete; 3. server actions → learning service fns (OP-LEARN-01..05); 4. rate limits per `API-SPEC.md` §12 (60/hr meta, 120/hr sections) | E-201 authoring leg green; draft never changes visibility |
| T02-004 | C02-01/05 | Publication flow (publish → visible, chunk creation) | 1. completeness gate: no objective, no section, or empty section content → `VALIDATION_FAILED`; 2. transaction: status → `published`, `published_at` set and kept on republication, delete-then-insert `material_chunks`; 3. response `{ published_at, chunk_count }`; 4. chunking failure → `AI_UNAVAILABLE` + `status: published_without_chunks`, publication still commits | I-203, I-204, I-205 green; E-201 publish leg green |
| T02-005 | C02-04 | Ordered module navigation + completion marking | 1. section rail (forward/backward) per `getModuleSequence`; 2. reaching the last section fires completion: `learning_events` row `module_complete` + `student_progress` upsert to `completed` only if not already; 3. partial unique index `(student_id, module_id)` as the concurrency guard | U-205, E-202 green; completion bar shows exactly one completion |
| T02-006 | C02-04 | Module reading view with multimedia (SVG, formulas) | 1. `(student)/siswa/modul/[moduleId]` guard: enrolled class + published; 2. `ModuleCard`/`ObjectiveList` with the CP reference row + validation marker (FR-LEARN-002); 3. `ContentBlock` (CMP-34), `Formula` (CMP-35, KaTeX), `MarkdownRenderer` (CMP-37) render inline SVG and formulas with no external request | E-202 multimedia leg green; no external request observed |
| T02-007 | C02-04 | Simulation embed and deep link (contract with M03) | 1. where `module_simulation_links` declares a simulation, render inline `SimulationHarness` (CMP-39); 2. deep link `/siswa/simulasi/<simId>` carrying parameter state via URL; 3. declared contract: snapshot ≤ 8 KB, state survives transition — documented for the M03 harness | E-203 green; contract declared in `docs/07-simulation/` |
| T02-008 | C02-04 | Assessment link on module (shared topic tag) | 1. read-only check for a published assessment sharing the module's topic tag; 2. show one link when present, none otherwise; no assessment service call in M02 | link renders only when a matching published assessment exists |
| T02-009 | C02-05 | RAG chunking at publication (`material_chunks`) | 1. one chunk row per section chunk (`module_id`, `section_id`, `chunk_index`, `heading_path`, `topic_tag`, `content`, `token_count`); 2. embedding column left null (vector filled in M04 per `BLK-003`); 3. `archiveModule` deletes chunks + status → `archived` in one transaction, audited; 4. record the authoring `learning_events` finding | U-204, I-204, I-205 green; finding recorded in `IMPLEMENTATION-LOG.md` |
| T02-010 | C02-05 | Seed modules for six topics (provisional CP/TP rows) | 1. six `learning_modules` rows (MOD-01..06 per `CURRICULUM-MAPPING.md` §2), `order_index` 1–6 in subject DDTK; 2. objectives TP-01..06 from §1; 3. CP mapping reference rows `CP-DDTK-0X` provisional; 4. ≥ 1 section each from `content/modules/` Markdown; 5. MODULE-SPEC instances (six) | seeds run; validation asserts rows; marker present; specs exist |

## 2. Acceptance per Task

| Task | Passes when |
| :--- | :--- |
| T02-001 | payload schemas match `API-SPEC.md` §5; ordering/ownership rules unit-tested; migrations apply to a disposable branch |
| T02-002 | duplicate `(subject_id, cp_code)` → `CONFLICT`; `validated` without `element` → `VALIDATION_FAILED`; audit row written; marker rendered |
| T02-003 | teacher saves meta + section + objective, previews, sees the draft; draft invisible to students |
| T02-004 | publish makes the module visible to enrolled students before the next page load; completeness gate blocks; chunks replaced atomically |
| T02-005 | the last section marks completion once; a second completion writes no second event and keeps `completed_at` |
| T02-006 | formula renders via KaTeX and SVG renders inline with no external request; CP row carries the marker |
| T02-007 | one inline harness per declared simulation; parameter state survives the deep-link transition; snapshot ≤ 8 KB contract declared |
| T02-008 | link appears exactly when a published assessment shares the module's topic tag |
| T02-009 | chunk rows carry correct `heading_path` and non-zero counts; archive + publish cycles leave only chunks of published sections |
| T02-010 | six modules seeded with provisional CP/TP rows and the marker; MODULE-SPEC instances exist |

## 3. Task Status

All ten tasks start `OPEN` and close only with the milestone's Definition of Done
(`IMPLEMENTATION-PLAN.md` §8). Per `TASKS.md` §2, a task becomes `DONE` only when the
milestone's DoD is met and the closure report at G3 is signed; a passing implementation
without the closure signoff is `IN PROGRESS`.

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-07
