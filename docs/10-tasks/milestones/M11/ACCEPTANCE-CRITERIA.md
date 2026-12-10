# M11 — Platform Hardening Acceptance Criteria

Milestone: M11 — Platform Hardening (G11 at exit)
Stage: 9 — Implementation Planning (prompt `9_plan_implementation.md`)
Scope: the nine acceptance criteria `AC-01`..`AC-09` of M11 — each with its evidence test ids —
plus the definition of done and the blockers and partial legs of the milestone.
Related: `IMPLEMENTATION-PLAN.md` (this set, lead doc); `TEST-PLAN.md` §5;
`PRD.md` §4 (the NFR thresholds, verbatim); `PERFORMANCE-PLAN.md`; `SECURITY-CHECKLIST.md`;
`AI-EVALUATION-PLAN.md` §2; `API-ERROR-HANDLING.md` §2; `AUTH-RBAC.md` §10.

## 1. Criteria AC-01..AC-09

| ID | Criterion | Evidence | Requirement |
| :--- | :--- | :--- | :--- |
| AC-01 | The three performance budgets exist as configuration values, never edited to match a result, and each has a CI gate script whose parser math is proven | `U-1107`; budgets in `platform/config/limits.ts` (2.5 s, 16 ms, 3 s) | NFR-PERF-001..003, SUCCESS-METRICS §3 |
| AC-02 | The measurement runs are wired to their gates: P-02 on dev CI (proven now), P-01/P-03 on the staging deploy gate | `U-1107` (wiring-provable today); `I-1103` (`DEFERRED` M00/M03), `I-1109` (`DEFERRED` M13) | NFR-PERF-001..003, PERFORMANCE-PLAN §4 |
| AC-03 | Zero provider keys, tokens or endpoint secrets in client bundles, served HTML, API responses or the repository | `I-1102` (clean tree zero findings; planted keys all found) | NFR-SEC-001, SM-11, SEC-SECR-02/04 |
| AC-04 | Every entry point of `API-SPEC.md` §3–§11 calls `requireRole` before any work; the coverage test fails when one does not | `I-1108`; `docs/13-reports/M11-ROUTE-REVIEW.md` all `PASS` | NFR-SEC-002, SEC-AZ-01, SM-12 |
| AC-05 | Zero endpoints, server actions or loaders rely on client-supplied role claims; every failure maps through the central `AppError` envelope | `I-1108` (review checklist, `SEC-AZ-05` grep); `U-1105`, `I-1105` (ten-code mapping, `INTERNAL` hygiene) | NFR-SEC-002, SM-12, API-ERROR-HANDLING §6 |
| AC-06 | 100 % of AI calls carry all six `NFR-OBS-001` fields; the completeness query returns zero rows missing a field (embedding exception permitted) | `I-1106` (classification of complete/embedding/missing rows); `scripts/call-log-audit.ts` | NFR-OBS-001, SM-15, AI-EVALUATION-PLAN §2 |
| AC-07 | A failure response correlates with a log line and an audit row by `request_id` | `I-1107` (response body ↔ log line ↔ audit row) | SEC-AUDIT-05, MONITORING §4 |
| AC-08 | The import-boundary rule holds for all modules: no component imports a module service, no module imports `app/` or `components/`, no `platform/` import of `modules/` — the layering that makes client-side score derivation impossible | `U-1106` (planted violations in every forbidden direction are flagged) | NFR-DATA-001, PROJECT-STRUCTURE §3 |
| AC-09 | The M10 rate-limit handoff is closed: the persisted counter enforces the two notification buckets with `retry_after_seconds`, and a refusal performs no side effect | `I-1006` moved `BLOCKED` → `PASS`; `I-1104` (second-instance persistence, no side effect) | SEC-RATE-01..05, M10 `R-1003` |

Every cited test id exists in `TEST-PLAN.md` §5, and every criterion id appears in exactly one
row of the trace table (`IMPLEMENTATION-PLAN.md` §4, `TASK-BREAKDOWN.md` §3, `TEST-PLAN.md`
§5). `AC-01` and `AC-02` additionally carry the deferred staging rows (`I-1103`, `I-1109`)
that never gate `G11 (M11)`.

## 2. Definition of Done

Restates `IMPLEMENTATION-PLAN.md` §8:

- `I-1101` green: schema audit, unique index, check, migration applied twice to a disposable
  branch, `git show HEAD` of the migrations byte-equal.
- `U-1101`..`U-1107` green and `I-1102`, `I-1104`, `I-1105`, `I-1106`, `I-1107`, `I-1108`
  green per status; `I-1103` and `I-1109` recorded `DEFERRED` with owner and date.
- M10's `I-1006` moved `BLOCKED` → `PASS` (the persisted counter, `SEC-RATE-01..05`).
- `docs/13-reports/M11-ROUTE-REVIEW.md` one row per `API-SPEC.md` §3–§11 entry point, every
  row `PASS`, zero client-supplied role claims.
- Secret scan zero findings (build output, served HTML, API responses, repo).
- Call-log completeness zero rows missing a field after any AI-feature run.
- The all-modules boundary test green.
- `G11 (M11)` passed; `PROGRESS.md` §2 gains the row; `MILESTONE-ROADMAP.md` §14 row marked
  closed; `M11-TEST-REPORT.md` exists.
- Deferred items are recorded with owner and date, and never block closure.

## 3. Blockers and Partial Legs

| Row | Status | Note |
| :--- | :--- | :--- |
| `I-1103` (P-02 trace) | `DEFERRED` | owner M00/M03, 2026-12-10; the M03 UI chapters move with the M00 scaffold |
| `I-1109` (P-01/P-03 staging runs) | `DEFERRED` | owner M13; no staging deploy exists; the gate wiring is proven by `U-1107` |
| `SECURITY-CHECKLIST.md` rows needing the assembled app (SEC-AUTH-*, SEC-SESS-*, SEC-SC-03/06) | `NOT RUN (owning milestone)` | recorded in the closure report, exactly like M01's A-02/A-03 precedent; never silently dropped |
| `BLK-001`, `BLK-002`, `BLK-003` | no effect on M11 | verified in `RISKS-AND-BLOCKERS.md` §2 |
| budget threshold edits | forbidden | `SUCCESS-METRICS.md` §3 rule 5: a threshold is never edited to match an observed result |

Closure is blocked only by a failing `MUST` criterion with no `PARTIAL` or `DEFERRED` record;
`SHOULD` failures are recorded with owner and date (`TEST-STRATEGY.md` §6).

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-10
