# Simulation Engine

Stage: 6 — Simulation
Scope: the deterministic calculation engine: its contract, the units layer, the standard tables,
and the per-simulation specification of inputs, outputs, boundaries and behaviour for all nine
areas named by prompt `6B`. The engine is one pure TypeScript file per simulation, consuming
already-clamped typed input and returning a typed result whose every quantity is traceable to a
formula identifier (`ADR-0007`, `FR-SIM-001`). No simulation in this document delegates a
calculation to a model, and no simulation recomputes a quantity outside its engine file.
Related: `SDD.md` §7, ADR-0007, `SIMULATION-ARCHITECTURE.md` §3–§4, `FR-SIM-001`–`FR-SIM-010`,
`SIMULATION-VALIDATION.md` (test cases), `SIMULATION-UI-STANDARD.md` (controls).

## 1. Engine Contract

| Rule | Detail |
| :--- | :--- |
| Signature | `compute(input: TInput) → TResult`, one exported function per simulation file |
| Purity | No clock, no randomness, no I/O; identical input yields identical output |
| Input domain | Already clamped by the harness; the engine still asserts its domain and throws `EngineDomainError` on violation |
| Output | Every displayed quantity, each traceable to one formula id, plus state flags (`tripped`, `overheated`, `burnt`) |
| Units | SI internally; display formatting in the component, never in the engine |
| Errors | `EngineDomainError` (out-of-domain input), `EngineCombinationError` (no valid result for the combination); never returns a wrong number |

## 2. Units Layer (`engine/units.ts`)

| Quantity | SI unit | Symbol | Display convention |
| :--- | :--- | :--- | :--- |
| Voltage | volt | V | V, mV, kV with SI prefixes |
| Current | ampere | A | A, mA, µA |
| Resistance | ohm | Ω | Ω, kΩ, MΩ |
| Power | watt | W | W, mW, kW |
| Energy | joule | J | J, kWh (register display) |
| Time | second | s | s, ms, min |
| Frequency | hertz | Hz | Hz (grid 50 Hz) |
| Capacitance | farad | F | F, µF (charging curve) |

The layer converts and formats; it never computes physics. SI prefix selection is deterministic
(nearest conventional prefix), and the same value renders identically everywhere.

## 3. Standard Tables

| Table | Values | Authority |
| :--- | :--- | :--- |
| IEC 60062 colour bands | Digit/colour pairs 0–9, multiplier, tolerance (±1 %, ±2 %, ±5 %, ±10 %, ±20 %), 4/5/6-band | IEC 60062, encoded verbatim |
| PUIL ampacity (KHA) | NYA/NYM/NYY conductor sizes 1.5–16 mm² and their current-carrying capacities at 30 °C ambient | PUIL 2011, teacher-verified; clause numbers cited only after `BLK-001` |
| PUIL voltage drop | Max 5 % for lighting, 4 % for power installations at nominal voltage | PUIL 2011, teacher-verified |
| Standard cable sizes | 1.5, 2.5, 4, 6, 10, 16 mm² | PUIL 2011 |

The tables are explicit data inside the engine. `BLK-001` governs citation, not content: the
values are the ones the module content uses, and the school's verification is recorded when the
blocker closes.

## 4. Per-Simulation Specification

### 4.1 Ohm's Law (`ohm-law`)

| Aspect | Specification |
| :--- | :--- |
| Learning objective | Determine current from voltage and resistance, and explain their proportional relationship (`IND-03`) |
| Theory | $I = V / R$; linear relationship, current directly proportional to voltage, inversely proportional to resistance |
| Formulas | $I = V/R$; $P = V \cdot I$ (derived display) |
| Inputs | Source voltage $V \in [1, 220]$ V (step 1 V); resistance $R \in [10, 10\,000]$ Ω (logarithmic slider) |
| Outputs | Current $I$, dissipated power $P$, direction of electron flow |
| Boundaries | $V \ge 1$ V; $R \ge 10$ Ω; the pair always yields a finite current |
| Behaviour | Slider change recomputes $I$ and $P$; the animation particle density and speed are proportional to $I$ |
| Controls | Two sliders (V, R); reset button |
| Calculation engine | `engine/resistor.ts`, `computeOhmLaw` |
| Error conditions | None inside the domain; the harness clamps out-of-range input |
| Safety | Mode aman by default; no hazard event in this simulation |
| Assessment opportunities | `IND-03` pretest items: compute $I$ from given $V, R$ |
| Test cases | `SIMULATION-VALIDATION.md` §4.1 |

### 4.2 Series and Parallel Circuits (`series-parallel`)

| Aspect | Specification |
| :--- | :--- |
| Learning objective | Compute equivalent resistance and branch currents for series, parallel and mixed DC circuits (`IND-07`) |
| Theory | Series: $R_{eq} = R_1 + R_2 + R_3$; parallel: $1/R_{eq} = 1/R_1 + 1/R_2 + 1/R_3$; KCL at every node, KVL around every loop |
| Formulas | $V = I \cdot R$; series current common, parallel voltage common; $R_{eq}$ per topology |
| Inputs | Topology switch (series / parallel / mixed); $V \in [1, 48]$ V; $R_1, R_2, R_3 \in [10, 10\,000]$ Ω |
| Outputs | $R_{eq}$, total current, per-branch current, per-resistor voltage, KCL and KVL verification within tolerance |
| Boundaries | $R_i \ge 10$ Ω (no zero-resistance branch); $V \ge 1$ V |
| Behaviour | Branch currents satisfy KCL at each node and KVL around each loop within the stated tolerance (`FR-SIM-004`) |
| Controls | Topology select, three sliders, branch switch |
| Calculation engine | `engine/circuit.ts`, `computeCircuit` |
| Error conditions | Mixed topology with a zero-resistance path rejected by the harness |
| Safety | Safe mode shows current flow; hazard mode adds conductor overheating visualisation |
| Assessment opportunities | `IND-07` quiz and `IND-08` posttest (two-loop Kirchhoff) |
| Test cases | `SIMULATION-VALIDATION.md` §4.2 |

### 4.3 Resistor Color Code and Power Rating (`resistor-color-code`)

| Aspect | Specification |
| :--- | :--- |
| Learning objective | Read 4/5/6-band resistor values and tolerance, and determine safe operating current (`IND-05`) |
| Theory | IEC 60062 colour bands encode digit, multiplier and tolerance; power rating limits dissipation |
| Formulas | $R = (d_1 d_2 \cdot 10^{multiplier})$ Ω; $P = V^2/R$; $I_{max} = \sqrt{P_{rated}/R}$ |
| Inputs | Band selections (4, 5 or 6 bands); source voltage $V \in [1, 24]$ V; power rating from {0.25, 0.5, 1, 2, 5} W |
| Outputs | Resistance, tolerance, safe current $I_{max}$, dissipated power, burnout flag |
| Boundaries | $V \ge 1$ V; rating $\ge 0.25$ W; resistance from the band table |
| Behaviour | Dissipation above rating triggers the burnout sequence in hazard mode instead of a numeric error (`FR-SIM-002`) |
| Controls | Band dropdowns, voltage slider, rating select, reset |
| Calculation engine | `engine/resistor.ts`, `computeResistor` |
| Error conditions | None; burnout is a state flag, not an error |
| Safety | Burnout visualisation (red, smoke, break) only in hazard mode (`FR-EXTRA-004`) |
| Assessment opportunities | `IND-05` quiz items on band reading |
| Test cases | `SIMULATION-VALIDATION.md` §4.3 |

### 4.4 Digital Multimeter (`meter-reading`)

| Aspect | Specification |
| :--- | :--- |
| Learning objective | Select the correct mode and range, and read a multimeter safely (`IND-09`, `IND-10`) |
| Theory | Voltmeter in parallel, ammeter in series, ohmmeter with isolated circuit; range selection avoids overload |
| Formulas | Display value = measured quantity within the selected range; overload when the value exceeds the range |
| Inputs | Selector mode {V DC, V AC, Ω, mA}; range select; probe placement on the circuit model |
| Outputs | Reading, range-valid flag, fuse-blow flag on probe error |
| Boundaries | Ranges are the standard set (200 mV … 1000 V DC, etc.); probe placement is a discrete choice |
| Behaviour | Measuring voltage in resistance mode, or current in parallel, produces the documented meter-fuse failure instead of a numeric reading (`FR-SIM-008`) |
| Controls | Rotary selector (keyboard: arrow keys), range select, probe drag |
| Calculation engine | `engine/meter.ts`, `computeMeter` |
| Error conditions | Fuse blow is a state flag; the reading is suppressed |
| Safety | The fuse-failure visualisation (smoke, blown fuse) runs only in hazard mode; safe mode shows the correct reading |
| Assessment opportunities | `IND-09`, `IND-10` items |
| Test cases | `SIMULATION-VALIDATION.md` §4.4 |

### 4.5 Electrical Protection (MCB and Fuse) (`protection-device`)

| Aspect | Specification |
| :--- | :--- |
| Learning objective | Distinguish MCB thermal and magnetic trip, fuse operation and ELCB leakage response (`IND-01`, `IND-02`) |
| Theory | Thermal trip via bimetal delay for sustained overload; magnetic trip instant for short circuit; ELCB trips at ≥ 30 mA leakage |
| Formulas | Trip delay $t_{th} = f(I/I_{n})$ from the thermal curve table; magnetic trip when $I \ge 5 \cdot I_n$ (typical B-curve) |
| Inputs | Load switch (off / normal / overload / short circuit); leakage button; MCB rating from {6, 10, 16, 20, 25, 32} A; ELCB sensitivity 30 mA |
| Outputs | Trip state, trip type (thermal / magnetic / ELCB), trip delay, reset state |
| Boundaries | $I_n \ge 6$ A; overload current within the thermal-curve domain |
| Behaviour | Sustained overload trips through the bimetal delay; short circuit trips instantly; leakage ≥ 30 mA trips the ELCB (`FR-SIM-003`) |
| Controls | Load switch, leakage button, rating select, reset |
| Calculation engine | `engine/protection.ts`, `computeProtection` |
| Error conditions | None; trip is a state flag with a reset button |
| Safety | Trip visualisation in hazard mode; safe mode shows the device internals without the event |
| Assessment opportunities | `IND-01`, `IND-02` |
| Test cases | `SIMULATION-VALIDATION.md` §4.5 |

### 4.6 Cable Sizing (`cable-sizing`)

| Aspect | Specification |
| :--- | :--- |
| Learning objective | Select a conductor cross-section satisfying ampacity and voltage-drop rules (`IND-06`) |
| Theory | PUIL KHA table for NYA/NYM/NYY at 30 °C; voltage drop $\Delta V = (2 \cdot L \cdot I)/(\gamma \cdot A)$; rule $I_b \le I_n \le I_z$ |
| Formulas | $\Delta V\% = \Delta V / V_{nom} \cdot 100$; verdict unsafe when $I_b > I_n$ or $I_n > I_z$ |
| Inputs | Cable type {NYA, NYM, NYY}; load current $I_b \in [1, 60]$ A; length $L \in [1, 200]$ m; cross-section from {1.5, 2.5, 4, 6, 10, 16} mm²; nominal voltage {220, 380} V |
| Outputs | $\Delta V\%$, $I_z$ (KHA), verdict (safe / unsafe) with the violated inequality, cable temperature state |
| Boundaries | $I_b \ge 1$ A; $L \ge 1$ m; section from the standard set |
| Behaviour | Reports voltage drop percentage and the $I_b \le I_n \le I_z$ verdict, flags the combination unsafe when the inequality fails (`FR-SIM-005`) |
| Controls | Cable select, current slider, length slider, section select, reset |
| Calculation engine | `engine/cable.ts`, `computeCable` |
| Error conditions | None; unsafe verdict is the expected output, not an error |
| Safety | Conductor temperature visualisation (green safe → yellow warm → red overheat) in hazard mode |
| Assessment opportunities | `IND-06` posttest |
| Test cases | `SIMULATION-VALIDATION.md` §4.6 |

### 4.7 Power and Energy (`power-energy`)

| Aspect | Specification |
| :--- | :--- |
| Learning objective | Compute active, reactive and apparent power, and kWh energy for resistive and inductive loads (`IND-04`, `IND-11`) |
| Theory | $P = V \cdot I \cdot \cos\varphi$; $Q = V \cdot I \cdot \sin\varphi$; $S = V \cdot I$; $S^2 = P^2 + Q^2$; energy $E = P \cdot t$ |
| Formulas | As above; power factor $\cos\varphi$ from the load select |
| Inputs | Load select {resistive, inductive}; $V \in [1, 230]$ V; $I \in [0.1, 10]$ A; time step for the kWh register |
| Outputs | $P$, $Q$, $S$, $\cos\varphi$, kWh register advance, power triangle values |
| Boundaries | $V \ge 1$ V; $I \ge 0.1$ A; $\cos\varphi \in \{1, 0.8, 0.6\}$ per load |
| Behaviour | Displays P, Q and S consistent with the selected load and advances the kWh register at a rate proportional to active power (`FR-SIM-010`) |
| Controls | Load select, voltage slider, current slider, reset |
| Calculation engine | `engine/power.ts`, `computePower` |
| Error conditions | None inside the domain |
| Safety | No hazard event; safe mode only |
| Assessment opportunities | `IND-04`, `IND-11` |
| Test cases | `SIMULATION-VALIDATION.md` §4.7 |

### 4.8 Kirchhoff's Laws (`series-parallel` two-loop mode)

| Aspect | Specification |
| :--- | :--- |
| Learning objective | Apply KCL and KVL to a two-loop DC network (`IND-08`) |
| Theory | KCL: sum of currents into a node equals the sum out; KVL: algebraic sum of voltages around a loop is zero |
| Formulas | Node equations and loop equations solved as a linear system; displayed branch currents and loop equations |
| Inputs | Two voltage sources $V_1, V_2 \in [1, 24]$ V; three resistors $R_1, R_2, R_3 \in [10, 10\,000]$ Ω (two-loop topology) |
| Outputs | Per-branch currents, per-loop KVL residual (within tolerance), KCL residual per node |
| Boundaries | $V_i \ge 1$ V; $R_i \ge 10$ Ω; the linear system is always non-singular in the domain |
| Behaviour | Every displayed branch current satisfies KCL and KVL within the stated tolerance (`FR-SIM-004`) |
| Controls | Two voltage sliders, three resistor sliders, topology select |
| Calculation engine | `engine/circuit.ts`, `computeKirchhoff` (two-loop solver) |
| Error conditions | Non-singular by construction; harness clamps all inputs |
| Safety | Safe mode only; no hazard event |
| Assessment opportunities | `IND-08` posttest |
| Test cases | `SIMULATION-VALIDATION.md` §4.8 |

### 4.9 Capacitor Charging and Discharging (`power-energy` extension)

| Aspect | Specification |
| :--- | :--- |
| Learning objective | Describe capacitor charge and discharge through a resistor (RC time constant) |
| Theory | $V_C(t) = V_0 (1 - e^{-t/RC})$ charging; $V_C(t) = V_0 e^{-t/RC}$ discharging; $\tau = R \cdot C$ |
| Formulas | As above; $\tau$ displayed; curve points computed deterministically for the animation |
| Inputs | $V_0 \in [1, 24]$ V; $R \in [10, 10\,000]$ Ω; $C \in [10, 1000]$ µF; switch (charge / discharge) |
| Outputs | $V_C(t)$ curve, $\tau$, time to 63.2 % / 36.8 % |
| Boundaries | $V_0 \ge 1$ V; $R \ge 10$ Ω; $C \ge 10$ µF |
| Behaviour | The curve is computed at fixed time steps from the formula; the animation interpolates between precomputed points, never integrating |
| Controls | Voltage, resistance, capacitance sliders; charge/discharge toggle; reset |
| Calculation engine | `engine/power.ts`, `computeCapacitor` |
| Error conditions | None inside the domain |
| Safety | Safe mode only |
| Assessment opportunities | Optional enrichment; no indicator in v1 |
| Test cases | `SIMULATION-VALIDATION.md` §4.9 |

## 5. Determinism Rules

1. `compute` is a pure function: same input, same serialized output, byte for byte.
2. Every output quantity carries a formula id; the formula panel renders from the same object.
3. Time-dependent scenes (RC curve, kWh register) advance in discrete precomputed steps, never by
   wall-clock integration, so a screenshot at step `n` is reproducible.
4. Tolerance statements (KCL/KVL residual) are engine constants, not UI claims.

## 6. Standards Verification (`BLK-001`)

| Item | Status |
| :--- | :--- |
| IEC 60062 band values | Verified from the standard; encoded verbatim |
| PUIL KHA and voltage-drop values | `REQUIRING SCHOOL VALIDATION` — values match the module content, official clause numbers cited after `BLK-001` closes |
| MCB B-curve trip multiples | `REQUIRING SCHOOL VALIDATION` — default 5× for magnetic trip, adjustable after teacher verification |
| ELCB 30 mA threshold | Standard value; teacher verification recorded when the module is published |

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-05