# Digital Multimeter Simulation Specification

Requirement IDs: FR-SIM-001, FR-SIM-006, FR-SIM-008
Milestone: M03
Owner: Research Student

## Learning Objectives

- Select the correct mode and range, and read a multimeter safely (`TP-05`,
  `IND-09`, `IND-10` — REQUIRING SCHOOL VALIDATION, BLK-001).

## Electrical Theory

Voltmeter in parallel, ammeter in series, ohmmeter with an isolated circuit;
range selection avoids overload. Manufacturer procedure and K3 practice —
REQUIRING SCHOOL VALIDATION while BLK-001 is open.

## Mathematical Formulas

| Quantity | Formula | Unit | Notes |
| :--- | :--- | :--- | :--- |
| Display value | value = measured within the selected range | V / A / Ω | overload when value > range max |
| Range validity | valid if value ≤ range max | — | flag |
| Fuse | probe error → fuse blown | — | reading suppressed |

## Input Parameters

| Name | Type | Range | Default | Unit |
| :--- | :--- | :--- | :--- | :--- |
| `mode` | enum | vdc / vac / ohm / ma | vdc | — |
| `rangeIndex` | number | standard set per mode (200 mV…1000 V DC, 200 µA…10 A mA) | 1 | — |
| `measured` | number | 0–1000 | 9 | V |
| `probeError` | enum | none / voltage_in_ohm / current_in_parallel | none | — |

## Output Parameters

| Name | Formula source | Unit | Display rule |
| :--- | :--- | :--- | :--- |
| `reading` | display value | range label | null when overloaded or fuse blown |
| `overloaded` | value > range max | flag | no numeric reading |
| `fuseBlown` | probe error | flag | reading suppressed |
| `rangeValid` | validity rule | flag | false on overload |

## Parameter Boundaries

| Parameter | Lower bound | Upper bound | Behaviour at the bound |
| :--- | :--- | :--- | :--- |
| `rangeIndex` | 0 | last of the mode set | harness clamps |
| `measured` | 0 | 1000 | harness clamps |
| `probeError` | enum | — | discrete choice, no clamp |

## Simulation Behavior

Measuring voltage in resistance mode, or current in parallel, produces the
documented meter-fuse failure instead of a numeric reading (`FR-SIM-008`);
probe placement is a discrete choice.

## Motion and Visual Interaction

Fuse-failure visualisation (smoke, blown fuse) runs only in hazard mode; safe
mode shows the correct reading. Frame budget ≤ 16 ms p95 (NFR-PERF-002) —
trace instrumentation is T03-016, currently BLOCKED on the app scaffold.

## User Controls

| Control | Type | Effect on state | Keyboard accessible |
| :--- | :--- | :--- | :--- |
| Rotary selector | select (arrow keys) | sets `mode` | yes |
| Range | select | sets `rangeIndex` | yes |
| Probe placement | drag | sets `probeError` | yes (arrow-key nudge) |
| Reset | button | restores defaults, clears fuse | yes |

## Calculation Engine

Pure TypeScript module `modules/simulation/engine/meter.ts`, `computeMeter`
(SIMULATION-MODULES.md §3). Fuse blow is a state flag, never a numeric error;
never delegates a calculation; unit-tested against hand-calculated fixtures
(SIMULATION-VALIDATION.md §4.4, `tests/unit/engine/meter.test.ts`).

## Error Conditions

| Condition | Detection | User-visible result (Indonesian) |
| :--- | :--- | :--- |
| Overload | value > range max | reading null, range-valid false |
| Probe error | `probeError` set | fuse-blown flag, reading suppressed |

## Safety Considerations

The fuse-failure visualisation runs only in hazard mode; safe mode shows the
correct reading (`FR-EXTRA-004`). The simulation must never be presented as a
substitute for laboratory supervision.

## Assessment Opportunities

| Question indicator | Simulation state to observe | Requirement ID |
| :--- | :--- | :--- |
| IND-09 | correct mode + range → reading | FR-ASSESS-001, FR-ASSESS-003 |
| IND-10 | probe-error consequence | FR-ASSESS-002, FR-ASSESS-003 |

## Test Cases

| Case | Inputs | Expected outputs | Tolerance |
| :--- | :--- | :--- | :--- |
| Correct mode | V DC, 9 V across the circuit | reading 9.00 V | 1e-9 |
| Range overload | 250 V measured in the 200 mV range | range-valid false, no numeric reading | — |
| Probe error | voltage measured in Ω mode | fuse-failure flag, reading suppressed | — |
| Probe error | current measured in parallel | same fuse-failure behaviour | — |
| Safe mode | probe error in safe mode | correct reading shown; no fuse visualisation (UI-gated) | — |

Applicable standards: manufacturer procedure and K3 practice — REQUIRING SCHOOL
VALIDATION while BLK-001 is open.

---

Status: DRAFT
Owner: Research Student
Last Updated: 2026-12-07
