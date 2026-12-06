# M01 — Acceptance Criteria

Milestone: M01 — Identity, Roles and Classes
Purpose: the measurable criteria the human reviews to close M01 (G2) and the exit gate G2.
Criteria follow `MILESTONE-ROADMAP.md` §4 and `docs/11-quality/ACCEPTANCE-CRITERIA.md` §1
(verified by a named method; a failing criterion blocks closure).
Related: `IMPLEMENTATION-PLAN.md` §8, `CHAPTER-MAP.md`, `TASK-BREAKDOWN.md`,
`docs/04-api/AUTH-RBAC.md` §10, `docs/11-quality/TEST-PLAN.md` §2.

## 1. Criteria

| ID | Criterion | Method | Passes when |
| :--- | :--- | :--- | :--- |
| AC-01 | A-01..A-12 of `AUTH-RBAC.md` §10 relevant to M01 pass on integration tests | I-101..I-109 runs (fixed clock, disposable branch) | A-01, A-04, A-05, A-06, A-07, A-08, A-12 PASS; A-02, A-03, A-09, A-10, A-11 recorded `NOT RUN (owning milestone)` |
| AC-02 | FR-AUTH-001–007 verified | U-101..U-106 + I-101..I-106 + E-101, E-102, E-104 | every FR id maps to a green test row |
| AC-03 | FR-CLASS-001–007 verified | I-108, I-109 + E-103 | create/join/enroll/roster/rotate all green |
| AC-04 | FR-ADMIN-001–002 verified | I-107 + admin service tests | lifecycle rules green incl. last-admin rule |
| AC-05 | Seeds create a teacher, an admin, two students and one class | seed run + validation assertions | rows present per `SEED-DATA-STRATEGY.md` §3–§4; admin never from a literal secret |
| AC-06 | DoD specification instances exist | file audit of `docs/09-specifications/` | FEATURE-SPEC: sign-in (staff + student), class join, classes; API-SPEC: auth ops (OP-AUTH-01..06), class ops (OP-CLASS-01..08) |
| AC-07 | Contracts unchanged | `git diff` on `API-SPEC.md`, `AUTH-RBAC.md`, `API-ENDPOINT-MAP.md`, `ENVIRONMENT-VARIABLES.md` | byte-identical; implementation only fills them |
| AC-08 | Progress records | `PROGRESS.md`, `PROJECT-STATUS.md` read | M01 row `DONE`; G2 outcome recorded |
| AC-09 | M01 test report exists | `docs/13-reports/` file audit | suites, PASS/FAIL table, findings captured per `TEST-PLAN.md` §3 |

## 2. Definition of Done (from MILESTONE-ROADMAP.md §4 + user decision)

- All A-01..A-12 of `AUTH-RBAC.md` §10 relevant to M01 pass on integration tests; the five
  rows owned by M02–M08 (A-02, A-03, A-09, A-10, A-11) are recorded `NOT RUN (owning
  milestone)` in the closure report, never silently omitted.
- Seeds create a teacher, an admin, two students and one class.
- FR-AUTH-001–007, FR-CLASS-001–007, FR-ADMIN-001–002 all verified.
- G2 signed by the human owner (the roadmap §4 "G1" literal is a typo; `TASKS.md` §3 and
  `PROGRESS.md` record the exit gate as G2).

## 3. Blockers

A criterion that cannot be measured because a blocker is open is reported `BLOCKED` with the
blocker id, never as passed (`SUCCESS-METRICS.md` §3). M01 has no open blockers
(`BLK-001..003` do not apply); if one appears it is added to `RISKS-AND-BLOCKERS.md` §2
before closure.

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-06
