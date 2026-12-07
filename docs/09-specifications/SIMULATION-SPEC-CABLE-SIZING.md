# Cable Sizing Simulation Specification

Requirement IDs: FR-SIM-001, FR-SIM-005, FR-SIM-006
Milestone: M03
Owner: Research Student

## Learning Objectives

- Select a conductor cross-section satisfying ampacity and voltage-drop rules
  (`TP-03`, `IND-06` — REQUIRING SCHOOL VALIDATION, BLK-001).

## Electrical Theory

PUIL KHA table for NYA/NYM/NYY at 30 °C ambient; voltage drop
$\Delta V = (2 \cdot L \cdot I) / (\gamma \cdot A)$ with $\gamma_{Cu} = 56$;
rule $I_b \le I_n \le I_z$; max voltage drop 5 % for lighting, 4 % for power
installations. PUIL 2011 values match the module content; official clause
numbers cited only after `BLK-001` closes.

## Mathematical Formulas

| Quantity | Formula | Unit | Notes |
| :--- | :--- | :--- | :--- |
| Ampacity | $I_z = \text{KHA(cable type, section, 30 °C)}$ | A | table lookup |
| Voltage drop | $\Delta V = 2 \cdot L \cdot I / (\gamma \cdot A)$ | V | |
| Drop percent | $\Delta V\% = \Delta V / V_{nom} \cdot 100$ | % | limit 5 % lighting / 4 % power |
| Verdict | $I_b \le I_n \le I_z$ | — | unsafe when inequality fails |

## Input Parameters

| Name | Type | Range | Default | Unit |
| :--- | :--- | :--- | :--- | :--- |
| `cableType` | enum | NYA / NYM / NYY | NYA | — |
| `loadCurrent` | number | 1–60 | 10 | A |
| `length` | number | 1–200 | 20 | m |
| `crossSection` | enum | {1.5, 2.5, 4, 6, 10, 16} | 2.5 | mm² |
| `nominalVoltage` | enum | 220 / 380 | 220 | V |

## Output Parameters

| Name | Formula source | Unit | Display rule |
| :--- | :--- | :--- | :--- |
| `iz` | KHA table | A | |
| `voltageDrop` | ΔV formula | V | |
| `voltageDropPercent` | ΔV% formula | % | |
| `verdict` | I_b ≤ I_n ≤ I_z | safe / unsafe | |
| `violatedRule` | failed inequality | ib_gt_in / in_gt_iz / dv_over / none | named, not just flagged |

## Parameter Boundaries

| Parameter | Lower bound | Upper bound | Behaviour at the bound |
| :--- | :--- | :--- | :--- |
| `loadCurrent` | 1 A | 60 A | harness clamps |
| `length` | 1 m | 200 m | harness clamps |
| `crossSection` | 1.5 mm² | 16 mm² | non-standard section falls back to 2.5 |
| `nominalVoltage` | 220 V | 380 V | enum, no clamp |

## Simulation Behavior

Reports voltage drop percentage and the $I_b \le I_n \le I_z$ verdict, and
flags the combination unsafe when the inequality fails (`FR-SIM-005`); an
unsafe verdict is the expected output, never an error.

## Motion and Visual Interaction

Conductor temperature visualisation (green safe → yellow warm → red overheat)
in hazard mode. Frame budget ≤ 16 ms p95 (NFR-PERF-002) — trace
instrumentation is T03-016, currently BLOCKED on the app scaffold.

## User Controls

| Control | Type | Effect on state | Keyboard accessible |
| :--- | :--- | :--- | :--- |
| Cable type | select | sets `cableType` | yes |
| Load current | slider | sets `loadCurrent` | yes |
| Length | slider | sets `length` | yes |
| Cross-section | select | sets `crossSection` | yes |
| Reset | button | restores defaults | yes |

## Calculation Engine

Pure TypeScript module `modules/simulation/engine/cable.ts`, `computeCable`
(SIMULATION-MODULES.md §3). The KHA table is explicit data in the engine; never
delegates a calculation; unit-tested against hand-calculated fixtures
(SIMULATION-VALIDATION.md §4.6, `tests/unit/engine/cable.test.ts`).

## Error Conditions

| Condition | Detection | User-visible result (Indonesian) |
| :--- | :--- | :--- |
| Out-of-domain input | `EngineDomainError` | `Nilai dibatasi ke batas aman` + clamped list |
| Unsafe combination | verdict rule | `verdict = unsafe` + violated rule named |

## Safety Considerations

Conductor temperature visualisation in hazard mode (`FR-EXTRA-004`); the
simulation must never be presented as a substitute for laboratory supervision.

## Assessment Opportunities

| Question indicator | Simulation state to observe | Requirement ID |
| :--- | :--- | :--- |
| IND-06 | section choice against KHA and ΔV% | FR-ASSESS-002, FR-ASSESS-006 |

## Test Cases

| Case | Inputs | Expected outputs | Tolerance |
| :--- | :--- | :--- | :--- |
| Safe combo | I_b = 10 A, NYA 2.5 mm², 20 m, 220 V | ΔV% within 5 %, verdict safe | 1e-9 |
| Ampacity fail | I_b = 40 A, NYA 1.5 mm² | I_b > I_z → unsafe, violated inequality named | 1e-9 |
| Voltage-drop fail | I_b = 10 A, NYA 1.5 mm², 150 m | ΔV% > 5 % → unsafe | 1e-9 |
| 380 V power limit | power installation | 4 % limit applied | 1e-9 |
| Rule verdict | any combo | verdict computed and displayed | — |
| Table | every section × cable type | matches the encoded KHA table row for row | exact |

Applicable standards: PUIL 2011 KHA and voltage-drop values — REQUIRING SCHOOL
VALIDATION while BLK-001 is open.

---

Status: DRAFT
Owner: Research Student
Last Updated: 2026-12-07
