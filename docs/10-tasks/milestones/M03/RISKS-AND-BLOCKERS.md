# M03 — Risks and Blockers

Milestone: M03 — Simulation Engine
Purpose: the risks that could stop or degrade M03 and the status of project blockers as they
apply to this milestone.
Related: `docs/00-governance/BLOCKERS.md`, `docs/10-tasks/MILESTONE-ROADMAP.md` §6 (risks),
`docs/02-architecture/adr/ADR-0007`, `docs/04-api/API-SPEC.md` §6, §12,
`docs/05-ux/ACCESSIBILITY.md` §6, `docs/11-quality/TEST-STRATEGY.md` §6.

## 1. Milestone Risks

| ID | Risk | Likelihood | Impact | Mitigation |
| :--- | :--- | :--- | :--- | :--- |
| R-301 | M02 `C02-01` has not landed when C03-05 starts, so `learning_modules` does not exist for the `module_id` FK | high (M02 is `NOT STARTED` in `PROGRESS.md`) | high — C03-05 cannot exit | build C03-03/C03-04 first; C03-05 records `BLOCKED (M02 C02-01)` and no stub table is created |
| R-302 | The ≤ 16 ms p95 budget cannot be proven on a real mid-range Android in M03 | certain (no device farm in M03) | medium — AC-04 is partial by construction | E-305 measures under CDP CPU throttling ×4 on the dev build and records the limit; M11 `T11-002` owns the device gate; `PARTIAL` if even that trace cannot run |
| R-303 | The three engine corrections regress accepted engine behaviour | medium | high — C03-01/C03-02 are signed off at G4 | write U-314/U-315/U-316 red first; the 13 existing engine files stay green unchanged, and any change beyond the three named places reopens the chapter |
| R-304 | Correcting C03-01/C03-02 files after their G4 signoff goes unrecorded | medium | medium — traceability of an accepted artifact | the M03 record and `IMPLEMENTATION-LOG.md` state the correction, its finding and the unchanged 81-test evidence |
| R-305 | The wiring scene has no `SIMULATION-ENGINE.md` §4.x subsection | certain (§4.1–§4.9 covers the other nine areas) | low — implementation ambiguity, not a blocker | build from `SIMULATION-SPEC-WIRING-INSTALLATION.md` + `SIMULATION-MODULES.md` §3 and record the documentation gap |
| R-306 | `simulation_attempts` has no timestamp, so the `API-SPEC.md` §12 write bucket cannot be counted | certain (the table has no time column) | low — one rate-limit bucket unverifiable | record `NOT RUN` with the finding; never a faked in-memory counter (F-124 precedent) |
| R-307 | `BLK-001` keeps the PUIL/IEC citation markers open | certain (blocker open) | low — the encoded values are the tested ones | values are tested; the marker text stays on every row and page that shows a standard, and SIM-06 stays `BLOCKED (BLK-001)` |
| R-308 | `U-311` (M03 engine) has no timeout headroom (KI-5 of C01-05) | medium | low — a flaky run in the accepted engine suite | set an explicit per-test timeout in that file when it is touched |

Planned findings, recorded by the chapters that hit them (ids allocated at build time, expected
`F-138` or later): the missing persisted counter for the `OP-SIM-01` write bucket;
`learning_events.simulation_interaction` belongs to `OP-ANALYTICS-01` (M08), so the page's event
write is `NOT RUN (M08)`; no wiring subsection in the engine and validation documents;
`MODULE-MAP.md` §1 assigned `simulations`/`simulation_attempts` no owner (corrected by C03-05's
documentation update); the three engine defects T03-018 corrects against the frozen engine spec.

## 2. Project Blockers

| Blocker | Applies to M03? | State |
| :--- | :--- | :--- |
| `BLK-001` (school curriculum validation) | yes — the PUIL KHA/voltage-drop and MCB B-curve values keep the `REQUIRING SCHOOL VALIDATION` marker | open |
| `BLK-002` (school materials for RAG) | no — no corpus in M03 | open |
| `BLK-003` (LLM provider decision) | no — no provider code in M03; `simulation` may not import `ai-core` (`MODULE-MAP.md` §4 rule 6) | open |

`BLK-001` is handled as data, not a stop: the markers stay on the rows and pages that show a
standard, the fixtures test the encoded values, and no criterion is reported as passed while the
marker is open (`SEED-DATA-STRATEGY.md` §3, `DOCUMENTATION-STANDARDS.md` §5).

## 3. Escalation

A risk that materializes stops only its chapter: the issue, its impact and the proposed recovery
are recorded here and in `docs/10-tasks/PROGRESS.md`, then the human decides (`AGENTS.md` §8 —
blocking ambiguity). A materialized R-303 or R-304 also states what the accepted G4 evidence was
before the change. R-301 is the one risk that changes the chapter order rather than the content:
C03-05 records `BLOCKED (M02 C02-01)` and waits, and C03-03/C03-04 proceed.

---

Status: DRAFT
Owner: Research Student
Last Updated: 2026-12-16
