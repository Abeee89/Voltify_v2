# M02 — Learning and Curriculum Implementation Plan

Milestone: M02 — Learning and Curriculum (G3 at exit)
Stage: 9 — Implementation Planning (prompt `9_plan_implementation.md`)
Scope: teacher-authored, published modules ordered across the six curriculum topics, with
CP/TP linkage, multimedia rendering and module embedding of simulations
(`MILESTONE-ROADMAP.md` §5). Builds `learning` module, `admin` CP mapping surface,
teacher authoring UI, student reading view + completion, and RAG chunking at publication.

**Decision for implementer:** The roadmap §5 chapter C02-01 says "FR-LEARN-001–007" but its
chapters list C02-02 as `admin` CP mapping (`FR-ADMIN-003`), and the roadmap §1 table row for
M02 says `FR-ADMIN-004`. Both are inconsistent with the authoritative contracts: `PRD.md` §3.6
defines CP mapping as `FR-ADMIN-003`, `MODULE-MAP.md` assigns `cp_mappings` to `admin` under
`FR-ADMIN-003`, and `FR-ADMIN-004` is the AI usage view (belongs to M04). Follow `FR-ADMIN-003`
as the CP mapping requirement (same resolution M01 recorded for its roadmap typo). The M02
scope is therefore: `FR-LEARN-001..007` + `FR-ADMIN-003` (CP mapping) + `FR-CLASS-005`
(enrollment/last-activity read needed by authoring) + `FR-AI-003` chunk-creation at publication.
The roadmap §5 "Tasks: T02-001..T02-015" counts 15; `TASKS.md` §M02 registers exactly
T02-001..T02-010. `TASKS.md` is the working checklist (its own header) and M01 plans follow
its register; this plan uses the ten registered tasks. No task is missing: each roadmap
chapter maps to registered tasks in §4.

## 1. Objective

Deliver M02: the `learning` module (modules, objectives, sections, publication, ordering),
the CP mapping surface of `admin` (`action:admin.upsertCpMapping`), the teacher authoring and
student reading views, ordered navigation with once-per-student completion, the simulation
embed/deep-link contract for the M03 harness, and `material_chunks` creation at publication.
Acceptance: each criterion of FR-LEARN-001..007 has an integration or e2e test; module listing
excludes unpublished modules; completion marks once per student; all six topics reachable with
seed modules; the FR-LEARN-004 embed contract verified by the M03 harness (verified here as
the declared contract; the harness lands in M03).

## 2. Scope In and Out

|In|Out (later milestones)|
|:---|:---|
|`modules/learning/` service, schema, index (FR-LEARN-001–007)|`modules/assessment`, `modules/analytics` reads of learning (M05, M08)|
|`modules/admin/` CP mapping `upsertCpMapping` (FR-ADMIN-003)|`admin` AI usage view, quotas (M04)|
|M02 schema + generated migrations (`learning_modules`, `module_objectives`, `module_sections`, `module_simulation_links`, `cp_mappings`)|`material_chunks` embedding vector pipeline (M04); `learning_events`/`student_progress` projection (M08)|
|`content/modules/` seed content (six topics) + seed modules|full demo dataset of `SEED-DATA-STRATEGY.md` §4 (M02 seeds the six modules; demo tier lives in the M01 seed runner)|
|Teacher authoring UI `(teacher)/guru/modul` (RD-LEARN-02)|assessment builder (M05), question bank (M05)|
|Student reading view `(student)/siswa/modul/[id]` (RD-LEARN-01) + section navigation + completion marking|dashboard/progress projection (M08), notes/flashcards (M09)|
|Simulation embed + deep link (FR-LEARN-004) — embed surface only, M03 supplies the harness|actual simulation engine computation (M03)|
|Chunk creation at publication (FR-AI-003 corpus seeds, ADR-0006)|pgvector retrieval queries + embedding model (M04)|

## 3. Chapters

|Chapter|Name|Boundary|
|:---|:---|:---|
|C02-01|Learning module service + schema|`modules/learning/{service,schema,index}.ts`; OP-LEARN-01..07 action stubs wired to the four learning public functions; `learning_modules`, `module_objectives`, `module_sections`, `module_simulation_links`, `cp_mappings` Drizzle schema + generated migrations. No app screens, no chunking.|
|C02-02|CP mapping (`admin`)|`modules/admin/` `upsertCpMapping` (OP-ADMIN-06, FR-ADMIN-003) + the admin `/admin/kurikulum` page (RD-ADMIN-01, CMP-69). `cp_mappings` rows carry the `REQUIRING SCHOOL VALIDATION` marker while `BLK-001` is open.|
|C02-03|Module authoring UI (teacher)|`(teacher)/guru/modul` list + `[id]` editor (RD-LEARN-02); save meta/section/objective, reorder, delete (OP-LEARN-01..05); draft/save/preview; publish gate (FR-LEARN-006).|
|C02-04|Student reading view + completion|`(student)/siswa/modul/[id]` (RD-LEARN-01); multimedia rendering (CMP-34..37), section rail navigation, completion marking (FR-LEARN-003, 005); simulation embed + deep link (FR-LEARN-004); assessment link (FR-LEARN-007).|
|C02-05|RAG chunking at publication + seeds|`publishModule` transaction: update status, delete-then-insert `material_chunks` (no authoring `learning_events` row — the enum has no authoring value, see §5 step 5), `archiveModule`; seed modules for the six topics with provisional CP/TP rows.|

## 4. Tasks

|ID|Chapter|Task|Requirement|
|:---|:---|:---|:---|
|T02-001|C02-01|Learning module: module entity, sections, objectives|FR-LEARN-001, 002|
|T02-002|C02-02|CP mapping service (`admin.upsertCpMapping`)|FR-ADMIN-003|
|T02-003|C02-03|Teacher module authoring UI (draft/save/preview)|FR-LEARN-006|
|T02-004|C02-01/05|Publication flow (publish → visible, chunk creation)|FR-LEARN-006|
|T02-005|C02-04|Ordered module navigation + completion marking|FR-LEARN-005|
|T02-006|C02-04|Module reading view with multimedia (SVG, formulas)|FR-LEARN-003|
|T02-007|C02-04|Simulation embed and deep link (contract with M03)|FR-LEARN-004|
|T02-008|C02-04|Assessment link on module (shared topic tag)|FR-LEARN-007|
|T02-009|C02-05|RAG chunking at publication (`material_chunks`)|FR-AI-003|
|T02-010|C02-05|Seed modules for six topics (provisional CP/TP rows)|FR-LEARN-001|

## 5. Implementation Order

1. **C02-01** — `modules/learning/schema.ts` (Zod) for OP-LEARN-01..07 payloads matching
   `API-SPEC.md` §5 exactly; Drizzle schema `learning_modules`, `module_objectives`,
   `module_sections`, `module_simulation_links`, `cp_mappings` mirroring `DATA-DICTIONARY.md`
   §3 (`cp_mappings`) and §5 (learning tables), enums `module_status`,
   `section_content_type`, `cognitive_level`, `validation_status` per `DATABASE-DESIGN.md` §7;
   generate migrations via `drizzle-kit generate`. `modules/learning/service.ts` exposes the
   four public functions of `MODULE-MAP.md` §3 — `listModulesForStudent(actor, classId)`,
   `getModuleForStudent(actor, moduleId)`, `saveModule(actor, ...)` (wrapping
   `saveModuleMeta`, `saveSection`, `saveObjective`, `reorderSections`, `deleteSection`),
   `publishModule(actor, moduleId)`, `getModuleSequence(actor, moduleId)` — plus
   `archiveModule(actor, moduleId)` for OP-LEARN-07. Ownership: teacher operations use the
   actor from `requireRole('teacher')`; the module's `author_id` is the actor's id;
   `FORBIDDEN`/`NOT_FOUND` uniform per `AUTH-RBAC.md` §5. `listModulesForStudent`/`getModuleForStudent`
   call `classes.isEnrolled(studentId, classId)` (imported from `modules/classes/index.ts`) and
   return only `status = 'published'` modules. Drafts are visible only to the author
   (RD-LEARN-02). Markdown sanitized server-side on `saveSection` (OP-LEARN-02: body ≤ 20000).
   Ordering: `CONFLICT` on duplicate `order_index` within a module (`learning_modules`
   unique `(subject_id, order_index)`), `CONFLICT` on duplicate objective `code`
   (`module_objectives` unique `(module_id, code)`); `reorderSections` validates the order set
   equals the module's section ids else `VALIDATION_FAILED`; all reorders in one transaction
   (OP-LEARN-03).
2. **C02-02** — `modules/admin/service.ts` `upsertCpMapping(actor, input)` (OP-ADMIN-06,
   FR-ADMIN-003): Zod schema `id?`, `subject_id`, `cp_code`, `element`, `statement`,
   `validation_status`; `CONFLICT` on duplicate `(subject_id, cp_code)`; a transition to
   `validated` requires non-empty `element` (the official reference) else `VALIDATION_FAILED`;
   audited (write an `audit_logs` row). `/admin/kurikulum` page (RD-ADMIN-01) renders CMP-69
   `CpMappingRow` with the `REQUIRING SCHOOL VALIDATION` marker as text while the row is
   `provisional` (`BLK-001` open). This chapter is independent of C02-01's module service but
   its rows are referenced by `learning_modules.cp_mapping_id`; it lands before C02-05 seeds.
3. **C02-03** — `(teacher)/guru/modul` list (RD-LEARN-02) showing the teacher's modules with
   `ModuleCard` (CMP-32, teacher variant) and a create action; `(teacher)/guru/modul/[id]`
   editor with meta form (CMP-03/05), objectives editor (`ObjectiveList` CMP-36 authoring
   variant), sections list with `MarkdownRenderer` live preview (CMP-37) and add/edit/reorder/
   delete. Every save is a server action calling the corresponding `learning` service fn
   (OP-LEARN-01..05). Draft saves never change visibility; the publish button calls
   `publishModule` (OP-LEARN-06) which is gated: `VALIDATION_FAILED` when no objective, no
   section, or any section has empty content. Rate limits per `API-SPEC.md` §12 (60/hr meta,
   120/hr sections).
4. **C02-04** — `(student)/siswa/modul/[id]` (RD-LEARN-01, guard: enrolled class + published)
   renders `ModuleCard`/`ObjectiveList` (CMP-32/36) with the CP reference row showing the
   `REQUIRING SCHOOL VALIDATION` marker (FR-LEARN-002), `SectionRail` (CMP-33), `ContentBlock`
   (CMP-34) and `Formula` (CMP-35, KaTeX) and `MarkdownRenderer` (CMP-37) for multimedia
   (FR-LEARN-003); `CompletionBar` (CMP-38). Section navigation is forward/backward;
   reaching the last section fires a completion action that marks `student_progress` once
   (FR-LEARN-005) — insert `learning_events` row `event_type='module_complete'` and upsert
   `student_progress` to `completed` only if not already; the partial unique index
   `(student_id, module_id)` on `student_progress` is the concurrency guard. Simulation embed
   (FR-LEARN-004): where `module_simulation_links` declares a simulation, render an inline
   `SimulationHarness` (CMP-39) with a deep link to `/siswa/simulasi/<simId>` carrying the
   same parameter state via URL — the embed contract the M03 harness must honor (snapshot ≤ 8 KB,
   state survives transition). Assessment link (FR-LEARN-007): when a published assessment
   shares the module's topic tag, show one link; none when none exists — read-only check, no
   assessment service call in M02.
5. **C02-05** — `publishModule` transaction per `DATABASE-DESIGN.md` §10/§11: update status →
   `published` (set `published_at`, kept on republication), replace `material_chunks`
   delete-then-insert in the same transaction (ADR-0006 verification: I-204, I-205) — one
   chunk row per section chunk (`module_id`, `section_id`, `chunk_index`, `heading_path` =
   section headings joined, `topic_tag`, `content`, `token_count`; embedding column left null,
   the vector is filled in M04 per `BLK-003`). No authoring `learning_events` row is written
   in M02: the `event_type` enum of `DATABASE-DESIGN.md` §7 has no authoring value
   (`module_open`, `section_view`, `module_complete`, `simulation_interaction`,
   `tutor_question`, `assessment_start`, `assessment_submit`, `flashcard_review`), so the §10
   "insert `learning_events` for authoring" clause is not implementable without a new enum
   member, and adding one is out of M02 scope — record this as a task finding, not silently
   ignored. Return `{ published_at, chunk_count }` (OP-LEARN-06 response). If chunking
   fails, return `AI_UNAVAILABLE` with `status: published_without_chunks` (per OP-LEARN-06)
   — publication still commits, chunks absent. `archiveModule` (OP-LEARN-07) deletes chunks
   and sets `status='archived'` in one transaction, audited. Seeds (T02-010): seed the six
   `learning_modules` rows (one per `CURRICULUM-MAPPING.md` §2 topic MOD-01..06) with their
   objectives (`TP-01..06` from `CURRICULUM-MAPPING.md` §1), a CP mapping reference row
   (`cp_code` `CP-DDTK-0X` provisional), and at least one section each; `order_index` 1–6 in
   subject DDTK; created from `content/modules/` Markdown. Provisional rows carry the
   validation marker and never assert an unsupplied curriculum fact
   (`SEED-DATA-STRATEGY.md` §3, `DOCUMENTATION-STANDARDS.md` §5).

## 6. Files Expected

|File|Chapter|Purpose|
|:---|:---|:---|
|`platform/db/schema/` additions + generated migrations|C02-01|`learning_modules`, `module_objectives`, `module_sections`, `module_simulation_links`, `cp_mappings` + enums|
|`modules/learning/{service,schema,index}.ts`|C02-01/05|learning services + OP-LEARN-01..07|
|`modules/admin/{service,schema,index}.ts` (add `upsertCpMapping`)|C02-02|admin CP mapping|
|`app/(teacher)/guru/modul/page.tsx`, `.../[id]/page.tsx`|C02-03|RD-LEARN-02 authoring|
|`app/(student)/siswa/modul/[moduleId]/page.tsx`|C02-04|RD-LEARN-01 reading view|
|`components/learning/` (`ModuleCard`, `SectionRail`, `ContentBlock`, `Formula`, `ObjectiveList`, `MarkdownRenderer`, `CompletionBar`)|C02-03/04|CMP-32..38|
|`content/modules/` (six topic files)|C02-05|seed content|
|`tests/unit/`, `tests/integration/`, `tests/e2e/` M02 suites|per chapter|§7 below + `docs/11-quality/TEST-PLAN.md` §2|
|`docs/09-specifications/` MODULE-SPEC instances (six topics)|C02-05|DoD docs (create during implementation)|
|`docs/10-tasks/PROGRESS.md`, `PROJECT-STATUS.md`|C02-05|M02 record + G3 gate|

## 7. Required Tests

Prefixes per `docs/11-quality/TEST-PLAN.md` §5 (U-, I-, E-), mapped to roadmap §5 strategy
(integration: publish visibility, enrollment check; e2e: author → publish → student reads;
unit: chunking sizes, ordering):

|ID|Level|Test|Acceptance|
|:---|:---|:---|:---|
|U-201|unit|`module_objectives` code format (`TP-\d{2}`), `module_sections` content_type enum, `cp_mappings` validation_status transition rule|schema rejects bad code/type; `validated` without a non-empty official `element` fails|
|U-202|unit|`reorderSections` set-equality guard|order array whose ids differ from the module's sections → `VALIDATION_FAILED`; no partial write|
|U-203|unit|publication completeness gate|module with no objective, no section, or an empty section → `VALIDATION_FAILED`|
|U-204|unit|chunking sizes: section body → chunk count, token_count, heading_path|a fixture section yields the expected chunk rows with correct path and non-zero counts|
|U-205|unit|`student_progress` completion-once rule|second completion of the same module does not change `completed_at` and writes no second `module_complete` event|
|I-201|integration|unpublished module invisible to students (RD-LEARN-01 guard)|a `draft`/`archived` module returns `NOT_FOUND` to a student; published module renders|
|I-202|integration|enrollment check (FR-CLASS-005): a student not enrolled in the module's class|`NOT_FOUND`; a foreign student on a teacher op `FORBIDDEN`|
|I-203|integration|publish visibility: `publishModule` then `listModulesForStudent`|the module appears to enrolled students only after publication, before the next page load (OP-LEARN-06)|
|I-204|integration|chunk replacement on republication (ADR-0006)|re-publish deletes then inserts chunks exactly once; no duplicate or stale chunk rows|
|I-205|integration|`material_chunks` never holds unpublished content|archive + publish cycles leave only chunks of currently-published sections|
|I-206|integration|CP mapping `CONFLICT` on duplicate `(subject_id, cp_code)`; audited|duplicate returns `CONFLICT`; a `validated` transition writes an `audit_logs` row|
|E-201|e2e|teacher authors (save meta + section + objective), previews, publishes a module|the draft is invisible to a student; after publish the student sees it (FR-LEARN-006)|
|E-202|e2e|student reads a module: opens objectives, a formula renders via KaTeX, an SVG renders with no external request (FR-LEARN-003), navigates sections and marks the last complete once (FR-LEARN-005)|formula + SVG render; completion bar reflects exactly one completion|
|E-203|e2e|simulation embed: a module with a declared simulation exposes one inline harness whose parameter state survives the deep-link transition (FR-LEARN-004)|inline harness present; state carried to `/siswa/simulasi/<simId>`; M03 harness honors the declared contract|

## 8. Definition of Done

- All FR-LEARN-001..007 + FR-ADMIN-003 verified (§7 + feature/module specs).
- Module listing excludes unpublished modules; completion marks once per student.
- All six topics reachable with seed modules (provisional CP/TP rows carry the marker).
- The FR-LEARN-004 embed contract (snapshot ≤ 8 KB, state survives transition) is declared and
  verified by the M03 harness — M03 is a separate milestone; M02 provides the embed surface and
  documents the contract for the harness.
- DoD documentation instances exist in `docs/09-specifications/`: MODULE-SPEC-TEMPLATE.md
  instances for the six topics (one per `CURRICULUM-MAPPING.md` §2).
- G3 signed by the human owner.

## 9. Documentation Updates

- `PROGRESS.md` M02 row → `IN PROGRESS` at C02-01, `DONE` at G3; `PROJECT-STATUS.md` M02
  record. Executed in the first build session, not by this plan.
- MODULE-SPEC instances (six) created during C02-05.
- `API-SPEC.md`, `API-ENDPOINT-MAP.md`, `DATABASE-DESIGN.md`, `DATA-DICTIONARY.md`,
  `SEED-DATA-STRATEGY.md`, `MODULE-MAP.md` unchanged: contracts are frozen, implementation only
  fills them.

## 10. Gate

G3 is raised by this plan set; closes the milestone after implementation (prompt 14). No
deployment of any kind occurs in M02.

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-07
