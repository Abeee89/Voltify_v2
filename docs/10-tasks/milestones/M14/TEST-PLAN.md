# M14 — Content and Seed Data Test Plan

Milestone: M14 — Content and Seed Data (G11 at exit)
Stage: 9 — Implementation Planning (prompt `9_plan_implementation.md`)
Scope: the verification of all three M14 chapters — the twelve-id catalogue, the fixture and
isolation contract, the result vocabulary, the non-run and deferred rows — culminating in the
`G11 (M14)` closure evidence.
Related: `TEST-STRATEGY.md` §1, §3, §4, §5, §6, §7; `docs/11-quality/TEST-PLAN.md` §2, §4, §5;
`GOVERNANCE.md` §10; `IMPLEMENTATION-PLAN.md` (this set, lead doc); `TASK-BREAKDOWN.md` §2, §3;
`ACCEPTANCE-CRITERIA.md` §1, §2; `SEED-DATA-STRATEGY.md` §5, §6, §7, §8, §9;
`CURRICULUM-MAPPING.md` §1, §2; `KNOWLEDGE-BASE-STRATEGY.md` §4, §7; `DATABASE-CONSTRAINTS.md` §2,
§4, §5; `SIMULATION-MODULES.md` §5, §6; `docs/10-tasks/BLOCKERS.md`; `docs/00-governance/BLOCKERS.md`.

## 1. Scope and Levels

|Level |Tool |Location |Status |
|:--- |:--- |:--- |:--- |
|Unit |Vitest (node) |`tests/unit/content/`, `tests/unit/seeds/`, `tests/unit/scripts/` |`BLOCKED` — no `package.json` and no Vitest runner exists at plan time (M00 scaffold) |
|Integration |Vitest against a scratch Neon branch |`tests/integration/seeds/`, `tests/integration/scripts/` |`BLOCKED` — no Neon project and no branch exists at plan time (environment row) |
|E2E |Playwright against a seeded environment |`tests/e2e/content/` |`BLOCKED` — M02's reading view and a deployed environment do not exist at plan time |

The only executable suite at plan time is the accepted M03 engine suite (`tests/unit/engine/`,
13 files, 81 tests green on 2026-12-12); it is re-run as evidence and catalogued nowhere as a new
test id. The command leg `npm run verify:traceability` is recorded as evidence of `I-1405`, never
as a separate id.

## 2. Fixtures and Isolation

- One scratch Neon branch per integration run, created for that run and dropped afterwards; no
  integration test writes to a branch it did not create.
- The seed fixtures are the reference rows of `SEED-DATA-STRATEGY.md` §3 and the content files of
  `content/modules/`; the demo tier stays development and staging only, and the demo guard
  refuses `NODE_ENV = production` (`SEED-DATA-STRATEGY.md` §7).
- `I-1403`, `I-1404` and `E-1401` read the six modules through the publication path, so
  `material_chunks` is created by the code that owns it (ADR-0006) and no test inserts a chunk,
  a section or an objective directly into a published module.
- The validation pass is exercised in report mode by default; the write path of `I-1404` runs on
  a scratch branch with a fixture official-element file, and no test writes a curriculum claim
  that the school has not supplied.
- No test edits a blocker row, `PROGRESS.md`, `MILESTONE-ROADMAP.md` or `TASKS.md`: the
  traceability suite of `I-1405` reads the repository and writes nothing.
- A fixed clock is used wherever a window matters, so a seeded run is reproducible
  (`SEED-DATA-STRATEGY.md` §6).

## 3. Result Vocabulary and Evidence

Outcomes use exactly `PASS`, `FAIL`, `PARTIAL`, `BLOCKED`, `NOT RUN`, `DEFERRED`
(`GOVERNANCE.md` §10, `TEST-STRATEGY.md` §6). A test is reported passed only when it was executed
and its result was observed.

|Claim |Evidence required |
|:--- |:--- |
|PASS |tool output captured in this milestone's report with the command that produced it |
|FAIL |the reproducer, the failing assertion, and the task id it blocks |
|BLOCKED |the blocker id or the environment row, and the exact missing input |
|DEFERRED |the owner, the date and the milestone that will run it |
|NOT RUN |the reason the row has not started, recorded while the milestone plan is still open |
|PARTIAL |the executed legs with their output and the unexecuted legs with their owner, in the same row |

A failing `MUST` requirement blocks the milestone (`TEST-STRATEGY.md` §6), and a leg that cannot
run is never reported `PASS`. The milestone report in `docs/13-reports/` records the suites with
their commands, the outcome table per test id and the open findings with their task ids; a report
row never changes after it is written, because a re-run appends a new row
(`docs/11-quality/TEST-PLAN.md` §4).

## 4. Deferred and Non-Runs

|Row |Reason |Owner / Milestone |
|:--- |:--- |:--- |
|Unit rows `U-1401`..`U-1406` |no `package.json` and no Vitest runner exists at plan time |M00 scaffold |
|Integration rows `I-1401`..`I-1405` |no Neon project and no branch to run against |the unnumbered `Environment readiness` row |
|E2E row `E-1401` |M02's student reading view and a deployed environment do not exist at plan time |M02 and the unnumbered `Environment readiness` row |
|The write path of `I-1404` |the official Fase E document has not been supplied, so the pass runs in report mode |`BLK-001`, human owner |
|The tag rule of `U-1406` on real chunks |chunks are created at publication by M02's `publishModule`, which has not been built |M02 `T02-009` |
|The corpus limitation of `R-1402` |school material for the retrieval corpus is absent, so the corpus holds platform-authored modules only |`BLK-002`, human owner |

## 5. Required Test Catalogue

Unit and integration (`tests/unit/` and `tests/integration/`, Vitest):

|ID |Level |Test file (planned) |Asserts |Status at plan time |
|:--- |:--- |:--- |:--- |:--- |
|`U-1401` |unit |`tests/unit/content/parse-module.test.ts` |`parseModuleMarkdown` accepts the six shipped files with zero violations and rejects a fixture missing a section content-type attribute, a metadata key outside `moduleFileSchema`, a duplicate section heading and an empty section body |`BLOCKED` |
|`U-1402` |unit |`tests/unit/content/marker-honesty.test.ts` |a school-specific CP, TP or indicator claim without a citation of a repository-held document and without the literal marker is a violation; the marker-bearing text passes; the set of marker sites equals the provisional rows |`BLOCKED` |
|`U-1403` |unit |`tests/unit/content/forbidden-tokens.test.ts` |the reserved unfinished-work markers named in `IMPLEMENTATION-PLAN.md` §7, a square-bracket slot note and an angle-token slot in `content/modules/` or the six MODULE-SPEC instances are violations; the shipped set is clean apart from the single definition line |`BLOCKED` |
|`U-1404` |unit |`tests/unit/seeds/reference-catalog.test.ts` |the reference-tier constants: eight simulation keys with `engine_version` taken from the imported `engineVersion` instead of a re-typed literal, five badge keys with JSON award rules, three prompt keys at version 1 with exactly one active version per key, six `cp_mapping` rows `provisional` |`BLOCKED` |
|`U-1405` |unit |`tests/unit/scripts/traceability.test.ts` |the six gates of `DOCUMENTATION-STANDARDS.md` §8 flag a fixture filename outside its producing prompt's list, a missing footer, a requirement id absent from `PRD.md`, a defined but unreferenced requirement id and a priority outside `MUST`/`SHOULD`/`MAY`; the exit code is non-zero and every violation is reported with file and line |`BLOCKED` |
|`U-1406` |unit |`tests/unit/content/tag-closure.test.ts` |every module declares exactly one topic tag from the set of `SEED-DATA-STRATEGY.md` §3, the six declared tags are pairwise distinct, every declared simulation key carries a tag from the same set, and the chunk tag rule of `KNOWLEDGE-BASE-STRATEGY.md` §4 holds for a fixture module |`BLOCKED` |
|`I-1401` |integration |`tests/integration/seeds/reference-determinism.test.ts` |two consecutive reference runs on one scratch branch produce an identical row-count and identifier-set checksum (`SEED-DATA-STRATEGY.md` §6, §8) |`BLOCKED` |
|`I-1402` |integration |`tests/integration/seeds/seed-integrity.test.ts` |the §8 reference counts, every foreign key of the seeded rows resolving, `cp_mappings` unique `(subject_id, cp_code)`, `learning_modules` unique `(subject_id, order_index)`, and every enabled simulation linked to at least one module in the demo data |`BLOCKED` |
|`I-1403` |integration |`tests/integration/seeds/content-round-trip.test.ts` |seeding from `content/modules/` yields one published module per topic with its curriculum objective, its operational objectives and at least one non-empty section, and one link per declared simulation with every simulation linked to exactly one module |`BLOCKED` |
|`I-1404` |integration |`tests/integration/seeds/cp-validation-pass.test.ts` |the pass in report mode leaves all six rows `provisional` and exits non-zero; a `validated` transition with an empty official element is refused `VALIDATION_FAILED`; with element and statement supplied in one operation the row becomes `validated`, is audited, and is not updatable again through the provisional path |`BLOCKED` |
|`I-1405` |integration |`tests/integration/scripts/traceability-repo.test.ts` |`npm run verify:traceability` exits 0 over the shipped repository and prints one summary line per gate |`BLOCKED` |

E2E (`tests/e2e/content/`, Playwright against a seeded environment):

|ID |Level |Test file (planned) |Asserts |Status at plan time |
|:--- |:--- |:--- |:--- |:--- |
|`E-1401` |e2e |`tests/e2e/content/module-content.spec.ts` |on a seeded scratch environment an enrolled student opens each of the six modules and sees at least one objective, the CP reference row carrying the marker while `BLK-001` is open, a typeset formula and one inline simulation link (`FR-LEARN-001`, `FR-LEARN-002`, `FR-LEARN-003`, `FR-LEARN-004`) |`BLOCKED` |

Owners of the blocked state at plan time: the six unit legs on the M00 scaffold (no `package.json`
and no Vitest runner exists yet), the five integration legs on the unnumbered `Environment
readiness` row of `docs/10-tasks/BLOCKERS.md` (no Neon project or branch), and `E-1401` on M02's
reading view plus a deployed environment. A leg that cannot run is `BLOCKED` with its owner or
`DEFERRED` with owner and date, never `PASS` (`TEST-STRATEGY.md` §6, `GOVERNANCE.md` §10).

|Task |Chapter |Requirement |Tests |Criterion |
|:--- |:--- |:--- |:--- |:--- |
|T14-001 |C14-01 |FR-LEARN-001 |U-1401, U-1406, I-1403 |AC-01 |
|T14-002 |C14-02 |FR-SIM-001 |U-1404, I-1401, I-1402 |AC-03 |
|T14-003 |C14-03 |FR-ADMIN-003 |I-1404, E-1401 |AC-06 |
|T14-004 |C14-03 |DOC-STD §8 |U-1402, U-1403, U-1405, I-1405 |AC-07 |

6 unit, 5 integration, 1 e2e, 0 replaced — twelve new test rows, plus the M03 engine suite re-run
(13 files, 81 tests green on 2026-12-12) and the `npm run verify:traceability` command leg.

---

Status: APPROVED (pending human decision on this proposal)
Owner: Research Student
Last Updated: 2026-12-12
