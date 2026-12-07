# Resistor Color Code Simulation Specification

Requirement IDs: FR-SIM-001, FR-SIM-002, FR-SIM-006
Milestone: M03
Owner: Research Student

## Learning Objectives

- Read 4/5/6-band resistor values and tolerance, and determine safe operating
  current (`TP-03`, `IND-05` — REQUIRING SCHOOL VALIDATION, BLK-001).

## Electrical Theory

IEC 60062 colour bands encode digit, multiplier and tolerance; power rating
limits dissipation. Encoded verbatim from the standard; clause citation follows
`BLK-001`.

## Mathematical Formulas

| Quantity | Formula | Unit | Notes |
| :--- | :--- | :--- | :--- |
| Resistance | $R = (d_1 d_2 \cdot 10^{multiplier})$ Ω | Ω | 4/5/6-band table lookup |
| Tolerance | ±tol % | Ω | IEC 60062 tolerance set |
| Safe current | $I_{max} = \sqrt{P_{rated} / R}$ | A | |
| Dissipated power | $P = V^2 / R$ | W | burnout flag when > rating |

## Input Parameters

| Name | Type | Range | Default | Unit |
| :--- | :--- | :--- | :--- | :--- |
| `bands` | enum[] | 4/5/6 bands, IEC 60062 colours | brown-black-red-gold | — |
| `voltage` | number | 1–24 | 12 | V |
| `powerRating` | enum | {0.25, 0.5, 1, 2, 5} | 0.25 | W |

## Output Parameters

| Name | Formula source | Unit | Display rule |
| :--- | :--- | :--- | :--- |
| `resistance` | R = d₁d₂·10^multiplier | Ω | prefix formatting (kΩ) |
| `tolerancePercent` / `toleranceAbs` | ±tol % | % / Ω | |
| `iMax` | I_max = √(P_rated / R) | A | |
| `power` | P = V² / R | W | |
| `burnt` | power > rating | flag | state flag, never an error |

## Parameter Boundaries

| Parameter | Lower bound | Upper bound | Behaviour at the bound |
| :--- | :--- | :--- | :--- |
| `voltage` | 1 V | 24 V | harness clamps |
| `powerRating` | 0.25 W | 5 W | harness clamps to the set |
| band count | 4 | 6 | outside → `EngineDomainError` |

## Simulation Behavior

Dissipation above rating triggers the burnout sequence in hazard mode instead
of a numeric error (`FR-SIM-002`); `burnt` is a state flag the scene reads.

## Motion and Visual Interaction

Burnout visualisation (red, smoke, break) runs only in hazard mode
(FR-EXTRA-004); the event is announced once as text. Frame budget ≤ 16 ms p95
(NFR-PERF-002) — trace instrumentation is T03-016, currently BLOCKED on the
app scaffold.

## User Controls

| Control | Type | Effect on state | Keyboard accessible |
| :--- | :--- | :--- | :--- |
| Band selectors (4–6) | dropdowns | sets `bands` | yes |
| Voltage | slider | sets `voltage` | yes |
| Power rating | select | sets `powerRating` | yes |
| Reset | button | restores defaults | yes |

## Calculation Engine

Pure TypeScript module `modules/simulation/engine/resistor.ts`,
`computeResistor` (SIMULATION-MODULES.md §3). Typed input/output; never
delegates a calculation; unit-tested against hand-calculated fixtures
(SIMULATION-VALIDATION.md §4.3, `tests/unit/engine/resistor.test.ts`).

## Error Conditions

| Condition | Detection | User-visible result (Indonesian) |
| :--- | :--- | :--- |
| band count outside 4–6 | `EngineDomainError` | `Nilai dibatasi ke batas aman` |
| burnout | state flag | visual + text announcement in Mode K3 |

## Safety Considerations

Burnout visualisation only in hazard mode (`FR-EXTRA-004`); the simulation must
never be presented as a substitute for laboratory supervision.

## Assessment Opportunities

| Question indicator | Simulation state to observe | Requirement ID |
| :--- | :--- | :--- |
| IND-05 | band reading → resistance + tolerance | FR-ASSESS-001, FR-ASSESS-003 |

## Test Cases

| Case | Inputs | Expected outputs | Tolerance |
| :--- | :--- | :--- | :--- |
| 4-band | brown-black-red-gold | R = 1 000 Ω ± 5 % | exact table |
| 5-band | red-violet-black-black-brown | R = 270 Ω ± 1 % | exact table |
| 6-band | brown-black-red-gold + temp coeff | value/tolerance as 4-band, temp coeff displayed | exact table |
| Safe current | R = 100 Ω, P_rated = 0.25 W | I_max = 50 mA | 1e-6 A |
| Burnout | V = 12 V, R = 100 Ω, 0.25 W | P = 1.44 W → burnt flag, no numeric error | 1e-9 W |
| Table | every band combination | matches IEC 60062 row for row | exact |

Applicable standards: IEC 60062 (encoded verbatim); clause citation REQUIRING
SCHOOL VALIDATION while BLK-001 is open.

---

Status: DRAFT
Owner: Research Student
Last Updated: 2026-12-07
