# Wiring Installation Simulation Specification

Requirement IDs: FR-SIM-001, FR-SIM-006, FR-SIM-009
Milestone: M03
Owner: Research Student

## Learning Objectives

- Draw and verify single-phase lighting wiring for one-way, two-way and
  intermediate switches; identify a phase-to-neutral wiring fault (`TP-06`,
  `IND-12` — REQUIRING SCHOOL VALIDATION, BLK-001).

## Electrical Theory

Phase (fasa, red) through the switch(es) to the lamp, neutral (netral, black)
direct; conductor colours per PUIL. Switch chain logic:
one-way `S1`, two-way `S1 ⊕ S2`, intermediate `S1 ⊕ S2 ⊕ S3` (XOR). Wiring
phase to neutral instead of through the switch trips the simulated MCB and
highlights the offending conductor by PUIL colour. PUIL conductor colours —
REQUIRING SCHOOL VALIDATION while BLK-001 is open.

## Mathematical Formulas

| Quantity | Formula | Unit | Notes |
| :--- | :--- | :--- | :--- |
| Lamp state | lamp = XOR(switches in chain) | — | one-way S1; two-way S1⊕S2; intermediate S1⊕S2⊕S3 |
| Fault trip | phase-to-neutral fault | — | trips the MCB |

## Input Parameters

| Name | Type | Range | Default | Unit |
| :--- | :--- | :--- | :--- | :--- |
| `topology` | enum | one-way / two-way / intermediate | one-way | — |
| `switches` | boolean[] | length 1 / 2 / 3 per topology | [false] | — |
| `phaseToNeutralFault` | boolean | — | false | — |

## Output Parameters

| Name | Formula source | Unit | Display rule |
| :--- | :--- | :--- | :--- |
| `lampOn` | XOR chain | flag | |
| `faultTripped` | fault rule | flag | MCB tripped |
| `offendingConductor` | fasa / netral / none | flag | highlighted by PUIL colour |

## Parameter Boundaries

| Parameter | Lower bound | Upper bound | Behaviour at the bound |
| :--- | :--- | :--- | :--- |
| `switches` length | 1 | 3 | must match topology, else `EngineDomainError` |
| `phaseToNeutralFault` | false | true | boolean, no clamp |

## Simulation Behavior

Lamp state follows the XOR chain of the switch positions; a phase-to-neutral
fault trips the MCB and names the offending conductor; the fault is a state
flag with a reset (`FR-SIM-009`).

## Motion and Visual Interaction

Switch toggles animate conductor current to the lamp; fault highlights the
offending conductor in its PUIL colour with the trip overlay in hazard mode.
Frame budget ≤ 16 ms p95 (NFR-PERF-002) — trace instrumentation is T03-016,
currently BLOCKED on the app scaffold.

## User Controls

| Control | Type | Effect on state | Keyboard accessible |
| :--- | :--- | :--- | :--- |
| Topology | select | sets `topology` (switch count) | yes |
| Switch toggles (1–3) | toggles | set `switches` | yes |
| Fault toggle | toggle | sets `phaseToNeutralFault` | yes |
| Reset | button | restores defaults | yes |

## Calculation Engine

Pure TypeScript module `modules/simulation/engine/wiring.ts`, `computeWiring`
(SIMULATION-MODULES.md §3). Switch logic is deterministic XOR; never delegates
a calculation; unit-tested against hand-calculated fixtures
(SIMULATION-VALIDATION.md §4.9 wiring cases, `tests/unit/engine/wiring.test.ts`).

## Error Conditions

| Condition | Detection | User-visible result (Indonesian) |
| :--- | :--- | :--- |
| switch count ≠ topology | `EngineDomainError` | `Nilai dibatasi ke batas aman` + clamped list |
| Fault | fault rule | trip flag + offending conductor named |

## Safety Considerations

Fault and trip visualisation in hazard mode (`FR-EXTRA-004`); the simulation
must never be presented as a substitute for laboratory supervision.

## Assessment Opportunities

| Question indicator | Simulation state to observe | Requirement ID |
| :--- | :--- | :--- |
| IND-12 | phase-neutral wiring error → trip + conductor highlight | FR-ASSESS-002, FR-ASSESS-006 |

## Test Cases

| Case | Inputs | Expected outputs | Tolerance |
| :--- | :--- | :--- | :--- |
| One-way off | S1 = false | lamp off | — |
| One-way on | S1 = true | lamp on | — |
| Two-way | S1⊕S2 | lamp follows XOR | — |
| Intermediate | S1⊕S2⊕S3 | lamp follows XOR | — |
| Fault | phase-to-neutral | MCB trip, offending conductor fasa | — |
| Domain | switch count ≠ topology | `EngineDomainError` | — |

Applicable standards: PUIL conductor colours — REQUIRING SCHOOL VALIDATION
while BLK-001 is open.

---

Status: DRAFT
Owner: Research Student
Last Updated: 2026-12-07
