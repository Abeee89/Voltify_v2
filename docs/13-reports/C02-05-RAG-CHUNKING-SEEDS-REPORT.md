# C02-05 — RAG Chunking at Publication and Seed Modules

Stage: 5 — Implementation (chapter record, not a milestone closure report)
Scope: chapter C02-05 of milestone M02 (`CHAPTER-MAP.md` §1 row C02-05, `TASK-BREAKDOWN.md`
rows T02-004, T02-009 and T02-010): `material_chunks` and its migration, deterministic section
chunking, chunk replacement in `publishModule`, chunk deletion in `archiveModule`, the six proof
module files with provisional CP/TP rows, the seed steps that write them, and the six module
specification instances. It does not implement M04 retrieval or embeddings, M03's simulation
catalog, M05's assessments, or M14's full authoring parser, and it closes neither M02 nor any
milestone acceptance criterion.
Related: `docs/10-tasks/milestones/M02/{CHAPTER-MAP,TASK-BREAKDOWN,TEST-PLAN,IMPLEMENTATION-PLAN}.md`,
`docs/02-architecture/adr/ADR-0006`, `docs/03-data/{DATA-DICTIONARY,DATABASE-CONSTRAINTS,DATABASE-DESIGN}.md`,
`docs/06-ai/KNOWLEDGE-BASE-STRATEGY.md`, `docs/09-specifications/MODULE-SPEC-TEMPLATE.md`,
`docs/10-tasks/IMPLEMENTATION-LOG.md` L-013.

The build prompt for this chapter carried no filled implementation scope, so the scope was taken
from the approved M02 plan set and its §6 file list (C02-05): publication chunking, archive
deletion, six seed modules, provisional CP/TP rows and module specs.

## 1. Deliverables

| File | State | Content |
| :--- | :--- | :--- |
| `platform/db/schema/index.ts` | extended | `materialChunks`: uuid id, module/section FK cascades, `chunk_index`, `heading_path`, `topic_tag`, `content`, `token_count`, nullable `embedding vector(1536)`, unique `(section_id, chunk_index)`, module btree and HNSW cosine indexes, and the `chunk_index >= 0 AND token_count > 0` check |
| `platform/db/migrations/0005_nebulous_nightmare.sql`, `meta/0005_snapshot.json`, `meta/_journal.json` | new | additive migration for `material_chunks`; the file starts with `CREATE EXTENSION IF NOT EXISTS "vector"` because Neon bundles pgvector but does not create it |
| `platform/content/chunking.ts` | new | pure `buildSectionChunks`, `estimateTokens`, `topicTagForCpCode`, the six curriculum topic tags, and the `umum` fallback; paragraph packing to a 200-token target and the 300-token cap; no network, database or provider |
| `modules/learning/service.ts` | extended | `PublishModuleResult.chunk_count`; `publishModule` reads sections and the CP tag, deletes and rebuilds the chunk set in the publication transaction, and returns the count; a repeated publish of an already-published module answers the existing count without rewriting rows; `archiveModule` deletes chunks in the archive transaction, including an idempotent archive of an already-archived module |
| `platform/db/seed/module-content.ts` | new | seed-time parser/validator for `content/modules/MOD-0N-*.md`: fixed metadata keys and order, `TP-NN` objectives, simulation-link declarations, section headings with brace-delimited content types, six-file/order/CP uniqueness |
| `platform/db/seed/reference.ts` | extended | `REFERENCE_CP_ROWS` (`CP-DDTK-01..06`, provisional) and `upsertCpRows` on `(subject_id, cp_code)`; a validated row is never overwritten, a provisional row is refreshed, `--dry-run` writes nothing |
| `platform/db/seed/demo.ts` | extended | `DEMO_MODULE_IDS`, module-id namespace, `seedDemoModules` (published modules, objectives, sections and chunks in one transaction per module), `module_simulation_links` explicitly not seeded until the M03 catalog exists (F-162), and reset deletion of the six modules before their author |
| `content/modules/MOD-01-k3lh.md` … `MOD-06-ac-penerangan.md` | new | six Grade X proof modules: fixed metadata table, one `TP-0N` objective, the simulation links of `CURRICULUM-MAPPING.md` §2, and non-empty text/formula/procedure sections |
| `docs/09-specifications/MODULE-SPEC-MOD-01.md` … `MODULE-SPEC-MOD-06.md` | new | six instances of `MODULE-SPEC-TEMPLATE.md` with provisional CP/TP/IND markers, materials, simulation link, assessment link, duration and DRAFT footer |
| `tests/unit/learning/chunks.test.ts` | new | **U-204**, 3 pure cases: one short section, ordered long-section packing under the cap, blank fallback and topic mapping |
| `tests/unit/learning/module-content.test.ts` | new | seed-content contract: six modules in order, one objective and non-empty sections each, provisional markers, all eight simulation keys exactly once |
| `tests/integration/chunking.test.ts` | new | **I-204/I-205**, 5 database scenarios: draft has no chunks, publication writes one set, archive deletes it, republication replaces it, a second publish is idempotent |
| `app/(teacher)/guru/modul/actions.ts`, `components/learning/publish-panel.tsx` | extended | publish result type gains `chunk_count`; the success sentence names the stored chunk count and states that the AI vector is filled in the next stage |
| `tests/integration/module-authoring.test.ts` | extended | `PublishModule` result type gains `chunk_count`; the successful publication asserts a non-empty set; the header points I-204/I-205 at their own suite |
| no change to frozen contracts | — | `API-SPEC.md`, `DATA-DICTIONARY.md`, `DATABASE-CONSTRAINTS.md`, `API-ENDPOINT-MAP.md`, `SEED-DATA-STRATEGY.md` and `MODULE-MAP.md` are byte-identical |

## 2. Decisions

| Decision | Reason |
| :--- | :--- |
| M02 creates `material_chunks`; M04 owns retrieval | `MODULE-MAP.md` §1 assigns the table to `ai-core`, but `M04/IMPLEMENTATION-PLAN.md` and `R-409` pre-approve the split when M02 runs first: M02 owns the writer, M04 owns the retriever and the embedding model. The alternative — a table no publication operation can fill — would leave M02's frozen OP-LEARN-06/07 contract unimplemented |
| `embedding` is nullable and starts empty | `BLK-003` has no provider decision, so M02 cannot compute a vector. The column exists as `vector(1536)` (the frozen dimension), but inserting zero vectors would fabricate retrieval data. M04 re-publishes or backfills after selecting a model; the deviation is F-161 |
| The chunk builder lives in `platform/content/` | `modules/learning` and `platform/db/seed` both need the same deterministic split, while I-001 forbids `platform/**` importing `modules/**`. A platform-level content utility keeps one implementation and the inward-only boundary intact |
| A repeated publish does not rewrite chunks | The existing early return made a second press a no-op; keeping its chunks preserves the citation ids held by an earlier AI response. Archive → publish is the true replacement path, and I-204 asserts the delete-then-insert there. The frozen contract's "delete then insert" is honored on every state transition that actually writes |
| Seeds publish the six modules with chunks | The demo branch must show a reachable corpus, not six drafts a student cannot open. The seed writes the same chunk rows through the shared pure builder; it does not call the authoring service, so the module boundary is not crossed at seed time |
| `module_simulation_links` is not seeded | The `simulations` catalog and its foreign key arrive with M03 C03-05 (F-138). The content files already declare the eight links, so M03 can resolve them when the catalog exists; inventing UUIDs now would create dangling or false links (F-162) |
| No authoring `learning_events` row | `DATABASE-DESIGN.md` §10 mentions authoring events, but the frozen `event_type` enum has no authoring value. M02 does not alter a frozen enum for C02-05; the gap is F-160 and the clause is deferred to the milestone that owns the enum change |
| The seed parser is interim | M14 owns the full `scripts/content/parse-module.ts` pipeline and lint rules. This parser enforces exactly what the seed needs (fixed order, unique ids, non-empty sections, known content types) and is recorded as F-163 so the replacement is not forgotten |

## 3. Test Evidence

| Check | Command | Result |
| :--- | :--- | :--- |
| Type checking | `npm run typecheck` | PASS — `tsc --noEmit`, no output |
| Linting | `npm run lint` | PASS — exit 0, 0 errors, 0 warnings (`eslint app components modules platform tests`) |
| Unit tests | `npm run test:unit` | PASS — 39 files, 273 tests (37 files / 268 before; U-204 3 and the seed-content contract 2 added) |
| Targeted new unit rows | `npx vitest run tests/unit/learning/chunks.test.ts tests/unit/learning/module-content.test.ts` | PASS — 2 files, 5 tests |
| Integration tests | `npm run test:integration` | PARTIAL — 2 files / 4 tests passed, 8 files / 53 tests skipped (10 files, 57 tests). `chunking.test.ts` is skipped because this checkout has no `DATABASE_URL`/`AUTH_SECRET` (KI-2) |
| I-204/I-205 | `npm run test:integration` | NOT RUN (no database) — 1 file, 5 scenarios written and skipped by the reporter |
| Schema drift (generate) | `npm run db:generate` | PASS — 18 tables, "No schema changes, nothing to migrate" |
| Migration consistency | `npx drizzle-kit check` | PASS — "Everything's fine" |
| Production build | `npm run build` with placeholder `DATABASE_URL` and `AUTH_SECRET` | PASS — exit 0, TypeScript finished, `.next/BUILD_ID` = `ZC9w28FXCFemRDL9KOOTE` |
| E2E discovery | `npx playwright test --list` | PASS — 18 matches in 6 files; C02-05 adds no e2e spec |
| Seed dry run | `npm run db:seed:demo -- --dry-run` | NOT RUN — no `DATABASE_URL`; the pure content parser and U-204 are the local evidence |

## 4. Findings

| ID | Finding | Resolution |
| :--- | :--- | :--- |
| F-140 | OP-LEARN-06's `chunk_count`/`published_without_chunks` and OP-LEARN-07's chunk deletion had no `material_chunks` table | **CLOSED** by C02-05: `publishModule` writes and counts chunks, `archiveModule` deletes them, and the result type carries `chunk_count`. `published_without_chunks` is not emitted because M02 makes no embedding call; the failure branch belongs to M04's embedding step |
| F-160 | `DATABASE-DESIGN.md` §10's authoring `learning_events` clause has no matching `event_type` enum value, so an authoring event cannot be written without changing a frozen enum | no authoring event is written in M02; the clause is deferred to the milestone owning the enum change. `R-206` remains the reference |
| F-161 | `material_chunks` belongs to M04 in `MODULE-MAP.md` but must be created by M02's writer; the frozen `embedding` is `NOT NULL vector(1536)` while `BLK-003` has no provider | M02 creates the table and writes text chunks with a nullable `embedding`; M04 adds values and may tighten `NOT NULL` in its own migration. The deviation is documented, not hidden |
| F-162 | the six content files declare eight simulation links, but `simulations` and `module_simulation_links.simulation_id` FK do not exist until M03 C03-05 | no link rows are seeded; the declarations stay in the files for M03. The seed step prints the gap instead of inventing identifiers |
| F-163 | M14's full `scripts/content/parse-module.ts` and lint rules do not exist yet; the seed needs a reader now | `platform/db/seed/module-content.ts` is the interim strict reader; M14 replaces it and the six spec files are the acceptance input |

## 5. Security Notes

- **RBAC is unchanged and server-side.** `publishModule` still runs `requireRole(headers, 'teacher')`
  and the author predicate under `FOR UPDATE`; `archiveModule` keeps teacher/admin ownership. The
  chunk writes happen inside those guarded transactions, never in a page or a client action.
- **Chunk text is derived from already-sanitized section bodies.** `publishModule` reads the stored
  `module_sections.content_markdown`, which `saveSection` sanitized; the chunker does not fetch
  remote content, execute Markdown or call a model.
- **No provider credential or network call exists in M02's chunk path.** The vector column is null,
  so publication cannot leak a prompt, a key or a model response. M04 owns that boundary and its
  rate limits.
- **Seed identifiers are deterministic.** `seededUuid` namespace keys make `--reset-demo` delete
  exactly the six modules and their children; the reset removes modules before their author FK
  would block user deletion.
- **Provisional curriculum data is marked.** CP rows use `validation_status='provisional'`, module
  metadata carries the `REQUIRING SCHOOL VALIDATION` marker, and the specs repeat it in every CP/TP
  cell; no row claims official validation.

## 6. Known Issues

- **KI-2 continues:** migrations `0003_noisy_blue_blade`, `0004_square_satana` and
  `0005_nebulous_nightmare` are generated but unapplied in this checkout. I-204/I-205 and the seed
  dry run are `NOT RUN`; the chunk table has no live rows to inspect.
- **Embeddings are null.** `material_chunks` stores text, heading, topic and token count only. M04
  must select a provider, embed the rows and decide whether to make `embedding NOT NULL`.
- **Simulation links are declarations only.** The six content files name the eight catalog keys,
  but no `module_simulation_links` rows exist until M03's catalog and harness.
- **The proof content is minimal.** M14 will complete the six in-place files; the current sections
  are enough for a readable module and a deterministic chunk set, not a full lesson.
- **No rendered page was exercised.** No database and no seeded branch means no `/guru/modul`
  publication press and no `/siswa/modul` read in this checkout; typecheck, build, pure tests and
  the integration code are the local evidence.

## 7. Remaining Work

1. Apply migrations `0003`–`0005` to a disposable Neon branch, run `npm run db:seed:reference` and
   `npm run db:seed:demo`, then execute I-204/I-205 and the rest of the M02 integration suite (KI-2).
   Record the six modules, their objectives/sections/chunks and the publication result.
2. M04: select the embedding provider (`BLK-003`), embed the existing chunks during
   re-publication/backfill, add the retrieval query and decide the `embedding NOT NULL` migration.
3. M03 C03-05: create the `simulations` catalog and resolution for the eight declared keys, then
   seed `module_simulation_links` and exercise the inline harness.
4. M14: replace the interim `module-content.ts` reader with the full parser/lint pipeline and
   complete the six proof modules and specs in place.
5. M05: implement the assessment link once `assessments` and the module topic tag exist (F-145).

---

Status: DRAFT
Owner: Research Student
Last Updated: 2026-12-18