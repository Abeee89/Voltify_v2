# Series and Parallel Circuit Simulation Specification

Requirement IDs: FR-SIM-001, FR-SIM-004, FR-SIM-006
Milestone: M03
Owner: Research Student

## Learning Objectives

- Compute equivalent resistance and branch currents for series, parallel and
  mixed DC circuits, and apply Kirchhoff's laws to a two-loop network
  (`TP-04`, `IND-07`, `IND-08` — REQUIRING SCHOOL VALIDATION, BLK-001).

## Electrical Theory

Series: $R_{eq} = R_1 + R_2 + R_3$; parallel: $1/R_{eq} = 1/R_1 + 1/R_2 +
1/R_3$; mixed: $(R_1 \| R_2) + R_3$. KCL at every node, KVL around every loop.
Kirchhoff's laws; PUIL not applicable.

## Mathematical Formulas

| Quantity | Formula | Unit | Notes |
| :--- | :--- | :--- | :--- |
| Equivalent resistance | $R_{eq}$ per topology rule | Ω | |
| Total current | $I_{total} = V / R_{eq}$ | A | |
| Branch currents | Ohm's law per branch | A | KCL residual ≤ 1e-9 A |
| Branch voltages | $V = I \cdot R$ | V | KVL residual ≤ 1e-9 V |
| Two-loop mesh | $(R_1{+}R_2)I_1 - R_2 I_2 = V_1$; $-R_2 I_1 + (R_2{+}R_3)I_2 = V_2$ | A | solved as linear system, non-singular |

## Input Parameters

| Name | Type | Range | Default | Unit |
| :--- | :--- | :--- | :--- | :--- |
| `topology` | enum | series / parallel / mixed | series | — |
| `voltage` | number | 1–48 | 12 | V |
| `r1`, `r2`, `r3` | number | 10–10 000 | 100/200/300 | Ω |
| Kirchhoff mode | number | v1, v2 ∈ 1–24 V; r1–r3 ∈ 10–10 000 Ω | 12/6/100 | V / Ω |

## Output Parameters

| Name | Formula source | Unit | Display rule |
| :--- | :--- | :--- | :--- |
| `req` | topology rule | Ω | prefix formatting |
| `totalCurrent` | I = V / R_eq | A | |
| `branchCurrents` | per-branch Ohm's law | A | [3] |
| `branchVoltages` | V = I · R | V | [3] |
| `kclResidual` / `kvlResidual` | KCL / KVL | A / V | must be ≤ 1e-9 |
| Kirchhoff: `currents`, `middleCurrent`, residuals | mesh equations | A | symmetric case → 0 |

## Parameter Boundaries

| Parameter | Lower bound | Upper bound | Behaviour at the bound |
| :--- | :--- | :--- | :--- |
| `voltage`, v1, v2 | 1 V | 48 / 24 V | harness clamps |
| `r1`, `r2`, `r3` | 10 Ω (no zero-resistance branch) | 10 000 Ω | harness clamps |

## Simulation Behavior

Branch currents satisfy KCL at each node and KVL around each loop within the
stated tolerance for every parameter set (`FR-SIM-004`). Mode switch gates the
overheat visualisation only.

## Motion and Visual Interaction

Current-flow particle speed/density proportional to branch current; conductor
overheating visualisation in hazard mode. Frame budget ≤ 16 ms p95
(NFR-PERF-002) — trace instrumentation is T03-016, currently BLOCKED on the
app scaffold.

## User Controls

| Control | Type | Effect on state | Keyboard accessible |
| :--- | :--- | :--- | :--- |
| Topology | select | sets `topology` | yes |
| Voltage / v1 / v2 | sliders | set voltages | yes |
| r1 / r2 / r3 | sliders | set resistances | yes |
| Branch switch | toggle | isolates a branch | yes |
| Reset | button | restores defaults | yes |

## Calculation Engine

Pure TypeScript module `modules/simulation/engine/circuit.ts`,
`computeCircuit` and `computeKirchhoff` (SIMULATION-MODULES.md §3). The mesh
system is solved as a linear system, non-singular by construction; never
delegates a calculation; unit-tested against hand-calculated fixtures
(SIMULATION-VALIDATION.md §4.2, §4.8, `tests/unit/engine/circuit.test.ts`).

## Error Conditions

| Condition | Detection | User-visible result (Indonesian) |
| :--- | :--- | :--- |
| Out-of-domain (e.g. R = 0 parallel branch) | `EngineDomainError` | `Nilai dibatasi ke batas aman` + clamped list |

## Safety Considerations

Safe mode shows current flow; hazard mode adds conductor overheating
visualisation (`FR-EXTRA-004`). The simulation never replaces laboratory
supervision.

## Assessment Opportunities

| Question indicator | Simulation state to observe | Requirement ID |
| :--- | :--- | :--- |
| IND-07 | R_eq and branch currents for each topology | FR-ASSESS-001, FR-ASSESS-006 |
| IND-08 | two-loop Kirchhoff: KCL/KVL residuals | FR-ASSESS-002, FR-ASSESS-006 |

## Test Cases

| Case | Inputs | Expected outputs | Tolerance |
| :--- | :--- | :--- | :--- |
| Series | V = 12 V, 100+200+300 Ω | R_eq = 600 Ω, I = 20 mA, V = 2/4/6 V | 1e-9 |
| Parallel | V = 12 V, 100‖200‖400 Ω | R_eq = 57.14 Ω, branches 120/60/30 mA | 1e-9 |
| Mixed | V = 24 V, (100‖200)+300 Ω | R_eq by topology rule, KCL residual = 0 | ≤ 1e-9 |
| KCL | any set | node residual ≤ 1e-9 A | 1e-9 |
| KVL | any loop | loop residual ≤ 1e-9 V | 1e-9 |
| Two-loop | V₁=12, V₂=6, R=100 | branch currents satisfy KCL/KVL | ≤ 1e-9 |
| Symmetry | V₁=V₂, equal R | no circulating current (middle = 0) | exact |
| Domain | R = 0 Ω in a parallel branch | harness clamps, engine asserts | — |

Applicable standards: none (Ohm's and Kirchhoff's laws).

---

Status: DRAFT
Owner: Research Student
Last Updated: 2026-12-07
