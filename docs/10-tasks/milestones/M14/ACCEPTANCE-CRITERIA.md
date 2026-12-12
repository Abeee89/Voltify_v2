# M14 — Content and Seed Data Acceptance Criteria

Milestone: M14 — Content and Seed Data (G11 at exit)
Stage: 9 — Implementation Planning (prompt `9_plan_implementation.md`)
Scope: the nine acceptance criteria `AC-01`..`AC-09` of M14 — each with its evidence test ids and
its requirement — plus the definition of done and the blockers and partial legs of the milestone.
Related: `IMPLEMENTATION-PLAN.md` (this set, lead doc); `TASK-BREAKDOWN.md` §2, §3;
`TEST-PLAN.md` §4, §5; `GOVERNANCE.md` §4, §8, §10; `docs/11-quality/ACCEPTANCE-CRITERIA.md` §2,
§4; `docs/00-governance/BLOCKERS.md`; `docs/10-tasks/BLOCKERS.md`; `MILESTONE-ROADMAP.md` §17;
`CURRICULUM-MAPPING.md` §1, §2, §3, §5; `SEED-DATA-STRATEGY.md` §3, §5, §6, §7, §8, §9;
`DATABASE-CONSTRAINTS.md` §2, §4, §5; `MODULE-SPEC-TEMPLATE.md`; `TEST-STRATEGY.md` §6, §7;
`KNOWLEDGE-BASE-STRATEGY.md` §1, §4; `DOCUMENTATION-STANDARDS.md` §5, §8.

## 1. Criteria AC-01..AC-09

|ID |Criterion |Evidence |Requirement |
|:--- |:--- |:--- |:--- |
|`AC-01` |Six topics authored and parseable |the six `content/modules/MOD-0N-*.md` files exist, `parseModuleMarkdown` accepts all six with zero violations, `order_index` runs 1-6, student-facing text is Indonesian and every school-specific claim is marked |`U-1401`, `U-1406`, `I-1403` |
|`AC-02` |Six specification instances complete |the six `docs/09-specifications/MODULE-SPEC-MOD-0N.md` files carry the seven mandatory sections of `MODULE-SPEC-TEMPLATE.md`, filled with the module's CP and TP rows, objectives, materials, simulation link and assessment link, and no slot token |file audit plus `U-1403` |
|`AC-03` |Reference catalog seeded |one `npm run db:seed:reference` run yields the counts of `SEED-DATA-STRATEGY.md` §8, with `engine_version = '1.0.0'` equal to `engineVersion` for all eight rows |`U-1404`, `I-1402` |
|`AC-04` |Seed determinism |two consecutive reference runs produce an identical row-count and identifier-set checksum, with no clock read inside a loop |`I-1401` |
|`AC-05` |Content round-trip |six published modules with their objectives and non-empty sections, and every simulation linked to exactly one module |`I-1403` |
|`AC-06` |Validation pass executed and honest |each CP, TP and indicator row is either replaced by official text with the marker removed and `validation_status = 'validated'`, or left `provisional` with the marker intact and named pending in `BLOCKERS.md` |`I-1404`, `E-1401` |
|`AC-07` |Traceability green |`npm run verify:traceability` exits 0: the six gates of `DOCUMENTATION-STANDARDS.md` §8 plus marker honesty, tag closure and link closure |`U-1402`, `U-1403`, `U-1405`, `I-1405` |
|`AC-08` |Documentation current |`SEED-DATA-STRATEGY.md` §3 and §8 updated, `CURRICULUM-MAPPING.md` §5 honest, `IMPLEMENTATION-LOG.md` entries appended, `docs/13-reports/M14-CONTENT-REPORT.md` present |file audit |
|`AC-09` |Closure (owner: Research Student) |`G11 (M14)` passed with the report written, the `G15 (content)` row graded, roadmap §17 marked closed and the four `TASKS.md` rows set to their true state |`docs/13-reports/M14-CONTENT-REPORT.md` |

Every cited test id exists in `TEST-PLAN.md` §5, and every criterion id appears in exactly one row
of this table. Criteria `AC-01`..`AC-08` also appear in the trace table of
`IMPLEMENTATION-PLAN.md` §4, `TASK-BREAKDOWN.md` §3 and `TEST-PLAN.md` §5, or in the chapter
traceability of `CHAPTER-MAP.md` §4; no task trace row cites the closure criterion, which the
closure bullet of §2 below carries and which `CHAPTER-MAP.md` §4 names as belonging to no chapter.

## 2. Definition of Done

- `U-1401`..`U-1406`, `I-1401`..`I-1405` and `E-1401` green per status; every leg that cannot run
  recorded `BLOCKED` with its owner or `DEFERRED` with owner and date, never `PASS` (AC-01,
  AC-03, AC-05, AC-06, AC-07).
- The six content files of `content/modules/` and the six `docs/09-specifications/` instances
  exist, parse clean and carry no slot token (AC-01, AC-02).
- `npm run db:seed:reference` is proven on a scratch branch: the §8 counts hold, `engine_version`
  equals `engineVersion` for all eight rows, and two runs produce an identical checksum (AC-03,
  AC-04).
- `npm run verify:traceability` is green over the shipped repository and prints one summary line
  per gate (AC-07).
- The validation pass has been run in report mode and every pending row is named with `BLK-001`
  as its owner; no row was flipped without the official element and statement (AC-06).
- The documentation rows of `IMPLEMENTATION-PLAN.md` §9 have been executed and
  `docs/13-reports/M14-CONTENT-REPORT.md` exists (AC-08).
- `G11 (M14)` is passed with the closure report written, the `G15 (content)` row of
  `docs/11-quality/ACCEPTANCE-CRITERIA.md` §4 graded, roadmap §17 marked closed and the four
  `TASKS.md` rows set to their true state (AC-09; `GOVERNANCE.md` §8).
- Deferred items are recorded with owner and date and never block closure.

## 3. Blockers and Partial Legs

|Row |Status |Note |
|:--- |:--- |:--- |
|the twelve test ids `U-1401`..`U-1406`, `I-1401`..`I-1405`, `E-1401` |`NOT RUN` |no scaffold, no Neon project and no seeded environment exists at plan time; the catalogue of `TEST-PLAN.md` §5 is the run schedule |
|the unit rows `U-1401`..`U-1406` |`BLOCKED` |the M00 scaffold, which provides `package.json` and the Vitest runner |
|the integration rows `I-1401`..`I-1405` |`BLOCKED` |the unnumbered `Environment readiness` row of `docs/10-tasks/BLOCKERS.md`; no Neon project and no branch to run against |
|`E-1401` |`BLOCKED` |M02's student reading view and a deployed, seeded environment |
|the validated mode of `I-1404` |`BLOCKED` |`BLK-001`: the official Fase E document has not been supplied, so the pass runs in report mode and the milestone reports the pending rows |
|the tag rule of `U-1406` on real chunks |`BLOCKED` |chunks are created at publication by M02 `T02-009`, which has not been built |
|`BLK-001` |`OPEN` |every CP, TP and indicator claim stays `provisional` with the marker; the validation pass re-runs when the document arrives, and M14 never closes the blocker |
|`BLK-002` |`OPEN` |the corpus holds platform-authored published modules only; the content files are authored so school material joins through the ordinary publication path without editing them |
|`BLK-003` |`OPEN` |the three `ai_prompts` rows are seeded as content; no provider key is required and no model call happens in M14 |
|Environment readiness (unnumbered, `docs/10-tasks/BLOCKERS.md` row 4) |`OPEN` |the Neon project is not provisioned; M14 records the status and never closes the row, because closing it needs provisioning evidence |

No blocker id is invented above: the numbered ids come from `docs/00-governance/BLOCKERS.md`, and
the environment row is quoted by its own description because it carries no id
(`DOCUMENTATION-STANDARDS.md` §3).

---

Status: APPROVED (pending human decision on this proposal)
Owner: Research Student
Last Updated: 2026-12-12
