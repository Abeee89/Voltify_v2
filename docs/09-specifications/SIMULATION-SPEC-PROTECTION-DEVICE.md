# Protection Device Simulation Specification

Requirement IDs: FR-SIM-001, FR-SIM-003, FR-SIM-006
Milestone: M03
Owner: Research Student

## Learning Objectives

- Distinguish MCB thermal and magnetic trip, fuse operation and ELCB leakage
  response (`TP-01`, `IND-01`, `IND-02` — REQUIRING SCHOOL VALIDATION,
  BLK-001).

## Electrical Theory

Thermal trip via bimetal delay for sustained overload; magnetic trip instant
for short circuit; ELCB trips at ≥ 30 mA leakage. PUIL protection rules —
REQUIRING SCHOOL VALIDATION while BLK-001 is open.

## Mathematical Formulas

| Quantity | Formula | Unit | Notes |
| :--- | :--- | :--- | :--- |
| Trip delay | $t_{th} = f(I/I_n)$ | s | from the thermal curve table |
| Magnetic trip | $I \ge 5 \cdot I_n$ | A | typical B-curve, REQUIRING SCHOOL VALIDATION |
| ELCB trip | leakage ≥ 30 mA | mA | standard threshold |
| Overload trip | $I \ge 1.13 \cdot I_n$ | A | sustained |

## Input Parameters

| Name | Type | Range | Default | Unit |
| :--- | :--- | :--- | :--- | :--- |
| `ratedCurrent` | enum | {6, 10, 16, 20, 25, 32} | 16 | A |
| `loadState` | enum | off / normal / overload / short_circuit | normal | — |
| `loadMultiplier` | number | 1.0–1.5 | 1.0 | — |
| `leakageMa` | number | 0–100 | 0 | mA |
| `reset` | boolean | — | false | — |

## Output Parameters

| Name | Formula source | Unit | Display rule |
| :--- | :--- | :--- | :--- |
| `tripState` | state machine | closed / tripped | |
| `tripType` | thermal / magnetic / elcb | none when closed | |
| `tripDelay` | thermal curve | s | 0 for magnetic/ELCB |
| `tripCount` | accumulated trips | count | retained across reset |

## Parameter Boundaries

| Parameter | Lower bound | Upper bound | Behaviour at the bound |
| :--- | :--- | :--- | :--- |
| `ratedCurrent` | 6 A | 32 A | non-standard rating falls back to 16 A |
| `leakageMa` | 0 | 100 | harness clamps |
| `loadMultiplier` | 1.0 | 1.5 | harness clamps |

## Simulation Behavior

Sustained overload trips through the bimetal delay; short circuit trips
instantly; leakage ≥ 30 mA trips the ELCB (`FR-SIM-003`). The ELCB trips at
≥ 30 mA regardless of load current (load-independent). Trip is a state flag
with a reset button; reset restores the last valid configuration and retains
the counter.

## Motion and Visual Interaction

Trip visualisation (bimetal bend, spark, ELCB flag) runs only in hazard mode;
safe mode shows the device internals without the event. Frame budget ≤ 16 ms
p95 (NFR-PERF-002) — trace instrumentation is T03-016, currently BLOCKED on
the app scaffold.

## User Controls

| Control | Type | Effect on state | Keyboard accessible |
| :--- | :--- | :--- | :--- |
| Load switch | select | sets `loadState` | yes |
| Leakage button | toggle | sets `leakageMa` | yes |
| MCB rating | select | sets `ratedCurrent` | yes |
| Reset | button | clears trip, restores last valid config | yes |

## Calculation Engine

Pure TypeScript module `modules/simulation/engine/protection.ts`,
`computeProtection` (SIMULATION-MODULES.md §3). The thermal curve is explicit
table data in the engine; never delegates a calculation; unit-tested against
hand-calculated fixtures (SIMULATION-VALIDATION.md §4.5,
`tests/unit/engine/protection.test.ts`).

## Error Conditions

| Condition | Detection | User-visible result (Indonesian) |
| :--- | :--- | :--- |
| Out-of-domain input | `EngineDomainError` | `Nilai dibatasi ke batas aman` + clamped list |
| Trip | state flag | visual + text announcement in Mode K3 |

## Safety Considerations

Trip visualisation only in hazard mode (`FR-EXTRA-004`); the simulation must
never be presented as a substitute for laboratory supervision.

## Assessment Opportunities

| Question indicator | Simulation state to observe | Requirement ID |
| :--- | :--- | :--- |
| IND-01 | correct protection choice for an indirect-touch fault | FR-ASSESS-001, FR-ASSESS-003 |
| IND-02 | MCB thermal vs magnetic vs ELCB response | FR-ASSESS-002, FR-ASSESS-003 |

## Test Cases

| Case | Inputs | Expected outputs | Tolerance |
| :--- | :--- | :--- | :--- |
| Thermal trip | I = 1.5·I_n sustained | trip after the bimetal delay from the curve | curve table |
| Magnetic trip | I ≥ 5·I_n | instant trip | — |
| ELCB | leakage ≥ 30 mA | ELCB trip (load-independent) | — |
| ELCB below | leakage 20 mA | no trip | — |
| Reset | trip then reset | closed state, counter retained | — |
| Delay monotonic | higher overload | shorter delay (curve table, deterministic) | — |

Applicable standards: PUIL protection rules, MCB B-curve multiple, ELCB 30 mA
threshold — REQUIRING SCHOOL VALIDATION while BLK-001 is open.

---

Status: DRAFT
Owner: Research Student
Last Updated: 2026-12-07
