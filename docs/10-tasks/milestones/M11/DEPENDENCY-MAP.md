# M11 — Platform Hardening Dependency Map

Milestone: M11 — Platform Hardening (G11 at exit)
Stage: 9 — Implementation Planning (prompt `9_plan_implementation.md`)
Scope: what M11 receives, what it builds internally, what it hands out, and the verification
gate of the milestone — the shared persisted counter that M10's `RateLimitPort` seam awaited,
the platform substrate every chapter's gates run against.
Related: `MODULE-MAP.md` §1, §3, §4; `IMPLEMENTATION-PLAN.md` (this set, lead doc);
`GOVERNANCE.md` §4; `BLOCKERS.md`; `PROJECT-STRUCTURE.md` §1, §3; `PERFORMANCE-PLAN.md`;
`SECURITY-CHECKLIST.md`; `API-SPEC.md` §12; `AI-EVALUATION-PLAN.md` §2; `DATA-DICTIONARY.md` §8.

## 1. Inbound Dependencies

| Dependency | Source | Used for | Status at plan time |
| :--- | :--- | :--- | :--- |
| `RateLimitPort` seam (M10) | `modules/notifications/ports.ts` | the `markRead` 60/min and `markAllRead` 10/hour buckets (`I-1006`) | declared; the persisted counter behind it is **built here** (`R-1003`, decision 4–6) |
| `platform/errors/app-error.ts` | M00 (C00-01) | the ten stable codes and the `AppError` shape the mapping audit proves | skeleton planned; `http-map.ts` created here if absent |
| `platform/obs/logger.ts` | M00 (C00-01) | the request-id log-line contract proven by `I-1107` | skeleton planned |
| `platform/config/limits.ts` | M01 (C01-01) | the 13 rate-limit buckets and the three budget pins (2.5 s, 16 ms, 3 s) | planned; M11 adds the budget pins if absent |
| `ai_calls` table + writers | M04 (call log), M06/M07 (writers) | `NFR-OBS-001` completeness query and the P-03 latency field | not built at plan time; `I-1106` seeds its own rows |
| M03 engine + harness | DONE (T03-001..T03-017) | the frame-trace instrumentation format the P-02 gate parses; the boundary-scanner precedent T11-008 generalizes | built, green |
| The 47 entry points of `API-SPEC.md` §3–§11 | M01..M10 | the route-by-route review and the coverage test | not built at plan time; the review enumerates the live `app/` tree at build time |
| Build target + served responses | M00 scaffold, M04 config shape | the secret-scan targets | scaffold planned (M00) |
| Staging deploy | M13 | the P-01/P-03 measurement runs | **absent — the staging legs are `DEFERRED` owner M13** |

## 2. Intra-M11 Dependencies

| From | To | Edge |
| :--- | :--- | :--- |
| `rate_limit_counters` schema + migration (step 1) | `platform/rate-limit` service (step 2) | the service is the only reader/writer of the table |
| `platform/rate-limit` service | the M10 `RateLimitPort` realization (step 3) | injection at the composition root; no module signature changes |
| `platform/config/limits.ts` | the three gate scripts (step 9) | budgets are config values, never constants |
| M03 boundary scanner | `tests/unit/boundaries/all-modules.test.ts` (step 7) | the accepted precedent generalized; the engine-only scanner stays unchanged |
| `ai_calls` fixture | `scripts/call-log-audit.ts` (step 8) | the completeness query classifies the seeded rows |
| the ten codes of `API-ERROR-HANDLING.md` §2 | `platform/errors/http-map.ts` (step 6) | the mapper is the only envelope constructor |

The four chapters are otherwise independent (C11-02's three tasks may run in any order); only
the shared platform substrate precedes them.

## 3. Outbound Dependencies

| Dependency | Consumer | Note |
| :--- | :--- | :--- |
| the persisted rate-limit counter | M10 `I-1006` (unblocked), every module bucket of `API-SPEC.md` §12 | `SECURITY-CHECKLIST.md` SEC-RATE-01..05 close here |
| the budget gate scripts | the CI pipeline and the staging deploy gate (`PERFORMANCE-PLAN.md` §4) | wired here; executed on dev CI (P-02) and staging (P-01/P-03, M13) |
| the route review + coverage test | the `G11 (M11)` closure, M12 security testing | the `NFR-SEC-002`/`SM-12` evidence |
| the all-modules boundary test | every later milestone's code review; M12 audit | the `NFR-DATA-001` layering evidence |
| the call-log completeness query | `SM-15` measurement, `MONITORING.md` §1 | continuous gate; a returned row is a defect |
| the `AppError` mapping | every handler and server action | the `API-ERROR-HANDLING.md` §9 contract, proven |
| secret scan | CI before every merge and milestone closure | `SEC-SECR-04`, `NFR-SEC-001`/`SM-11` |
| the counter rows | `SEED-DATA-STRATEGY.md` §4 demo pass | M14 |

## 4. Verification Gate

Before `G11 (M11)` is raised, each row of this gate must be green (proven by the artifact in
`TEST-PLAN.md` §3 `docs/13-reports/M11-TEST-REPORT.md`):

1. `I-1101` green — schema audit and migration-twice idempotence, `git show HEAD` of the
   migrations byte-equal.
2. `U-1101`..`U-1107` green — window math, retry arithmetic, upsert, uniqueness, error map,
   boundaries, gate parsers.
3. `I-1102`, `I-1104`..`I-1108` green per status — secret scan, counter persistence, error
   correlation, call-log classification, request-id correlation, route coverage.
4. M10's `I-1006` moved `BLOCKED` → `PASS` — the persisted counter enforces the two
   notification buckets with `retry_after_seconds` (`SEC-RATE-01..05`).
5. `I-1103` and `I-1109` recorded `DEFERRED` with owner and date (M00/M03, M13) and never
   gate closure; the wiring they need is proven by `U-1107`.
6. `docs/13-reports/M11-ROUTE-REVIEW.md` covers every entry point of `API-SPEC.md` §3–§11
   with a `PASS` row; zero rows read a client-supplied role claim (`NFR-SEC-002`).
7. The `SECURITY-CHECKLIST.md` rows that need the assembled app are recorded `NOT RUN
   (owning milestone)`, never silently dropped (`TASK-BREAKDOWN.md` §4).
8. Every criterion id `AC-01`..`AC-09` of `ACCEPTANCE-CRITERIA.md` §1 is graded `PASS` or
   `PARTIAL` with a referenced test id, or `DEFERRED` with owner and date.
9. `PROGRESS.md` §2 gains the `G11 (M11)` row and the roadmap row is marked closed, at closure
   only — M11 never edits those files itself.
10. `BLK-001`/`BLK-002`/`BLK-003` carry no M11 impact (`RISKS-AND-BLOCKERS.md` §2).

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-10
