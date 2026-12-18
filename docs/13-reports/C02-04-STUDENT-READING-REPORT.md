# C02-04 — Student Reading View and Completion

Stage: 5 — Implementation (chapter record, not a milestone closure report)
Scope: chapter C02-04 of milestone M02 (`CHAPTER-MAP.md` §1 row C02-04, `TASK-BREAKDOWN.md` rows
T02-005..T02-008): the student reading view `RD-LEARN-01` at
`/siswa/modul/[moduleId]`, the section rail and forward/backward navigation, the multimedia
surfaces (KaTeX formula, inline SVG diagram, markdown), the CP reference row with the provisional
marker, the once-only completion write of `FR-LEARN-005`, the simulation embed mount and deep link
of `FR-LEARN-004`, and the assessment-link slot of `FR-LEARN-007` where the frozen data model
allows it. It adds the student shell, the module list and the dashboard module cards, the
`student_progress` and `learning_events` M02 usage, and U-205, U-207..U-209, I-208, E-202 and
E-203. It does not implement C02-05 (chunking, `material_chunks`, seeds), M03's simulation
harness, M05's assessments, or M08's progress projection, and it closes neither M02 nor any
milestone acceptance criterion.
Related: `docs/10-tasks/milestones/M02/{CHAPTER-MAP,IMPLEMENTATION-PLAN,TASK-BREAKDOWN,TEST-PLAN,ACCEPTANCE-CRITERIA}.md`,
`docs/01-discovery/PRD.md` FR-LEARN-003..007, `docs/03-data/{DATA-DICTIONARY,DATABASE-CONSTRAINTS}.md`,
`docs/04-api/API-SPEC.md` §9, §12, `docs/05-ux/{COMPONENT-INVENTORY,SITEMAP,USER-FLOW,ACCESSIBILITY}.md`,
`docs/07-simulation/modules/SIMULATION-MODULES.md` §4, `docs/10-tasks/IMPLEMENTATION-LOG.md` L-012.

The prompt `10_Build_Chapter x.md` carried an unfilled implementation-scope placeholder again, so
the scope was taken from the approved M02 plan set: `CHAPTER-MAP.md` §1 row C02-04 and its §2
boundary row (includes reading view, multimedia, rail navigation, completion-once, simulation
embed surface and deep link, assessment link; excludes M03 computation, M08 projection and
M09 notes/flashcards), and `TASK-BREAKDOWN.md` rows T02-005..T02-008.

## 1. Deliverables

| File | State | Content |
| :--- | :--- | :--- |
| `package.json`, `package-lock.json` | modified | installs `katex@0.19.1` (exact pin), the math typesetter already adopted by `TECH-STACK.md` §1; the package was absent from the scaffold (F-154) |
| `platform/db/schema/index.ts` | extended | `progress_status` and `event_type` enums; `student_progress` (`student_progress_key`, reading non-negative check, completed-carries-date check, student/module cascades) and `learning_events` (`events_student_time_idx`, `events_class_type_idx`, `events_purge_idx`, non-negative duration check, class/module set-null FKs) per `DATA-DICTIONARY.md` §8 and `DATABASE-CONSTRAINTS.md` §4 |
| `platform/db/migrations/0004_square_satana.sql`, `meta/0004_snapshot.json`, `meta/_journal.json` | new | additive migration for the two tables and two enums; checked against the frozen constraints and `npx drizzle-kit check` |
| `modules/analytics/schema.ts` | new | `PROGRESS_STATUSES`, `ProgressSnapshot`, `CompletionValues`, `ModuleCompletionPlan`, the pure `planModuleCompletion(existing, now)` (U-205), `completeModuleSchema`, `analyticsFields` |
| `modules/analytics/service.ts` | new | `listModuleProgress`, `getModuleProgress`, `completeModule`: role check, Zod boundary, `getModuleSequence` re-check (foreign/non-published → `NOT_FOUND`, non-last section → `CONFLICT { section_id }`), transaction with `SELECT … FOR UPDATE`, `onConflictDoNothing().returning()` race handling, first-writer-only `module_complete` event |
| `modules/analytics/index.ts` | new | barrel of the analytics service, types and schemas; no `server-only` in the type-only schema module |
| `modules/learning/service.ts` | extended | `StudentModuleSummary` and `StudentModule` carry `subject_id`; `StudentModule` carries `simulations`; `getModuleForStudent` selects `moduleSimulationLinks` in the same parallel read |
| `modules/learning/index.ts` | extended | exports `StudentSimulationLink` |
| `modules/admin/service.ts` | extended | `CpReference` and `getCpReference(headers, cpMappingId)` (student/teacher/admin, UUID guard, `null` for an absent row) so the reading page reads CP rows through their owner |
| `modules/admin/index.ts` | extended | exports `CpReference` and `getCpReference` |
| `components/learning/formula.tsx` | new | **CMP-35**: server-rendered KaTeX `htmlAndMathml` with `trust: false`, `throwOnError: false`, source-text fallback; the CSS is imported only by the two route entries that can render a formula |
| `components/learning/inline-diagram.tsx` | new | **CMP-87** (allocated): closed `diagram series`/`diagram parallel` fence extraction and inline SVG figures with `role="img"`, `<title>` and token colours; no external request |
| `components/learning/content-block.tsx` | new | **CMP-34**: `formula` → display `Formula` plus source caption; `diagram` → `InlineDiagram` plus the remaining Markdown; other types → `MarkdownRenderer` |
| `components/learning/section-rail.tsx` | new | **CMP-33**: `nav aria-label="Bagian modul"`, ordered links to `?bagian=<sectionId>`, `aria-current="page"` |
| `components/learning/completion-bar.tsx` | new | **CMP-38**: percentage as text beside a progressbar with `aria-valuenow`; the caller supplies the sentence and percent |
| `components/learning/cp-reference.tsx` | new | **CMP-85** (allocated): labelled `dl` of code/element/statement; provisional rows carry the frozen `REQUIRING SCHOOL VALIDATION` marker from CMP-69 |
| `components/learning/complete-module-panel.tsx` | new | **CMP-86** (allocated, client): real form POST with hidden module/section ids, one automatic `requestSubmit()` on mount when not completed, `useActionState` pending/error states, `router.refresh()` on success, distinct first-completion and stored-completion messages |
| `components/learning/labels.ts` | extended | `PROGRESS_LABELS` and `PROGRESS_CLASSES` for the progress chip |
| `components/learning/module-card.tsx` | extended | **CMP-32** gains the `student` variant: progress chip, CMP-38 bar and the reader's link; teacher and archived variants unchanged |
| `components/learning/markdown-renderer.tsx` | extended | math block kind (`$$…$$` single-line and fenced), inline `$…$` token, KaTeX via CMP-35; the rest of the declared subset is unchanged |
| `components/simulation/simulation-embed.tsx` | new | **CMP-84** (allocated): `buildSimulationHref(simulationId)` → `/siswa/simulasi/<id>` and the `SimulationEmbed` mount surface with identity/order data attributes and one `Buka penuh` link per `module_simulation_links` row |
| `app/(student)/layout.tsx` | new | student shell: container, `Navigasi siswa` (`Beranda`, `Modul`) and the sign-out control |
| `app/(student)/siswa/page.tsx` | rewritten | student home: enrolled classes, empty state of UF-02, up to four published module cards with progress, link to the full module list |
| `app/(student)/siswa/modul/page.tsx` | new | all published modules reachable through the student's live enrollments, with progress cards and the empty state |
| `app/(student)/siswa/modul/actions.ts` | new | `completeModuleAction` over `runAction('OP-ANALYTICS-01', …)`, revalidating `/siswa`, `/siswa/modul` and the module path after success |
| `app/(student)/siswa/modul/[moduleId]/page.tsx` | new | `RD-LEARN-01`: page guard, `getModuleForStudent` (`NOT_FOUND` → explanatory card), `?bagian` current section with first-section fallback, `getModuleSequence`, `getCpReference`, `getModuleProgress`, `listModulesForStudent`; objectives, CMP-34, CMP-84 per link, pager, CMP-86 on the last section, post-completion next-module card |
| `app/(teacher)/guru/modul/[id]/page.tsx` | modified | imports `katex/dist/katex.min.css` so the authoring preview's formulas are styled |
| `vitest.config.ts` | modified | `testTimeout: 15_000`; U-311 spawns ten child processes and timed out at the 5 s default only under the full parallel run, without any output divergence |
| `tests/unit/analytics/completion.test.ts` | new | **U-205**, 5 cases over `planModuleCompletion` |
| `tests/unit/learning/markdown-renderer.test.tsx` | extended | **U-207** (allocated), 4 math cases: inline/display KaTeX, malformed TeX error text, trusted-command refusal; the original U-206 cases remain |
| `tests/unit/learning/content-block.test.tsx` | new | **U-208** (allocated), 3 cases: formula caption, diagram plus description, markdown branch |
| `tests/unit/learning/simulation-embed.test.tsx` | new | **U-209** (allocated), 2 cases: deep-link builder and mount surface |
| `tests/integration/student-reading.test.ts` | new | **I-208** (allocated; frozen suite stops at I-206, C02-03 added I-207), 5 scenarios: enrolled read, non-last refusal, first completion + one event, second completion idempotence, unreachable section `NOT_FOUND`; self-skips without `DATABASE_URL`/`AUTH_SECRET` |
| `tests/e2e/student-reading.spec.ts` | new | **E-202** (frozen), authored/published module with a formula section and a diagram section, section navigation, `.katex` and inline SVG, network-origin interception asserting no external request, automatic completion and stored second visit; self-skips without a seeded branch |
| `tests/e2e/simulation-embed.spec.ts` | new | **E-203** (frozen), the inline embed → `/siswa/simulasi/<id>` → back journey; skipped because `F-138` leaves the simulation catalog and harness to M03 |
| `docs/07-simulation/modules/SIMULATION-MODULES.md` | extended | §4 records the CMP-84 mount surface, the URL state contract and the ≤ 8 KB snapshot boundary the M03 harness must honor |
| `docs/05-ux/COMPONENT-INVENTORY.md` | extended | as-built notes for CMP-32..38 and new rows CMP-84..87 |
| `docs/10-tasks/{IMPLEMENTATION-LOG,PROGRESS,TASKS}.md`, `docs/00-governance/PROJECT-STATUS.md` | extended | L-012, the C02-04 record, T02-005..008 status and the report row |
| no change to frozen contracts | — | `API-SPEC.md`, `DATA-DICTIONARY.md`, `DATABASE-CONSTRAINTS.md`, `API-ENDPOINT-MAP.md`, `SEED-DATA-STRATEGY.md`, `MODULE-MAP.md` are byte-identical |

## 2. Decisions

| Decision | Reason |
| :--- | :--- |
| KaTeX is installed rather than substituting source text for every formula | `TECH-STACK.md` §1 already adopts KaTeX as the math typesetter; the dependency was missing from the scaffold (F-154). Server-only `renderToString` with `output: 'htmlAndMathml'` gives the reader a MathML branch and keeps the original source in the caption. The CSS import sits on the two route entries that render formulas, not in the root layout |
| Analytics is its own module | `MODULE-MAP.md` §1 assigns `student_progress` and `learning_events` to `analytics`; M02 writes only `module_complete`, and the service is the sole writer. `modules/learning` only reads the linked simulations |
| Completion is once-only in the database, not in the client | `SELECT … FOR UPDATE` serialises the existing-row path; `onConflictDoNothing().returning()` decides the no-row race by `student_progress_key`; only the winner inserts the event. The client's automatic submit is convenience, and a second tab or retry is harmless |
| Last-section guard is server-side | `completeModule` re-reads `getModuleSequence` and answers `CONFLICT { section_id }` unless the section's `next` is null, so a stale tab cannot complete a module early. The panel renders on the last section, but the service is the boundary |
| `module_complete` is recorded under `OP-ANALYTICS-01` | `API-SPEC.md` §9 freezes no completion-specific operation; the internal action attributes the write to the analytics operation and keeps `section_id` as an internal field. The absence of a dedicated operation and of the 60/min counter is F-155 |
| The simulation surface is a mount, not a fake harness | `simulations` is absent until C03-05 (F-138), so M02 cannot render a live `SimulationHarness`. `SimulationEmbed` (CMP-84) renders one mount per `module_simulation_links` row and the stable deep link; the URL contract and ≤ 8 KB snapshot boundary are recorded for M03. No harness state or computation is simulated |
| No assessment link is rendered | `assessments` and the module topic tag are absent (F-145). The page renders no disabled link and makes no assessment call, matching TASK-BREAKDOWN T02-008's "when a published assessment shares the topic tag" clause |
| CP row is a labelled `dl`, not an objective item | A capaian pembelajaran is the curriculum reference, not one of the module's own objectives (`COMPONENT-INVENTORY.md` CMP-36 note); the provisional marker is text, matching CMP-69 |
| Section state is `?bagian=<sectionId>` | Rail links, pager links and browser history share one URL state; the page stays a server component and a reload keeps the section |
| The completion panel is a real form | Without JavaScript the last section still offers `Selesaikan modul`; with JavaScript the effect submits once on mount, which is what "reaching the last section" means for a reader who navigated there |
| Progress cards show completion, not invented in-progress percentages | M02 writes only `not_started`/`completed` rows. A completed card is 100%, any other is 0%; the reading header computes the exact section position. The `in_progress` transition and `reading_seconds` projection are M08's (F-158) |

## 3. Test Evidence

| Check | Command | Result |
| :--- | :--- | :--- |
| Type checking | `npm run typecheck` | PASS — `tsc --noEmit`, no output |
| Linting | `npm run lint` | PASS — exit 0, 0 errors, 0 warnings (`eslint app components modules platform tests`) |
| Unit tests | `npm run test:unit` | PASS — 37 files, 268 tests (254 before this chapter; U-205 5, U-207 4, U-208 3, U-209 2 added) |
| Targeted new unit rows | `npx vitest run tests/unit/analytics/completion.test.ts tests/unit/learning/content-block.test.tsx tests/unit/learning/simulation-embed.test.tsx tests/unit/learning/markdown-renderer.test.tsx` | PASS — 4 files, 24 tests |
| Integration tests | `npm run test:integration` | PARTIAL — 2 files / 4 tests passed, 7 files / 48 tests skipped (9 files, 52 tests). `student-reading.test.ts` is one of the skipped files because this checkout has no `DATABASE_URL`/`AUTH_SECRET` (KI-2) |
| I-208 | `npm run test:integration` | NOT RUN (no database) — 1 file, 5 scenarios skipped and named by the reporter |
| Schema drift (generate) | `npm run db:generate` | PASS — "No schema changes, nothing to migrate" (17 tables reported) |
| Migration consistency | `npx drizzle-kit check` | PASS — "Everything's fine" |
| Production build | `npm run build` with placeholder `DATABASE_URL` and `AUTH_SECRET` | PASS — exit 0, TypeScript finished, `.next/BUILD_ID` written (`McieXzopiwfMtlUL7Buy1`) |
| E2E discovery | `npx playwright test --list` | PASS — 18 matches in 6 files, including E-202 and E-203 |
| E-202 | `npx playwright test tests/e2e/student-reading.spec.ts tests/e2e/simulation-embed.spec.ts` | NOT RUN — the spec self-skipped because no seeded branch and `DATABASE_URL`/`E2E_BASE_URL` is set; no sign-in or page was executed |
| E-203 | same command | BLOCKED — skipped by `F-138` (no simulation catalog or harness until M03); the mount/deep-link unit row is green |
| The rendered pages | — | NOT RUN — no database, so no session and no read; typecheck, lint, build and component unit tests are the evidence |

## 4. Findings

| ID | Finding | Resolution |
| :--- | :--- | :--- |
| F-154 | `TECH-STACK.md` §1 names KaTeX as the adopted math typesetter, but `package.json` did not carry it; a formula could only have been printed as source text | installed `katex@0.19.1` (exact pin) and imported its stylesheet from the two route entries that render a formula. No ADR is needed because the stack already adopts it; the chapter report records the installation |
| F-155 | `API-SPEC.md` §9 defines `OP-ANALYTICS-01` as a generic `recordEvent` action with no completion-specific operation, and `API-ENDPOINT-MAP.md` gives it a 60/min limit with no counter table (F-141 family) | `completeModuleAction` records `module_complete` under `OP-ANALYTICS-01` with an internal `section_id` field; the limit is not faked. M02 writes only `module_complete`; `module_open`, `section_view` and the `reading_seconds` projection stay with M08's analytics chapter (`FR-ANALYTICS-003`) |
| F-156 | `CHAPTER-MAP.md` C02-04 expects the inline `SimulationHarness` (CMP-39), but the `simulations` catalog and harness are M03 (C03-05, F-138) | M02 renders the `SimulationEmbed` mount (new CMP-84) and the stable deep link only when a `module_simulation_links` row exists; `SIMULATION-MODULES.md` §4 records the parameter-in-URL and ≤ 8 KB snapshot contract M03 must honor. E-203 is `BLOCKED`, not mocked |
| F-157 | `FR-LEARN-007` needs a published assessment sharing the module's topic tag; `assessments` and the topic tag are absent (F-145) | no assessment link is rendered and no query is invented; T02-008 remains IN PROGRESS/BLOCKED on M05. The reading view owns the place where the link will be added |
| F-158 | M02 never writes `student_progress.status = 'in_progress'` and has no section-position or reading-time projection; a dashboard card cannot show a truthful partial percentage | M02 cards show completed = 100% and every other state = 0%; the reading header shows the exact `Bagian x dari y` position. The `in_progress` transition and `reading_seconds` projection belong to M08's progress chapter |
| F-159 | the component inventory numbered CMP-39 as `SimulationHarness`, so calling the M02 mount "CMP-39" would have claimed a component M03 owns; `CpReference`, `CompleteModulePanel` and `InlineDiagram` had no inventory rows either | the mount is CMP-84, `CpReference` CMP-85, `CompleteModulePanel` CMP-86 and `InlineDiagram` CMP-87; CMP-39 stays M03's harness. The four rows are added to `COMPONENT-INVENTORY.md` |

## 5. Security Notes

- **RBAC on both sides of the render.** `requirePageActor('student')` decides the page; every
  analytics read and `completeModule` calls `requireRole(headers, 'student')`. A teacher or admin is
  never admitted by the page guard alone, and the service refuses a wrong role independently.
- **Enrollment is re-checked on completion.** `completeModule` re-reads `getModuleSequence`, which
  joins the live enrollment and published subject/module state; a section of a foreign or
  unpublished module answers `NOT_FOUND` before any progress write.
- **Formulas cannot execute or navigate.** KaTeX runs with `trust: false` and
  `throwOnError: false`; its `htmlAndMathml` output is inserted through
  `dangerouslySetInnerHTML` only after KaTeX built it from TeX, with no user HTML. U-207 asserts
  that `\href{javascript:…}` produces no `href="javascript:`. The source remains printable text.
- **Diagrams are local SVG.** `InlineDiagram` renders React SVG elements from a closed key set
  (`series`, `parallel`), so a body can choose a figure but cannot inject markup or make an
  external request. E-202's network-origin interception asserts that reading and completing issue
  no cross-origin request.
- **Completion is idempotent at the database.** The unique key and `FOR UPDATE` transaction prevent
  a double submit or a second tab from moving `completed_at` or adding a second event; the action
  carries a Zod-validated UUID pair and a stale section returns `CONFLICT`.
- **Markdown keeps its allow-list.** The widened renderer still builds React elements, keeps a
  link only for safe schemes and re-sanitises section bodies; math is an additional block/token,
  not raw HTML.
- **The completion limit is absent (F-141, F-155).** The frozen 60/min counter has no backing
  table; the action header records the gap instead of simulating an in-memory limit.

## 6. Known Issues

- **KI-2 continues:** migrations `0003_noisy_blue_blade` and `0004_square_satana` are generated but
  unapplied; I-208 and E-202 are `NOT RUN` in this checkout, and the pages cannot be rendered
  without a session and a database.
- E-203 is `BLOCKED` by F-138: `simulations` and the harness arrive in M03, and no M02 surface can
  create a `module_simulation_links` row to exercise an embed end to end. U-209 proves the mount
  contract; the deep-link state transition waits for the harness.
- T02-008 (assessment link) is `BLOCKED` by F-145: no `assessments` table or module topic tag
  exists in M02.
- The reading view records only `module_complete`; `module_open`, `section_view` and
  `reading_seconds` are not projected in M02 (F-155, F-158). The dashboard's partial-progress bar
  is therefore 0% until M08 writes `in_progress`.
- `CompleteModulePanel` auto-submits on the last section only after hydration; a reader without
  JavaScript still has the explicit `Selesaikan modul` form, so completion remains reachable.
- The module list and dashboard cards have no subject-name column because `listModulesForStudent`
  returns `subject_id` but the student surface has no subject read; the card meta shows the module
  order and the title. This is a presentation limitation, not a security boundary.
- E-202's authored module is archived at the end of a successful run; a failed run can leave a
  published module on the demo branch, the same hygiene limit as E-201.

## 7. Remaining Work

1. Apply `0003_noisy_blue_blade` and `0004_square_satana` to a disposable Neon branch and run
   `npm run test:integration` and `npx playwright test` there so I-208 and E-202 execute; record the
   rendered reading view and the completion row (closes KI-2 for this chapter).
2. T02-007 / E-203: when M03 C03-05 adds `simulations` and `SimulationHarness`, replace the
   CMP-84 mount slot with the inline harness honoring the URL state and ≤ 8 KB snapshot contract
   recorded in `SIMULATION-MODULES.md` §4.
3. T02-008: when M05 adds `assessments` and the module topic tag, render one link when a published
   assessment shares the topic tag and none otherwise.
4. C02-05: `material_chunks` delete-then-insert on publish, delete on archive, the six seed modules
   with provisional CP/TP rows, and the `learning_events` authoring-value finding.
5. M08: the `module_open`/`section_view` events, `reading_seconds` accumulation and the
   `in_progress` progress projection that the dashboard card currently leaves at 0%.

---

Status: DRAFT
Owner: Research Student
Last Updated: 2026-12-18