# M14 — Content and Seed Data Dependency Map

Milestone: M14 — Content and Seed Data (G11 at exit)
Stage: 9 — Implementation Planning (prompt `9_plan_implementation.md`)
Scope: what M14 receives, what it builds internally, what it hands out, and the verification gate
of the milestone — the six curriculum topics, the reference catalog, the validation pass and the
traceability evidence the platform owes at its closure.
Related: `IMPLEMENTATION-PLAN.md` (this set, lead doc); `MILESTONE-ROADMAP.md` §17; `TASKS.md`
§M14; `GOVERNANCE.md` §4, §8, §10; `docs/00-governance/BLOCKERS.md`; `docs/10-tasks/BLOCKERS.md`;
`TEST-STRATEGY.md` §6, §7; `CURRICULUM-MAPPING.md` §1, §2, §5; `SEED-DATA-STRATEGY.md` §3, §5,
§7, §8, §9; `SIMULATION-MODULES.md` §5, §6; `KNOWLEDGE-BASE-STRATEGY.md` §1, §4, §7;
`PROJECT-STRUCTURE.md` §1, §5; `MODULE-MAP.md` §1, §3; `PROGRESS.md` §1.

## 1. Inbound Dependencies

|Dependency |Source |Used for |Status at plan time |
|:--- |:--- |:--- |:--- |
|The M00 scaffold (`package.json`, `tsconfig.json`, `vitest.config.ts`) |M00 (`C00-01`) |every unit leg, the parser run and the traceability unit suite |absent; `PROGRESS.md` §1 carries M00 as `NOT STARTED` |
|The reference entry point and its reference rows (academic year `2025/2026` active, subject `DDTK`, admin from `SEED_ADMIN_*`) |M01 `T01-011` |the row `T14-002` extends with the catalog, and the subject `T14-001` names by `subject_code` |not started |
|The `learning` module service, the four learning tables and the seed path over `content/modules/` |M02 `T02-010` (`C02-01`, `C02-05`) |`I-1403`'s round trip, the publication path that writes `material_chunks` (ADR-0006), and the objective-code schema of `modules/learning/schema.ts` |not started; the six proof files do not exist yet |
|The CP mapping service `upsertCpMapping` (`OP-ADMIN-06`) |M02 `T02-002` (`C02-02`) |the guarded one-way `provisional -> validated` write of `T14-003` |not started |
|The engine catalog and the `engineVersion` constant |M03, accepted at the human G4 decision 2026-12-07 |the eight catalog rows of `T14-002`, whose `engine_version` is imported rather than re-typed |**present and green** (13 files, 81 tests, 2026-12-12) |
|The question indicators of `CURRICULUM-MAPPING.md` §3 as authored items |M05 |the cross-check of `assessment_indicators` against the question indicators; M14 writes no assessment row |not started |
|The official Fase E document |the school, `BLK-001` |the validated mode of the validation pass and the removal of the marker |absent; `BLK-001` `OPEN` |
|The school material for the retrieval corpus |the school, `BLK-002` |the corpus limitation recorded for `SM-03`; the content files are authored so the material joins without editing them |absent; `BLK-002` `OPEN` |
|A Neon project with a scratch branch |the human owner, the unnumbered `Environment readiness` row of `docs/10-tasks/BLOCKERS.md` |`I-1401`..`I-1405` and the publication path behind `E-1401` |absent |

## 2. Intra-M14 Dependencies

|From |To |Edge |
|:--- |:--- |:--- |
|`T14-001` (content files and parser) |`T14-002` (reference seed) |the seed reads the six content files through `parseModuleMarkdown` instead of a second reader (decision 9) |
|`T14-001` and `T14-002` (content and seeded rows) |`T14-003` (validation pass) |the pass flips the rows the seed created and rewrites the marker lines of the files the authorship produced |
|`T14-001` (content files and parser) |`T14-004` (traceability script) |the script lints the content files and the specification instances through the same parser |
|`T14-003` (validation pass) |`T14-004` (traceability script) |none: the two are independent, and the traceability script is runnable before the official document arrives |

## 3. Outbound Dependencies

|Dependency |Consumer |Note |
|:--- |:--- |:--- |
|The six published modules with their objectives, sections and simulation links |M15, M04 |M15's regression and success-metric readout consume the modules; M04's retrieval consumes them as its corpus while `BLK-002` is open |
|The eight `simulations` rows |M03, M04, M15 |the catalog rows are the join target of `module_simulation_links` and of every simulation page; a version bump replaces the row, never the key |
|The five `badges` rows |M09 |the award rule is read from `badges.criteria`, and an award is inserted once per student |
|The three `ai_prompts` versions |M06, M07 |feedback and tutor calls resolve `ai_calls.prompt_version` against these rows |
|The six `cp_mappings` rows and their validation status |M02, M04, M05, M15 |the CP row is rendered with the marker while `BLK-001` is open, and the validation pass is the only writer of the one-way transition |
|`npm run verify:traceability` |every later milestone |the script is the repository-wide documentation gate of `DOCUMENTATION-STANDARDS.md` §8, so a later document that breaks a gate fails the same command |

## 4. Verification Gate

- `G11 (M14)` needs the twelve test ids green, or recorded `BLOCKED`/`DEFERRED` with an owner and
  a date, and never `PASS` without an executed observation.
- The traceability script needs `npm run verify:traceability` exiting 0 over the shipped
  repository, with one summary line per gate and no violation line.
- The validation pass needs its report-mode outcome recorded with every pending row named and
  `BLK-001` as its owner, and the `G15 (content)` row of
  `docs/11-quality/ACCEPTANCE-CRITERIA.md` §4 graded in `docs/13-reports/M14-CONTENT-REPORT.md`.
- The reference seed needs the two-run checksum and the §8 counts on a scratch branch, or the run
  recorded `BLOCKED` on the unnumbered `Environment readiness` row.
- The four `TASKS.md` §M14 rows move only at closure, with the milestone completion report
  written and signed at `G11 (M14)` (`GOVERNANCE.md` §8).

---

Status: APPROVED (pending human decision on this proposal)
Owner: Research Student
Last Updated: 2026-12-12
