# M14 — Content and Seed Data Risks and Blockers

Milestone: M14 — Content and Seed Data (G11 at exit)
Stage: 9 — Implementation Planning (prompt `9_plan_implementation.md`)
Scope: the seven milestone risks `R-1401`..`R-1407`, the open project blockers and the environment
row as M14 handles them, and the four decisions the human owner must settle before or during the
build.
Related: `IMPLEMENTATION-PLAN.md` (this set, lead doc); `TASK-BREAKDOWN.md` §2, §3;
`ACCEPTANCE-CRITERIA.md` §1, §3; `GOVERNANCE.md` §4, §8, §10; `docs/00-governance/BLOCKERS.md`;
`docs/10-tasks/BLOCKERS.md`; `MILESTONE-ROADMAP.md` §17; `CURRICULUM-MAPPING.md` §5;
`SEED-DATA-STRATEGY.md` §9; `KNOWLEDGE-BASE-STRATEGY.md` §1, §4;
`MODULE-SPEC-TEMPLATE.md`; `docs/11-quality/TEST-STRATEGY.md` §6, §7;
`DOCUMENTATION-STANDARDS.md` §5.

## 1. Milestone Risks

|ID |Risk |Likelihood / Impact |Effect on gate |Mitigation |
|:--- |:--- |:--- |:--- |:--- |
|`R-1401` |`BLK-001` stays open because the official Fase E document is not supplied, so the C14-03 validation pass cannot leave report mode |high / medium |AC-06 stays pending in a recorded form and `G11 (M14)` proceeds on the report-mode evidence only |the pass is written report-first and rewrites the markers only where official text replaces them; the milestone report names every pending row with `BLK-001` as its owner |
|`R-1402` |`BLK-002` stays open because school material for the retrieval corpus does not exist, so the corpus holds platform-authored modules only |high / low |no gate effect; `SM-03` records the corpus limitation on the measured corpus |the content files are authored so that school material joins through the ordinary publication path without editing them; the limitation is stated, never hidden |
|`R-1403` |the module Markdown contract disagrees with an already-built M02 loader, so the round trip needs either a loader change or a contract change |medium / medium |AC-01 and AC-05 with `I-1403` |one schema module, `scripts/content/parse-module.ts`, reads the content files and the `learning` service consumes the parsed structure so the loader gains no second reader |
|`R-1404` |the widened objective-code vocabulary `^(TP|LO)-\d{2}$` collides with a code already accepted elsewhere |medium / medium |AC-01, AC-05 |M02's `U-201` assertion is re-pointed at the widened pattern in the same step, and SQL imposes only `order_index > 0` on `module_objectives`, so no migration is needed |
|`R-1405` |the engine version is bumped after the catalog is seeded, leaving eight rows at the old version |medium / low |AC-03 |`engine_version` is imported from `engineVersion` and asserted equal for all eight rows; a version change updates the row and never the key |
|`R-1406` |determinism drift: a clock read inside a loop or an unordered selection makes two seed runs differ |low / medium |AC-04 |relative timestamps derive from the single `SEED_NOW` value and any selection uses a seeded generator, so the two-run checksum is stable |
|`R-1407` |the authored content reads as generic Kurikulum Merdeka text or stays placeholder-grade, so it does not teach the six school topics |medium / high |AC-01, AC-02, AC-06, AC-07 |the files are written topic by topic from the module rows of `CURRICULUM-MAPPING.md` §2 with objectives, simulations and worked examples, and the marker honesty, tag closure and link closure gates of the traceability script fail on generic or unmarked text |

Every risk id appears in at least one `Risks:` cell of `TASK-BREAKDOWN.md` §2: `R-1402`,
`R-1403`, `R-1404` and `R-1407` under `T14-001`, `R-1405` and `R-1406` under `T14-002`, `R-1401`
and `R-1407` under `T14-003`, and `R-1407` under `T14-004`.

## 2. Project Blockers

M14 does not close `BLK-001`, `BLK-002`, `BLK-003` or the environment row; the human owner closes
them with the supplied evidence (`GOVERNANCE.md` §4).

|Row |Status |M14 handling |Owner |
|:--- |:--- |:--- |:--- |
|`BLK-001` CP, TP and indicator validation |`OPEN` |the school-dependent claims are authored with the marker and `validation_status = 'provisional'`, the pass re-runs when the document arrives, and only the human owner flips the rows |human owner (school document) |
|`BLK-002` retrieval corpus |`OPEN` |the corpus holds platform-authored published modules only; `SM-03` is measured on that corpus and the limitation is recorded in the report |human owner (school material) |
|`BLK-003` AI provider keys |`OPEN` |the three `ai_prompts` rows are seeded as content, so no key is needed and no model call happens in M14; the stub adapter of M04 is not exercised here |human owner (provider access) |
|Environment readiness (unnumbered row, `docs/10-tasks/BLOCKERS.md`) |`OPEN` |the integration legs `I-1401`..`I-1405` and the e2e leg `E-1401` are recorded `BLOCKED` with this row as owner until a Neon project and a scratch branch exist |human owner (Neon project) |

## 3. Escalation

|Decision |Options |Recommendation |
|:--- |:--- |:--- |
|content ownership boundary: who owns `content/modules/` when M02 has already authored proof files there |write six new files; or complete M02's files in place |complete the M02 proof files in place, because a second copy of the same path would be a second convention for one artifact |
|objective-code vocabulary for operational objectives |reuse `TP-0N`; or introduce `LO-0N` beside it |two prefixes against the single widened pattern `^(TP|LO)-\d{2}$`, because the curriculum code must keep meaning the curriculum objective |
|closure report name |`docs/13-reports/M14-CONTENT-REPORT.md`; or a section of another report |`docs/13-reports/M14-CONTENT-REPORT.md`, because the milestone owes a standalone completion report at `G11 (M14)` |
|whether M14 may edit `docs/01-discovery/CURRICULUM-MAPPING.md` §5 while the document, whose `Status` line belongs to a human owner, stays `APPROVED` |edit §5 only; or leave the document untouched and report the status in the milestone report |edit §5, because the traceability summary there is false while the rows stay pending, and leave the `Status` line to its human owner |

A recommendation accepted by the human owner becomes the recorded decision of `IMPLEMENTATION-PLAN.md`
§1; a recommendation rejected there is reported with its alternative at `G10 (M14)` and not
silently implemented.

---

Status: APPROVED (pending human decision on this proposal)
Owner: Research Student
Last Updated: 2026-12-12
