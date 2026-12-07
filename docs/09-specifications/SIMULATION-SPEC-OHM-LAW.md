# Ohm's Law Simulation Specification

Requirement IDs: FR-SIM-001, FR-SIM-006
Milestone: M03
Owner: Research Student

## Learning Objectives

- Determine current from voltage and resistance, and explain their proportional
  relationship (`TP-02`, `IND-03` — REQUIRING SCHOOL VALIDATION, BLK-001).

## Electrical Theory

$I = V / R$: current is directly proportional to voltage and inversely
proportional to resistance. Ohm's law; PUIL not applicable. The pair always
yields a finite current inside the domain.

## Mathematical Formulas

| Quantity | Formula | Unit | Notes |
| :--- | :--- | :--- | :--- |
| Current | $I = V / R$ | A | Deterministic; no LLM involvement |
| Power | $P = V \cdot I$ | W | Derived display |

## Input Parameters

| Name | Type | Range | Default | Unit |
| :--- | :--- | :--- | :--- | :--- |
| `voltage` | number | 1–220 | 9 | V |
| `resistance` | number | 10–10 000 | 220 | Ω |

## Output Parameters

| Name | Formula source | Unit | Display rule |
| :--- | :--- | :--- | :--- |
| `current` | I = V / R | A | `units.ts` formatting (mA prefix) |
| `power` | P = V · I | W | `units.ts` formatting |
| `electronFlow` | direction convention | — | '– ke +' fixed label |

## Parameter Boundaries

| Parameter | Lower bound | Upper bound | Behaviour at the bound |
| :--- | :--- | :--- | :--- |
| `voltage` | 1 V (finite current) | 220 V (mains limit) | harness clamps, names the clamp |
| `resistance` | 10 Ω (no dead short) | 10 000 Ω (log slider max) | harness clamps, names the clamp |

## Simulation Behavior

Slider change recomputes $I$ and $P`; animation particle density and speed are
proportional to $I$. No state transition without an input event
(SIMULATION-ARCHITECTURE.md §5).

## Motion and Visual Interaction

Particle flow speed and density proportional to $I$; travelling particles
disabled in reduced-motion mode (SIMULATION-UI-STANDARD.md §3). Frame budget
≤ 16 ms p95 (NFR-PERF-002) — trace instrumentation is T03-016, requiring a
scaffolded app, currently BLOCKED.

## User Controls

| Control | Type | Effect on state | Keyboard accessible |
| :--- | :--- | :--- | :--- |
| Voltage | slider | sets `voltage` | yes (arrows, Home/End) |
| Resistance | slider (logarithmic) | sets `resistance` | yes (arrows, Home/End) |
| Reset | button | restores defaults | yes |

## Calculation Engine

Pure TypeScript module `modules/simulation/engine/resistor.ts`,
`computeOhmLaw` (SIMULATION-MODULES.md §3). Typed input
`OhmLawInput`/output `OhmLawResult`; the engine never delegates a calculation;
it is unit-tested against hand-calculated fixtures (SIMULATION-VALIDATION.md
§4.1, `tests/unit/engine/resistor.test.ts`).

## Error Conditions

| Condition | Detection | User-visible result (Indonesian) |
| :--- | :--- | :--- |
| Out-of-domain input | `EngineDomainError` assert in engine | `Nilai dibatasi ke batas aman` + clamped value list |
| Invalid combination | — | none inside the domain |

## Safety Considerations

Mode aman by default; no hazard event in this simulation. The simulation
supports, it never replaces, laboratory supervision.

## Assessment Opportunities

| Question indicator | Simulation state to observe | Requirement ID |
| :--- | :--- | :--- |
| IND-03 | compute $I$ from given $V, R$; observe proportionality | FR-ASSESS-001, FR-ASSESS-003 |

## Test Cases

| Case | Inputs | Expected outputs | Tolerance |
| :--- | :--- | :--- | :--- |
| Basic | V = 9 V, R = 220 Ω | I = 40.909 mA | 1e-9 A |
| Round | V = 10 V, R = 100 Ω | I = 100 mA | 1e-9 A |
| Power derived | V = 12 V, R = 24 Ω | I = 0.5 A, P = 6 W | 1e-9 |
| Boundary | V = 1 V, R = 10 Ω | I = 100 mA (domain minimum) | 1e-9 A |
| Domain | V = 0 V | `EngineDomainError` | — |
| Determinism | any pair, twice | byte-identical result | — |

Applicable standards: none (Ohm's law).

---

Status: DRAFT
Owner: Research Student
Last Updated: 2026-12-07
