# M14 — Content and Seed Data Chapter Map

Milestone: M14 — Content and Seed Data (G11 at exit)
Stage: 9 — Implementation Planning (prompt `9_plan_implementation.md`)
Scope: the chapter boundaries of M14 — Module content authorship (`C14-01`), Catalog and reference
seeds (`C14-02`) and Curriculum validation pass (BLK-001 close) (`C14-03`) — what each includes,
what each excludes, when each is executable, and how the whole traces to `TASKS.md` §M14, the
requirements, the test catalogue and the acceptance criteria.
Related: `MILESTONE-ROADMAP.md` §17; `TASKS.md` §M14; `GOVERNANCE.md` §4, §8, §10;
`IMPLEMENTATION-PLAN.md` (this set, lead doc); `TASK-BREAKDOWN.md` §1, §2; `TEST-PLAN.md` §5;
`ACCEPTANCE-CRITERIA.md` §1; `CURRICULUM-MAPPING.md` §1, §2;
`SEED-DATA-STRATEGY.md` §3, §5, §7, §8; `SIMULATION-MODULES.md` §5, §6;
`KNOWLEDGE-BASE-STRATEGY.md` §1, §4; `DOCUMENTATION-STANDARDS.md` §8; `docs/10-tasks/BLOCKERS.md`.

## 1. Chapter Table

Chapter to task statement (byte-identical in the other two documents of this set):

> `C14-01` Module content authorship — 6 curriculum topics ← T14-001 | `C14-02` Catalog and reference seeds ← T14-002 | `C14-03` Curriculum validation pass (BLK-001 close) ← T14-003, T14-004

|Chapter |Name |Tasks |Depends on |Exit evidence |Files |
|:--- |:--- |:--- |:--- |:--- |:--- |
|`C14-01` |Module content authorship — 6 curriculum topics |T14-001 |M00 scaffold; M02 `T02-010` module service, schema and seed path; M03 engine catalog |the six content files parse with zero violations; `U-1401` and `U-1406` defined and green or blocked with owner; `I-1403` named |`content/modules/MOD-0N-*.md` (six), `scripts/content/parse-module.ts`, `docs/09-specifications/MODULE-SPEC-MOD-0N.md` (six), `modules/learning/schema.ts`, `tests/unit/content/`, `tests/integration/seeds/content-round-trip.test.ts` |
|`C14-02` |Catalog and reference seeds |T14-002 |M01 `T01-011` reference entry point; M03 `engineVersion`; M02's `cp_mappings` table |`U-1404`, `I-1401` and `I-1402` defined; the §8 reference counts asserted with `engine_version` imported rather than re-typed |`scripts/seed/reference.ts`, `tests/unit/seeds/reference-catalog.test.ts`, `tests/integration/seeds/reference-determinism.test.ts`, `tests/integration/seeds/seed-integrity.test.ts` |
|`C14-03` |Curriculum validation pass (BLK-001 close) |T14-003, T14-004 |the parser and content files of `C14-01`; the seeded rows of `C14-02`; the official Fase E document for the validated mode |`I-1404` and `E-1401` defined with the report-mode outcome recorded; `U-1402`, `U-1403`, `U-1405` and `I-1405` defined; `npm run verify:traceability` exits 0 |`scripts/content/validation-pass.ts`, `scripts/traceability.ts`, `tests/integration/seeds/cp-validation-pass.test.ts`, `tests/integration/scripts/traceability-repo.test.ts`, `tests/unit/scripts/traceability.test.ts`, `tests/unit/content/marker-honesty.test.ts`, `tests/unit/content/forbidden-tokens.test.ts`, `tests/e2e/content/module-content.spec.ts` |

## 2. Chapter Boundaries

|Chapter |Includes |Excludes |
|:--- |:--- |:--- |
|`C14-01` |the six module content files, the module Markdown contract and its parser, the completed six specification instances, and the three legs that prove them |the reference catalog and the validation pass (Catalog and reference seeds (`C14-02`), Curriculum validation pass (BLK-001 close) (`C14-03`)), and any assessment item: M14 writes no question, option or indicator row |
|`C14-02` |the eight simulation rows, the three prompt versions, the five badges and the six CP rows inside the single reference entry point, with their upsert keys and their determinism rules |content authorship (`C14-01`) and the retrieval chunk pipeline of M04: the seed publishes through the `learning` path and never writes a chunk itself |
|`C14-03` |the validation pass with its report mode and its guarded write path, the nine-gate traceability script, and the documentation the two produce |closing `BLK-001` and any write to a blocker row: the script reports the pending rows and the human owner closes the blocker |

A chapter never re-scopes another chapter's task: a change needed outside the boundary is a new
milestone decision recorded on `RISKS-AND-BLOCKERS.md` §3, not a silent widening of a task.

## 3. Executability Notes

- Module content authorship (`C14-01`) is executable as soon as the M00 scaffold provides
  `package.json` and a Vitest runner; its executable evidence additionally needs M02's module
  service and the four learning tables, because `I-1403` seeds into them.
- Catalog and reference seeds (`C14-02`) needs the reference entry point of M01 `T01-011` — which
  already owns the academic year, the subject and the admin account — and the `engineVersion`
  constant that M03 exported; the simulation and badge rows are unit-testable without a database.
- The traceability half of Curriculum validation pass (BLK-001 close) (`C14-03`) needs nothing
  beyond the repository: it lints the documents and the content files as they stand, so `I-1405`
  is the first leg of the milestone that a scaffold alone can run.
- The validated half of `C14-03` needs the official Fase E document, which `BLK-001` records as
  unsupplied; until it arrives the pass runs in report mode, exits non-zero and the milestone
  records `BLOCKED` rather than a pass.
- E2E row `E-1401` needs M02's reading view and a deployed, seeded environment, so it is recorded
  `BLOCKED` with M02 and the unnumbered `Environment readiness` row as owners.
- While `BLK-001` and `BLK-002` stay open, every chapter's evidence is recorded `BLOCKED` or
  `DEFERRED` with an owner, never `PASS` (`GOVERNANCE.md` §10).

## 4. Traceability

|Chapter |Roadmap |Task |Requirement |Tests |Criteria |
|:--- |:--- |:--- |:--- |:--- |:--- |
|`C14-01` |`MILESTONE-ROADMAP.md` §17 |T14-001 |FR-LEARN-001 |U-1401, U-1406, I-1403 |AC-01, AC-02, AC-05 |
|`C14-02` |`MILESTONE-ROADMAP.md` §17 |T14-002 |FR-SIM-001 |U-1404, I-1401, I-1402 |AC-03, AC-04 |
|`C14-03` |`MILESTONE-ROADMAP.md` §17 |T14-003, T14-004 |FR-ADMIN-003; DOC-STD §8 |I-1404, E-1401, U-1402, U-1403, U-1405, I-1405 |AC-06, AC-07 |

Every `U-`/`I-`/`E-` id above sits in exactly one catalogue row of `TEST-PLAN.md` §5 and in at
least one trace row of `IMPLEMENTATION-PLAN.md` §4, `TASK-BREAKDOWN.md` §3 and `TEST-PLAN.md` §5;
every criterion listed here sits in exactly one row of `ACCEPTANCE-CRITERIA.md` §1; `AC-08` and
the closure criterion `AC-09` belong to no chapter.

---

Status: APPROVED (pending human decision on this proposal)
Owner: Research Student
Last Updated: 2026-12-12
