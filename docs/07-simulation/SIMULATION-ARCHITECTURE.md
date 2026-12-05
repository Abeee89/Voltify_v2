# Simulation Architecture

Stage: 6 — Simulation
Scope: the runtime shape of the simulation subsystem — the pure engine, the harness, the render
layer, the catalog and the module contract. This document binds the decisions of ADR-0007,
`SDD.md` §7 and `PROJECT-STRUCTURE.md` §1 to concrete modules, tables and flows; it re-decides
nothing. The simulation is a leaf module: it imports nothing outside its own folder
(`MODULE-MAP.md` §4, rule 6), and the AI tutor receives a snapshot assembled by the page, never
by the engine.
Related: ADR-0007, `SDD.md` §7, `MODULE-MAP.md` §3, `PROJECT-STRUCTURE.md` §1,
`SEED-DATA-STRATEGY.md` §3 (the eight-row catalog), `DATA-DICTIONARY.md` §5 (`simulations`),
`API-SPEC.md` §6 (`OP-SIM-01`, `RD-SIM-01`), `FR-SIM-001`–`FR-SIM-010`, `FR-EXTRA-004`.

## 1. Responsibilities

| Component | Responsibility | Contract | Owner |
| :--- | :--- | :--- | :--- |
| Engine | One pure TypeScript file per simulation: `compute(input)` returns a typed result with every displayed quantity traceable to a formula id, plus the flags the animation layer reads (tripped, overheated, burnt) | `FR-SIM-001`, ADR-0007 | `modules/simulation/engine/` |
| Harness | Validates and clamps parameter input before the engine; owns `clampParams` and `toSnapshot`; the engine still asserts its input domain and throws on violation | ADR-0007 §Decision | `modules/simulation/harness/` |
| Units | SI internally; display formatting lives in the component, never in the engine | `SDD.md` §7 | `engine/units.ts` |
| Standard tables | IEC 60062 colour bands, PUIL ampacity and voltage-drop rules as explicit data tables inside the engine; clause numbers are not cited until `BLK-001` closes | `SDD.md` §7 | `engine/` |
| Render layer | Subscribes to engine results with Motion and SVG; never recomputes physics, only interpolates and renders | `NFR-PERF-002`, ADR-0007 | `components/simulation/` |
| Page and record | `RD-SIM-01` page view model; `OP-SIM-01` `recordAttempt` server action | `API-SPEC.md` §6 | `app/` + `modules/simulation/index.ts` |

## 2. Layering

```mermaid
flowchart TD
    P[Simulation page and module view] --> H[Harness: clamp + snapshot]
    H --> E[Engine: compute]
    E --> R[Render layer: Motion + SVG]
    R --> F[Formula panel from engine trace]
    E --> S[Snapshot for tutor handoff]
    P -->|OP-SIM-01| D[(Neon: learning_events)]
    P -->|RD-SIM-01| D
    S --> T[ai-tutor via page context]
```

Rule copied from `SDD.md` §7 without change: the engine is the only place where physics exists.
The render layer subscribes to engine results and interpolates; it never recomputes. The formula
panel reads the engine's trace, so the displayed steps and the animated result come from the same
computation and cannot disagree (`ADR-0007` §Consequences).

## 3. Module Contract

| Public function | Signature intent | Requirement |
| :--- | :--- | :--- |
| `compute<Sim>(input)` | One exported function per simulation file, typed input and output | `FR-SIM-001` |
| `clampParams()` | Declared boundaries per parameter; returns clamped values and the list of clamped names | `FR-SIM-006` |
| `toSnapshot()` | Serialises current input and output for the tutor handoff, ≤ 8 KB | `FR-AI-008`, `OP-AI-04` |
| `engineVersion` | Semantic version constant read by `RD-SIM-01` and `OP-SIM-01` | `RD-SIM-01`, `simulations.engine_version` |

The engine never imports React, the database, AI or `fetch` (`SDD.md` §5 rule 3). The snapshot is
assembled by the page, not by the engine; the tutor handoff is a page-level action
(`MODULE-MAP.md` §4 rule 6).

## 4. Simulation Catalog

The eight-row catalog from `SEED-DATA-STRATEGY.md` §3 is the v1 scope; `SIMULATION-ENGINE.md`
specifies each engine file and `SIMULATION-VALIDATION.md` its test cases.

| Key | Indonesian name | Topic tag | Engine file |
| :--- | :--- | :--- | :--- |
| `resistor-color-code` | Kode Warna Resistor | dasar-komponen | `engine/resistor.ts` |
| `ohm-law` | Hukum Ohm | hukum-ohm | `engine/resistor.ts` |
| `series-parallel` | Rangkaian Seri dan Paralel | rangkaian | `engine/circuit.ts` |
| `power-energy` | Daya dan Energi Listrik | daya-energi | `engine/power.ts` |
| `meter-reading` | Pembacaan Alat Ukur | pengukuran | `engine/meter.ts` |
| `cable-sizing` | Pemilihan Penampang Kabel | instalasi | `engine/cable.ts` |
| `protection-device` | Pengaman Listrik | proteksi | `engine/protection.ts` |
| `wiring-installation` | Instalasi Penerangan | instalasi | `engine/wiring.ts` |

Each catalog row carries `engine_version = '1.0.0'` and `is_enabled = true`; a disabled
simulation hides from the catalog but keeps its history (`DATA-DICTIONARY.md` §5). Two catalog
keys share the `resistor.ts` engine module because they expose the same physics with different
controls (`resistor-color-code` adds the colour-band decoder, `ohm-law` adds the source-voltage
slider).

## 5. Run Loop

```mermaid
flowchart LR
    C[Parameter change] --> CL[Harness clamps to declared boundaries]
    CL --> CO[engine.compute typed input]
    CO --> ST[engine result state]
    ST --> AN[Animation layer: one frame, no recompute]
    ST --> FP[Formula panel: trace rows]
    ST --> EV[analytics.recordEvent simulation_interaction, debounced]
```

Every displayed value in the frame and in the formula panel comes from the same engine result
(`ADR-0007`). Animation interpolates between engine states; it never derives a new electrical
quantity. The event log is debounced and never blocks rendering (`DATA-FLOW.md` §4).

## 6. Frame Budget

| Constraint | Value | Enforcement |
| :--- | :--- | :--- |
| Input to frame | ≤ 16 ms at p95 on a mid-range Android device | `NFR-PERF-002`, instrumented trace during dragging |
| Recompute policy | Engine runs once per committed parameter change, memoized for identical input | `ADR-0007` §Consequences |
| Live region announcements | At most four per second while dragging, once per key press | `ACCESSIBILITY.md` §6 |
| Bundle | Engine code split per simulation, loaded on interaction | `SDD.md` §12, `TECH-STACK.md` §5 |
| Snapshot size | ≤ 8 KB serialized | `OP-AI-04` validation |

The render layer is the only place where frame time is spent; the engine is pure and fast by
construction, so the frame budget is a rendering discipline, reviewed per milestone
(`ADR-0007` §Consequences).

## 7. Modes and States

| State | Behaviour |
| :--- | :--- |
| Safe mode | Burnout, trip and overheat visualisations disabled; numeric results always available (`FR-EXTRA-004`) |
| Hazard mode (K3) | Burnout, trip and overheat visualisations enabled; the active mode is stated in text next to the control (`COMPONENT-INVENTORY.md` CMP-43) |
| Clamped | `Nilai dibatasi ke batas aman` with the clamped value restored (`WIREFRAME-SPEC.md` §Simulation states) |
| Tripped | Protection device or meter fuse state with a reset button; last valid values kept |
| Engine error | `Perhitungan tidak tersedia untuk kombinasi ini`; last valid values kept, never a wrong number |
| Reduced motion | No travelling particles; values update instantly (`DESIGN-SYSTEM.md` §6) |

The hazard mode is a rendering gate only: the engine computes the same deterministic result in
both modes; the overlay is never the only signal of an event (`ACCESSIBILITY.md` §6).

## 8. AI Handoff

| Aspect | Spec |
| :--- | :--- |
| Trigger | `Tanya AI tentang Simulasi Ini` opens the tutor with current parameters, computed results and the active module id attached (`FR-SIM-007`, `FR-AI-008`) |
| Payload | `simulation: { key, params, result }` from `toSnapshot()`, ≤ 8 KB, validated by `OP-AI-04` |
| Scope | Only simulations linked to an enrolled module reach the tutor; the guardrail of `AI-SAFETY-GUARDRAILS.md` §3 still applies |
| Grounding | The tutor answers from module chunks and the snapshot; it never recomputes or second-guesses the engine |

## 9. Observability

| Field | Source |
| :--- | :--- |
| Engine version | `engineVersion` constant, echoed by `RD-SIM-01` and recorded by `OP-SIM-01` |
| Interaction events | `learning_events` via `analytics.recordEvent`, debounced |
| Snapshot | `chat_messages.simulation_snapshot` on the tutor turn that carried it |
| Record attempt | `OP-SIM-01` row per interaction batch, 60 per minute per student, client-side debounced |

## 10. Test Obligations

| Test | Expectation |
| :--- | :--- |
| Determinism | `compute` twice on identical input returns byte-identical serialized results (`ADR-0007` §Verification) |
| Purity | The engine module graph contains no clock, no randomness, no I/O (reviewed by import boundary) |
| Clamping | An out-of-range parameter is clamped with its name reported; the engine never sees a raw out-of-range value |
| Formula trace | The formula panel rows and the animated values come from the same result object |
| Frame budget | Instrumented drag trace on a mid-range Android device: ≤ 16 ms at p95 (`NFR-PERF-002`) |
| Version integrity | `OP-SIM-01` rejects a `recordAttempt` whose version does not match the catalog |

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-05