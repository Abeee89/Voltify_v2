# M11 — Platform Hardening Chapter Map

Milestone: M11 — Platform Hardening (G11 at exit)
Stage: 9 — Implementation Planning (prompt `9_plan_implementation.md`)
Scope: the chapter boundaries of M11 — `C11-01` Performance tuning and budgets, `C11-02`
Security verification, `C11-03` Observability and logging, `C11-04` Data-integrity guards —
what each includes, what it excludes, when it is executable, and how the whole traces to
`TASKS.md` §M11, the NFRs, the test catalogue and the acceptance criteria.
Related: `MILESTONE-ROADMAP.md` §14; `TASKS.md` §M11; `PRD.md` §4; `PERFORMANCE-PLAN.md`;
`SECURITY-CHECKLIST.md`; `IMPLEMENTATION-PLAN.md` (this set, lead doc).

## 1. Chapter Table

Chapter ↔ task statement (byte-identical in `IMPLEMENTATION-PLAN.md` §3 and
`TASK-BREAKDOWN.md` §1):

> `C11-01` Performance tuning and budgets ← T11-001, T11-002, T11-003 | `C11-02` Security verification ← T11-004, T11-005, T11-007 | `C11-03` Observability and logging ← T11-006 | `C11-04` Data-integrity guards ← T11-008

| Chapter | Name | Entry | Exit | Files touched |
| :--- | :--- | :--- | :--- | :--- |
| `C11-01` | Performance tuning and budgets | `TASKS.md` §M11, T11-001 | budget pins + CI gate scripts proven (`U-1107`); staging legs recorded `DEFERRED` owner M13; P-02 CI leg green or deferred with owner | `scripts/{frame-budget,lcp-gate,ttfb-gate}.ts`, `tests/unit/perf/`, `tests/integration/perf/`, CI wiring |
| `C11-02` | Security verification | `TASKS.md` §M11, T11-004 | secret scan zero findings; route review all `PASS`; `AppError` map audit green | `scripts/secret-scan.ts`, `docs/13-reports/M11-ROUTE-REVIEW.md`, `platform/errors/http-map.ts`, `tests/unit/errors/`, `tests/integration/security/` |
| `C11-03` | Observability and logging | `TASKS.md` §M11, T11-006 | call-log completeness zero rows; request-id correlation proven | `scripts/call-log-audit.ts`, `tests/integration/observability/` |
| `C11-04` | Data-integrity guards | `TASKS.md` §M11, T11-008 | all-modules boundary test green | `tests/unit/boundaries/all-modules.test.ts` |

The four chapters share the `rate_limit_counters` schema and `platform/rate-limit` service —
built once in step 1–2 of `IMPLEMENTATION-PLAN.md` §5 — but that schema belongs to no single
chapter: it is the platform substrate every chapter's gates run against. The chapter split is
by NFR family and enforced by the test trace in `TASK-BREAKDOWN.md` §3.

## 2. Chapter Boundaries

| Chapter | Includes | Excludes |
| :--- | :--- | :--- |
| `C11-01` | the three budget pins (2.5 s LCP, 16 ms frame, 3 s TTFB) read from `platform/config/limits.ts`; the CI gate scripts `frame-budget.ts`, `lcp-gate.ts`, `ttfb-gate.ts`; `U-1107` parser tests; wiring the CI job | the staging measurement runs themselves (P-01/P-03 `DEFERRED` owner M13; P-02 trace `DEFERRED` owner M00/M03); any threshold edit (`SUCCESS-METRICS.md` §3) |
| `C11-02` | the secret scan script + CI job; the route-by-route review and its coverage test; the `AppError` → HTTP mapping audit | the `SECURITY-CHECKLIST.md` rows that need the assembled app (SEC-AUTH-*, SEC-SESS-*, SEC-SC-03/06) — recorded `NOT RUN (owning milestone)` |
| `C11-03` | the call-log completeness query and script; the request-id correlation proof | the observability dashboards and alerts (`MONITORING.md` §2–§3, M13 deployment); new log fields beyond the six of `NFR-OBS-001` |
| `C11-04` | the all-modules import-boundary scanner per `PROJECT-STRUCTURE.md` §3 | an ESLint plugin (M00 C00-01 wiring); the M03 engine-only scanner (already exists, kept unchanged) |

## 3. Executability Notes

- The four chapters run against the plan-set order of `IMPLEMENTATION-PLAN.md` §5: schema →
  counter service → injection → secret scan → route review → error map → boundaries →
  observability → perf gates. `C11-02`'s three tasks are independent of each other
  (secret scan, route review, error map) and may run in any order; `C11-03` needs the `ai_calls`
  table (M04) and its seeded fixture.
- Unit tests runnable with `node --test` (the project has no `package.json` yet, so no Vitest;
  the catalogues in `TEST-PLAN.md` §5 record statuses honestly: units `NOT RUN`, integration
  `NOT RUN`, `I-1006` (M10) `BLOCKED` until this milestone's counter lands, `I-1103` and
  `I-1109` `DEFERRED`).
- The deferred surfaces — staging runs (M13), the M03 UI chapters (M00/M03), the assembled-app
  security rows — never gate `G11 (M11)`; each NFR gates through its script/integration leg.
- M11 changes no module signature. The M10 `RateLimitPort` seam is realized by injection at
  the composition root; `modules/notifications/ports.ts` stays byte-unchanged.

## 4. Traceability

| Chapter | Roadmap | Task | Requirement | Tests | Criteria |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `C11-01` | `MILESTONE-ROADMAP.md` §14, `C11-01` | T11-001, T11-002, T11-003 | NFR-PERF-001..003 | U-1107, I-1103, I-1109 | AC-01, AC-02 |
| `C11-02` | §14, `C11-02` | T11-004, T11-005, T11-007 | NFR-SEC-001, NFR-SEC-002 | I-1102, I-1108, U-1105, I-1105 | AC-03, AC-04, AC-05 |
| `C11-03` | §14, `C11-03` | T11-006 | NFR-OBS-001 | I-1106, I-1107 | AC-06, AC-07 |
| `C11-04` | §14, `C11-04` | T11-008 | NFR-DATA-001 | U-1106 | AC-08 |

Every `U-` id and every `I-` id appears in exactly one row; every criterion id appears in
exactly one row. `I-1103` (P-02) is `DEFERRED` with owner M00/M03 and `I-1109` (P-01/P-03) is
`DEFERRED` with owner M13 (`ACCEPTANCE-CRITERIA.md` §3); neither gates `G11 (M11)`. The M10
`I-1006` row is re-run here and moves `BLOCKED` → `PASS`; it is the acceptance evidence of the
rate-limit handoff and is recorded on `AC-09`.

Gate note: `G11 (M11)` is this milestone's gate (`GOVERNANCE.md` §4). The
`MILESTONE-ROADMAP.md` §14 literal "Gate at exit: G5" is stale (decision 1 of the plan-set).

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-10
