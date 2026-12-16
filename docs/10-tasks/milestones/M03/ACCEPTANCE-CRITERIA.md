# M03 — Acceptance Criteria

Milestone: M03 — Simulation Engine
Purpose: the measurable criteria the human reviews to close M03 (G4) and the exit gate G4.
Criteria follow `MILESTONE-ROADMAP.md` §6 and `docs/11-quality/ACCEPTANCE-CRITERIA.md` §1
(verified by a named method; a failing criterion blocks closure).
Related: `IMPLEMENTATION-PLAN.md` §8, `CHAPTER-MAP.md`, `TASK-BREAKDOWN.md`, `TEST-PLAN.md`,
`docs/11-quality/SIMULATION-TEST.md` §2–§5, `docs/05-ux/ACCESSIBILITY.md` §6.

## 1. Criteria

Milestone-local ids: `AC-01..AC-11` are M03's own, exactly like M01/M02; they are not
`docs/11-quality/ACCEPTANCE-CRITERIA.md` §1 ids.

| ID | Criterion | Method | Passes when |
| :--- | :--- | :--- | :--- |
| AC-01 | FR-SIM-001..010 + FR-EXTRA-004 verified | FR → test map below; every id green | every FR id maps to a green test row and no id is missing |
| AC-02 | Hand-calculated fixtures of `SIMULATION-VALIDATION.md` §4–§5 pass exactly | U-301..U-312 existing (81 tests) + U-314 | every fixture assertion reproduces its documented value within tolerance; the corrected six-band parse yields 1 000 Ω / ±1 % / 50 ppm |
| AC-03 | Eight catalog rows + two extension modes render and compute | U-313, E-301..E-304 | every key resolves through the registry, renders its scene and computes; the Kirchhoff and capacitor modes are reachable |
| AC-04 | Frame trace ≤ 16 ms p95 recorded with its method and limit | E-305 | the trace passes with the method and limit written in the spec; the device-farm gate is M11 `T11-002` |
| AC-05 | `engineVersion` equals every catalog row's `engine_version` | U-313, I-303 | eight rows, one version, no mismatch |
| AC-06 | Catalog enablement and enrollment guard the page | I-306, I-307, E-306 | a disabled key and a non-enrolled student get `RD-SIM-01` 404; history stays readable |
| AC-07 | `OP-SIM-01` accepts a matching attempt, refuses mismatch/unknown/oversize | U-320, I-304, I-305 | one row written on a match; every malformed or mismatched payload refused `VALIDATION_FAILED` with no write |
| AC-08 | The snapshot is attachable to `OP-AI-04`'s `simulation` field, ≤ 8 KB | U-317 | the payload carries the catalog key and the engine version and serializes ≤ 8 KB for all eight keys; the control lands with M07's panel and is recorded `NOT RUN (M07)` |
| AC-09 | Accessibility obligations of `ACCESSIBILITY.md` §6 hold | U-318, E-302, E-303 | keyboard-only operation, focus inside the scene group, ≤ 4 announcements per second, hazard never signalled by overlay alone |
| AC-10 | Eight SIMULATION-SPEC instances exist; frozen contracts unchanged | file audit + `git diff` on `docs/03-data`, `docs/04-api`, `AGENTS.md`, prompts `0_*`–`17_*` | eight instances present; every frozen file byte-identical |
| AC-11 | Progress records and the M03 test report exist | `PROGRESS.md`, `PROJECT-STATUS.md` §5, `docs/13-reports/` | M03 progress rows updated per chapter and the test report captured at closure |

### 1.1 FR → test map (AC-01)

| FR | Tests |
| :--- | :--- |
| FR-SIM-001 | U-301, U-313, I-303 |
| FR-SIM-002 | U-303, U-314, E-301 |
| FR-SIM-003 | U-306, U-316 |
| FR-SIM-004 | U-304, U-305 |
| FR-SIM-005 | U-307 |
| FR-SIM-006 | U-318, E-301..E-304 |
| FR-SIM-007 | U-317 (`OP-AI-04` payload) |
| FR-SIM-008 | U-308, U-315, E-302 |
| FR-SIM-009 | U-309, E-302 |
| FR-SIM-010 | U-310 |
| FR-EXTRA-004 | E-303 |

## 2. Definition of Done (from MILESTONE-ROADMAP.md §6 + the two decisions of this plan set)

- Eight catalog rows + two extension modes render and compute (roadmap §6 DoD).
- All fixture tests green: the 56 hand-calculated assertions of `SIMULATION-VALIDATION.md` §4–§5
  (U-301..U-312) plus the correction fixtures U-314..U-316.
- The snapshot attaches to `OP-AI-04` (FR-SIM-007): the payload contract is verified by U-317.
- The frame trace is recorded with its method and limit; the device-farm regression gate stays
  M11 `T11-002`.
- The three engine corrections of T03-018 are in scope and land inside the accepted C03-01/C03-02
  files, with the 13 existing engine test files unchanged and green (decision 2026-12-16).
- The `Tanya AI tentang Simulasi Ini` control is M07's; M03 records it `NOT RUN (M07)`
  (decision 2026-12-16).
- Eight `SIMULATION-SPEC-*.md` instances exist and their `Status:` fields were not advanced by this
  work; the frozen contracts (`docs/03-data`, `docs/04-api`, `AGENTS.md`, prompts `0_*`–`17_*`) are
  unchanged.
- G4 is signed by the human owner for the whole milestone; M03's closure report is written at
  prompt 14.

## 3. Blockers

A criterion that cannot be measured because a blocker or a missing dependency is open is reported
`BLOCKED` with its blocker id, never as passed (`SUCCESS-METRICS.md` §3). `BLK-001` applies to M03:
the PUIL and IEC 60062 values encoded in `engine/tables.ts` are `REQUIRING SCHOOL VALIDATION`, the
fixtures test the encoded values, and the marker stays on every row and page that shows a standard.
`BLK-002` (school materials for RAG) and `BLK-003` (LLM provider decision) do not apply: M03 ships
no corpus and no provider code, and `simulation` may not import `ai-core` (`MODULE-MAP.md` §4
rule 6). A C03-05 that finds `learning_modules` missing is `BLOCKED (M02 C02-01)`, not a stub table
(R-301).

---

Status: DRAFT
Owner: Research Student
Last Updated: 2026-12-16
