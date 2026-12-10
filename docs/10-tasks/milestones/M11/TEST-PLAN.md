# M11 — Platform Hardening Test Plan

Milestone: M11 — Platform Hardening (G11 at exit)
Stage: 9 — Implementation Planning (prompt `9_plan_implementation.md`)
Scope: the verification of all four M11 chapters — unit, integration and deferred
catalogues, the fixture contract, the result vocabulary, and the closed and non-run rows —
culminating in the `G11 (M11)` closure evidence.
Related: `TEST-STRATEGY.md` §1, §3, §4, §6, §7; `PROJECT-STRUCTURE.md` §5;
`IMPLEMENTATION-PLAN.md` (this set, lead doc); `PRD.md` §4; `PERFORMANCE-PLAN.md`;
`SECURITY-CHECKLIST.md`; `AI-EVALUATION-PLAN.md` §2; `API-ERROR-HANDLING.md` §2, §10;
`DATA-LIFECYCLE.md` §3; `AGENTS.md` §9.

## 1. Scope and Levels

| Level | Tool | Location | Status |
| :--- | :--- | :--- | :--- |
| Unit | `node --test tests/unit/rate-limit/ tests/unit/errors/ tests/unit/boundaries/ tests/unit/perf/` (Vitest once the project tooling exists) | `tests/unit/` | `NOT RUN` at plan time — no `package.json`, no Drizzle client; the catalogue is the run schedule |
| Integration | Vitest + disposable Neon branch, migration applied twice | `tests/integration/` | `NOT RUN` — no Neon connection string |
| Staging gates | WebPageTest + Playwright on the staging deploy | CI deploy gate | `DEFERRED`, owner M13 (P-01/P-03) and M00/M03 (P-02 trace) |
| E2E | Playwright on staging | `tests/e2e/` | none new; existing journeys remain M00-deferred |

Unit tests never touch the network, a provider or the filesystem except the scanner and gate
scripts reading their own fixture trees (`TEST-STRATEGY.md` §3). No test in version 1 calls a
paid provider (`PROJECT-STRUCTURE.md` §5).

## 2. Fixtures and Isolation

- `rate_limit_counters` fixture: one bucket exercised across two simulated instances
  (`SEC-RATE-02`), fixed clock so window and retry math are exact — no test sleeps.
- `ai_calls` fixture: complete rows, embedding rows with null `prompt_key`/`prompt_version`
  (the one permitted exception, `AI-EVALUATION-PLAN.md` §2), rows missing `latency_ms`,
  missing `provider`, missing tokens — one row per classification.
- Frame-trace fixture: a JSON trace with known per-frame latencies; the p75/p95 parser math
  is asserted against hand-computed values.
- WebPageTest fixture: JSON output with known LCP values across 20 loads; p75 asserted.
- Secret-scan fixture: a built-like fixture tree with one planted key per prefix class; the
  scan must find every planted key and nothing on a clean tree.
- Boundary fixture: planted violations in each forbidden direction of
  `PROJECT-STRUCTURE.md` §3 (component → service, module → `app/`, module → component,
  platform → module, module → foreign module internal path).
- Every integration run uses a disposable Neon branch where the migration is applied from
  scratch, then re-applied to prove idempotence (`DATABASE-DESIGN.md` §14,
  `TEST-STRATEGY.md` §4); a diff prompts a diff-only contingency migration (`I-1101`).

## 3. Result Vocabulary and Evidence

Outcomes use exactly `PASS`, `FAIL`, `PARTIAL`, `BLOCKED`, `NOT RUN`, `DEFERRED`
(`GOVERNANCE.md` §10). Evidence per `TEST-STRATEGY.md` §6: the command and its captured output
for every PASS; the failing assertion for every FAIL; the blocker id and the missing input for
every BLOCKED; owner, date and future milestone for every DEFERRED. The artifact is
`docs/13-reports/M11-TEST-REPORT.md`, referenced by `PROGRESS.md` §2 as the `G11 (M11)`
decision artifact. A failing `MUST` NFR (`NFR-PERF-*`, `NFR-SEC-*`, `NFR-OBS-*`,
`NFR-DATA-001`) blocks closure; a failing `SHOULD` is recorded with its owner and date
(`AGENTS.md` §9). A staging-measured leg that cannot run is `DEFERRED` with owner M13, never
`PASS` (`SUCCESS-METRICS.md` §3 rule 4).

## 4. Deferred and Non-Runs

| Row | Reason | Owner / Milestone |
| :--- | :--- | :--- |
| `I-1103` (P-02 Playwright trace) | the M03 UI chapters and the Playwright scaffold do not exist yet | `DEFERRED`, M00/M03 |
| `I-1109` (P-01 WebPageTest, P-03 TTFB staging run) | no staging deploy exists until M13 | `DEFERRED`, M13 |
| `I-1006` (M10 rate limits) | moved from `BLOCKED` to `PASS` by this milestone's counter | M11 (this milestone) |
| `I-1101`..`I-1108` | no `package.json`, no Drizzle client, no Neon connection string at plan time | `NOT RUN` |
| `SECURITY-CHECKLIST.md` rows needing the assembled app (SEC-AUTH-*, SEC-SESS-*, SEC-SC-03/06) | recorded `NOT RUN (owning milestone)` in the closure report, exactly like M01's A-02/A-03 precedent | closure |
| demo `rate_limit_counters` rows | seed data is a single M14 pass | M14 |

`I-1103` and `I-1109` never gate `G11 (M11)`; the gate scripts and their parser math are still
proven by `U-1107`, so the wiring is verifiable today.

## 5. Required Test Catalogue

Unit — `tests/unit/{rate-limit,errors,boundaries,perf}/`, run with `node --test` (Vitest once
the project tooling exists); no network, no database:

| ID | Asserts | Requirement |
| :--- | :--- | :--- |
| U-1101 | window-start floor math: `windowStart(now, w)` starts at the window boundary | `API-SPEC.md` §12, decision 5 |
| U-1102 | retry-after arithmetic: `retryAfterSeconds` equals window end − now, exact at the boundary | `SEC-RATE-03`, decision 5 |
| U-1103 | `consume` upsert increments the count; a second consume in the same window +1 | `SEC-RATE-02`, decision 4 |
| U-1104 | bucket/key uniqueness: two different keys never share a row; the same key reuses it | decision 4 |
| U-1105 | the ten codes of `API-ERROR-HANDLING.md` §2 map to the documented status and the Indonesian message verbatim; an unknown code maps to `INTERNAL` | `API-ERROR-HANDLING.md` §2, §9 |
| U-1106 | the all-modules boundary scanner flags a planted violation in each forbidden direction of `PROJECT-STRUCTURE.md` §3 | `PROJECT-STRUCTURE.md` §3, NFR-DATA-001 |
| U-1107 | the frame-budget parser computes p95 of a fixture trace and fails above 16 ms; the LCP gate computes p75 of 20 fixture loads; the TTFB gate computes p95 of fixture `ai_calls` latencies | `PERFORMANCE-PLAN.md` §1, NFR-PERF-001..003 |

Integration — Vitest + disposable Neon branch, fixed clock, seeded fixtures:

| ID | Asserts | Requirement |
| :--- | :--- | :--- |
| I-1101 | schema audit: six columns, unique `rate_limit_counters_bucket_key_window`, check `count >= 0`, migration applied twice to a disposable branch, `git show HEAD` of the migrations byte-equal | decision 4, DATA-DICTIONARY §8 |
| I-1102 | secret scan: zero findings on a clean built fixture tree; every planted key found on the dirty tree; served HTML/API responses scanned | NFR-SEC-001, SEC-SECR-02/04 |
| I-1103 | P-02 frame-trace run on an emulated mid-range Android profile — `DEFERRED`, owner M00/M03 | NFR-PERF-002 |
| I-1104 | counter persistence: a limit reached on one simulated instance is still in force for the second sharing the database; a refusal performs no side effect (`RATE_LIMITED` with positive `retry_after_seconds`, no state change) | SEC-RATE-02, SEC-RATE-03 |
| I-1105 | forced unmapped throw → `INTERNAL` body carries only code + generic message + `request_id`; the log line with that identifier exists | SEC-AUDIT-05, API-ERROR-HANDLING §6 |
| I-1106 | the call-log completeness query classifies complete, embedding-null, missing-latency, missing-provider and missing-token rows; complete rows never flagged | NFR-OBS-001, SM-15, AI-EVALUATION-PLAN §2 |
| I-1107 | request-id correlation: response body, captured log line and audit row carry the same `request_id` on a forced failure | SEC-AUDIT-05, MONITORING §4 |
| I-1108 | route coverage: the enumeration of the route tree and action modules fails when an entry point lacks a `requireRole` call | SEC-AZ-01, SEC-VAL-01 |
| I-1109 | P-01 WebPageTest run and P-03 TTFB staging run — `DEFERRED`, owner M13 | NFR-PERF-001, NFR-PERF-003 |

Re-run (M10 handoff): `I-1006` — `markRead` 60/min and `markAllRead` 10/hour enforced with
`retry_after_seconds` — moves `BLOCKED` → `PASS` against the real counter (`SEC-RATE-01`).

E2E: none new. The journeys that exercise the hardened surfaces remain M00-deferred; M11's
gates are script and integration-level by design (`PERFORMANCE-PLAN.md` §4).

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

Counts: 7 unit, 9 integration (2 `DEFERRED`), 0 new e2e, plus the M10 re-run `I-1006`. Every
`U-`/`I-`/`AC-` id appears in exactly one row.

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-10
