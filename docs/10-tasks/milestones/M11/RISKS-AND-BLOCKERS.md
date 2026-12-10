# M11 — Platform Hardening Risks and Blockers

Milestone: M11 — Platform Hardening (G11 at exit)
Stage: 9 — Implementation Planning (prompt `9_plan_implementation.md`)
Scope: the eight milestone risks `R-1101`..`R-1108`, the three project-wide blockers, and the
escalation rows that need a human decision before or during the build.
Related: `IMPLEMENTATION-PLAN.md` (this set, lead doc); `BLOCKERS.md`;
`MILESTONE-ROADMAP.md` §14; `PRD.md` §4; `PERFORMANCE-PLAN.md`; `SECURITY-CHECKLIST.md`;
`API-SPEC.md` §12; `PROJECT-STRUCTURE.md` §3; the M03 engine record (T03-017);
the M10 plan set (rate-limit handoff, `R-1003`); `TASKS.md` §M11.

## 1. Milestone Risks R-1101..R-1108

| ID | Risk | Likelihood / Impact | Effect on gate | Mitigation |
| :--- | :--- | :--- | :--- | :--- |
| R-1101 | A secret scan that only greps the repo misses a key embedded in a build artifact or a served response | Medium (keys live in config, not code) / High (SM-11 is a pass/fail gate) | No gate effect — the scan is built here | Three scan targets (build output, served HTML/API responses, repo) with configured prefixes; known key values injected at scan time (`SEC-SECR-02`); `I-1102` proves the dirty tree is caught |
| R-1102 | Provider latency breaches P-03, or the frame budget breaches P-02 | High (third-party latency) / Medium (pure engine makes P-02 tractable) | No gate effect — budgets are pins | The fallback path (`FR-AI-014`) is the acceptance floor for P-03 (`PERFORMANCE-PLAN.md` §5); the engine is pure and memoized (M03) so P-02 is measured, not optimised, here |
| R-1103 | The P-02 trace cannot run because the M03 UI chapters are deferred to the M00 scaffold | Certain at plan time / Low (the gate wiring is provable now) | Does not block: `I-1103` `DEFERRED` owner M00/M03 | The gate script and its parser are built and unit-proven (`U-1107`); the trace runs when the UI lands |
| R-1104 | P-01/P-03 staging runs cannot execute because no staging deploy exists until M13 | Certain at plan time / Medium (the NFRs are staging-measured by contract) | Does not block: `I-1109` `DEFERRED` owner M13, never reported PASS | `PERFORMANCE-PLAN.md` §4 names the staging deploy gate; the scripts are wired here and executed there |
| R-1105 | The route review misses an entry point added after M01 by M02–M10 | Medium (doc drift) / High (a guardless entry point is a finding) | No gate effect — the review is the gate | The review enumerates the live `app/` tree at build time, not the doc; `I-1108` mechanically fails on a missing guard (`SEC-AZ-01`) |
| R-1106 | An AI writer silently skips one of the six `NFR-OBS-001` fields | Medium (writer drift) / Medium (SM-15 fails) | No gate effect — the query is the gate | `I-1106` classifies seeded rows; `scripts/call-log-audit.ts` runs in CI; a returned row is a defect (`AI-EVALUATION-PLAN.md` §8) |
| R-1107 | A handler bypasses the central mapper and builds an ad-hoc error response | Low (M00 contract) / Medium (envelope drift) | No gate effect — `U-1105`/`I-1105` prove the contract | The audit greps handlers for direct error-shape construction; the mapper is the only envelope constructor (`API-ERROR-HANDLING.md` §9) |
| R-1108 | The all-modules boundary scanner false-positives on legitimate `index.ts` re-exports | Low (the T03-017 scanner resolves relative specifiers) / Low | No gate effect | Mirror the accepted engine scanner exactly: resolve relative specifiers to real files, bare packages forbidden (`PROJECT-STRUCTURE.md` §3) |

## 2. Project Blockers

| ID | Blocker | Effect on M11 |
| :--- | :--- | :--- |
| BLK-001 | Official CP/ATP document not supplied | **No effect.** M11 has no curriculum traceability; the NFRs come from `PRD.md` §4 |
| BLK-002 | School-owned learning materials for the RAG corpus not supplied | **No effect.** No retrieval, grounding or prompt is built here; the call-log fields are structural (`AI-EVALUATION-PLAN.md` §2) |
| BLK-003 | LLM provider account, keys and token budget not decided | **No effect.** The secret scan greps configured prefixes regardless of provider; P-03 is measured per provider with the fallback as the floor (`PERFORMANCE-PLAN.md` §5) |

No other open blocker touches M11; the register `BLOCKERS.md` is current.

## 3. Escalation

| # | Decision needed | Options | Recommended | Status |
| :--- | :--- | :--- | :--- | :--- |
| 1 | Staging deferral posture: P-01/P-03 measured only after M13 creates staging? (`R-1104`) | (a) `I-1109` `DEFERRED` owner M13, scripts wired now; (b) M11 provisions its own staging | (a) — `PERFORMANCE-PLAN.md` §4 runs them on the staging deploy gate; `SUCCESS-METRICS.md` §3 rule 4 forbids reporting them PASS without a run | Pending human confirmation at build time |
| 2 | P-02 trace deferral owner confirm: the M03 UI chapters land with the M00 scaffold? (`R-1103`) | (a) `I-1103` `DEFERRED` owner M00/M03; (b) M11 builds the trace surface | (a) — the UI chapters are M03's by roadmap §6, deferred at G4 2026-12-07 | Pending human confirmation at build time |
| 3 | Rate-limit counter schema: one shared `rate_limit_counters` table with `(bucket, key, window_start)` uniqueness? (`R-1003` handoff) | (a) the shared table of decision 4; (b) per-bucket tables | (a) — one writer (`platform/rate-limit`), `SEC-RATE-02` (second instance shares the database) is trivially proven | Recorded in `IMPLEMENTATION-PLAN.md` decision 4; human confirms at plan approval |
| 4 | Import-boundary enforcement: node-test scanner (T03-017 precedent) vs an ESLint plugin? (`R-1108`) | (a) node-test scanner generalized; (b) ESLint plugin | (a) — the accepted precedent runs with `node --test` today; ESLint wiring is M00's (C00-01) | Recorded in decision 10; human confirms at plan approval |

Escalations 1–2 are recorded for build-time confirmation; escalations 3–4 are fixed decisions
of this plan-set. Only the approval of this plan-set is the single G10 decision for M11. Any
change to decisions 1–13 of `IMPLEMENTATION-PLAN.md` must be recorded in
`docs/13-reports/M11-TEST-REPORT.md` and on this §3 table before the affected code is written.

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-10
