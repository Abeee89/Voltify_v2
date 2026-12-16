# C02-03 — Module Authoring UI (Teacher)

Stage: 5 — Implementation (chapter record, not a milestone closure report)
Scope: chapter C02-03 of milestone M02 (`CHAPTER-MAP.md` §1) and its task T02-003: the author's
module list and the module editor of `RD-LEARN-02` (`SITEMAP.md` §3, `/guru/modul` and
`/guru/modul/[id]`) over the frozen operations OP-LEARN-01..07 of `API-SPEC.md` §5 — save metadata,
sections with a live preview, objectives, reorder, delete, the publication gate and archive — with
the learning components CMP-32, CMP-36 and CMP-37 and the new authoring components CMP-79..CMP-83,
the teacher read surface `listModulesForTeacher`/`getModuleForTeacher`, and the unit, integration
and end-to-end tests that name the chapter. It adds no assessment surface (M05), no question bank
(M05), no student reading view (C02-04), no chunking (C02-05), no migration and no seed, and closes
neither M02 nor any milestone acceptance criterion.
Related: `docs/10-tasks/milestones/M02/{CHAPTER-MAP,IMPLEMENTATION-PLAN,TASK-BREAKDOWN,TEST-PLAN}.md`,
`docs/04-api/API-SPEC.md` §5, §11, §12, `docs/03-data/{DATA-DICTIONARY,DATABASE-CONSTRAINTS}.md`,
`docs/05-ux/{COMPONENT-INVENTORY,USER-FLOW,SITEMAP,WIREFRAME-SPEC,ACCESSIBILITY}.md`,
`docs/02-architecture/MODULE-MAP.md` §3, `docs/10-tasks/IMPLEMENTATION-LOG.md` entry L-011.

The prompt `10_Build_Chapter x.md` that opened this session carried an unfilled implementation-scope
placeholder (`[DESCRIBE THE EXACT CHAPTER SCOPE]`), so the scope was taken from the approved M02 plan
set: `CHAPTER-MAP.md` §1 row C02-03, its §2 boundary row (includes authoring, excludes the assessment
builder and question bank) and `TASK-BREAKDOWN.md` row T02-003.

## 1. Deliverables

| File | State | Content |
| :--- | :--- | :--- |
| `modules/classes/service.ts` | extended | `taughtSubjectIds(teacherId)`: `selectDistinct classes.subject_id` where the teacher owns a non-archived class. `getModuleForTeacher`'s second read branch needs it and `classes` owns the table (`MODULE-MAP.md` §4 rule 1) |
| `modules/classes/index.ts` | extended | the new read exported from the read-surface block |
| `modules/admin/service.ts` | extended | `SubjectOption` and `listSubjectOptions(headers)` (teacher/admin; every subject ordered by `code`, `is_active` reported rather than filtered, because the editor must keep offering the module's own retired subject) and `CpOption` with `UUID_PATTERN` and `listCpOptions(headers, subjectId)` (teacher/admin; a non-UUID answers `[]` instead of a driver error) |
| `modules/admin/index.ts` | extended | the read-surface block now exports both pickers and their types |
| `modules/learning/schema.ts` | extended | `PUBLICATION_GAP_MESSAGES`, `type PublicationGap` and `publicationGaps(carried)`: the `OP-LEARN-06` completeness rule as one pure function (U-203) |
| `modules/learning/service.ts` | extended | a `// --- Teacher read surface (RD-LEARN-02) ----` block: `type ModuleStatus`, `TeacherModuleSummary`, `listModulesForTeacher(headers)` (ownership `author_id = actor`, every status, `order_index` then `title`, two grouped count reads), `TeacherModuleObjective`, `TeacherModuleSection`, `TeacherModule` and `getModuleForTeacher(headers, moduleId)` (the author branch, or a published module of a subject the caller teaches — F-149; both refusals leave through one `NOT_FOUND`), plus `publishModule`'s gate rewritten to call `publicationGaps` and map its gaps to the two request fields |
| `modules/learning/index.ts` | extended | the teacher read surface, and the gate function, messages and type from `./schema` |
| `components/learning/labels.ts` | new | the Indonesian labels of the authoring surface (cognitive level, content type, module status, the status tone map) and `formatDate` in `Asia/Jakarta`, so the server's own zone cannot shift the day a module went live |
| `components/learning/markdown-renderer.tsx` | new | **CMP-37**: a pure React renderer of the declared Markdown subset — headings (`#` renders as `h2`), paragraphs (a single newline is a line break), ordered and unordered lists, fenced code, rules, bold, italic, inline code, inline links with a scheme allow-list — with no `dangerouslySetInnerHTML` and a re-sanitisation of the body on the way out (F-151) |
| `components/learning/module-card.tsx` | new | **CMP-32** in its authoring variants (`teacher`, `archived`): the whole card is one link, the status is a word plus a tone, drafts and published modules carry their counts, archived modules carry none. The inventory's `student` variant with a progress bar is C02-04's |
| `components/learning/objective-list.tsx` | new | **CMP-36** in its two variants: the student list, and the authoring list with the cognitive level and an `Ubah` link |
| `components/learning/module-meta-form.tsx` | new | **CMP-79** (a new component id): `create` and `edit` modes, controlled fields, the subject picker, the CP picker that is disabled (and cleared) once the subject changes, the failure banner with its focus anchor, `Buat modul` / `Simpan metadata` |
| `components/learning/module-section-editor.tsx` | new | **CMP-80** (a new id): `OP-LEARN-02` with the live CMP-37 preview beside the textarea, and `OP-LEARN-05`'s delete as a separate form with its own banner |
| `components/learning/module-objective-editor.tsx` | new | **CMP-81** (a new id): `OP-LEARN-04` with the `TP-\d{2}` helper and the cognitive-level picker; no delete control, because the frozen operation set has none (F-150) |
| `components/learning/module-section-list.tsx` | new | **CMP-82** (a new id): the sections in order with `Naik`/`Turun`, each posting the whole permuted order to `OP-LEARN-03`, disabled at the ends, each button's accessible name naming its section (F-152) |
| `components/learning/publish-panel.tsx` | new | **CMP-83** (a new id): the three headline states (published, complete, incomplete with its checklist), `Terbitkan` disabled while the checklist is not empty, `Arsipkan modul` once published, and per-action banners |
| `app/(teacher)/layout.tsx` | new | the teacher shell: one container, `Navigasi guru` (`Beranda`, `Modul`) and the sign-out control, for every teacher page from this chapter on |
| `app/(teacher)/guru/page.tsx` | slimmed | the landing text only; container, navigation and sign-out moved to the layout |
| `app/(teacher)/guru/modul/actions.ts` | new | `'use server'`: `createModuleAction` (redirects to the new editor), `saveMetaAction`, `saveSectionAction`, `reorderSectionsAction`, `saveObjectiveAction`, `deleteSectionAction` (redirects to the editor), `publishModuleAction`, `archiveModuleAction`; every one wraps `runAction('OP-LEARN-0x', …)` and revalidates the module path after the result |
| `app/(teacher)/guru/modul/page.tsx` | new | the author's list: `requirePageActor('teacher')`, `listModulesForTeacher` grouped under `listSubjectOptions` labels, the `?baru=1` create form, the empty states (no active subject, no module) |
| `app/(teacher)/guru/modul/[id]/page.tsx` | new | the editor: metadata (read-only summary or CMP-79), objectives (CMP-36 + CMP-81), sections (CMP-82 + CMP-80), CMP-83, and the `?pratinjau=1` reading preview; a foreign or absent module renders the inline `MissingModule` card, and a non-author sees the preview view only |
| `tests/unit/learning/markdown-renderer.test.tsx` | new | **U-206** (a new id — the frozen suite stops at U-205), 10 cases: heading depths, line breaks, both list kinds, fences, inline formatting, the safe and the refused link scheme, tags and comments printed as text, escaped comparison signs, a table left as source text, and the empty body |
| `tests/unit/learning/publication-gate.test.ts` | new | **U-203** of `M02 TEST-PLAN.md` §1.1, 6 cases over the pure `publicationGaps`: complete, no objective, no section, both, a blank body vs a missing section, and the message table |
| `tests/integration/module-authoring.test.ts` | new | **I-207** (a new id — the frozen suite stops at I-206), 13 cases: create, own-list isolation, the author's detail read, `FORBIDDEN` for a student on both reads and both pickers, the identical `NOT_FOUND` for a foreign draft and for an identifier that never named a module, the gate refused through the operation, a foreign teacher refused on publication, publication and the frozen metadata, the subject teacher's read of a published module, a stranger's `NOT_FOUND`, the student's `NOT_FOUND` on `RD-LEARN-01`, and the picker payloads; `describe.skip` without `DATABASE_URL`/`AUTH_SECRET` |
| `tests/e2e/authoring.spec.ts` | new | **E-201**: `USER-FLOW.md` UF-09 steps 1-6 on the demo dataset (create → gate → section with its preview → objective → gate green → publish → preview → frozen published state → archive), the student's route-level refusal while the draft exists, and a second journey for `/guru/modul` |
| `tests/e2e/support/demo.ts` | extended | `DEMO.subjectCode` (`DDTK`), the reference subject the authoring journey has to select |
| no migration, no seed, no new dependency | — | `npm run db:generate` answers "No schema changes, nothing to migrate"; no Markdown library is added (F-151) |

## 2. Decisions

| Decision | Reason |
| :--- | :--- |
| The read surface is wider than the write surface (F-149) | `API-SPEC.md` §11 words `RD-LEARN-02`'s scope as "module author **or subject teacher**, drafts visible only to authors". The author branch is `author_id = actor`; the second branch is a **published** module of a subject the caller teaches, read through `classes.taughtSubjectIds`. Every OP-LEARN-01..07 call re-checks ownership on its own (`AUTH-RBAC.md` §5), so a reader gets `is_author: false` and the page renders preview only. The branch is recorded because §11 is its only written source |
| Cross-module reads go through the owning module | `subjects` and `cp_mappings` are read through new `modules/admin` exports, the teacher's subject set through `modules/classes`; no file under `app/` or `modules/learning` writes SQL against a foreign table (`MODULE-MAP.md` §4 rule 1) |
| No Markdown dependency (F-151) | No library exists in `package.json`, and a section body is a small, authored subset. The renderer builds React elements, never HTML strings, so a tag that survived `sanitizeSectionBody` still prints as text; the subset is declared in its header comment and in its unit test rather than implied |
| The gate has one home | `publicationGaps` is asked by `publishModule`, by the editor's checklist and by U-203, so the service and the panel cannot drift apart. Only the wording differs: the service answers request fields, the panel names the section that is empty |
| Reorder is keyboard buttons (F-152) | `OP-LEARN-03` takes the whole new order in one transaction, so each row posts the permuted list rather than a delta. `COMPONENT-INVENTORY.md` §9 already records the move-up/move-down control as the deliberate choice and `WIREFRAME-SPEC.md` has no wireframe for this screen; a drop target that cannot be reached without a mouse would duplicate the same operation on a second, untested path |
| No objective delete (F-150) | `API-SPEC.md` §5 freezes `saveObjective` and no delete operation; the editor corrects an objective instead of removing it, and the gap is recorded rather than filled with an unfrozen operation |
| Panels are URL state (`?meta=1`, `?bagian=`, `?tujuan=`, `?pratinjau=1`) | the pages stay server components, a reload keeps the open panel, and exactly one field-bearing form exists at a time — which is what makes the field ids valid anchors for `ACCESSIBILITY.md` §4 rule 3 |
| A failed guard renders a card, not `notFound()` | the tree has no `app/not-found.tsx`; a stale or foreign identifier lands on a page that explains itself and offers the list, inside the teacher shell |
| Publish success claims no chunk count | `USER-FLOW.md` UF-09 step 6 asks the result to "report the chunk count" and step 7 adds a `Diterbitkan tanpa indeks AI` retry state; `material_chunks` arrives with C02-05 (F-140), so the panel says the module is readable and that the AI index does not hold it yet instead of printing a number nothing produced. The step 7 state has no failure to show yet |
| Rate limits are not implemented | `API-SPEC.md` §12 sets 120/hour on `saveSection` and 5/hour on `publishModule`; no counter exists (F-124, F-141), so the actions' header comment records the gap rather than faking a limit in memory |

## 3. Test Evidence

| Check | Command | Result |
| :--- | :--- | :--- |
| Type checking | `npm run typecheck` | PASS — `tsc --noEmit`, no output |
| Linting | `npm run lint` | PASS — exit 0, 0 errors, 0 warnings (`eslint app components modules platform tests`) |
| Unit tests | `npm run test:unit` | PASS — 34 files, 254 tests (238 before this chapter: U-206's 10 cases and U-203's 6) |
| Integration tests | `npm run test:integration` | PARTIAL — 2 files / 4 tests passed, 6 files / 43 tests skipped; `module-authoring.test.ts` reports its 13 cases as skipped because this environment has no `DATABASE_URL`/`AUTH_SECRET` (KI-2) |
| U-206, U-203 | `npx vitest run tests/unit/learning` | PASS — 4 files, 44 tests (the renderer's 10 and the gate's 6 among them) |
| I-207 | `npm run test:integration` | NOT RUN (no database) — 1 file, 13 tests skipped, all named by the reporter |
| E-201 | `npx playwright test tests/e2e/authoring.spec.ts` | NOT RUN (no database) — the runner needs `DATABASE_URL` and `AUTH_SECRET` to start the dev server and sign in (`M02 TEST-PLAN.md` §2), so the journey cannot execute in this checkout |
| Schema drift | `npm run db:generate` | PASS — "No schema changes, nothing to migrate" (C02-03 adds no migration) |
| Production build | `npm run build` | PASS with placeholder `DATABASE_URL`/`AUTH_SECRET` — `✓ Compiled successfully`, 13/13 static pages, no error line, and the route table lists `/guru/modul` and `/guru/modul/[id]` as `ƒ` (dynamic). Without the two variables the build fails at module load, the condition M01 and C02-02 met |
| The rendered pages | — | NOT RUN — no `DATABASE_URL`, so no session and no read; the pages are verified by typecheck, by lint and by the successful route build only |

## 4. Findings

| ID | Finding | Resolution |
| :--- | :--- | :--- |
| F-149 | `API-SPEC.md` §11's `RD-LEARN-02` scope ("module author or subject teacher; drafts visible only to authors") is the only place the second read branch is written, and it does not say how "subject teacher" is decided | recorded; the branch is a **published** module of a subject the caller teaches, taken from a non-archived class they own (`classes.taughtSubjectIds`), while every write stays `author_id = actor`. The chapter map's exit condition ("author list + editor") is unaffected |
| F-150 | `API-SPEC.md` §5 freezes no objective delete: `OP-LEARN-04` saves, and `OP-LEARN-05` removes only a section | recorded; the editor offers no way to remove an objective, so an objective is corrected. A delete needs a new frozen operation and belongs to a later revision of the API set |
| F-151 | CMP-37's inventory row names `MarkdownRenderer` without a subset, and no Markdown library exists in `package.json` | recorded; the chapter renders a declared subset (headings, paragraphs, lists, fences, rules, bold, italic, inline code, links) and prints a table, an image, a nested list or a raw HTML block as source text. The reading view of C02-04 is the place to widen it if the material needs more |
| F-152 | `USER-FLOW.md` UF-09 step 3 words reordering as "drag handle and keyboard move both work", while `COMPONENT-INVENTORY.md` §9 deliberately builds no drag-and-drop and no wireframe of this screen names a handle | recorded; `Naik`/`Turun` post the whole permuted order and are the keyboard path, each button's accessible name naming its section. Changing UF-09's cell is a UX-set revision, not this chapter's edit |
| F-153 | the C02-02 report's §7 item 2 lists C02-03 as `/admin/data-master` (academic years, subjects, class master data), while `CHAPTER-MAP.md` §1 row C02-03 is the teacher module authoring UI and its §2 excludes subject and academic-year admin surfaces from M02 altogether | the chapter map wins, as it did for F-146; M02 has no master-data chapter, and `subjects.is_active` now surfaces through `listSubjectOptions` with the list page filtering on it, which answers the first half of F-147 |

## 5. Security Notes

- **RBAC on both sides of the render.** `requirePageActor('teacher')` decides whether a page renders
  and `requireRole(headers, …)` inside every operation decides whether data moves; the page guard is
  not a security boundary (`NFR-SEC-002`). A student opening `/guru/modul` or `/guru/modul/<id>` is
  redirected to their own home, asserted by E-201's second journey.
- **Ownership is one predicate.** Every write goes through `ownedModuleWhere`; `getModuleForTeacher`
  answers a foreign draft, a published module of a foreign subject and an identifier that never named
  a module with the same `NOT_FOUND` body, so the editor cannot enumerate other authors' drafts
  (I-207 asserts the byte-identical body).
- **A non-author gets no form.** The page renders the preview view for `is_author: false`, and the
  operations refuse independently, so hiding the controls is presentation and not the control.
- **Nothing in a body becomes markup.** The renderer never sets `dangerouslySetInnerHTML`, keeps an
  `href` only for `https`/`http`/`/`/`#`/`mailto:`, and re-sanitises with `sanitizeSectionBody` at
  render time, so the live preview shows what the row will hold (`SEC-VAL-03`); U-206 pins the
  refusal of a `javascript:` destination and of a stored tag.
- **Bounded payloads.** Every field is Zod-validated at the action boundary with the frozen limits
  (1-120 title, ≤500 summary, 1-99 order, 1-120 heading, ≤20000 body, `TP-\d{2}`, c1-c4 enums), and a
  malformed identifier never reaches SQL.
- **No new dependency.** The renderer is in-repo, so no third-party Markdown or sanitiser code is
  loaded, and nothing new can execute in the browser beyond what `components/ui` already ships.
- **No rate limit (F-124, F-141).** The frozen 120/hour and 5/hour limits have no backing counter;
  the gap is recorded in `app/(teacher)/guru/modul/actions.ts` rather than simulated.

## 6. Known Issues

- **KI-2 continues:** migration `0003_noisy_blue_blade` is unapplied (no `DATABASE_URL`), so I-207
  and E-201 are `NOT RUN` in this checkout; both are written, self-skipping where a runner allows it,
  and named in the reporter.
- The pages cannot be rendered here for the same reason: a session needs `AUTH_SECRET` and a read
  needs a database. The build proves both routes compile and are dynamic; it proves nothing about
  the rendered list or editor.
- E-201's second half — "after publish the student sees it" — is `BLOCKED (student reading surface is
  C02-04)`: no `/siswa/modul/<id>` route exists yet, and `M02 TEST-PLAN.md` §4 forbids asserting a
  surface no chapter owns. The journey asserts the route-level half (a student cannot reach the
  authoring surface) and records the rest.
- The authoring journey of E-201 leaves one archived module on the demo branch per run, because no
  frozen operation deletes a module; the spec derives its `order_index` from the list the page shows,
  so a rerun does not collide with the unique `(subject, order)` rule.
- Reordering is keyboard-only (F-152) and an objective cannot be removed (F-150); `CMP-32`'s student
  variant with a progress bar is C02-04's; UF-09 step 6's chunk count and step 7's
  `Diterbitkan tanpa indeks AI` retry state are C02-05's (F-140). All are recorded, not hidden.

## 7. Remaining Work

1. Apply `0003_noisy_blue_blade` to a disposable Neon branch, run `npm run test:integration` and
   `npx playwright test` there so I-207 and E-201 execute, and record what the list and the editor
   render (closes KI-2 for this chapter and the `NOT RUN` rows above).
2. C02-04: the student reading view, `CMP-32`'s student variant, the reading renderer's widened
   subset (F-151) and the render-time sanitisation policy it owns (F-144), plus E-201's second half.
3. C02-05: `material_chunks` chunking on publish and archive, the six seed modules with provisional
   CP/TP rows, and the `learning_events` authoring-value finding (`CHAPTER-MAP.md` §3).
4. The API set needs two additions the authoring surface cannot build without: an objective delete
   (F-150) and a rate-limit counter with a backing store (F-124, F-141) — both are revisions, not
   chapters.
5. Once a chapter owns `/admin/data-master`, `listSubjectOptions` is the read to extend with the
   subject lifecycle, the sentence F-147 and F-153 both point at.

---

Status: DRAFT
Owner: Research Student
Last Updated: 2026-12-16
