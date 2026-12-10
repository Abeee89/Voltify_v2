# M11 — Platform Hardening Task Breakdown

Milestone: M11 — Platform Hardening (G11 at exit)
Stage: 9 — Implementation Planning (prompt `9_plan_implementation.md`)
Scope: the register, detail, trace and status of the eight M11 tasks `T11-001`..`T11-008` —
the break points, the tests that turn each green, and the delivered files per task.
Related: `TASKS.md` §M11 (titles verbatim); `MILESTONE-ROADMAP.md` §14;
`IMPLEMENTATION-PLAN.md` (this set, lead doc); `PRD.md` §4; `PERFORMANCE-PLAN.md`;
`SECURITY-CHECKLIST.md`; `API-SPEC.md` §12; `API-ERROR-HANDLING.md`; `PROJECT-STRUCTURE.md` §3.

## 1. Task Register

Chapter ↔ task statement (byte-identical in `IMPLEMENTATION-PLAN.md` §3 and
`CHAPTER-MAP.md` §1):

> `C11-01` Performance tuning and budgets ← T11-001, T11-002, T11-003 | `C11-02` Security verification ← T11-004, T11-005, T11-007 | `C11-03` Observability and logging ← T11-006 | `C11-04` Data-integrity guards ← T11-008

| Task | Chapter | Title (from `TASKS.md` §M11) | Requirement | Dependencies | Deliverables |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `T11-001` | `C11-01` | LCP budget on school connection (Lighthouse p75) | NFR-PERF-001 | M00 scaffold; M02 student module page; M13 staging deploy for the run | `scripts/lcp-gate.ts`; `U-1107`; `I-1109` (staging leg, `DEFERRED` M13) |
| `T11-002` | `C11-01` | Frame-trace budget regression gate | NFR-PERF-002 | M00 scaffold + M03 UI chapters (C03-03..C03-05) for the trace | `scripts/frame-budget.ts`; `U-1107`; `I-1103` (`DEFERRED` M00/M03) |
| `T11-003` | `C11-01` | TTFB budget for tutor stream | NFR-PERF-003 | M04 `ai_calls` table; M07 stream; M13 staging for the p95 run | `scripts/ttfb-gate.ts`; `I-1106` field set; `I-1109` (staging leg, `DEFERRED` M13) |
| `T11-004` | `C11-02` | Secret scan in CI + network-response inspection | NFR-SEC-001 | M00 scaffold (build target); M04 provider config shape | `scripts/secret-scan.ts`; CI job; `I-1102` |
| `T11-005` | `C11-02` | Route-by-route server-side check review | NFR-SEC-002 | M01 entry points; every `OP-`/`RD-` row of `API-SPEC.md` §3–§11 | `docs/13-reports/M11-ROUTE-REVIEW.md`; `I-1108` |
| `T11-006` | `C11-03` | Call-log completeness query | NFR-OBS-001 | M04 `ai_calls`; M06/M07 writers | `scripts/call-log-audit.ts`; `I-1106`, `I-1107` |
| `T11-007` | `C11-02` | Central `AppError` → HTTP mapping audit | NFR-SEC-002 | M00 `platform/errors/app-error.ts` | `platform/errors/http-map.ts`; `U-1105`, `I-1105` |
| `T11-008` | `C11-04` | Import-boundary lint rule for all modules | NFR-DATA-001 | M03 boundary scanner precedent (T03-017) | `tests/unit/boundaries/all-modules.test.ts`; `U-1106` |

All eight tasks are independently buildable in the plan-set order; only the shared
`rate_limit_counters` schema + `platform/rate-limit` service (steps 1–2, platform substrate)
must precede the tasks that consume it (T11-003's staging leg, the M10 `I-1006` re-run).

## 2. Task Detail

### T11-001 — LCP budget on school connection (Lighthouse p75) → C11-01

**Sub-steps**

1. `scripts/lcp-gate.ts`: reads the budget (2.5 s) from `platform/config/limits.ts`, parses
   WebPageTest JSON output (the 10 Mbps / 150 ms RTT profile of `PERFORMANCE-PLAN.md` §2),
   computes p75 over 20 loads of the student dashboard and one module view, fails on breach.
2. CI wiring: the gate runs on the staging deploy gate (`PERFORMANCE-PLAN.md` §4) — wired in
   this milestone, executed from M13.
3. `tests/unit/perf/` `U-1107`: fixture WebPageTest JSON with known LCP values; p75 math exact.

**Tests that turn green:** `U-1107` (parser/p75); `I-1109` staging run — `DEFERRED` owner M13.

**Files touched:** `scripts/lcp-gate.ts`, `tests/unit/perf/`, `tests/integration/perf/`, CI job.

**Documentation touched:** `PERFORMANCE-PLAN.md` §4 (wired gate status).

**Risks:** `R-1104` (no staging until M13 → the leg is deferred, never faked as PASS).

### T11-002 — Frame-trace budget regression gate → C11-01

**Sub-steps**

1. `scripts/frame-budget.ts`: parses the M03 harness frame-trace JSON
   (`SIMULATION-UI-STANDARD.md` §3 `requestAnimationFrame`-to-frame instrumentation), computes
   p95 over a parameter drag, fails above 16 ms.
2. CI wiring: runs on merge to `dev` once the M03 UI chapters land (C03-03..C03-05, M00
   scaffold); before that, recorded `DEFERRED` owner M00/M03.
3. `U-1107`: fixture trace with a known p95; the threshold boundary asserted.

**Tests that turn green:** `U-1107`; `I-1103` Playwright trace — `DEFERRED` owner M00/M03.

**Files touched:** `scripts/frame-budget.ts`, `tests/unit/perf/`, `tests/integration/perf/`.

**Documentation touched:** `PERFORMANCE-PLAN.md` §4.

**Risks:** `R-1103` (the trace needs the M03 UI; the gate script and parser are proven now).

### T11-003 — TTFB budget for tutor stream → C11-01

**Sub-steps**

1. `scripts/ttfb-gate.ts`: queries `ai_calls` for `feature = 'tutor'` success rows
   (`AI-EVALUATION-PLAN.md` §2: `latency_ms` of the first frame after connect), computes p95,
   fails above 3 s.
2. CI wiring: run on the seeded `ai_calls` fixture (`PERFORMANCE-PLAN.md` §4); staging p95
   run from M13.
3. `U-1107`: fixture rows with known latencies; p95 math exact.

**Tests that turn green:** `U-1107`; `I-1109` staging run — `DEFERRED` owner M13; the field
set itself is proven by `I-1106`.

**Files touched:** `scripts/ttfb-gate.ts`, `tests/unit/perf/`, `tests/integration/perf/`.

**Documentation touched:** `PERFORMANCE-PLAN.md` §4.

**Risks:** `R-1104` (staging deferral), `R-1102` (provider latency — fallback path is the
acceptance floor, `PERFORMANCE-PLAN.md` §5).

### T11-004 — Secret scan in CI + network-response inspection → C11-02

**Sub-steps**

1. `scripts/secret-scan.ts` (node, no new dependency): reads secret prefixes
   (`SK-`, `AKIA`, `ghp_`, `AIza`, `DATABASE_URL=`, `AUTH_SECRET=`, `NEXT_PUBLIC_`) from env
   (injected at CI run, never committed), scans three targets: (a) `npm run build` output
   directory; (b) served HTML and API responses of a local `next start` against the fixture
   keys; (c) the repo tree excluding `.git`.
2. CI job: runs on every merge to `dev` and before milestone closure; zero findings required.
3. `I-1102`: scan of a built fixture tree returns zero; a planted key returns non-zero.

**Tests that turn green:** `I-1102` (`SEC-SECR-02`, `SEC-SECR-04`, `NFR-SEC-001`, `SM-11`).

**Files touched:** `scripts/secret-scan.ts`, CI job, `tests/integration/security/`.

**Documentation touched:** `SECURITY-CHECKLIST.md` §7 (evidence recorded).

**Risks:** `R-1101` (a false negative hides a key → the scan greps prefixes, not regexes over
a corpus; known key values injected at scan time).

### T11-005 — Route-by-route server-side check review → C11-02

**Sub-steps**

1. `docs/13-reports/M11-ROUTE-REVIEW.md`: one row per `API-SPEC.md` §3–§11 entry point (the
   47 `OP-`/`RD-` rows), each with the file:line of its `requireRole` call, the ownership
   predicate applied, and `PASS`/`FAIL`. A row fails when the guard is missing or a role is
   read from a request body, cookie, header or client store (`SEC-AZ-05`).
2. `tests/integration/security/route-coverage.test.ts` (`I-1108`): enumerates the route tree
   and the action modules; fails when an entry point lacks a guard call (`SEC-AZ-01`,
   `SEC-VAL-01`).
3. Cross-role proof: the existing A-01/A-04/A-09/A-11 rows are re-run and cited per entry
   point in the review.

**Tests that turn green:** `I-1108`; the review rows themselves (`NFR-SEC-002`, `SM-12`).

**Files touched:** `docs/13-reports/M11-ROUTE-REVIEW.md`,
`tests/integration/security/route-coverage.test.ts`.

**Documentation touched:** `SECURITY-CHECKLIST.md` §2, §4.

**Risks:** `R-1105` (entry points added after M01 by M02–M10 must be in the review — the
review enumerates the live `app/` tree, not the doc).

### T11-006 — Call-log completeness query → C11-03

**Sub-steps**

1. `scripts/call-log-audit.ts`: the six-field completeness query of decision 12
   (`provider`, `model`, `prompt_key`, `prompt_version`, `input_tokens`, `output_tokens`,
   `latency_ms`; the embedding exception permitted by `AI-EVALUATION-PLAN.md` §2).
2. `I-1106`: seed `ai_calls` rows — complete, embedding-null, missing latency, missing
   provider — assert the query classifies each (`SM-15`, `NFR-OBS-001`).
3. `I-1107`: request-id correlation — a forced `INTERNAL` response body carries a
   `request_id` that appears in the captured log line and the audit row (`SEC-AUDIT-05`).

**Tests that turn green:** `I-1106`, `I-1107`.

**Files touched:** `scripts/call-log-audit.ts`, `tests/integration/observability/`.

**Documentation touched:** `AI-EVALUATION-PLAN.md` §8 (field-completeness obligation met);
`MONITORING.md` §1.

**Risks:** `R-1106` (a writer that skips a field silently → the query is the gate; any row
returned is a defect).

### T11-007 — Central `AppError` → HTTP mapping audit → C11-02

**Sub-steps**

1. `platform/errors/http-map.ts` (create if M00's skeleton did not include it): maps the ten
   codes of `API-ERROR-HANDLING.md` §2 to status + envelope; unknown throws → `INTERNAL`.
2. `U-1105`: each of the ten codes maps to the documented status and the Indonesian message
   verbatim; an unknown code maps to `INTERNAL` with no detail.
3. `I-1105`: force an unmapped throw through a handler; assert the `INTERNAL` body carries
   only code + generic message + `request_id`, and the log line with that identifier exists.

**Tests that turn green:** `U-1105`, `I-1105` (`SEC-AUDIT-05`, `NFR-SEC-002`).

**Files touched:** `platform/errors/http-map.ts`, `tests/unit/errors/`,
`tests/integration/security/`.

**Documentation touched:** `API-ERROR-HANDLING.md` §9 (mapper is the only envelope
constructor — proven).

**Risks:** `R-1107` (a handler bypassing the mapper — the audit greps handlers for direct
`Response` construction of error shapes).

### T11-008 — Import-boundary lint rule for all modules → C11-04

**Sub-steps**

1. `tests/unit/boundaries/all-modules.test.ts`: generalize the M03 scanner
   (`tests/unit/engine/boundary.test.ts`) to `modules/**`, `app/**`, `components/**`,
   `platform/**` per `PROJECT-STRUCTURE.md` §3 — every forbidden direction asserted.
2. `U-1106`: plant a violation in each direction (component → service, module → `app/`,
   module → component, platform → module) and assert the scanner flags it.

**Tests that turn green:** `U-1106` (`NFR-DATA-001` layering premise: a component cannot
import a scoring service, so it cannot derive a score client-side).

**Files touched:** `tests/unit/boundaries/all-modules.test.ts`.

**Documentation touched:** `PROJECT-STRUCTURE.md` §3 (enforcement note).

**Risks:** `R-1108` (false positives on legitimate `index.ts` re-exports — the scanner
resolves relative specifiers to real files, mirroring the accepted T03-017 scanner).

## 3. Task Summary

| Task | Chapter | Requirement | Tests | Criterion |
| :--- | :--- | :--- | :--- | :--- |
| T11-001 | C11-01 | NFR-PERF-001 | U-1107, I-1109 | AC-01, AC-02 |
| T11-002 | C11-01 | NFR-PERF-002 | U-1107, I-1103 | AC-01, AC-02 |
| T11-003 | C11-01 | NFR-PERF-003 | U-1107, I-1106, I-1109 | AC-01, AC-02 |
| T11-004 | C11-02 | NFR-SEC-001 | I-1102 | AC-03 |
| T11-005 | C11-02 | NFR-SEC-002 | I-1108 | AC-04, AC-05 |
| T11-006 | C11-03 | NFR-OBS-001 | I-1106, I-1107 | AC-06, AC-07 |
| T11-007 | C11-02 | NFR-SEC-002 | U-1105, I-1105 | AC-05 |
| T11-008 | C11-04 | NFR-DATA-001 | U-1106 | AC-08 |

Counts: 7 unit tests (`U-1101`..`U-1107`), 9 integration tests (`I-1101`..`I-1109`, of which
`I-1103` is `DEFERRED` owner M00/M03 and `I-1109` is `DEFERRED` owner M13), 0 new e2e
(`E-` journeys remain M00-deferred), plus the M10 re-run `I-1006` (`BLOCKED` → `PASS`).
Every `U-`/`I-`/`AC-` id appears in exactly one row; the two deferred `I-` ids never gate
`G11 (M11)`.

## 4. Task Status

| Task | Status |
| :--- | :--- |
| `T11-001` LCP budget on school connection (Lighthouse p75) | OPEN |
| `T11-002` Frame-trace budget regression gate | OPEN |
| `T11-003` TTFB budget for tutor stream | OPEN |
| `T11-004` Secret scan in CI + network-response inspection | OPEN |
| `T11-005` Route-by-route server-side check review | OPEN |
| `T11-006` Call-log completeness query | OPEN |
| `T11-007` Central `AppError` → HTTP mapping audit | OPEN |
| `T11-008` Import-boundary lint rule for all modules | OPEN |

All eight tasks open: this plan-set is the G10 entry decision for M11; nothing of the
milestone is implemented yet. Statuses are updated sequentially in `PROGRESS.md` §1 as the
build proceeds — M11 itself never edits that file.

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-10
