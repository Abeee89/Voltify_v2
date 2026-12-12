# M14 — Content and Seed Data Implementation Plan

Milestone: M14 — Content and Seed Data (G11 at exit)
Stage: 9 — Implementation Planning (prompt `9_plan_implementation.md`)
Scope: the three M14 chapters and their four tasks (`T14-001`..`T14-004`) — the six curriculum
topics authored as module content and completed as specification instances, the reference-tier
seed extension with the eight simulation rows, the three prompt versions, the five badges and
the six CP mapping rows, the curriculum validation pass, and the traceability script.
Related: `TASKS.md` §M14; `MILESTONE-ROADMAP.md` §17; `PROGRESS.md` §1, §2; `GOVERNANCE.md` §4,
§8, §10; `docs/00-governance/BLOCKERS.md`; `docs/10-tasks/BLOCKERS.md`; `TEST-STRATEGY.md` §6,
§7; `docs/11-quality/ACCEPTANCE-CRITERIA.md` §2, §4; `SEED-DATA-STRATEGY.md` §3-§9;
`CURRICULUM-MAPPING.md` §1-§5; `DATABASE-CONSTRAINTS.md` §2, §5; `DATA-DICTIONARY.md` §3, §5,
§7, §9; `MODULE-SPEC-TEMPLATE.md`; `SIMULATION-MODULES.md` §5-§7;
`KNOWLEDGE-BASE-STRATEGY.md` §1-§7; `PROJECT-STRUCTURE.md` §1; `MODULE-MAP.md` §1-§3.

## 1. Objective and Gate

M14 gives the platform its curriculum content and its reference catalog. It authors the six
topics of `CURRICULUM-MAPPING.md` §2 as module content under `content/modules/`, completes the
six specification instances of `docs/09-specifications/`, extends the single reference seed
entry point with the catalog of `SEED-DATA-STRATEGY.md` §3, builds the curriculum validation
pass that runs when the official Fase E document arrives, and ships the traceability script that
lints the whole repository. It adds no product behaviour: its deliverables are content, seed
data, one parser, two scripts and their tests.

|Milestone |Gate |Chapter |Requirement source |
|:--- |:--- |:--- |:--- |
|M14 — Content and Seed Data |`G11 (M14)` |Module content authorship (`C14-01`); Catalog and reference seeds (`C14-02`); Curriculum validation pass (BLK-001 close) (`C14-03`) |`TASKS.md` §M14; `SEED-DATA-STRATEGY.md` §3; `CURRICULUM-MAPPING.md` §1-§5 |

Entry condition: this plan-set is approved at `G10 (M14)`, and the directory
`docs/10-tasks/milestones/M14/` holds exactly these seven planning documents and no
implementation artifact yet. `BLK-001`, `BLK-002` and `BLK-003` of
`docs/00-governance/BLOCKERS.md` are `OPEN`, and the unnumbered `Environment readiness` row of
`docs/10-tasks/BLOCKERS.md` is `OPEN`, so the set is planned with the marker allowed and every
suite is recorded `BLOCKED` with a named owner.

Gate note (decision 1): roadmap §17's "Gate at exit: G8" carries the pre-G10 gate numbering.
`GOVERNANCE.md` §4 defines `G8` as the complete planning review, already passed 2026-12-06, and
`G11` as milestone closure; every header of this set therefore reads `G11 (M14)`. The
`G15 (content)` row of `docs/11-quality/ACCEPTANCE-CRITERIA.md` §4 ("Seed loads on a fresh
branch; traceability script green; BLK-001 markers honest") is the content-readiness row this
milestone's closure report discharges, not a second gate.

**Decision for implementer:** thirteen decisions, fixed at plan time and non-negotiable during
build. Deviating from any of them requires a new human decision recorded in
`docs/13-reports/M14-CONTENT-REPORT.md` and on `RISKS-AND-BLOCKERS.md` §3.

1. **Gate `G11 (M14)`.** The exit gate is the milestone-closure gate of `GOVERNANCE.md` §4.
   Roadmap §17's "Gate at exit: G8" carries the pre-G10 gate numbering (`GOVERNANCE.md` §4
   defines `G8` as the already-passed complete planning review). Every document header therefore
   reads `(G11 at exit)`, and `G10 (M14)` is this plan-set's own approval. The `G15 (content)`
   row of `docs/11-quality/ACCEPTANCE-CRITERIA.md` §4 is the content-readiness row the closure
   report discharges, not a second gate. M14 never edits `PROGRESS.md` or
   `MILESTONE-ROADMAP.md` during the build; the closure writes those rows.
2. **Exactly four tasks, `T14-001`..`T14-004`.** `TASKS.md` §M14 (`:121-124`) is authoritative.
   Roadmap §17 claims `T14-001`..`T14-012`; the eight surplus ids do not exist in the register
   and `GOVERNANCE.md` §8 forbids inventing them. The stale range is recorded once, in this
   section of this document, and nowhere else in the set.
3. **Chapter-to-task mapping.** Module content authorship — 6 curriculum topics (`C14-01`) maps
   to `T14-001`; Catalog and reference seeds (`C14-02`) maps to `T14-002`; Curriculum validation
   pass (BLK-001 close) (`C14-03`) maps to `T14-003` and `T14-004`. The three names are roadmap
   §17 verbatim. `T14-004` (the traceability script) lands in `C14-03` because the script is the
   instrument that proves the marker, tag and link honesty of the whole milestone, the same
   aggregation logic by which M12 placed its acceptance-runbook assembler in its final chapter.
   No task is added, split or renumbered.
4. **Requirement cells are real ids, copied verbatim.** `TASKS.md` §M14 gives `FR-LEARN-001`
   (`T14-001`), `FR-SIM-001` (`T14-002`), `FR-ADMIN-003` (`T14-003`) and `DOC-STD §8`
   (`T14-004`). Unlike M13's `—` cells these are usable, so the trace table of §4 carries them
   unchanged and the closing paragraph of `TASK-BREAKDOWN.md` §1 records that no cell was
   upgraded, paraphrased or invented. `DOC-STD §8` is spelled in prose as
   `DOCUMENTATION-STANDARDS.md` §8.
5. **Twelve new test ids** — six unit (`U-1401`..`U-1406`), five integration
   (`I-1401`..`I-1405`), one e2e (`E-1401`) — catalogued in `TEST-PLAN.md` §5. Each id appears in
   exactly one catalogue row and in at least one trace-table row. `E-1401` is the only e2e leg
   because content has no runtime surface of its own and M02's `E-202` and `E-203` already own
   the rendering paths.
6. **Nine criteria.** `AC-01`..`AC-08` plus one closure criterion (`AC-09`). The eight appear in
   the trace table; `AC-09` is cited only in `ACCEPTANCE-CRITERIA.md` §1 and in the closure
   bullet of its §2, the closure-criterion convention of the M12 and M13 sets.
7. **Seven risks `R-1401`..`R-1407`**, each cited by at least one `**Risks:**` line of
   `TASK-BREAKDOWN.md` §2.
8. **Content ownership boundary (M02 against M14) is fixed here.** M02's approved plan creates
   the six `content/modules/` files as minimum proof content ("at least one section each") and
   the six MODULE-SPEC instances as part of its own DoD; M14 therefore owns the deliverable
   content and the completed specification instances for the six topics, edits those same files
   and paths in place, and adds no second content directory, no second editor and no parallel
   specification. The seed reconciles through the natural keys of `SEED-DATA-STRATEGY.md` §5 —
   `learning_modules` `(subject_id, order_index)`, `module_objectives` `(module_id, code)`,
   `module_sections` `(module_id, order_index)`, `module_simulation_links`
   `(module_id, simulation_id)` — so re-seeding replaces M02's proof content instead of
   duplicating it. The rejected alternatives are recorded in `RISKS-AND-BLOCKERS.md` §3.
9. **One content-file contract, one parser, two consumers.** The module Markdown contract of
   `TASK-BREAKDOWN.md` §2 (`T14-001`) is normative and `scripts/content/parse-module.ts` (Zod
   schema `moduleFileSchema`, functions `parseModuleMarkdown` and `lintModuleFile`) its only
   implementation. `T14-001` ships it; the content lint (`T14-004`) and the reference seed
   (`T14-002`) both import it; M02's `T02-010` seed path imports it instead of reading the same
   files a second way. If M02 has already shipped a different reading when M14 builds, the
   loader is what changes — its parsing block is deleted and its tests re-pointed at
   `parseModuleMarkdown` — and the six content files are never rewritten to match an ad-hoc
   loader.
10. **Reference-seed ownership.** `T14-002` extends the single reference entry point
   `npm run db:seed:reference` (`SEED-DATA-STRATEGY.md` §7) with the eight `simulations` rows,
   the three `ai_prompts` versions, the five `badges` rows and the six `cp_mappings` rows. M01's
   `T01-011` already owns the academic year, the subject and the admin account, and M02's
   `T02-010` may already have created CP rows for its foreign key; M14 adds no second entry
   point and no second catalog literal, because the values live in `SEED-DATA-STRATEGY.md` §3
   and the upsert keys are its §5.
11. **`engine_version` parity is asserted, never re-typed.** Every `simulations` row is `1.0.0`
   and equals the `engineVersion` export of `modules/simulation/index.ts`; the seed imports that
   constant and `U-1404` fails if a literal is re-typed or drifts. A changed engine bumps the
   row, never the key (`SIMULATION-MODULES.md` §6).
12. **Honest `BLK-001` posture.** Every CP, TP and indicator claim in the content files and the
   specification instances stays `provisional` with the literal marker `REQUIRING SCHOOL
   VALIDATION` while the official document is absent. `T14-003` builds the pass as a re-runnable
   script plus a documented procedure, runs it in report mode, and flips a row to `validated`
   only when the official element and statement replace the provisional text in the same
   operation (`DATABASE-CONSTRAINTS.md` §2 one-way transition; `SEED-DATA-STRATEGY.md` §5
   "update only while provisional"). M14 never closes `BLK-001`, `BLK-002` or `BLK-003`: a
   blocker closes only with evidence and the human owner signs the update in
   `docs/00-governance/BLOCKERS.md`.
13. **Honest cold start and no runtime behaviour.** At plan time no scaffold, no Neon project and
   no school document exists, so every suite and the validation pass is recorded `BLOCKED` with
   a named owner and the missing input, or `DEFERRED` with owner and date, never `PASS`. The set
   adds no service function, no route and no component; its deliverables are content, seed data,
   one parser, one script and tests. The only executed evidence cited is the M03 engine suite
   (13 files, 81 tests green, re-verified 2026-12-12).

## 2. Scope

**In scope**

|Area |Deliverable |Source |
|:--- |:--- |:--- |
|Module content authorship |the six `content/modules/MOD-0N-*.md` files with metadata, objectives, simulation links and typed sections, plus the parser of `TASK-BREAKDOWN.md` §2 (`T14-001`) |`CURRICULUM-MAPPING.md` §2; `PROJECT-STRUCTURE.md` §1; `FR-LEARN-001` |
|Module specification instances |the six `docs/09-specifications/MODULE-SPEC-MOD-0N.md` files, completed in place from the seven mandatory sections of `MODULE-SPEC-TEMPLATE.md` |`MODULE-SPEC-TEMPLATE.md`; `FR-LEARN-002` |
|Reference seed extension |the eight `simulations` rows with `engine_version = '1.0.0'`, the three `ai_prompts` versions, the five `badges` rows and the six `cp_mappings` rows, added to `npm run db:seed:reference` |`SEED-DATA-STRATEGY.md` §3, §5, §7; `FR-SIM-001` |
|Curriculum validation pass |`scripts/content/validation-pass.ts` with its report mode, its guarded one-way transition and its documented procedure |`DATABASE-CONSTRAINTS.md` §2; `FR-ADMIN-003` |
|Traceability script |`scripts/traceability.ts` and `npm run verify:traceability`: the six gates of `DOCUMENTATION-STANDARDS.md` §8 plus marker honesty, tag closure and link closure |`DOCUMENTATION-STANDARDS.md` §8; `T14-004` |
|Test suites |the twelve ids of `TEST-PLAN.md` §5 — six unit, five integration, one e2e |`docs/11-quality/TEST-PLAN.md` §2 |

**Out of scope**

|Area |Reason |Owner |
|:--- |:--- |:--- |
|Product features, routes and components |M00-M11 own them and M14 adds no service function, no route and no component (decision 13) |M00-M11 |
|The release runbook execution |the runbook steps `AC-01`..`AC-08` of `docs/11-quality/ACCEPTANCE-CRITERIA.md` §2 are run and signed at release |M15 |
|The provider account, its keys and its budget |`BLK-003` keeps the provider undecided; the three prompt rows are content and no key is required |human owner |
|The official Fase E document and the school material |`BLK-001` and `BLK-002` are open; M14 marks the affected rows and never closes a blocker |human owner |
|The retrieval chunk pipeline itself |`material_chunks` is written by the `learning` publication path (ADR-0006); M14 publishes through it and never inserts a chunk directly |M04 |

## 3. Chapters

M14 is three chapters: Module content authorship — 6 curriculum topics (`C14-01`), Catalog and
reference seeds (`C14-02`) and Curriculum validation pass (BLK-001 close) (`C14-03`).
Chapter to task statement (byte-identical in the other two documents of this set):

> `C14-01` Module content authorship — 6 curriculum topics ← T14-001 | `C14-02` Catalog and reference seeds ← T14-002 | `C14-03` Curriculum validation pass (BLK-001 close) ← T14-003, T14-004

|Chapter |Name |Task |Entry |Exit |
|:--- |:--- |:--- |:--- |:--- |
|`C14-01` |Module content authorship — 6 curriculum topics |T14-001 |`TASKS.md` §M14, T14-001; M02 `C02-01` and `C02-05` module schema and seed path |the six content files parse with zero violations; `U-1401` and `U-1406` green or blocked with owner; `I-1403` named |
|`C14-02` |Catalog and reference seeds |T14-002 |`TASKS.md` §M14, T14-002; M01 `T01-011` reference entry point; M03 `engineVersion` |`U-1404`, `I-1401` and `I-1402` defined; `engine_version` imported rather than re-typed for all eight rows; the §8 reference counts asserted |
|`C14-03` |Curriculum validation pass (BLK-001 close) |T14-003, T14-004 |`TASKS.md` §M14, T14-003; the parser of `C14-01` and the seeded rows of `C14-02` |`I-1404` and `E-1401` defined with the report-mode outcome recorded; `U-1402`, `U-1403`, `U-1405` and `I-1405` defined; `npm run verify:traceability` exits 0 over the shipped repository |

## 4. Tasks and Order

|# |Step |Files |Exit evidence |
|:--- |:--- |:--- |:--- |
|1 |Author the six topic files and the parser (`T14-001`) |the six `content/modules/MOD-0N-*.md` files; `scripts/content/parse-module.ts`; `tests/unit/content/parse-module.test.ts`; `tests/unit/content/tag-closure.test.ts`; `tests/integration/seeds/content-round-trip.test.ts` |`U-1401` and `U-1406` defined; `parseModuleMarkdown` accepts all six files with zero violations; `order_index` runs 1-6; `I-1403` named |
|2 |Extend the reference seed (`T14-002`) |`scripts/seed/reference.ts`; `tests/unit/seeds/reference-catalog.test.ts`; `tests/integration/seeds/reference-determinism.test.ts`; `tests/integration/seeds/seed-integrity.test.ts` |`U-1404` defined; `I-1401` and `I-1402` defined; the eight rows import `engineVersion`; the three prompt keys carry exactly one active version each |
|3 |Build and run the validation pass in report mode (`T14-003`) |`scripts/content/validation-pass.ts`; `tests/integration/seeds/cp-validation-pass.test.ts`; `tests/e2e/content/module-content.spec.ts` |`I-1404` and `E-1401` defined; the report lists every pending row with `BLK-001` as its owner and exits non-zero while a row is `provisional` |
|4 |Ship the traceability script (`T14-004`) |`scripts/traceability.ts`; `tests/unit/scripts/traceability.test.ts`; `tests/unit/content/marker-honesty.test.ts`; `tests/unit/content/forbidden-tokens.test.ts`; `tests/integration/scripts/traceability-repo.test.ts` |`U-1402`, `U-1403`, `U-1405` and `I-1405` defined; `npm run verify:traceability` registered and exiting 0 over the shipped repository |

Task trace (byte-identical in `TASK-BREAKDOWN.md` §3 and `TEST-PLAN.md` §5):

|Task |Chapter |Requirement |Tests |Criterion |
|:--- |:--- |:--- |:--- |:--- |
|T14-001 |C14-01 |FR-LEARN-001 |U-1401, U-1406, I-1403 |AC-01 |
|T14-002 |C14-02 |FR-SIM-001 |U-1404, I-1401, I-1402 |AC-03 |
|T14-003 |C14-03 |FR-ADMIN-003 |I-1404, E-1401 |AC-06 |
|T14-004 |C14-03 |DOC-STD §8 |U-1402, U-1403, U-1405, I-1405 |AC-07 |

All twelve test ids of `TEST-PLAN.md` §5 appear in exactly one row of this table, and `AC-02`,
`AC-04`, `AC-05`, `AC-08` and `AC-09` are claimed by no task row, so the trace table never
credits a task with a criterion it does not discharge. Steps 1 and 2 build the content and the
catalog, step 3 runs the validation pass over both, and step 4 lints the repository that holds
them.

## 5. Implementation Order

1. **Module content authorship (step 1; C14-01/T14-001).** The six files of
   `content/modules/MOD-0N-*.md` carry the module of `CURRICULUM-MAPPING.md` §2 in the contract
   of `TASK-BREAKDOWN.md` §2: a `## Module Metadata` table, one curriculum objective row plus
   the operational rows of `## Objectives`, the `## Simulation Links` rows of
   `SIMULATION-MODULES.md` §5, and one typed section per `##` block, student-facing text in
   Indonesian, typeset formulas and self-contained SVG diagrams. `scripts/content/parse-module.ts`
   exports `moduleFileSchema`, `parseModuleMarkdown` and `lintModuleFile`, is free of filesystem,
   database and network access, and is the only reader of these files (decision 9). `U-1401`
   proves the accepted shape and its four rejection cases; `U-1406` proves the topic-tag closure
   of `KNOWLEDGE-BASE-STRATEGY.md` §4; `I-1403` proves the round trip into
   `learning_modules`, `module_objectives`, `module_sections` and `module_simulation_links`.
2. **Catalog and reference seeds (step 2; C14-02/T14-002).** `scripts/seed/reference.ts` gains
   the eight `simulations` rows of `SEED-DATA-STRATEGY.md` §3 with `engine_version` taken from
   the imported `engineVersion` of `modules/simulation/index.ts`, the three `ai_prompts` rows at
   version 1 with `is_active` true (one active version per key), the five `badges` rows with
   their machine-readable `criteria`, and the six `cp_mappings` rows in `provisional`. It keeps
   the upsert keys of `SEED-DATA-STRATEGY.md` §5, the single seed clock and the
   namespace-derived identifiers of its §6, and it adds no second entry point (decision 10).
   `U-1404` proves the constants; `I-1401` proves determinism across two runs; `I-1402` proves
   the §8 counts, the foreign keys and the demo link rule.
3. **Curriculum validation pass (step 3; C14-03/T14-003).** `scripts/content/validation-pass.ts`
   reads an official document snapshot and the row table, defaults to report mode when no
   document is supplied, prints every pending row with `BLK-001` named as its owner and exits
   non-zero while one is `provisional`; with `--apply` it performs the one-way
   `provisional -> validated` transition of `DATABASE-CONSTRAINTS.md` §2 through the
   `upsertCpMapping` path of M02 `C02-02`, refusing an empty element or statement with
   `VALIDATION_FAILED`, then rewrites the marker lines of the six content files and the six
   specification instances line by line. `I-1404` proves the report mode, the refusal and the
   one-way write; `E-1401` proves the student-visible result on a seeded environment.
4. **Traceability script (step 4; C14-03/T14-004).** `scripts/traceability.ts` runs the six gates
   of `DOCUMENTATION-STANDARDS.md` §8 plus marker honesty, tag closure and link closure, prints
   one summary line per gate and a `file:line` violation list, writes nothing, and exits 1 on any
   violation; `U-1405` proves each gate against a fixture that violates it, `U-1402` and `U-1403`
   prove the marker and forbidden-token rules, and `I-1405` runs the command over the shipped
   repository.

Steps 1 and 2 need the M00 scaffold and, for their executable evidence, M02's module service and
the M01 reference entry point; step 3 needs the official Fase E document for its write path and
only the repository for its report path; step 4 needs nothing beyond the repository. While those
inputs are missing, every leg is recorded `BLOCKED` with its owner — the M00 scaffold for the
unit legs, the unnumbered `Environment readiness` row of `docs/10-tasks/BLOCKERS.md` for the
integration legs, M02's reading view for `E-1401` — or `DEFERRED` with owner and date, never
`PASS` (decision 13).

## 6. Files Expected

|File |Kind |Contents |
|:--- |:--- |:--- |
|`content/modules/MOD-01-k3lh.md`, `MOD-02-besaran-dasar.md`, `MOD-03-komponen-pasif.md`, `MOD-04-rangkaian-dc.md`, `MOD-05-alat-ukur.md`, `MOD-06-ac-penerangan.md` |create or complete in place |the six module content files of the contract in `TASK-BREAKDOWN.md` §2 (`T14-001`) |
|`scripts/content/parse-module.ts` |create |`moduleFileSchema`, `parseModuleMarkdown`, `lintModuleFile`, the rule names and the `Violation` shape |
|`docs/09-specifications/MODULE-SPEC-MOD-0N.md` (six) |create or complete in place |the seven mandatory sections of `MODULE-SPEC-TEMPLATE.md`, filled per topic; footer `Status: DRAFT`, `Owner: Teacher` until the teacher signs |
|`scripts/seed/reference.ts` |modify |the eight `simulations`, five `badges`, three `ai_prompts` and six `cp_mappings` rows appended to the single reference entry point |
|`scripts/content/validation-pass.ts` |create |the report mode, the `--apply` transition path and the content-file rewrite of the marker lines |
|`scripts/traceability.ts` |create |the nine gates, the summary lines, the `file:line` violations, `--json`, exit codes |
|`tests/unit/content/parse-module.test.ts` |create |`U-1401` |
|`tests/unit/content/marker-honesty.test.ts` |create |`U-1402` |
|`tests/unit/content/forbidden-tokens.test.ts` |create |`U-1403` |
|`tests/unit/content/tag-closure.test.ts` |create |`U-1406` |
|`tests/unit/seeds/reference-catalog.test.ts` |create |`U-1404` |
|`tests/unit/scripts/traceability.test.ts` |create |`U-1405` |
|`tests/integration/seeds/reference-determinism.test.ts` |create |`I-1401` |
|`tests/integration/seeds/seed-integrity.test.ts` |create |`I-1402` |
|`tests/integration/seeds/content-round-trip.test.ts` |create |`I-1403` |
|`tests/integration/seeds/cp-validation-pass.test.ts` |create |`I-1404` |
|`tests/integration/scripts/traceability-repo.test.ts` |create |`I-1405` |
|`tests/e2e/content/module-content.spec.ts` |create |`E-1401` |
|`docs/03-data/SEED-DATA-STRATEGY.md`, `docs/01-discovery/CURRICULUM-MAPPING.md`, `docs/10-tasks/BLOCKERS.md`, `docs/10-tasks/IMPLEMENTATION-LOG.md` |modify |the §9 rows of this document |
|`docs/13-reports/M14-CONTENT-REPORT.md` |create |§1-§4; written at closure only, not by the build |

## 7. Required Tests

Unit (`tests/unit/`, Vitest node, no network, no database and no filesystem): `U-1401` proves
`parseModuleMarkdown` accepts the six shipped files with zero violations and rejects a fixture
missing a section content-type attribute, a metadata key outside `moduleFileSchema`, a duplicate
section heading and an empty section body; `U-1402` proves a school-specific CP, TP or indicator
claim without a citation of a repository-held document and without the literal marker is a
violation, that the marker-bearing text passes, and that the set of marker sites equals the
provisional rows; `U-1403` proves the reserved unfinished-work markers, a square-bracket slot
note and an angle-token slot in `content/modules/` or the six specification instances are
violations and that the shipped set is clean apart from the single definition line of this
section; `U-1404` proves the reference constants, with `engine_version` taken from the imported
`engineVersion` instead of a re-typed literal, five badge keys with JSON award rules, three
prompt keys at version 1 with exactly one active version per key and six `cp_mappings` rows
`provisional`; `U-1405` proves the six gates of `DOCUMENTATION-STANDARDS.md` §8 each flag their
fixture violation, that the exit code is non-zero and that every violation is reported with file
and line; `U-1406` proves one topic tag per module from the `SEED-DATA-STRATEGY.md` §3 set,
pairwise distinct across the six modules, every declared simulation key tagged from the same set,
and the chunk-tag rule of `KNOWLEDGE-BASE-STRATEGY.md` §4 for a fixture module.

Integration (`tests/integration/`, Vitest against a scratch Neon branch): `I-1401` the two-run
reference determinism checksum; `I-1402` the §8 reference counts with every foreign key
resolving and `cp_mappings` unique on `(subject_id, cp_code)`; `I-1403` the content round trip,
one published module per topic with its objectives and non-empty sections and one link per
declared simulation; `I-1404` the validation pass in report mode, its `VALIDATION_FAILED` refusal
and its guarded one-way write; `I-1405` the traceability command over the shipped repository.

E2E (`tests/e2e/content/`, Playwright against a seeded scratch environment): `E-1401` the six
modules as an enrolled student reads them — at least one objective, the CP reference row carrying
the marker while `BLK-001` is open, a typeset formula and one inline simulation link.

Evidence legs recorded as evidence, not as test ids: the re-run of the M03 engine suite
(13 files, 81 tests green on 2026-12-12), which is still the only executable suite of the
repository, and the `npm run verify:traceability` command leg over the authored set. The
reserved unfinished-work markers `TODO` and `TBD` are named once here, in this line, and appear
nowhere else in the seven documents of this set. A leg that cannot run is `BLOCKED` with its
owner or `DEFERRED` with owner and date, never `PASS` (`TEST-STRATEGY.md` §6,
`GOVERNANCE.md` §10).

## 8. Definition of Done

- `U-1401`..`U-1406`, `I-1401`..`I-1405` and `E-1401` green per status; every leg that cannot run
  recorded `BLOCKED` with its owner or `DEFERRED` with owner and date, never `PASS`.
- `npm run db:seed:reference` proven on a scratch branch: the §8 reference counts hold and two
  consecutive runs produce an identical row-count and identifier-set checksum.
- The six topics are authored in `content/modules/`, complete the six specification instances and
  stay reachable with the marker intact while `BLK-001` is open (AC-01, AC-02).
- `npm run verify:traceability` exits 0 over the shipped repository: the six gates of
  `DOCUMENTATION-STANDARDS.md` §8 plus marker honesty, tag closure and link closure (AC-07).
- The validation pass has been run in report mode and every pending row is named with
  `BLK-001` as its owner (AC-06).
- `SEED-DATA-STRATEGY.md` §3 and §8 and `CURRICULUM-MAPPING.md` §5 are current, and
  `docs/13-reports/M14-CONTENT-REPORT.md` exists (AC-08).
- `G11 (M14)` is passed with the closure report written, the `G15 (content)` row of
  `docs/11-quality/ACCEPTANCE-CRITERIA.md` §4 graded, roadmap §17 marked closed and the four
  `TASKS.md` rows set to their true state (AC-09).
- Deferred items are recorded with owner and date and never block closure.

## 9. Documentation Updates

|Document |Change |Reason |
|:--- |:--- |:--- |
|`docs/03-data/SEED-DATA-STRATEGY.md` §3 and §8 |the module Markdown contract added beside the catalog of §3; the observed reference counts, the two-run checksum and the pending-validation summary written into §8 |`T14-001`, `T14-002`, `T14-003`; roadmap §17 "required documentation: `SEED-DATA-STRATEGY.md` kept current" |
|`docs/01-discovery/CURRICULUM-MAPPING.md` §5 |the true validation status of the CP, TP and indicator rows, with markers removed only where official text replaced them |`T14-003`; the document stays `APPROVED` and only its human owner moves its status line |
|`docs/10-tasks/BLOCKERS.md` |the status cell of the M14 impact row only; M14 records and never closes |the row is open at plan time and only evidence closes it |
|`docs/00-governance/BLOCKERS.md` |the `BLK-001` and `BLK-002` status cells, at closure, only with the supplied evidence and the human signature |the resolution rule of that document |
|`docs/10-tasks/IMPLEMENTATION-LOG.md` |one appended entry per task: task id, change summary, verification, status |the scope line of that document |
|`docs/10-tasks/PROGRESS.md` §1 and §2, `MILESTONE-ROADMAP.md` §17, `TASKS.md` §M14 |at closure only: the milestone row, the `G11 (M14)` gate row and the four task statuses |`GOVERNANCE.md` §8; M14 never edits them during the build |
|`docs/13-reports/M14-CONTENT-REPORT.md` |created at closure with §1-§4 (content, reference seeds, validation pass, traceability) |the milestone completion report of `GOVERNANCE.md` §8 and the `G11 (M14)` artifact |
|`docs/09-specifications/MODULE-SPEC-MOD-0N.md` (six) |created or completed in place from `MODULE-SPEC-TEMPLATE.md` |`T14-001`; roadmap §17 "module specs per topic" |
|`content/modules/MOD-0N-*.md` (six) |authored and completed in place |`T14-001`; decision 8 |

`docs/11-quality/TEST-PLAN.md` and `TASKS.md` §2 are read by the set and need no edit: the
quality test plan already names the M14 run and its artifact, and the task register already
holds the four rows.

---

Status: APPROVED (pending human decision on this proposal)
Owner: Research Student
Last Updated: 2026-12-12
