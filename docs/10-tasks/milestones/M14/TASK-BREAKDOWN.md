# M14 — Content and Seed Data Task Breakdown

Milestone: M14 — Content and Seed Data (G11 at exit)
Stage: 9 — Implementation Planning (prompt `9_plan_implementation.md`)
Scope: the register, the detail, the trace and the status of the four M14 tasks
`T14-001`..`T14-004` — the six topic content files with their parser, the reference catalog
extension, the curriculum validation pass, and the traceability script.
Related: `TASKS.md` §M14 (titles verbatim); `MILESTONE-ROADMAP.md` §17; `IMPLEMENTATION-PLAN.md`
(this set, lead doc); `GOVERNANCE.md` §8, §10; `docs/10-tasks/BLOCKERS.md`;
`docs/00-governance/BLOCKERS.md`; `SEED-DATA-STRATEGY.md` §3, §5, §6, §7, §8, §9;
`CURRICULUM-MAPPING.md` §1, §2, §3, §4; `SIMULATION-MODULES.md` §5, §6; `MODULE-SPEC-TEMPLATE.md`;
`DATABASE-CONSTRAINTS.md` §2, §5; `DATA-DICTIONARY.md` §3, §5, §7, §9;
`KNOWLEDGE-BASE-STRATEGY.md` §1, §4; `TEST-PLAN.md` §5.

## 1. Task Register

Chapter to task statement (byte-identical in `IMPLEMENTATION-PLAN.md` §3 and `CHAPTER-MAP.md` §1):

> `C14-01` Module content authorship — 6 curriculum topics ← T14-001 | `C14-02` Catalog and reference seeds ← T14-002 | `C14-03` Curriculum validation pass (BLK-001 close) ← T14-003, T14-004

|Task |Chapter |Title (verbatim from `TASKS.md` §M14) |Requirement (verbatim) |Dependencies |Deliverables |
|:--- |:--- |:--- |:--- |:--- |:--- |
|`T14-001` |`C14-01` |Module content authorship (6 topics, `content/modules/`) |FR-LEARN-001 |M02 `T02-010` (module service, schema, seed path); M03 engine catalog |six `content/modules/MOD-0N-*.md` files; `scripts/content/parse-module.ts`; six `docs/09-specifications/MODULE-SPEC-MOD-0N.md`; `U-1401`, `U-1406`, `I-1403`; report §1 |
|`T14-002` |`C14-02` |Catalog + reference seeds (8 sims, `engine_version='1.0.0'`, prompts, badges, CP rows) |FR-SIM-001 |M01 `T01-011` (reference entry point, academic year, subject, admin); M03 `engineVersion` |reference-tier extension in `scripts/seed/reference.ts`; `U-1404`, `I-1401`, `I-1402`; report §2 |
|`T14-003` |`C14-03` |Curriculum validation pass (BLK-001 close) |FR-ADMIN-003 |`T14-001`, `T14-002`; M02 `C02-02` (`upsertCpMapping`); the official Fase E document (`BLK-001`) |`scripts/content/validation-pass.ts`; `I-1404`, `E-1401`; report §3 |
|`T14-004` |`C14-03` |Traceability script (markers, tags, links) |DOC-STD §8 |`T14-001` (parser and content files); every document of the repository |`scripts/traceability.ts`; `U-1402`, `U-1403`, `U-1405`, `I-1405`; report §4 |

The four titles above are copied verbatim from `TASKS.md` §M14 (`:121-124`), including the `+` in
the `T14-002` title and the backticks inside the `T14-001` and `T14-002` titles. The
`Requirement` column carries the register's `Req.` value unchanged: no cell is upgraded,
paraphrased or invented (decision 4). No task is added, split or renumbered (decision 2), and
each `report §n` cell points at `docs/13-reports/M14-CONTENT-REPORT.md` §1-§4, which the closure
writes and no task writes.

## 2. Task Detail

### T14-001 — Module content authorship (6 topics, `content/modules/`)

**Implementation steps:**

1. Author or complete, in place, the six files of `content/modules/`: `MOD-01-k3lh.md`,
   `MOD-02-besaran-dasar.md`, `MOD-03-komponen-pasif.md`, `MOD-04-rangkaian-dc.md`,
   `MOD-05-alat-ukur.md` and `MOD-06-ac-penerangan.md`. Line 1 of each file is a single `#`
   heading holding the module id of `CURRICULUM-MAPPING.md` §2 and its Indonesian title
   verbatim: `MOD-01 — Keselamatan dan Kesehatan Kerja (K3LH)`, `MOD-02 — Besaran dan Konsep
   Dasar Kelistrikan`, `MOD-03 — Komponen Pasif dan Material Penghantar`, `MOD-04 — Rangkaian
   Listrik Arus Searah (DC)`, `MOD-05 — Alat Ukur dan Alat Uji Kelistrikan` and `MOD-06 — Arus
   Bolak-Balik dan Penerangan Dasar`.
2. Carry a `## Module Metadata` table with exactly these keys, in this order: `subject_code`,
   `order_index`, `title`, `summary`, `topic_tag`, `cp_code`, `cp_element`, `cp_statement`,
   `validation_status`, `assessment_indicators`, `estimated_minutes`, `authoring_source`. The
   `topic_tag` of the six modules is `proteksi` (MOD-01), `hukum-ohm` (MOD-02),
   `dasar-komponen` (MOD-03), `rangkaian` (MOD-04), `pengukuran` (MOD-05) and `instalasi`
   (MOD-06), all six from the tag set of `SEED-DATA-STRATEGY.md` §3 and pairwise distinct.
   `order_index` runs 1-6 in the subject `DDTK` and `subject_code` is `DDTK`.
3. Keep the school-dependent values marked while `BLK-001` is open: `cp_code`, `cp_element`,
   `cp_statement` and `authoring_source` each end with the literal marker `REQUIRING SCHOOL
   VALIDATION`, and `validation_status` is `provisional`. The `cp_code` value is the structural
   identifier of `SEED-DATA-STRATEGY.md` §3 (`CP-DDTK-01` and so on), which is the key the
   `cp_mappings` row is upserted by; the `CURRICULUM-MAPPING.md` §1 row id (`CP-01` and so on) is
   cited in the prose of this set, never re-typed into the file as an official code. The marker
   is deleted only by `T14-003`, and only where official text replaces the value.
4. Carry a `## Objectives` table with the columns `Code`, `Statement`, `Cognitive level` and
   `Order`: exactly one curriculum row holding the topic's `TP-0N` code and statement from
   `CURRICULUM-MAPPING.md` §1 (`TP-01` for MOD-01 through `TP-06` for MOD-06), then zero or more
   operational rows coded `LO-01`, `LO-02` and so on in order. `Cognitive level` is one of `c1`,
   `c2`, `c3` and `c4` of `DATABASE-CONSTRAINTS.md` §2. The curriculum row's statement keeps the
   marker; the operational rows state an observable outcome at Grade X level and carry no
   curriculum claim.
5. Carry a `## Simulation Links` table with the columns `Simulation key`, `Objective`, `Order`
   and `Purpose`: the key comes from the eight keys of `SEED-DATA-STRATEGY.md` §3, `Objective`
   names an objective code of the same file, and `Order` runs 1-n. The mapping follows
   `SIMULATION-MODULES.md` §5 — `protection-device` for MOD-01, `ohm-law` and `power-energy` for
   MOD-02, `resistor-color-code` and `cable-sizing` for MOD-03, `series-parallel` for MOD-04,
   `meter-reading` for MOD-05 and `wiring-installation` for MOD-06 — so all eight keys are
   declared exactly once across the six files and every key is linked to exactly one module.
6. Author every remaining `##` heading as a section: the heading is the Indonesian title followed
   by a brace-delimited content-type attribute, one of `text`, `formula`, `example`, `procedure`
   and `diagram`, and the attribute is mandatory. One section block becomes one
   `module_sections` row: `order_index` is the document order, `heading` is the title with the
   attribute stripped, `content_type` is the attribute and `content_markdown` is the block body
   verbatim. A body is never empty (`DATABASE-CONSTRAINTS.md` §5), headings are never duplicated
   inside a file, and both Indonesian prose and the typeset formulas address the student.
7. Typeset mathematics as inline `$...$` and display `$$...$$` expressions for the pipeline of
   `FR-LEARN-003`; write a diagram as a fenced `svg` block that is self-contained, with no
   external reference and no script, so the SVG renders with no network request.
8. Keep the files free of: an external image, font or script URL; raw HTML; `iframe`; the
   reserved unfinished-work markers named in `IMPLEMENTATION-PLAN.md` §7; a square-bracket slot
   note; an angle-token slot; and a bare pipe inside a table cell.
9. Ship the parser in `scripts/content/parse-module.ts`: `moduleFileSchema` as the Zod type of
   the parsed file, `parseModuleMarkdown(source: string): ParseResult` and
   `lintModuleFile(source: string): Violation[]`. `ParseResult` carries `module`, `objectives`,
   `simulationLinks` and `sections` in the shapes above; `Violation` carries `line`, `rule` and
   `message`. The rule names are stable and asserted: `missing-metadata-key`,
   `unknown-metadata-key`, `missing-content-type`, `unknown-content-type`, `duplicate-heading`,
   `empty-section`, `objective-code-shape`, `unknown-simulation-key`, `unmarked-school-claim`,
   `forbidden-token` and `external-reference`. The module is pure: no filesystem, no database and
   no network access.
10. Complete the six `docs/09-specifications/MODULE-SPEC-MOD-0N.md` instances from the seven
    mandatory sections of `MODULE-SPEC-TEMPLATE.md` — Module ID, CP and ATP Link, Learning
    Objectives, Materials, Simulation Link, Assessment Link and Estimated Duration — with the
    module's `CP-0N` and `TP-0N` rows of `CURRICULUM-MAPPING.md` §1, its objectives, its
    simulation key, its assessment link (`pretest`, `quiz` or `posttest`) and the indicators of
    §3, and with no slot token left. The four cells of the CP and ATP Link table and the ATP
    position keep the marker; the footer stays `Status: DRAFT` with `Owner: Teacher` until the
    teacher signs it (`MODULE-SPEC-TEMPLATE.md`).
11. Widen the objective-code rule from `TP-\d{2}` to `^(TP|LO)-\d{2}$` in
    `modules/learning/schema.ts` and re-point M02's `U-201` assertion at the widened pattern.
    SQL imposes only `order_index > 0` on `module_objectives` (`DATABASE-CONSTRAINTS.md` §5), so
    the widening is a schema-level change and not a migration.
12. Write report §1.

**Files:** the six `content/modules/MOD-0N-*.md` files; `scripts/content/parse-module.ts`; the
six `docs/09-specifications/MODULE-SPEC-MOD-0N.md` files; `modules/learning/schema.ts`;
`tests/unit/content/parse-module.test.ts`; `tests/unit/content/tag-closure.test.ts`;
`tests/integration/seeds/content-round-trip.test.ts`.

**Tests:** `U-1401` proves the accepted shape and the four rejection cases; `U-1406` proves the
topic-tag closure and the chunk-tag rule; `I-1403` proves the round trip into the four learning
tables and the one-module-per-simulation rule.

**Documentation touched:** `docs/03-data/SEED-DATA-STRATEGY.md` §3 (the contract added beside the
catalog); the six MODULE-SPEC instances; report §1.

**Risks:** `R-1402`, `R-1403`, `R-1404`, `R-1407`.

**Acceptance:** the six files exist with `order_index` 1-6 and parse with zero violations;
`parseModuleMarkdown` accepts the six shipped files and rejects each of the four fixture defects;
the six topic tags are pairwise distinct and drawn from the `SEED-DATA-STRATEGY.md` §3 set; every
declared simulation key is a catalog key and no key is declared twice; every school-specific
claim carries the marker and is a violation without it; `authoring_source` names the authoring
source of the topic and no topic is presented as the school's material (`R-1407`).

### T14-002 — Catalog + reference seeds (8 sims, `engine_version='1.0.0'`, prompts, badges, CP rows)

**Implementation steps:**

1. Extend the single reference entry point `npm run db:seed:reference` of
   `SEED-DATA-STRATEGY.md` §7 in `scripts/seed/reference.ts`; add no second entry point and no
   second catalog literal (decision 10).
2. Seed the eight `simulations` rows of `SEED-DATA-STRATEGY.md` §3 with `is_enabled` true, the
   Indonesian display name, a short description and `engine_version` imported from the
   `engineVersion` constant of `modules/simulation/index.ts` instead of a re-typed literal. The
   upsert key is `key`; a version change bumps the row and never the key
   (`SIMULATION-MODULES.md` §6).

|Key |Topic tag |Hosting module |TP |
|:--- |:--- |:--- |:--- |
|`resistor-color-code` |`dasar-komponen` |MOD-03 |TP-03 |
|`ohm-law` |`hukum-ohm` |MOD-02 |TP-02 |
|`series-parallel` |`rangkaian` |MOD-04 |TP-04 |
|`power-energy` |`daya-energi` |MOD-02 |TP-02 |
|`meter-reading` |`pengukuran` |MOD-05 |TP-05 |
|`cable-sizing` |`instalasi` |MOD-03 |TP-03 |
|`protection-device` |`proteksi` |MOD-01 |TP-01 |
|`wiring-installation` |`instalasi` |MOD-06 |TP-06 |

3. Seed the five `badges` rows of `SEED-DATA-STRATEGY.md` §3 — `first-module`, `perfect-quiz`,
   `simulation-explorer`, `streak-7` and `tutor-curious` — with the Indonesian display name, a
   description and a machine-readable `criteria` rule in `jsonb` (`DATA-DICTIONARY.md` §9). The
   upsert key is `key`, and a re-run updates name and criteria.
4. Seed the three `ai_prompts` rows of `SEED-DATA-STRATEGY.md` §3 — `diagnostic-feedback`,
   `tutor-socratic` and `tutor-guarded` — at version 1 with `is_active` true, the versioned
   template of `platform/ai/prompts/` and a `change_note`, so that
   `ai_calls.prompt_version` always resolves. The upsert key is `(key, version)`; an existing
   version is never edited, and exactly one version per key is active
   (`ai_prompts_one_active`, `DATABASE-CONSTRAINTS.md` §4).
5. Seed the six `cp_mappings` rows in `validation_status = 'provisional'` with the
   `Dasar-Dasar Teknik Ketenagalistrikan` subject, the structural `cp_code` values of
   `SEED-DATA-STRATEGY.md` §3 and the element and statement text of `CURRICULUM-MAPPING.md` §1
   carrying the marker. The upsert key is `(subject_id, cp_code)` and a re-run updates the row
   only while it is `provisional`.
6. Hold determinism per `SEED-DATA-STRATEGY.md` §6: identifiers derived from the namespace and
   the natural key, relative timestamps computed from the single `SEED_NOW` value, a seeded
   generator for any selection, and no clock read inside a loop.
7. Keep the guards of `SEED-DATA-STRATEGY.md` §7: the demo tier refuses `NODE_ENV = production`
   and a non-development or non-staging host, and the reference tier requires an explicit
   `--confirm` in production and prints the affected rows.
8. Write report §2.

**Files:** `scripts/seed/reference.ts`; `tests/unit/seeds/reference-catalog.test.ts`;
`tests/integration/seeds/reference-determinism.test.ts`;
`tests/integration/seeds/seed-integrity.test.ts`.

**Tests:** `U-1404` proves the constants, including that `engine_version` is imported rather than
re-typed; `I-1401` proves the two-run checksum on one scratch branch; `I-1402` proves the §8
counts, the foreign keys, the two unique keys and the demo link rule.

**Documentation touched:** `docs/03-data/SEED-DATA-STRATEGY.md` §8 (the observed counts, the
two-run checksum and the catalog rows); report §2.

**Risks:** `R-1405`, `R-1406`.

**Acceptance:** one `npm run db:seed:reference` run yields one active academic year, one subject,
eight simulations, five badges and three active prompts, with `engine_version = '1.0.0'` equal to
`engineVersion` for all eight rows; two consecutive runs produce an identical row-count and
identifier-set checksum; every foreign key resolves; `cp_mappings` is unique on
`(subject_id, cp_code)` and `learning_modules` unique on `(subject_id, order_index)`; every
enabled simulation has at least one module link in the demo data.

### T14-003 — Curriculum validation pass (BLK-001 close)

**Implementation steps:**

1. Implement `scripts/content/validation-pass.ts` with the inputs of the documented procedure:
   `--document` naming a snapshot of the official Fase E document supplied by the school,
   `--rows` naming the file that pairs each `cp_code` with the official element and statement,
   `--report-only` as the default when no document is supplied, and `--apply` for the writes.
2. Perform the write through the audited `upsertCpMapping` path of M02 `C02-02`
   (`OP-ADMIN-06`, `FR-ADMIN-003`) — never a direct table write. One operation per row sets
   `element`, `statement` and `validation_status = 'validated'` together, which is the one-way
   transition of `DATABASE-CONSTRAINTS.md` §2.
3. Guard the transition: an empty `element` or `statement` is refused `VALIDATION_FAILED`, and a
   row already `validated` is never written again through this path.
4. Rewrite, line by line, the metadata rows of the six content files and the CP and ATP Link
   tables of the six specification instances after a successful transition, removing the marker
   only where official text now stands.
5. Run in report mode by default: print every pending row with `BLK-001` named as its owner and
   exit non-zero while any row is `provisional`. The milestone report records that outcome
   `BLOCKED`, never `PASS`.
6. Never edit a blocker row: the script reports and the human owner closes `BLK-001` in
   `docs/00-governance/BLOCKERS.md` with the supplied document as evidence.
7. Write report §3.

**Files:** `scripts/content/validation-pass.ts`;
`tests/integration/seeds/cp-validation-pass.test.ts`; `tests/e2e/content/module-content.spec.ts`.

**Tests:** `I-1404` proves the report mode, the refusal and the guarded one-way write; `E-1401`
proves the student-visible state of the six modules on a seeded environment.

**Documentation touched:** `docs/01-discovery/CURRICULUM-MAPPING.md` §5 (the true status of the
CP, TP and indicator rows); `docs/10-tasks/BLOCKERS.md` (the M14 impact row only);
report §3.

**Risks:** `R-1401`.

**Acceptance:** the pass in report mode leaves all six rows `provisional` and exits non-zero; a
`validated` transition with an empty official element is refused `VALIDATION_FAILED`; with the
element and statement supplied in one operation the row becomes `validated`, is audited, and is
not updatable again through the provisional path; every pending row is named with `BLK-001` as
its owner.

### T14-004 — Traceability script (markers, tags, links)

**Implementation steps:**

1. Implement `scripts/traceability.ts` with the nine gates below, the six of
   `DOCUMENTATION-STANDARDS.md` §8 first, then the three content gates of this milestone.

|Gate |Check |
|:--- |:--- |
|1 filenames |every document of a producing prompt's list exists under the directory that prompt names |
|2 markers |no reserved unfinished-work marker and no square-bracket or angle-token slot in a delivered document |
|3 referenced ids |every requirement id referenced anywhere exists in `PRD.md` |
|4 defined ids |every requirement id defined in `PRD.md` is referenced by at least one user story, scope bullet or metric |
|5 priorities |priorities use only `MUST`, `SHOULD` and `MAY` |
|6 footers |every document carries the three-line footer of `DOCUMENTATION-STANDARDS.md` §6 |
|7 content markers |`U-1402`: a school-specific CP, TP or indicator claim without citation and without the literal marker is a violation |
|8 tag closure |`U-1406`: one topic tag per module from the `SEED-DATA-STRATEGY.md` §3 set, pairwise distinct across the six modules, every declared simulation key tagged from the same set |
|9 link closure |every module has exactly one curriculum objective and its `TP-0N` code matches `CURRICULUM-MAPPING.md` §1; every objective code is referenced by at least one section or simulation link; every declared simulation key exists in the catalog |

2. Print one summary line per gate and then a violation list in `file:line` form; support `--json`
   for machine reading; exit 1 on any violation; never write a file.
3. Register the command as `npm run verify:traceability`. If the M00 scaffold has already
   registered a differently named script for the same purpose, move the name to this one rather
   than duplicating it.
4. Write report §4.

**Files:** `scripts/traceability.ts`; `tests/unit/scripts/traceability.test.ts`;
`tests/unit/content/marker-honesty.test.ts`; `tests/unit/content/forbidden-tokens.test.ts`;
`tests/integration/scripts/traceability-repo.test.ts`.

**Tests:** `U-1402` proves the marker-honesty rule; `U-1403` proves the forbidden-token and slot
rules; `U-1405` proves the six documentation gates each flag their fixture violation; `I-1405`
runs the command over the shipped repository.

**Documentation touched:** `docs/10-tasks/IMPLEMENTATION-LOG.md` (the entry for this task);
report §4.

**Risks:** `R-1407`.

**Acceptance:** each gate is proved against a fixture that violates it, with a non-zero exit code
and a `file:line` violation line; `npm run verify:traceability` exits 0 over the shipped
repository and prints one summary line per gate; the marker sites of the content files and the
specification instances equal the `provisional` rows.

## 3. Task Summary

|Task |Chapter |Requirement |Tests |Criterion |
|:--- |:--- |:--- |:--- |:--- |
|T14-001 |C14-01 |FR-LEARN-001 |U-1401, U-1406, I-1403 |AC-01 |
|T14-002 |C14-02 |FR-SIM-001 |U-1404, I-1401, I-1402 |AC-03 |
|T14-003 |C14-03 |FR-ADMIN-003 |I-1404, E-1401 |AC-06 |
|T14-004 |C14-03 |DOC-STD §8 |U-1402, U-1403, U-1405, I-1405 |AC-07 |

6 unit, 5 integration, 1 e2e, 0 replaced — twelve new test rows, plus the M03 engine suite re-run
(13 files, 81 tests green on 2026-12-12) and the `npm run verify:traceability` command leg.

## 4. Task Status

|Task |Status |
|:--- |:--- |
|`T14-001` |OPEN |
|`T14-002` |OPEN |
|`T14-003` |OPEN |
|`T14-004` |OPEN |

Nothing of M14 is implemented: `TASKS.md` §M14 carries `OPEN` for all four rows, and this
plan-set does not change it. A task becomes `IN PROGRESS` only while this milestone's plan is
executing it, that is only after this set is approved at `G10 (M14)`, and `DONE` only after the
milestone DoD is met and the `G11 (M14)` closure report is signed (`TASKS.md` §2); the statuses
move in `PROGRESS.md` §1 as the build proceeds, and M14 planning never edits that file.

---

Status: APPROVED (pending human decision on this proposal)
Owner: Research Student
Last Updated: 2026-12-12
