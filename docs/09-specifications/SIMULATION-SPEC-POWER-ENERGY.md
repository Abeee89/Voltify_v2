# Power and Energy Simulation Specification

Requirement IDs: FR-SIM-001, FR-SIM-006, FR-SIM-010
Milestone: M03
Owner: Research Student

## Learning Objectives

- Compute active, reactive and apparent power, and kWh energy for resistive and
  inductive loads; describe capacitor charge and discharge through a resistor
  (`TP-02`, `TP-06`, `IND-04`, `IND-11` — REQUIRING SCHOOL VALIDATION,
  BLK-001).

## Electrical Theory

$P = V \cdot I \cdot \cos\varphi$; $Q = V \cdot I \cdot \sin\varphi$;
$S = V \cdot I$; $S^2 = P^2 + Q^2$; energy $E = P \cdot t$. Capacitor:
$V_C(t) = V_0(1 - e^{-t/RC})$ charging, $V_C(t) = V_0 e^{-t/RC}$ discharging,
$\tau = R \cdot C$. 50 Hz / 220 V supply — REQUIRING SCHOOL VALIDATION while
BLK-001 is open.

## Mathematical Formulas

| Quantity | Formula | Unit | Notes |
| :--- | :--- | :--- | :--- |
| Apparent power | $S = V \cdot I$ | VA | |
| Active power | $P = V \cdot I \cdot \cos\varphi$ | W | cosφ ∈ {1, 0.8, 0.6} per load |
| Reactive power | $Q = V \cdot I \cdot \sin\varphi$ | var | |
| Power triangle | $S^2 = P^2 + Q^2$ | VA² | residual displayed |
| Energy | $E = P \cdot t$ | kWh | t in hour steps |
| Time constant | $\tau = R \cdot C$ | s | |
| Charge / discharge | $V_C(t) = V_0(1 - e^{-t/\tau})$ / $V_0 e^{-t/\tau}$ | V | closed-form points, never integration |

## Input Parameters

| Name | Type | Range | Default | Unit |
| :--- | :--- | :--- | :--- | :--- |
| `load` | enum | resistive / inductive | resistive | — |
| `voltage` | number | 1–230 | 230 | V |
| `current` | number | 0.1–10 | 5 | A |
| `hoursSteps` | number | 1–10 | 10 | h |
| Capacitor: `voltage0` | number | 1–24 | 10 | V |
| Capacitor: `resistance` | number | 10–10 000 | 1 000 | Ω |
| Capacitor: `capacitance` | number | 10–1000 | 100 | µF |
| Capacitor: `mode` | enum | charge / discharge | charge | — |

## Output Parameters

| Name | Formula source | Unit | Display rule |
| :--- | :--- | :--- | :--- |
| `activePower` / `reactivePower` / `apparentPower` | P / Q / S | W / var / VA | |
| `cosPhi` | load select | — | 1 or 0.8 (0.6 reserve) |
| `kwh` | E = P · t | kWh | register advance rate ∝ P |
| Capacitor: `tau`, `vcAtTau`, `curve` | τ = R·C; closed form | s / V | curve points precomputed, animation interpolates |

## Parameter Boundaries

| Parameter | Lower bound | Upper bound | Behaviour at the bound |
| :--- | :--- | :--- | :--- |
| `voltage` / `voltage0` | 1 V | 230 / 24 V | harness clamps |
| `current` | 0.1 A | 10 A | harness clamps |
| `resistance` | 10 Ω | 10 000 Ω | harness clamps |
| `capacitance` | 10 µF | 1000 µF | harness clamps |

## Simulation Behavior

Displays P, Q and S consistent with the selected load and advances the kWh
register at a rate proportional to active power (`FR-SIM-010`). The RC curve is
computed at fixed time steps from the formula; the animation interpolates
between precomputed points, never integrating.

## Motion and Visual Interaction

Power triangle redraws on load change; RC curve renders from precomputed
closed-form points; a screenshot at step `n` is reproducible. Frame budget
≤ 16 ms p95 (NFR-PERF-002) — trace instrumentation is T03-016, currently
BLOCKED on the app scaffold.

## User Controls

| Control | Type | Effect on state | Keyboard accessible |
| :--- | :--- | :--- | :--- |
| Load | select | sets `load` (cosφ) | yes |
| Voltage | slider | sets `voltage` | yes |
| Current | slider | sets `current` | yes |
| Time step | stepper | sets `hoursSteps` | yes |
| RC: V₀ / R / C sliders, charge/discharge toggle, reset | sliders + toggle + button | set capacitor inputs | yes |

## Calculation Engine

Pure TypeScript module `modules/simulation/engine/power.ts`, `computePower`
and `computeCapacitor` (SIMULATION-MODULES.md §3). Capacitor values are
closed-form, never integration; never delegates a calculation; unit-tested
against hand-calculated fixtures (SIMULATION-VALIDATION.md §4.7, §4.9,
`tests/unit/engine/power.test.ts`).

## Error Conditions

| Condition | Detection | User-visible result (Indonesian) |
| :--- | :--- | :--- |
| Out-of-domain input | `EngineDomainError` | `Nilai dibatasi ke batas aman` + clamped list |

## Safety Considerations

No hazard event; safe mode only. The simulation never replaces laboratory
supervision.

## Assessment Opportunities

| Question indicator | Simulation state to observe | Requirement ID |
| :--- | :--- | :--- |
| IND-04 | P and E on a resistive load | FR-ASSESS-002, FR-ASSESS-003 |
| IND-11 | P vs Q vs S on an inductive load | FR-ASSESS-001, FR-ASSESS-003 |
| RC extension | enrichment only, no v1 indicator | — |

## Test Cases

| Case | Inputs | Expected outputs | Tolerance |
| :--- | :--- | :--- | :--- |
| Resistive | V = 230 V, I = 5 A, cosφ = 1 | P = 1150 W, Q = 0 var, S = 1150 VA | 1e-9 |
| Inductive | V = 230 V, I = 5 A, cosφ = 0.8 | P = 920 W, Q = 690 var, S = 1150 VA | 1e-9 |
| Triangle | same load | S² = P² + Q² | ≤ 1e-9 VA² |
| kWh register | P = 1000 W for 1 h step | register advances 1.0 kWh | 1e-9 |
| Time constant | R = 1 000 Ω, C = 100 µF | τ = 100 ms | 1e-9 |
| Charge at τ | V₀ = 10 V | V_C(τ) = 6.32 V | 1e-3 |
| Discharge at τ | same | V_C(τ) = 3.68 V | 1e-3 |
| Steady state | t = 5τ | V_C = V₀ within tolerance | 1 % of V₀ |
| Steps | fixed step list | every point equals the closed-form value | 1e-9 |

Applicable standards: 50 Hz / 220 V supply — REQUIRING SCHOOL VALIDATION while
BLK-001 is open.

---

Status: DRAFT
Owner: Research Student
Last Updated: 2026-12-07
