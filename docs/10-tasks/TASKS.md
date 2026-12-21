# Tasks

Stage: 7 — Workflow, Tasks and Specifications
Scope: the complete task register for milestones M00–M15. Each task is uniquely identified and
traceable to one milestone, one chapter, one or more requirement IDs and one acceptance
criterion. `MILESTONE-ROADMAP.md` is the parent plan; this register is the working checklist.
Tasks are executed by prompt `9_plan_implementation.md` (per-milestone plans that reference
these IDs) and closed by prompt `14_Milestone Closure.md`.
Blocked by: `BLK-001`, `BLK-002`, `BLK-003` where noted; see `docs/00-governance/BLOCKERS.md`.

## 1. Task Register

Legend: `Req.` = requirement IDs covered; `AC` = acceptance-criterion IDs of the owning
milestone in `MILESTONE-ROADMAP.md`; `Dep.` = task dependencies within the register.
Status vocabulary: `OPEN` / `IN PROGRESS` / `DONE` (git history is the change log; a task
is DONE only when its milestone's Definition of Done is met).

| ID | Milestone | Task | Req. | Status |
| :--- | :--- | :--- | :--- | :--- |
| T00-001 | M00 | Repository scaffold (Next.js, TS, Tailwind, shadcn/ui) | — | IN PROGRESS |
| T00-002 | M00 | Governance skeleton `docs/00-governance/` (6 docs) | — | IN PROGRESS |
| T00-003 | M00 | CI pipeline shell (typecheck, lint, unit, build) | — | IN PROGRESS |
| T01-001 | M01 | Platform DB client and config (`platform/db`, `platform/config`) | FR-AUTH-004 | IN PROGRESS — C01-01: client, M01 schema, migration `0001_lively_loki`, `config/limits.ts`; C01-02 applied both migrations to a disposable Neon branch 2026-12-14 and corrected the two defects the first apply exposed (F-107 `citext`, F-116 `IMPLIES`) |
| T01-002 | M01 | Better Auth configuration (`platform/auth`) | FR-AUTH-001, 004 | IN PROGRESS — C01-01: capability check resolved, no adapter; C01-02 closed Argon2id hashing (F-103) and the session-token digest at rest (F-102) through `platform/auth/{credential-hash,session-token-store}.ts` |
| T01-003 | M01 | Identity module: credentials, sessions, revocation | FR-AUTH-001–007 | IN PROGRESS — C01-02: `modules/identity/{service,schema,policy,index}.ts`; U-103..U-106 green and I-101, I-102, I-103, I-105 green against the disposable Neon branch, skipped when no `DATABASE_URL` is set |
| T01-004 | M01 | Role matrix and `requireRole` guard | FR-AUTH-005 | IN PROGRESS — C01-02: `policy.ts` (`requireRole`, `requireSession`, `ROLE_HOME`, revoked/expired/inactive → `AUTH_REQUIRED`, wrong role → `FORBIDDEN`); U-105 green and the I-101/I-102 guard halves green on the branch |
| T01-005 | M01 | Throttling and lockout via `login_attempts` | FR-AUTH-007 | IN PROGRESS — C01-02: `throttle.ts` sliding ten-minute window (five per identifier, twenty per address), `RATE_LIMITED` with `retry_after_seconds`; U-104 green and I-103 green on the branch (five retained rows, no plaintext identifier) |
| T01-006 | M01 | Credential reset and change (incl. `must_change_credential`) | FR-AUTH-006 | IN PROGRESS — C01-03: `modules/identity/service.ts` (`requestReset` OP-AUTH-04 with three per identifier per hour counted over `verifications`, `confirmReset` OP-AUTH-05 claiming the single-use token inside a transaction and revoking every session, `changeCredential` OP-AUTH-06 clearing the flag and revoking every other session); I-104, I-105 and I-106 green on the branch, A-08's gate refused with `FORBIDDEN`; `/reset-sandi` and `/ganti-sandi` documented (F-110) |
| T01-007 | M01 | Classes module: create, join code, enrollment, roster, rotate | FR-CLASS-001–007 | IN PROGRESS — C01-04: `modules/classes/{schema,service,index}.ts` (OP-CLASS-01..08, RD-CLASS-01's read surface and the shared `isEnrolled`); one ownership predicate behind every owner operation, so a foreign or archived class answers the same `NOT_FOUND` body as a class that never existed (I-108), and every dead code answers the single FR-CLASS-002 message (I-109) — both green on the disposable Neon branch with 15 unit and 5 integration scenarios added and no migration needed; FR-CLASS-005 is PARTIAL (the roster has the enrollment date, the last activity needs `learning_events`, F-126) and the `/gabung` screen stays with T01-010/C01-05 (F-127) |
| T01-008 | M01 | Admin account lifecycle (create/deactivate/reactivate, PIN reset) | FR-ADMIN-001, 002 | IN PROGRESS — C01-05: `modules/admin/{schema,service,index}.ts` — `createStaff` (OP-ADMIN-01, twelve-character floor for an administrator through `adminSecretFloorProblem`), `setUserStatus` (OP-ADMIN-02, revokes every session of a deactivated account in the same transaction, refuses the last active administrator under a `FOR UPDATE` count), `resetCredential` (OP-ADMIN-03, an administrator for any account, a teacher only for a student of their own class); I-107/A-12 green on the branch with 13 unit and 8 integration scenarios; FR-ADMIN-002 is PARTIAL, the deactivate/reactivate half is built while no operation creates a student account (F-133), and the `/admin/**` surfaces are M02 (RD-ADMIN-01) |
| T01-009 | M01 | Sign-in screens (staff + student) | FR-AUTH-001, 002 | IN PROGRESS — C01-05: `/masuk` and `/siswa/masuk` over one `components/auth/sign-in-form.tsx` (CMP-71, mode as a prop) — the catalogue `AUTH_REQUIRED` sentence is replaced by one credential caption per mode (F-114), a refused credential keeps the entered values, and `homePathForRole` decides the landing of each role; E-101 and E-102 green in `tests/e2e/sign-in.spec.ts` (the two sign-ins, a refused secret at each mode, and a student identifier refused on the staff form); the minute form of `RATE_LIMITED` is unit-tested in `tests/unit/auth/error-notice.test.ts`, the throttle itself by the identity integration rows |
| T01-010 | M01 | Class-join screen (`/gabung`) | FR-AUTH-003 | IN PROGRESS — C01-05: `components/auth/join-form.tsx` (CMP-76) up-cases the code before submission, names the class and its teacher on the confirmation, answers a student who is already enrolled with `Anda sudah terdaftar di kelas ini.` instead of failing, and renders the single dead-code sentence inside the CMP-27 banner with the field caption `#code-error` (F-131); E-103 green in `tests/e2e/join-class.spec.ts`, anonymous visitors redirected to `/siswa/masuk` |
| T01-011 | M01 | Seeds: teacher, admin, two students, one class | FR-CLASS-001 | IN PROGRESS — C01-05: `platform/db/seed/{namespace,connection,reference,demo}.ts` — `db:seed:reference` writes `roles`, `subjects` and `academic_years`, `db:seed:demo` writes the administrator, the teacher `guru1@example.test`, the students `siswa01`/`siswa02` (PIN `123456`), the class `X TITL 1` and its live code `DEMO01`; every id comes from `seededUuid` (UUIDv5), so a rerun is idempotent and `--reset-demo` reproduces the same dataset, and the tier stays narrower than `SEED-DATA-STRATEGY.md` §4 because the remaining tables arrive with their own milestones (F-135) |
| T01-012 | M01 | Modal: login_attempts unique per identifier+window | FR-AUTH-007 | IN PROGRESS — C01-02: the window is counted over an append-only table by `login_attempts_identifier_attempted_at_idx` (migration `0001_rapid_la_nuit`, applied to the branch); a UNIQUE constraint is not usable because the frozen design retains every row (F-113) |
| T02-001 | M02 | Learning module: module entity, sections, objectives | FR-LEARN-001, 002 | IN PROGRESS — C02-01: `platform/db/schema/index.ts` gained `cp_mappings`, `learning_modules`, `module_objectives`, `module_sections`, `module_simulation_links` and the four M02 enums, migration `0003_noisy_blue_blade` generated (additive only; the `simulations` FK waits for C03-05, F-138, and two indexes that duplicate unique keys are not created, F-139); `modules/learning/{schema,service,index}.ts` carries the OP-LEARN-01..07 payloads, `sanitizeSectionBody`, `sectionOrderProblem`, the seven operations with one ownership predicate (`saveModuleMeta`, `saveSection`, `reorderSections` in one transaction, `saveObjective`, `deleteSection`, `publishModule` with the completeness gate under `FOR UPDATE`, `archiveModule`), the `saveModule` facade (F-143) and the RD-LEARN-01 reads; U-201 (21 cases) and U-202 (7 cases) green, typecheck clean, lint 0 problems, 31 files / 223 unit tests green. Open: the migration is unapplied (no `DATABASE_URL`, KI-2), `chunk_count` and the chunk delete belong to T02-004/T02-009 (F-140), the rate limits (F-141) and the audit row (F-142) have no backing store |
| T02-002 | M02 | CP mapping service (`admin.upsertCpMapping`) | FR-ADMIN-003 | IN PROGRESS — C02-02: `modules/admin/schema.ts` gained `upsertCpMappingSchema` with the `validated`-needs-`element` rule (a `superRefine` that names `fields.element`), `modules/admin/service.ts` gained `upsertCpMapping` (OP-ADMIN-06: insert without `id`, update by key with it, `CONFLICT { cp_code }` translated from `cp_mappings_subject_code_key`, `VALIDATION_FAILED { id }` and `{ subject_id }` for the two missing references, no audit write — F-134) plus the `listCpMappings` read grouped by subject, and the barrel exports both. `/admin/kurikulum` renders CMP-69 `CpMappingRow` with the `REQUIRING SCHOOL VALIDATION` marker (CMP-19 above `md`, the card layout below it) and CMP-78 `CpMappingForm` revealed by `?cp=`/`?subject=` (a new component id; CMP-05 is the native element only, F-148), and `app/(admin)/admin/layout.tsx` carries the container, the navigation and the sign-out for both admin pages. Tests: `tests/unit/admin/cp-mapping-schema.test.ts` (U-201's administrative half, 15 cases) and `tests/integration/cp-mapping.test.ts` (I-206, 8 cases, self-skipping). Evidence: typecheck clean, lint exit 0 with 0 problems, 32 files / 238 unit tests green, integration 2 files / 4 tests green with 5 files / 30 skipped (no `DATABASE_URL`, KI-2), `npm run db:generate` reports no schema change so the chapter adds no migration, and `npm run build` passes with placeholder environment values where both admin routes build as dynamic. Open: I-206 is `NOT RUN` without a disposable branch, I-206's audit half is `NOT RUN` (F-134), the rendered page could not be opened here, and `listCpMappings` does not select `subjects.is_active` (F-147). Report `docs/13-reports/C02-02-CP-MAPPING-REPORT.md` |
| T02-003 | M02 | Teacher module authoring UI (draft/save/preview) | FR-LEARN-006 | IN PROGRESS — C02-03: `RD-LEARN-02`'s two pages exist — `/guru/modul` (the author's own modules in every status, grouped under the subject labels `modules/admin.listSubjectOptions` serves, with the `?baru=1` create form) and `/guru/modul/[id]` (the metadata summary or CMP-79 `ModuleMetaForm`, CMP-36 `ObjectiveList` with CMP-81 `ModuleObjectiveEditor`, CMP-82 `ModuleSectionList` with CMP-80 `ModuleSectionEditor` and its live CMP-37 preview, CMP-83 `PublishPanel`, and the `?pratinjau=1` reading preview) — over `app/(teacher)/guru/modul/actions.ts`'s eight actions on OP-LEARN-01..07, all wrapped in `runAction` and revalidating the module path after the result. `modules/learning` gained the read surface `listModulesForTeacher`/`getModuleForTeacher` (the second adds `API-SPEC.md` §11's published-module-of-a-taught-subject branch through `classes.taughtSubjectIds` — F-149; a foreign draft, a foreign subject and an unknown identifier answer one `NOT_FOUND` body), `modules/admin` the `listSubjectOptions`/`listCpOptions` pickers and `modules/learning/schema.ts` the pure `publicationGaps` gate `publishModule`, U-203 and the editor checklist now share. Tests: `tests/unit/learning/markdown-renderer.test.tsx` (U-206, 10 cases), `tests/unit/learning/publication-gate.test.ts` (U-203, 6 cases), `tests/integration/module-authoring.test.ts` (I-207, 13 cases, self-skipping) and `tests/e2e/authoring.spec.ts` (E-201, UF-09 steps 1-6 plus the student's route-level refusal). Evidence: typecheck clean, lint exit 0 with 0 problems, 34 files / 254 unit tests green (238 before the chapter), integration 2 files / 4 tests green with 6 files / 43 skipped (no `DATABASE_URL`, KI-2), `npm run db:generate` reports no schema change so the chapter adds no migration, and `npm run build` passes with placeholder environment values where `/guru/modul` and `/guru/modul/[id]` build as dynamic routes. Open: I-207 and E-201 are `NOT RUN` without a disposable branch, the rendered pages could not be opened here, E-201's student-visibility half is `BLOCKED (student reading surface is C02-04)`, reordering is keyboard-only (F-152), an objective cannot be removed (F-150), the renderer's subset stops short of tables and images (F-151) and no rate limit backs `saveSection`/`publishModule` (F-124, F-141). Report `docs/13-reports/C02-03-MODULE-AUTHORING-REPORT.md` |
| T02-004 | M02 | Publication flow (publish → visible, chunk creation) | FR-LEARN-006 | IN PROGRESS — C02-05: `publishModule` deletes and rebuilds the module's `material_chunks` in the same `FOR UPDATE` transaction and returns `chunk_count`; the already-published branch answers the existing count without rewriting rows. C02-04's visibility read and C02-05's chunk write are unit-verified; I-204/I-205 and the rendered publication press are NOT RUN without a database (KI-2) |
| T02-005 | M02 | Ordered module navigation + completion marking | FR-LEARN-005 | IN PROGRESS — C02-04: `modules/analytics/{schema,service,index}.ts` (`planModuleCompletion` U-205; `completeModule` with role/Zod, `getModuleSequence` last-section guard, `FOR UPDATE`/`onConflictDoNothing` once-only transaction and first-writer-only `module_complete` event), `/siswa/modul/[moduleId]` rail/pager over `?bagian` and `CompleteModulePanel` on the last section; U-205 5 cases green, I-208 5 scenarios written and skipped without `DATABASE_URL`, E-202 written and self-skipped; `student_progress`/`learning_events` migration `0004_square_satana` generated (KI-2) |
| T02-006 | M02 | Module reading view with multimedia (SVG, formulas) | FR-LEARN-003 | IN PROGRESS — C02-04: `/siswa/modul/[moduleId]` renders objectives, `CpReference` with the provisional marker, CMP-33 `SectionRail`, CMP-34 `ContentBlock`, CMP-35 `Formula` over installed `katex@0.19.1` (`htmlAndMathml`, `trust:false`), CMP-87 `InlineDiagram` for closed series/parallel keys and the widened CMP-37 markdown subset; U-207 4 math cases, U-208 3 content-block cases green; E-202 asserts `.katex`, SVG and no cross-origin request when run (KI-2); CMP-32 student variant and CMP-38 bar on `/siswa` and `/siswa/modul` |
| T02-007 | M02 | Simulation embed and deep link (contract with M03) | FR-LEARN-004 | IN PROGRESS — C02-04: `modules/learning` exposes `simulations` from `module_simulation_links`; CMP-84 `SimulationEmbed` mount surface (new id; CMP-39 remains M03's `SimulationHarness`) renders one section per link with `data-testid="simulation-embed"` and `buildSimulationHref` → `/siswa/simulasi/<id>`; `SIMULATION-MODULES.md` §4 records the URL state and ≤ 8 KB snapshot contract; U-209 2 cases green. E-203 is BLOCKED by F-138 until M03 C03-05 adds the catalog/harness |
| T02-008 | M02 | Assessment link on module (shared topic tag) | FR-LEARN-007 | IN PROGRESS — BLOCKED by F-145: M02 has no `assessments` table or module topic tag, so the reading view renders no link and makes no assessment call; the slot remains for M05 |
| T02-009 | M02 | RAG chunking at publication (`material_chunks`) | FR-AI-003 | IN PROGRESS — C02-05: `material_chunks` and migration `0005_nebulous_nightmare` (pgvector extension, nullable `embedding`), pure `platform/content/chunking.ts` (200/300-token bounds, CP→topic mapping), U-204 3 cases and the seed-content contract 2 cases green; `archiveModule` deletes chunks; I-204/I-205 five scenarios written and skipped without `DATABASE_URL`. Embedding/retrieval stay M04 (F-161) |
| T02-010 | M02 | Seed modules for six topics (provisional CP/TP rows) | FR-LEARN-001 | IN PROGRESS — C02-05: six `content/modules/MOD-0N-*.md` proof files, six `MODULE-SPEC-MOD-0N.md`, provisional `CP-DDTK-01..06` in the reference tier and six published demo modules with objectives/sections/chunks; `module_simulation_links` waits on M03 (F-162). Seed execution `NOT RUN` without `DATABASE_URL`; the parser/contract test is green |
| T03-001 | M03 | Engine core: `units.ts`, `tables.ts`, `types.ts` | FR-SIM-001 | DONE |
| T03-002 | M03 | Clamp and snapshot harness (`clamp.ts`, `snapshot.ts`) | FR-SIM-006 | DONE |
| T03-003 | M03 | `engine/resistor.ts` (ohm-law, color code) | FR-SIM-002 | DONE |
| T03-004 | M03 | `engine/circuit.ts` (series-parallel + Kirchhoff) | FR-SIM-004 | DONE |
| T03-005 | M03 | `engine/protection.ts` (MCB thermal/magnetic, fuse, ELCB) | FR-SIM-003 | DONE |
| T03-006 | M03 | `engine/cable.ts` (ampacity + voltage drop) | FR-SIM-005 | DONE |
| T03-007 | M03 | `engine/meter.ts` (multimeter modes + probe-error) | FR-SIM-008 | DONE |
| T03-008 | M03 | `engine/wiring.ts` (one/two-way + intermediate) | FR-SIM-009 | DONE |
| T03-009 | M03 | `engine/power.ts` (P/Q/S, kWh register, capacitor) | FR-SIM-010 | DONE |
| T03-010 | M03 | Simulation page shell (`/siswa/simulasi/[simId]`, RD-SIM-01) | FR-SIM-006 | DONE — C03-03: `app/(student)/siswa/simulasi/[simId]/{page,not-found}.tsx`, `requirePageActor('student')` before `getSimulation`, metadata and the harness; the build generated the route |
| T03-011 | M03 | Scene components (SVG, `role="img"`) | FR-SIM-002–005 | DONE — C03-03: `components/simulation/scenes/{types,ohm-law,circuit,power,cable,protection,resistor}-scene.tsx`, Indonesian `aria-label`/`<title>`, `animateMotion` particles omitted under reduced motion |
| T03-012 | M03 | Controls + formula panel + mode switch + hazard overlay + chip | FR-SIM-006, FR-EXTRA-004 | DONE — C03-03: `ParameterControl`, `FormulaPanel`, `ModeSwitch`, `HazardOverlay`, `VersionChip` and `LiveRegion` composed by `SimulationHarness`; clamped/error/unavailable states and URL sync |
| T03-013 | M03 | Snapshot for `Tanya AI` (≤ 8 KB, OP-AI-04) | FR-SIM-007 | DONE |
| T03-014 | M03 | Catalog + `engineVersion` parity (OP-SIM-01, RD-SIM-01) | RD-SIM-01 | PARTIAL — engine-side parity I-301/I-302 and the C03-03 page shell/version chip exist; the database catalog guard is C03-05 (T03-021) |
| T03-015 | M03 | Hand-calculated fixtures for all 9 areas | FR-SIM-001 | DONE |
| T03-016 | M03 | Frame-budget trace instrumentation | NFR-PERF-002 | BLOCKED — the scaffold exists (C00-01), but the trace needs a seeded Playwright session and Android emulation; C03-03 scenes are CSS/SVG and unmeasured |
| T03-017 | M03 | Engine import-boundary lint rule (engine/** self only) | FR-SIM-001 | DONE |
| T03-018 | M03 | Engine corrections required by the UI (6-band resistor parse, meter range clamp, protection `reset`) | FR-SIM-002, FR-SIM-003, FR-SIM-008 | DONE — C03-03: six-band parse and tempco (U-314), per-mode meter range clamp (U-315), protection reset passthrough (U-316) |
| T03-019 | M03 | Simulation registry: catalog constant + per-simulation clamp/compute/defaults dispatch | FR-SIM-001, FR-SIM-006 | DONE — C03-03: `modules/simulation/registry.ts` with eight keys in architecture order, six available and meter/wiring disabled for C03-04; U-313 six cases plus U-317 snapshot bound |
| T03-020 | M03 | Harness interaction layer: live-region throttle, clamped/error/tripped states, reduced motion, deep-link state | FR-SIM-006, FR-LEARN-004 | DONE — C03-03: `SimulationHarness` and `live-region.ts`; four-per-second drag budget, always-published keyboard path (U-318), safe/K3 hazard announcements, reduced motion and `history.replaceState`; E-301..E-304 written, NOT RUN without a database (KI-2) |
| T03-021 | M03 | `simulations` + `simulation_attempts` schema, migration, catalog seed, version parity | RD-SIM-01 | OPEN |
| T03-022 | M03 | `OP-SIM-01` `recordAttempt`: payload schema, version/enablement/enrollment guards, insert, 8 KB bound | FR-SIM-001, FR-SIM-006 | OPEN |
| T04-001 | M04 | Provider registry and adapters (interface + stub) | FR-AI-001, 002 | OPEN |
| T04-002 | M04 | Prompt registry + versioning (`ai_prompts`) | FR-AI-012 | OPEN |
| T04-003 | M04 | RAG retrieval (pgvector) + topic-tag filter | FR-AI-003 | OPEN |
| T04-004 | M04 | Schema validation + sanitization | FR-AI-011 | OPEN |
| T04-005 | M04 | Quota + rate limits per student/class | FR-AI-013 | OPEN |
| T04-006 | M04 | Call log (`ai_calls`) with NFR-OBS-001 six fields | NFR-OBS-001 | OPEN |
| T04-007 | M04 | Fallback path (FR-AI-014) | FR-AI-014 | OPEN |
| T04-008 | M04 | Contract tests with stubbed adapter | FR-AI-001 | OPEN |
| T05-001 | M05 | Assessment schema (assessments, questions, options) | FR-ASSESS-001–003 | IN PROGRESS — C05-01: eight tables, three new enums plus the reused `cognitive_level`, and migration `0007` generated; application to a branch BLOCKED without `DATABASE_URL` |
| T05-002 | M05 | Item authoring + diagnosis validation | FR-ASSESS-001, 002 | IN PROGRESS — C05-01: validators and four authoring operations implemented; 25 unit tests PASS, I-501/I-502 BLOCKED, audit row waits on F-126 |
| T05-003 | M05 | Publication to a class + scheduling | FR-ASSESS-004 | IN PROGRESS — C05-02: `publishAssessment` (S-07 per-question failures, `published_at`, injected notification contract, idempotent) and `closeAssessment` implemented; 4 unit tests PASS, I-503 BLOCKED without `DATABASE_URL`, I-515 BLOCKED by F-126 and the M10 notifier is not wired |
| T05-004 | M05 | Attempt lifecycle (start, timeout, single active) | FR-ASSESS-005 | IN PROGRESS — C05-03: `policy.ts` predicates/state machine, `startAttempt`, `getAttemptState` and `voidAttempt` implemented; 13 policy unit tests PASS; I-504/I-505/I-506/I-510 BLOCKED without `DATABASE_URL`; the `attempt.void` audit row waits on F-126 |
| T05-005 | M05 | Submission idempotency + retake approval | FR-ASSESS-009 | IN PROGRESS — C05-03: `submitAttempt` (stored-result replay, different-key `CONFLICT`, expiry branch, one result row) and `grantRetake` (enrollment/attempt/pending checks, consumed approval) implemented; I-507/I-509/I-511 BLOCKED without `DATABASE_URL`; the `retake.grant` audit row waits on F-126; C05-04 supplies `scoreAttempt` and the result writer |
| T05-006 | M05 | Server-side deterministic scoring | FR-ASSESS-006 | IN PROGRESS — C05-04: `modules/assessment/scoring.ts` adds pure `scoreAttempt` (integer hundredths, half-up two-decimal percentage, counts, `algorithm_version`, per-item detail) and `writeAttemptResult`; `submitAttempt` uses the scorer and writer; 8 unit tests PASS (U-501..U-505); I-507 BLOCKED without `DATABASE_URL` |
| T05-007 | M05 | Review pre/post close + key projection | FR-ASSESS-007, NFR-SEC-002 | IN PROGRESS — C05-05: `modules/assessment/projection.ts` adds pure `projectAttemptItems`/`projectReview`/`projectTeacherResults`/`projectStoredResult`; `reviewAttempt` enforces student own-attempt/teacher own-class ownership and selects key columns only after `keysRevealed`/`isClosed`; 8 projection unit tests PASS (U-512, U-513, U-517); I-512 collected and BLOCKED without `DATABASE_URL`; three specification instances written |
| T05-008 | M05 | Question bank filters + reuse | FR-ASSESS-008 | IN PROGRESS — C05-06: `modules/assessment/bank.ts` adds pure `filterQuestionBank`/`buildQuestionClone`; `listQuestionBank` returns only the owning teacher's non-archived-class questions with optional exact `topic_tag`/`cognitive_level` filters; `reuseQuestion` locks an owned draft target, copies question/indicators/options into fresh rows with appended `order_index` and leaves the source untouched; 6 bank unit tests PASS (U-514, U-516); I-514 collected and BLOCKED without `DATABASE_URL` |
| T05-009 | M05 | Per-item distribution view | FR-ASSESS-010 | IN PROGRESS — C05-06: `modules/assessment/distribution.ts` adds pure `aggregateItemDistribution`; `getItemDistribution` reports per-item option counts/shares and an explicit `unanswered` bucket over `submitted` attempts only (in_progress/expired/voided excluded), owner-scoped and key-free; 4 unit tests PASS (U-515); I-513 collected and BLOCKED without `DATABASE_URL` |
| T05-010 | M05 | Tamper test: no client-side score | NFR-DATA-001 | IN PROGRESS — C05-05 closes the unit half: U-517 stored-result passthrough PASS and no score arithmetic exists outside `scoring.ts`; I-508 tamper integration case added (forged `score`/`is_correct`/`points` stripped, stored result equals recomputation, mutated response isolated from fresh read) and BLOCKED without `DATABASE_URL`; I-512 `A-10` scan added and BLOCKED |
| T06-001 | M06 | `evaluateAttempt` orchestration | FR-AI-004, 006 | OPEN |
| T06-002 | M06 | Narrative composition + four components | FR-AI-005 | OPEN |
| T06-003 | M06 | Remedial set proposal + approval + deep link | FR-AI-010 | OPEN |
| T06-004 | M06 | Regeneration (owner, max 3×) | FR-AI-004 | OPEN |
| T06-005 | M06 | Fallback (FR-AI-014) notice | FR-AI-014 | OPEN |
| T07-001 | M07 | Tutor service + context assembly | FR-AI-007, 008 | OPEN |
| T07-002 | M07 | Streaming route handler with CSRF/origin checks | FR-AI-007, AUTH-RBAC §8 | OPEN |
| T07-003 | M07 | Guardrail `tutor-guarded@1` + refusal logging | FR-AI-009 | OPEN |
| T07-004 | M07 | Floating panel UI (collapsible, incremental render) | FR-AI-007 | OPEN |
| T07-005 | M07 | Snapshot handoff from a simulation | FR-SIM-007, FR-AI-008 | OPEN |
| T07-006 | M07 | Session persistence (`chat_sessions`, `chat_messages`) | FR-AI-007 | OPEN |
| T08-001 | M08 | Event logging (`learning_events`) | FR-ANALYTICS-003 | OPEN |
| T08-002 | M08 | Student progress projection | FR-ANALYTICS-001 | OPEN |
| T08-003 | M08 | Misconception heatmap | FR-ANALYTICS-002 | OPEN |
| T08-004 | M08 | CSV export (class-scoped, header, one row per attempt) | FR-ANALYTICS-004 | OPEN |
| T08-005 | M08 | Evaluation history view | FR-ANALYTICS-005 | OPEN |
| T08-006 | M08 | Admin AI usage view (`admin.getAiUsage`, FR-ADMIN-004) | FR-ADMIN-004 | OPEN |
| T09-001 | M09 | Notes service + UI (`catatan`) | FR-EXTRA-001 | OPEN |
| T09-002 | M09 | Flashcards service + review queue (`kartu`) | FR-EXTRA-002 | OPEN |
| T09-003 | M09 | Badge engine + seeded definitions | FR-EXTRA-003 | OPEN |
| T10-001 | M10 | Notification service (3 events, dedupe) | FR-NOTIF-001–003 | OPEN |
| T10-002 | M10 | In-app list + read state + badge | FR-NOTIF-001 | OPEN |
| T11-001 | M11 | LCP budget on school connection (Lighthouse p75) | NFR-PERF-001 | OPEN |
| T11-002 | M11 | Frame-trace budget regression gate | NFR-PERF-002 | OPEN |
| T11-003 | M11 | TTFB budget for tutor stream | NFR-PERF-003 | OPEN |
| T11-004 | M11 | Secret scan in CI + network-response inspection | NFR-SEC-001 | OPEN |
| T11-005 | M11 | Route-by-route server-side check review | NFR-SEC-002 | OPEN |
| T11-006 | M11 | Call-log completeness query | NFR-OBS-001 | OPEN |
| T11-007 | M11 | Central `AppError` → HTTP mapping audit | NFR-SEC-002 | OPEN |
| T11-008 | M11 | Import-boundary lint rule for all modules | FR-SIM-001 | OPEN |
| T12-001 | M12 | WCAG 2.1 AA audit (axe + manual) | NFR-A11Y-001 | OPEN |
| T12-002 | M12 | Browser-matrix smoke (Chrome/Edge/Android ≥ 120) | NFR-COMPAT-001 | OPEN |
| T12-003 | M12 | Security test suite (adversarial) | SECURITY-CHECKLIST | OPEN |
| T12-004 | M12 | AI quality evaluation | AI-QUALITY-TEST | OPEN |
| T12-005 | M12 | Simulation interaction test run | SIMULATION-TEST | OPEN |
| T12-006 | M12 | Acceptance-criteria runbook | ACCEPTANCE-CRITERIA | OPEN |
| T13-001 | M13 | Vercel + Neon dev/staging/prod environments | — | OPEN |
| T13-002 | M13 | CI/CD promotion pipeline (drizzle-kit migrations) | — | OPEN |
| T13-003 | M13 | Migration + seed pipeline on fresh branch | SEED-DATA-STRATEGY §5 | OPEN |
| T13-004 | M13 | Ops docs: DEPLOYMENT, ENV, MIGRATION, BACKUP, MONITOR, RUNBOOK, INCIDENT | — | OPEN |
| T13-005 | M13 | Backup/restore drill | — | OPEN |
| T14-001 | M14 | Module content authorship (6 topics, `content/modules/`) | FR-LEARN-001 | OPEN |
| T14-002 | M14 | Catalog + reference seeds (8 sims, `engine_version='1.0.0'`, prompts, badges, CP rows) | FR-SIM-001 | OPEN |
| T14-003 | M14 | Curriculum validation pass (BLK-001 close) | FR-ADMIN-003 | OPEN |
| T14-004 | M14 | Traceability script (markers, tags, links) | DOC-STD §8 | OPEN |
| T15-001 | M15 | Success-metrics measurement run | SUCCESS-METRICS | OPEN |
| T15-002 | M15 | Milestone closure reports (`docs/13-reports/`) | — | OPEN |
| T15-003 | M15 | Final acceptance run + signoff | — | OPEN |
| T15-004 | M15 | Thesis deliverable assembly | — | OPEN |

## 2. Task Status Rules

- A task is `IN PROGRESS` only while its milestone plan (prompt 9) is executing it.
- A task becomes `DONE` only when its milestone's Definition of Done is met and the closure
  report at G11 is signed; a passing implementation without the closure signoff is
  `IN PROGRESS`.
- Task IDs are stable: they are referenced by `PROGRESS.md`, `IMPLEMENTATION-LOG.md`, chapter
  plans and test reports; renumbering is forbidden after a milestone plan is approved.
- Deprecated tasks are marked `WITHDRAWN` with a one-line reason; the ID is never recycled.

## 3. Requirement Coverage per Milestone

| Milestone | Requirement groups fully covered | Notes |
| :--- | :--- | :--- |
| M01 | FR-AUTH-*, FR-CLASS-*, FR-ADMIN-001/002 | AUTH-RBAC.md §10 A-01..A-12 are the acceptance suite |
| M02 | FR-LEARN-*, FR-ADMIN-003 | FR-LEARN-004 verified against M03 harness |
| M03 | FR-SIM-*, FR-EXTRA-004 | 8 catalog rows + 2 extension modes |
| M04 | FR-AI-001–003, 011–014 | Stub adapter; BLK-003 bounds production selection |
| M05 | FR-ASSESS-* | Scoring deterministic on server (NFR-DATA-001) |
| M06 | FR-AI-004–006, 010 | Needs M05 scored attempts |
| M07 | FR-AI-007–009 | Snapshot from M03; guardrail on M05 attempt state |
| M08 | FR-ANALYTICS-* | Reader-only; no writes into other modules |
| M09 | FR-EXTRA-001–003 | Badges incl. ohm-law + wiring-safety |
| M10 | FR-NOTIF-* | Exactly three events in v1 |
| M11 | NFR-PERF-*, NFR-SEC-*, NFR-OBS-*, NFR-DATA-001 | Measured on staging |
| M12 | NFR-A11Y-001, NFR-COMPAT-001 | Audit pass after M11 |
| M13 | — | Ops readiness; no app code |
| M14 | FR-LEARN-001, FR-ADMIN-003 (validation) | BLK-001/002 dependent |
| M15 | — | Acceptance + thesis |

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-21