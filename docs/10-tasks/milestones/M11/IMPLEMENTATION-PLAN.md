# M11 — Platform Hardening Implementation Plan

Milestone: M11 — Platform Hardening (G11 at exit)
Stage: 9 — Implementation Planning (prompt `9_plan_implementation.md`)
Scope: the four M11 chapters and their eight tasks (T11-001..T11-008) — performance budgets,
security verification, observability and data-integrity guards — proving the five NFR families
`NFR-PERF-001..003`, `NFR-SEC-001..002`, `NFR-OBS-001`, `NFR-DATA-001` of `PRD.md` §4.
Related: `TASKS.md` §M11; `MILESTONE-ROADMAP.md` §14; `PROGRESS.md` §1, §2;
`PROJECT-STRUCTURE.md` §1, §3, §4, §5; `SDD.md` §10, §11, §12; `MODULE-MAP.md` §4;
`PERFORMANCE-PLAN.md`; `SECURITY-CHECKLIST.md`; `API-SPEC.md` §12; `API-ERROR-HANDLING.md`;
`AUTH-RBAC.md` §10; `AI-EVALUATION-PLAN.md` §2; `DATA-DICTIONARY.md`; `DATABASE-CONSTRAINTS.md`;
`INDEXING-STRATEGY.md`; `DATA-LIFECYCLE.md`; `MONITORING.md`; `GOVERNANCE.md` §4, §10;
`BLOCKERS.md`; the M00/M01 plan sets; the M03 engine record; the M10 plan set (rate-limit handoff).

**Decision for implementer:** thirteen decisions, fixed at plan time and non-negotiable during
build. Deviating from any of them requires a new human decision recorded in
`docs/13-reports/M11-TEST-REPORT.md` and on `RISKS-AND-BLOCKERS.md` §3.

1. **Gate `G11 (M11)`.** The exit gate of this milestone is `G11 (M11)`, the milestone-closure
   gate of `GOVERNANCE.md` §4 (prompt 14). The `MILESTONE-ROADMAP.md` §14 literal "Gate at exit:
   G5" is stale — it carries the pre-M10 gate numbering — exactly as M10's was; the register
   `TASKS.md` §M11 and `GOVERNANCE.md` §4 are authoritative. At closure, `PROGRESS.md` §2 gains
   the `G11 (M11)` row (M11 never edits `PROGRESS.md` itself).
2. **Exactly eight tasks.** `TASKS.md` §M11 is authoritative and NOT stale: `T11-001`..`T11-008`
   match the roadmap chapters 1:1 (C11-01 ← T11-001..T11-003; C11-02 ← T11-004..T11-005, 007;
   C11-03 ← T11-006; C11-04 ← T11-008). No task is added, removed or renumbered.
3. **Chapter–task mapping.** `C11-01` Performance tuning and budgets ← `T11-001` (LCP,
   `NFR-PERF-001`), `T11-002` (frame budget, `NFR-PERF-002`), `T11-003` (TTFB, `NFR-PERF-003`);
   `C11-02` Security verification ← `T11-004` (secret scan, `NFR-SEC-001`), `T11-005`
   (route-by-route server-side check, `NFR-SEC-002`), `T11-007` (`AppError` → HTTP mapping audit,
   `NFR-SEC-002`); `C11-03` Observability ← `T11-006` (call-log completeness, `NFR-OBS-001`);
   `C11-04` Data-integrity guards ← `T11-008` (import-boundary lint rule, `NFR-DATA-001`
   enabling leg). `T11-007` sits in C11-02 because the mapping audit proves server-side-only
   enforcement; the import-boundary rule of `T11-008` additionally closes the
   `NFR-DATA-001` "no client-side scoring" source-review leg by forbidding module-service
   imports from components (`PROJECT-STRUCTURE.md` §3).
4. **Persisted rate-limit counter.** M11 owns the persisted counters handed off by M10
   (`R-1003`, `I-1006`, `RateLimitPort` seam). Schema: one new table `rate_limit_counters` —
   `id bigserial PK`, `bucket text NOT NULL` (the eleven bucket names of `API-SPEC.md` §12 +
   `notifications.mark_read` + `notifications.mark_all_read` = 13 rows of `platform/config/limits.ts`),
   `key text NOT NULL` (the bucket key: identifier hash, user id, attempt id, class id, scope id),
   `window_start timestamptz NOT NULL`, `count integer NOT NULL DEFAULT 1`, `created_at
   timestamptz NOT NULL DEFAULT now()`. Unique `rate_limit_counters_bucket_key_window` on
   `(bucket, key, window_start)`. No check constraint beyond the count bound (`count >= 0` via
   check `S-11`), no FK (keys are opaque hash strings or ids). The counter is written with
   `INSERT ... ON CONFLICT (bucket, key, window_start) DO UPDATE SET count = rate_limit_counters.count + 1`
   inside the same transaction as the guarded operation, so a refusal performs no side effect
   (`SEC-RATE-03`). Every bucket and window is a value in `platform/config/limits.ts`, never a
   constant in a module. Migration generated and applied twice to a disposable branch (`I-1101`).
5. **`platform/rate-limit`.** New folder `platform/rate-limit/{counter.ts,index.ts}` — the only
   place that reads or writes `rate_limit_counters`. `platform/rate-limit/counter.ts` exports
   `checkRate(tx, bucket, key, limit, windowSeconds) ⇒ { allowed: true } | { allowed: false,
   retryAfterSeconds }` and `consume(tx, bucket, key, windowSeconds)`. `checkRate` computes
   `retryAfterSeconds = window_end - now` of the current window; `consume` upserts the row.
   `platform/` never imports `modules/` (`PROJECT-STRUCTURE.md` §3), so modules call the counter
   through the `RateLimitPort` seam (decision 6) — no module touches `rate_limit_counters`
   directly (`MODULE-MAP.md` §4).
6. **`RateLimitPort` realization.** M10 declared the seam; M11 wires the real implementation
   behind it. Every service function that names a bucket in `API-SPEC.md` §12 already calls
   `checkRate` through the port; M11 replaces the M10 test fake with the
   `platform/rate-limit/counter.ts` implementation injected at the composition root (the action
   adapter layer in `app/`). M11 does not change any module signature; it changes the injection.
   The two notification buckets (`markRead` 60/min, `markAllRead` 10/hour) are M10's named
   values; M11 proves them (`SEC-RATE-01`) and unblocks `I-1006`.
7. **Secret scan.** `T11-004` ships a repository script `scripts/secret-scan.ts` (node, no new
   dependency) plus a CI job. The scan: (a) greps the build output directory after `npm run
   build` for every configured secret prefix (`SK-`, `AKIA`, `ghp_`, `AIza`, `DATABASE_URL=`,
   `AUTH_SECRET=`, `NEXT_PUBLIC_`); (b) greps served HTML and API responses of the staged app
   for the same prefixes; (c) greps the whole repo excluding `.git` for accidental literals.
   Zero findings is the exit criterion (`NFR-SEC-001`, `SM-11`). Known key values are injected
   via env at scan time, never committed (`SEC-SECR-02`, `SEC-SECR-04`).
8. **Route-by-route server-side review.** `T11-005` is a recorded review, not a runtime test:
   for every entry point of `API-SPEC.md` §3–§11 (`RD-` page loads and `OP-` actions/handlers),
   the reviewer verifies the code path calls `requireRole` before any work and that no role
   value is read from a request body, cookie, header or client store. The deliverable is
   `docs/13-reports/M11-ROUTE-REVIEW.md` — one row per entry point with `PASS`/`FAIL` and the
   owning file:line. Zero rows may rely on client-supplied role claims (`NFR-SEC-002`, `SM-12`).
   The route-coverage test of `SEC-AZ-01`/`SEC-VAL-01` (an enumeration that fails when an entry
   point lacks a guard call) is added as `I-1108`.
9. **Central `AppError` → HTTP mapping audit.** `T11-007` proves the `platform/errors` contract
   of `API-ERROR-HANDLING.md` §2 end to end: every code maps to the documented status and
   envelope, an unmapped throw becomes `INTERNAL` with `request_id` and no detail, and no
   handler constructs an ad-hoc response. M00 builds `platform/errors/app-error.ts`; M11 adds
   `platform/errors/http-map.ts` if absent, and the audit `I-1105` asserts the ten codes against
   `API-ERROR-HANDLING.md` §2. This is the observable proof of server-side-only failure
   handling (`NFR-SEC-002`).
10. **Import-boundary lint rule.** `T11-008` generalizes the accepted M03 precedent — the
    node-test import scanner `tests/unit/engine/boundary.test.ts` (T03-017) — to every module.
    New `tests/unit/boundaries/all-modules.test.ts` enforces `PROJECT-STRUCTURE.md` §3 row by
    row: `app/**` imports only `modules/*/index.ts`, `components/**`, `platform/**`;
    `modules/<x>/**` imports only `platform/**` and other modules' `index.ts`, never `app/**`,
    `components/**` or another module's internal path; `components/**` never imports
    `platform/db`, `platform/auth` or any service; `platform/**` never imports `modules/**` or
    `app/**`. This is the mechanical enforcement of the layering `NFR-DATA-001` relies on (a
    component cannot derive a score if it cannot import the scoring service). No ESLint
    plugin is added; the node-test scanner is the accepted, tool-chain-free precedent and ESLint
    wiring is M00's (C00-01).
11. **Performance budget measurement.** `T11-001`/`T11-002`/`T11-003` fix the measurement
    harness per `PERFORMANCE-PLAN.md` §2: P-01 (LCP, WebPageTest staging 10 Mbps/150 ms, p75
    over 20 loads) and P-03 (TTFB, `ai_calls.latency_ms` query) are **staging-measured and
    deferred to M13** (no staging deploy exists until M13; `PERFORMANCE-PLAN.md` §4 runs them
    on the staging deploy gate). P-02 (input-to-frame ≤ 16 ms p95) has a CI leg — the
    instrumented Playwright trace on the dev build — which runs only when the M03 UI chapters
    (C03-03..C03-05) land with the M00 scaffold; until then P-02 is recorded `DEFERRED` with
    owner M00/M03, and the CI budget gate (`PERFORMANCE-PLAN.md` §4) is wired as a script
    `scripts/frame-budget.ts` that reads a trace file and fails on breach. The budgets
    themselves (2.5 s, 16 ms, 3 s) are never edited to match a result (`SUCCESS-METRICS.md`
    §3).
12. **Call-log completeness.** `T11-006` proves `NFR-OBS-001`/`SM-15`: a query
    `SELECT count(*) FROM ai_calls WHERE provider IS NULL OR model IS NULL OR
    (prompt_key IS NULL AND feature <> 'embedding') OR (prompt_version IS NULL AND feature <>
    'embedding') OR input_tokens IS NULL OR output_tokens IS NULL OR latency_ms IS NULL`
    returns zero after any AI-feature run (`AI-EVALUATION-PLAN.md` §2 permits the embedding
    exception). Shipped as `scripts/call-log-audit.ts` plus `I-1106`, run in CI on the seeded
    `ai_calls` fixture and recorded in the closure report. `platform/obs` (M00 skeleton)
    gains the request-id correlation proof `I-1107` (`SEC-AUDIT-05`: a forced `INTERNAL`
    response body carries a `request_id` that appears in the captured log line).
13. **Deferrals.** Staging-measured P-01 and P-03 → owner M13 (staging deploy);
    P-02 trace → owner M00/M03 (scaffold + UI chapters); demo `rate_limit_counters` rows and
    the `SEED-DATA-STRATEGY.md` §4 pass → M14; the `SECURITY-CHECKLIST.md` G11 rows that need
    the full app (SEC-AUTH-*, SEC-SESS-*, SEC-SC-*) → recorded `NOT RUN (owning milestone)`
    in the closure report, exactly like M01's A-02/A-03 precedent; `BLK-001`/`BLK-002`/`BLK-003`
    carry no M11 impact (verified in `RISKS-AND-BLOCKERS.md` §2). No deferral gates `G11 (M11)`.

---

## 1. Objective and Gate

M11 hardens the platform against the five NFR families of `PRD.md` §4: performance budgets
with a CI regression gate, security verification with zero secrets and zero client-trusted
role state, observability with a complete AI call log, and data-integrity guards that make the
no-client-scoring rule mechanically enforceable. It is the destination of M10's rate-limit
handoff (`RateLimitPort`, `I-1006`) and it passes `G11 (M11)` when every requirement of
`TASKS.md` §M11 is proven by the test plan.

| Milestone | Gate | Chapter | Requirement source |
| :--- | :--- | :--- | :--- |
| M11 — Platform Hardening | `G11 (M11)` | `C11-01` Performance; `C11-02` Security; `C11-03` Observability; `C11-04` Data integrity | `NFR-PERF-001..003`, `NFR-SEC-001..002`, `NFR-OBS-001`, `NFR-DATA-001` (`PRD.md` §4) |

Entry condition: this plan-set is approved (`G10`); the `docs/10-tasks/milestones/M11/`
directory holds exactly the seven planning documents and no implementation artifacts yet.
## 2. Scope

### In scope

| Area | Deliverable | Source |
| :--- | :--- | :--- |
| Persisted counters | `rate_limit_counters` table + migration; `platform/rate-limit/{counter,index}.ts`; the 13 buckets of decision 4 | M10 `R-1003`/`I-1006`; `API-SPEC.md` §12; `SECURITY-CHECKLIST.md` §5 |
| Performance gates | `scripts/frame-budget.ts`, `scripts/lcp-gate.ts` (staging), `scripts/ttfb-gate.ts`; CI wiring; budget pins | `PERFORMANCE-PLAN.md` §1, §4; `PRD.md` §4 |
| Secret scan | `scripts/secret-scan.ts` + CI job; repo/build/response sweep | `NFR-SEC-001`; `SEC-SECR-01..04` |
| Server-side review | `docs/13-reports/M11-ROUTE-REVIEW.md`; route-coverage test `I-1108` | `NFR-SEC-002`; `SEC-AZ-01`, `SEC-AZ-05`, `SEC-VAL-01` |
| Error mapping | `platform/errors/http-map.ts` (if absent); audit `I-1105` | `API-ERROR-HANDLING.md` §2, §9; `NFR-SEC-002` |
| Import boundaries | `tests/unit/boundaries/all-modules.test.ts` | `PROJECT-STRUCTURE.md` §3; `NFR-DATA-001` leg |
| Observability | `scripts/call-log-audit.ts`; `I-1106`, `I-1107` | `NFR-OBS-001`; `AI-EVALUATION-PLAN.md` §2; `MONITORING.md` §1 |
| Tests | `tests/unit/rate-limit/`, `tests/integration/rate-limit/`, `tests/unit/boundaries/` | §7; `TEST-STRATEGY.md` §1, §4 |

### Out of scope

| Area | Reason | Owner |
| :--- | :--- | :--- |
| Staging deploy and the staging-measured legs of P-01 and P-03 | No staging environment exists; `PERFORMANCE-PLAN.md` §4 runs them on the staging deploy gate | M13 |
| The M03 UI chapters (page shell, scenes, controls, formula panel, e2e) that P-02 traces | Deferred at G4 2026-12-07; they move with the M00 scaffold | M00/M03 |
| ESLint plugin for import boundaries | The accepted M03 precedent is the node-test scanner; ESLint wiring is M00's (C00-01) | M00 |
| Demo `rate_limit_counters` rows and the full seed-data pass | Seed data is a single M14 pass | M14 |
| `SECURITY-CHECKLIST.md` rows that need the assembled app (SEC-AUTH-*, SEC-SESS-*, SEC-SC-03/06) | Recorded `NOT RUN (owning milestone)` at closure | closure |
| `PROGRESS.md` §2 `G11 (M11)` row | Written at closure only; M11 never edits `PROGRESS.md` | closure |
| Docs (`docs/13-reports/M11-TEST-REPORT.md`) | Created at closure; referenced by `PROGRESS.md` §2 as the `G11 (M11)` decision artifact | closure |

## 3. Chapters

| Chapter | Name | Task | Entry | Exit |
| :--- | :--- | :--- | :--- | :--- |
| `C11-01` | Performance tuning and budgets | T11-001..T11-003 | `TASKS.md` §M11, T11-001 | budget pins + CI gate scripts green; P-01/P-03 staging legs deferred to M13, P-02 CI leg green or deferred with owner |
| `C11-02` | Security verification | T11-004, T11-005, T11-007 | `TASKS.md` §M11, T11-004 | secret scan zero findings; route review all PASS; `AppError` map audit green |
| `C11-03` | Observability and logging | T11-006 | `TASKS.md` §M11, T11-006 | call-log completeness query zero rows; request-id correlation proven |
| `C11-04` | Data-integrity guards | T11-008 | `TASKS.md` §M11, T11-008 | all-modules boundary test green; no component can import a scoring service |

Chapter ↔ task statement (byte-identical in `CHAPTER-MAP.md` §1 and `TASK-BREAKDOWN.md` §1):

> `C11-01` Performance tuning and budgets ← T11-001, T11-002, T11-003 | `C11-02` Security verification ← T11-004, T11-005, T11-007 | `C11-03` Observability and logging ← T11-006 | `C11-04` Data-integrity guards ← T11-008

## 4. Tasks and Order

| # | Step | Files | Exit evidence |
| :--- | :--- | :--- | :--- |
| 1 | Persisted counter schema + migration | `platform/db/schema/rate-limit-counters.ts`, `platform/db/migrations/` | `I-1101` green: migration applied twice to a disposable branch, schema byte-equal |
| 2 | `platform/rate-limit` counter service | `platform/rate-limit/{counter,index}.ts` | `U-1101..U-1104` green (window math, retry arithmetic, upsert) |
| 3 | `RateLimitPort` realization at the composition root | action adapter layer in `app/`; M10 `ports.ts` unchanged | `I-1006` (M10) unblocked: `markRead` 60/min, `markAllRead` 10/hour enforced |
| 4 | Secret scan | `scripts/secret-scan.ts`, CI job | `I-1102` green: zero findings on build output, served HTML, API responses, repo |
| 5 | Route-by-route review + coverage test | `docs/13-reports/M11-ROUTE-REVIEW.md`, `tests/integration/security/route-coverage.test.ts` | `I-1108` green; every entry point row `PASS` |
| 6 | `AppError` → HTTP mapping audit | `platform/errors/http-map.ts` (if absent), `tests/unit/errors/` | `U-1105`/`I-1105` green: ten codes map per §2; unmapped throw → `INTERNAL` |
| 7 | Import-boundary rule for all modules | `tests/unit/boundaries/all-modules.test.ts` | `U-1106` green: `PROJECT-STRUCTURE.md` §3 rows hold |
| 8 | Call-log completeness + request-id correlation | `scripts/call-log-audit.ts`, `platform/obs/` proof | `I-1106`, `I-1107` green |
| 9 | Performance gate scripts | `scripts/{frame-budget,lcp-gate,ttfb-gate}.ts`, CI wiring | `U-1107` green (frame-budget parser); P-02 CI leg or deferral recorded |
| 10 | Documentation | the seven plates of this plan-set plus the closure report | plan-set consistent (traceability), `M11-TEST-REPORT.md` evidence |
| 11 | Closure | `PROGRESS.md` §2 row, `docs/13-reports/M11-TEST-REPORT.md` | `G11 (M11)` passed; `MILESTONE-ROADMAP.md` §14 row marked closed |

| Task | Chapter | Requirement | Tests | Criterion |
| :--- | :--- | :--- | :--- | :--- |
| T11-001 | C11-01 | NFR-PERF-001 | U-1107, I-1109 | AC-01, AC-02 |
| T11-002 | C11-01 | NFR-PERF-002 | U-1107, I-1109 | AC-01, AC-02 |
| T11-003 | C11-01 | NFR-PERF-003 | U-1107, I-1109 | AC-01, AC-02 |
| T11-004 | C11-02 | NFR-SEC-001 | I-1102 | AC-03 |
| T11-005 | C11-02 | NFR-SEC-002 | I-1108 | AC-04, AC-05 |
| T11-006 | C11-03 | NFR-OBS-001 | I-1106, I-1107 | AC-06, AC-07 |
| T11-007 | C11-02 | NFR-SEC-002 | U-1105, I-1105 | AC-05 |
| T11-008 | C11-04 | NFR-DATA-001 | U-1106 | AC-08 |

Every `U-` id and every `I-` id appears in exactly one row above; the `I-1109` staging rows
(P-01/P-03 measurement runs) are recorded `DEFERRED` with owner M13 on their chapters
(`CHAPTER-MAP.md` §4) and on `AC-01`/`AC-02` of `ACCEPTANCE-CRITERIA.md` §1, because no staging
deploy exists before M13. `I-1103` (P-02 trace) is `DEFERRED` with owner M00/M03 until the M03
UI chapters land. Neither defers the CI-gate wiring, which is proven by `U-1107`.

## 5. Implementation Order

1. **Persisted counter schema (step 1; C11-01/T11-001 is measurement, the counter is shared
   platform).** `platform/db/schema/rate-limit-counters.ts` declares the six columns of
   decision 4, the unique index `rate_limit_counters_bucket_key_window` on
   `(bucket, key, window_start)` and the check `count >= 0`. Generated migration to
   `platform/db/migrations/`; applied twice to a disposable Neon branch (`I-1101`); a diff
   prompts a diff-only contingency migration (M11 class, `R-1103`-adjacent).
2. **Counter service (step 2).** `platform/rate-limit/counter.ts` exports `checkRate` and
   `consume` per decision 5, plus the pure window math `windowStart(now, windowSeconds)` and
   `retryAfterSeconds(windowStart, windowSeconds, now)` in `platform/rate-limit/policy.ts`
   (pure, unit-testable with a fixed clock). `index.ts` re-exports the public surface only.
3. **Composition-root injection (step 3).** The action-adapter layer in `app/` (created by M01)
   constructs the module functions with the real counter behind the M10 `RateLimitPort`
   signature `checkRate(actor, action, limit, windowSeconds)`. No module signature changes;
   `modules/notifications/ports.ts` is byte-unchanged. `I-1006` (M10) is re-run and unblocked.
4. **Secret scan (step 4).** `scripts/secret-scan.ts` reads the configured secret prefixes
   from env (injected at CI run, never committed), scans `npm run build` output, the served
   HTML and API responses of a local `next start` against the fixture keys, and the repo tree
   excluding `.git`. Zero findings; a finding fails CI (`I-1102`, `SEC-SECR-02/04`).
5. **Route review and coverage (step 5).** `docs/13-reports/M11-ROUTE-REVIEW.md` — one row per
   `API-SPEC.md` §3–§11 entry point (the `OP-`/`RD-` inventory, 47 rows) with file:line of the
   `requireRole` call and `PASS`/`FAIL`. `tests/integration/security/route-coverage.test.ts`
   (`I-1108`) enumerates the route tree and action modules and fails when an entry point lacks
   a guard call (`SEC-AZ-01`); `SEC-AZ-05` grep for client-read role state is part of the
   review checklist.
6. **Error mapping (step 6).** `platform/errors/http-map.ts` maps the ten codes of
   `API-ERROR-HANDLING.md` §2 to status + envelope; `U-1105` asserts each code's status and
   message verbatim, `I-1105` forces an unmapped throw and asserts `INTERNAL` with a matching
   `request_id` log line (`SEC-AUDIT-05`).
7. **Import boundaries (step 7).** `tests/unit/boundaries/all-modules.test.ts` generalizes the
   M03 scanner to the whole `modules/**`/`app/**`/`components/**`/`platform/**` tree per
   `PROJECT-STRUCTURE.md` §3; `U-1106` fails on any violation. This mechanically proves
   `NFR-DATA-001`'s layering premise (no component import of a scoring service).
8. **Observability (step 8).** `scripts/call-log-audit.ts` runs the six-field completeness
   query of decision 12; `I-1106` seeds `ai_calls` rows (complete, embedding-null, missing
   latency) and asserts the query classifies each; `I-1107` proves request-id correlation.
9. **Performance gates (step 9).** `scripts/frame-budget.ts` parses a frame-trace JSON
   (M03 harness `frame-trace` instrumentation, `SIMULATION-UI-STANDARD.md` §3) and fails when
   p95 > 16 ms; `scripts/lcp-gate.ts` and `scripts/ttfb-gate.ts` parse WebPageTest output and
   the `ai_calls.latency_ms` query respectively; all three read budgets from
   `platform/config/limits.ts` (2.5 s, 16 ms, 3 s — never edited to match a result). CI runs
   `frame-budget` on merge to `dev` once the M03 UI lands; staging legs are M13's.
10. **Documentation (step 10).** the seven plates of this plan-set are the milestone's
    specification; the closure report is `docs/13-reports/M11-TEST-REPORT.md` (§9).
11. **Closure (step 11).** `PROGRESS.md` §2 row `G11 (M11)` and the roadmap row `M11` marked
    closed **only** after the closure report is written and the human approves closure
    (`GOVERNANCE.md` §4; `AGENTS.md` §13).

## 6. Files Expected

| File | Kind | Contents |
| :--- | :--- | :--- |
| `platform/db/schema/rate-limit-counters.ts` | built | table + unique index + check |
| `platform/db/migrations/<generated>` | built | generated migration |
| `platform/rate-limit/{policy,counter,index}.ts` | built | pure window math + `checkRate`/`consume` + public surface |
| `platform/errors/http-map.ts` | built (if absent) | ten-code status/envelope mapping |
| `scripts/secret-scan.ts` | built | repo/build/response secret sweep |
| `scripts/frame-budget.ts`, `scripts/lcp-gate.ts`, `scripts/ttfb-gate.ts`, `scripts/call-log-audit.ts` | built | budget and completeness gates |
| `tests/unit/rate-limit/` | test | `U-1101..U-1104` |
| `tests/unit/errors/` | test | `U-1105` |
| `tests/unit/boundaries/all-modules.test.ts` | test | `U-1106` |
| `tests/unit/perf/` | test | `U-1107` (gate-script parsing) |
| `tests/integration/rate-limit/` | test | `I-1101..I-1104` |
| `tests/integration/security/route-coverage.test.ts` | test | `I-1108` |
| `tests/integration/observability/` | test | `I-1106`, `I-1107` |
| `tests/integration/perf/` | test | `I-1109` (staging legs, `DEFERRED` M13), `I-1103` (`DEFERRED` M00/M03) |
| `docs/13-reports/M11-ROUTE-REVIEW.md` | doc | one row per entry point, `PASS`/`FAIL` + file:line |
| `docs/13-reports/M11-TEST-REPORT.md` | doc | created at closure, not by this plan |

## 7. Required Tests

Unit (`node --test tests/unit/rate-limit/ tests/unit/errors/ tests/unit/boundaries/
tests/unit/perf/`, no network, no database):
`U-1101` window-start floor math; `U-1102` retry-after arithmetic (window end − now, exact);
`U-1103` `consume` upsert increments; `U-1104` bucket/key uniqueness; `U-1105` the ten codes
of `API-ERROR-HANDLING.md` §2 map to the documented status and the Indonesian message verbatim,
and an unknown code maps to `INTERNAL`; `U-1106` the all-modules boundary scanner flags a
planted violation in each of the four forbidden directions (`PROJECT-STRUCTURE.md` §3);
`U-1107` the frame-budget parser computes p95 of a fixture trace and fails above 16 ms.

Integration (Vitest + disposable Neon branch, `tests/integration/`):
`I-1101` schema audit + migration-twice idempotence; `I-1102` secret scan zero findings on a
built fixture tree and non-zero on a planted key; `I-1103` P-02 frame-trace run —
`DEFERRED`, owner M00/M03; `I-1104` counter survives a simulated second instance sharing the
database (`SEC-RATE-02`) and a refusal performs no side effect (`SEC-RATE-03`); `I-1105`
forced unmapped throw → `INTERNAL` body with `request_id` that matches a captured log line
(`SEC-AUDIT-05`); `I-1106` the call-log query classifies complete, embedding-null, and
missing-field rows (`AI-EVALUATION-PLAN.md` §2); `I-1107` request-id correlation across
response, log line and audit row; `I-1108` route-coverage enumeration fails when an entry
point lacks a guard call; `I-1109` P-01/P-03 staging runs — `DEFERRED`, owner M13.

The M10 `I-1006` row is re-run against the real counter and moves from `BLOCKED` to `PASS`
(decision 6) — the acceptance evidence for the handoff.

E2E: none new. The journeys that would exercise the hardened surfaces (bell badge, export
limit, tutor stream) are M00-deferred; M11's gates are script/integration-level by design
(`PERFORMANCE-PLAN.md` §4).

A failing `MUST` NFR (`NFR-PERF-*`, `NFR-SEC-*`, `NFR-OBS-*`, `NFR-DATA-001`) gates the
milestone; a `SHOULD` failure is recorded with owner and date (`TEST-STRATEGY.md` §6,
`AGENTS.md` §9). A staging-measured leg that cannot run is `DEFERRED` with owner M13, never
`PASS` (`SUCCESS-METRICS.md` §3 rule 4).

## 8. Definition of Done

- `I-1101` green: the schema audit, the unique index, the check, the migration applied twice
  to a disposable branch, and `git show HEAD` of the migrations byte-equal.
- `U-1101..U-1107` green and `I-1102`, `I-1104`, `I-1105`, `I-1106`, `I-1107`, `I-1108`
  green per status; `I-1103` and `I-1109` recorded `DEFERRED` with owner and date.
- M10's `I-1006` moved from `BLOCKED` to `PASS`: the persisted counter enforces `markRead`
  60/min and `markAllRead` 10/hour with `retry_after_seconds` (`SEC-RATE-01..05`).
- `docs/13-reports/M11-ROUTE-REVIEW.md` has one row per `API-SPEC.md` §3–§11 entry point,
  every row `PASS`, zero rows reading a client-supplied role claim (`NFR-SEC-002`).
- Secret scan zero findings on build output, served HTML, API responses and the repo
  (`NFR-SEC-001`).
- Call-log completeness query returns zero rows missing a field after any AI-feature run
  (`NFR-OBS-001`, `SM-15`).
- The all-modules boundary test is green: no component imports a module service, no module
  imports `app/` or `components/`, no `platform/` import of `modules/` (`NFR-DATA-001` leg).
- `G11 (M11)` is passed; `PROGRESS.md` §2 gains the row; `MILESTONE-ROADMAP.md` §14 row marked
  closed; `M11-TEST-REPORT.md` exists.
- Deferred items are recorded with owner and date, and never block closure.

## 9. Documentation Updates

| Document | Change | Reason |
| :--- | :--- | :--- |
| `docs/10-tasks/milestones/M11/*` | this plan-set | the milestone's specification |
| `docs/03-data/DATA-DICTIONARY.md` §8 | record `rate_limit_counters` | the built resource |
| `docs/03-data/DATABASE-CONSTRAINTS.md` §4, §5 | record the unique index and the `count >= 0` check | the built resource |
| `docs/03-data/INDEXING-STRATEGY.md` §2 | record the counter's uniqueness index | the built resource |
| `docs/11-quality/PERFORMANCE-PLAN.md` §4 | record the wired CI gate scripts and their status | the built regression gate |
| `docs/11-quality/SECURITY-CHECKLIST.md` §5 | mark `SEC-RATE-01..05` rows with the M11 evidence | the built controls |
| `docs/02-architecture/MODULE-MAP.md` §3 | record `platform/rate-limit` as the counter owner | the built seam realization |
| `docs/13-reports/M11-TEST-REPORT.md`, `M11-ROUTE-REVIEW.md` | created at closure | the `G11 (M11)` decision artifacts |

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-10
