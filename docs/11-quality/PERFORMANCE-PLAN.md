# Performance Plan

Stage: 8 — Quality and Deployment Planning
Scope: the four performance budgets of v1, how each is measured reproducibly, and the
regression gate that keeps them. The thresholds are the accepted values of `PRD.md` §4 and
`SUCCESS-METRICS.md` §2; this document names the measurement method and the CI wiring.
Related: `TEST-PLAN.md` §1, `SIMULATION-TEST.md` §5, `docs/12-deployment/MONITORING.md`.

## 1. Budgets

| ID | Budget | Threshold | Requirement / metric | Measured by |
| :--- | :--- | :--- | :--- | :--- |
| P-01 | Student page LCP | ≤ 2.5 s at p75 over 20 loads on a 10 Mbps link | NFR-PERF-001 / SM-08 | Lighthouse or WebPageTest on the deployed staging build with throttled profile |
| P-02 | Simulation input-to-frame | ≤ 16 ms per update at p95 on a mid-range Android phone | NFR-PERF-002 / SM-09 | Instrumented frame-timing trace during a parameter drag (Playwright emulation) |
| P-03 | Tutor time-to-first-token | ≤ 3 s at p95 | NFR-PERF-003 / SM-10 | `ai_calls` latency field for streamed requests (`NFR-OBS-001`) |
| P-04 | CSV export latency | ≤ 30 s for a class of ≤ 40 students | FR-ANALYTICS-004 | Instrumented export handler timing on staging |

## 2. Measurement Method

- **P-01**: WebPageTest run on the staging URL with the 10 Mbps / 150 ms RTT profile, 20 loads,
  p75 of LCP. The student dashboard and one module view are the measured pages; both must pass.
- **P-02**: a Playwright script on an emulated mid-range Android profile drags each simulation
  parameter and records `requestAnimationFrame`-to-frame latency via the harness's frame-trace
  instrumentation (`SIMULATION-UI-STANDARD.md` §3). p95 over the drag must be ≤ 16 ms.
- **P-03**: queried from `ai_calls` rows for `POST /api/v1/tutor/stream` — the latency of the
  first frame after connect, recorded per request (field set of `AI-EVALUATION-PLAN.md` §2).
- **P-04**: the export handler logs start and end timestamps; p95 over five exports of the
  fixture class must be ≤ 30 s.

## 3. Techniques and Limits

| Concern | Technique | Limit |
| :--- | :--- | :--- |
| Bundle | Route-segment code-splitting; simulation page loads its client island on demand (`PROJECT-STRUCTURE.md` §4) | No `app/**` static import of a simulation scene |
| Rendering | Server components for module, teacher and admin surfaces; client islands only where state requires | `NFR-PERF-001` measured on the student path |
| Engine | The engine is pure TS with no allocations beyond the result object; no React inside `engine/**` | Import boundary lint (`PROJECT-STRUCTURE.md` §3) |
| Images | SVG diagrams inline; no external image request in a module (`FR-LEARN-003`) | Module render test asserts zero network image fetches |
| AI streaming | First token streams before the response completes; the provider call is never awaited inline | P-03 measured from the call log |

## 4. Regression Gate

CI runs P-02 on every merge to `dev` (instrumented trace against the dev build) and P-03 as a
query over a seeded `ai_calls` fixture. P-01 and P-04 run on the staging deploy gate and at
each milestone closure (G11). A budget breach fails the gate and opens a task in the owning
milestone; a threshold is never edited to match an observed result (`SUCCESS-METRICS.md` §3).

## 5. Risk Register

| Risk | Impact | Mitigation |
| :--- | :--- | :--- |
| School link variance | P-01 flaky at p75 | Fixed throttled profile in WebPageTest; report the profile with every run |
| Mid-range device drift | P-02 fails on a newer baseline | Pin the emulated profile (device + CPU throttle) in the trace script |
| Provider latency | P-03 exceeds budget | Fallback path (`FR-AI-014`) is the acceptance floor; the budget is measured per provider |
| Export lock contention | P-04 degraded under concurrent exports | The export limit of 5/hour (`API-SPEC.md` §12) bounds concurrency |

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-06