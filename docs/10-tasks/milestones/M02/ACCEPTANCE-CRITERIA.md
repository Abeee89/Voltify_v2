# M02 — Acceptance Criteria

Milestone: M02 — Learning and Curriculum
Purpose: the measurable criteria the human reviews to close M02 (G3) and the exit gate G3.
Criteria follow `MILESTONE-ROADMAP.md` §5 and `docs/11-quality/ACCEPTANCE-CRITERIA.md` §1
(verified by a named method; a failing criterion blocks closure).
Related: `IMPLEMENTATION-PLAN.md` §8, `CHAPTER-MAP.md`, `TASK-BREAKDOWN.md`,
`docs/04-api/API-SPEC.md` §5, `docs/11-quality/TEST-PLAN.md` §2.

## 1. Criteria

| ID | Criterion | Method | Passes when |
| :--- | :--- | :--- | :--- |
| AC-01 | FR-LEARN-001–007 verified | U-201..U-205 + I-201..I-206 + E-201..E-203 | every FR id maps to a green test row |
| AC-02 | FR-ADMIN-003 (CP mapping) verified | I-206 + admin service tests | duplicate `(subject_id, cp_code)` `CONFLICT`; `validated` without `element` `VALIDATION_FAILED`; audit row written; marker rendered on `/admin/kurikulum` |
| AC-03 | module listing excludes unpublished modules | I-201, I-203 | draft/archived → `NOT_FOUND` to students; publish → visible before the next page load |
| AC-04 | completion marks once per student | U-205 + E-202 | second completion keeps `completed_at`, writes no second event; bar shows one completion |
| AC-05 | all six topics reachable with seed modules | seed run + validation assertions | six `learning_modules` (MOD-01..06, `order_index` 1–6 in DDTK), objectives TP-01..06, provisional CP rows with the marker |
| AC-06 | FR-LEARN-004 embed contract declared | file audit of `docs/07-simulation/` + E-203 | inline harness present; snapshot ≤ 8 KB and state-survives-transition declared; M03 harness lands in M03 |
| AC-07 | DoD specification instances exist | file audit of `docs/09-specifications/` | MODULE-SPEC instances for the six topics (one per `CURRICULUM-MAPPING.md` §2) |
| AC-08 | Contracts unchanged | `git diff` on `API-SPEC.md`, `API-ENDPOINT-MAP.md`, `DATABASE-DESIGN.md`, `DATA-DICTIONARY.md`, `SEED-DATA-STRATEGY.md`, `MODULE-MAP.md` | byte-identical; implementation only fills them |
| AC-09 | Progress records | `PROGRESS.md`, `PROJECT-STATUS.md` read | M02 row `DONE`; G3 outcome recorded |
| AC-10 | M02 test report exists | `docs/13-reports/` file audit | suites, PASS/FAIL table, findings captured per `TEST-PLAN.md` §3 |

## 2. Definition of Done (from MILESTONE-ROADMAP.md §5 + user decision)

- All FR-LEARN-001..007 + FR-ADMIN-003 verified (test suites + module specs).
- Module listing excludes unpublished modules; completion marks once per student.
- All six topics reachable with seed modules (provisional CP/TP rows carry the marker).
- The FR-LEARN-004 embed contract (snapshot ≤ 8 KB, state survives transition) is declared
  and verified by the M03 harness — M03 is a separate milestone; M02 provides the embed
  surface and documents the contract.
- DoD documentation instances exist in `docs/09-specifications/`: MODULE-SPEC instances for
  the six topics.
- G3 signed by the human owner (the roadmap §5 "G2" literal is a typo; `TASKS.md` §3 and
  `PROGRESS.md` record the exit gate as G3).

## 3. Blockers

A criterion that cannot be measured because a blocker is open is reported `BLOCKED` with the
blocker id, never as passed (`SUCCESS-METRICS.md` §3). `BLK-001` applies to M02: CP rows stay
`provisional` and the validation marker renders while it is open — publication requires a CP
reference row, but pedagogical alignment is terminal only after school validation. `BLK-002`
and `BLK-003` do not block M02 (no retrieval queries, no provider code); the embedding column
of `material_chunks` is left null for M04.

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-07
