# Simulation Validation

Stage: 6 — Simulation
Scope: how every simulation proves it is deterministic, mathematically correct and safe to
present to Grade X students. All electrical calculations are validated against hand-calculated
cases; the test cases in this document are the acceptance criteria of `FR-SIM-001`–`FR-SIM-010`.
Related: `FR-SIM-001`–`FR-SIM-010`, `SIMULATION-ENGINE.md`, `SDD.md` §7, ADR-0007,
`SUCCESS-METRICS.md` (SM-09), `DATABASE-CONSTRAINTS.md` §9 (S-08).

## 1. Validation Pyramid

| Layer | Method | Scope |
| :--- | :--- | :--- |
| Formula unit tests | Hand-calculated expectations per formula, boundary values | Every engine file (`SIMULATION-ENGINE.md` §4) |
| Determinism | Same input twice → byte-identical serialized result | Every engine file |
| Domain tests | Out-of-domain input → `EngineDomainError`, never a wrong number | Every engine file |
| Tolerance tests | KCL/KVL residuals within engine constants | `circuit.ts` |
| Table tests | IEC 60062 and PUIL tables match the encoded data row for row | `units.ts`, table modules |
| Frame budget | Drag trace on a mid-range Android device ≤ 16 ms p95 | Render layer (`SM-09`) |
| Accessibility sweep | Keyboard operation of every control | UI layer (`NFR-A11Y-001`) |

## 2. Determinism Procedure

1. Every `compute` fixture runs twice in the same process and in a fresh process; the two
   serialized results must be byte-identical.
2. Time-dependent scenes (RC curve, kWh register) advance in precomputed discrete steps, so a
   run at step `n` is reproducible across machines.
3. A determinism regression test is part of the engine suite and runs in CI (`ADR-0007`
   §Verification).

## 3. Standards Verification

| Standard | Values | Verification state |
| :--- | :--- | :--- |
| IEC 60062 colour bands | Digits, multiplier, tolerance | Verified from the standard; table test against the encoded data |
| PUIL KHA (NYA/NYM/NYY 1.5–16 mm²) | Ampacity at 30 °C | `REQUIRING SCHOOL VALIDATION` — values match module content; official clause cited after `BLK-001` |
| PUIL voltage-drop limits | 5 % lighting, 4 % power | `REQUIRING SCHOOL VALIDATION` |
| MCB B-curve magnetic multiple | 5× | `REQUIRING SCHOOL VALIDATION` — adjustable after teacher verification |
| ELCB leakage threshold | 30 mA | Standard value; teacher verification recorded on module publication |

## 4. Test Cases per Simulation

### 4.1 Ohm's Law

| Case | Input | Expected |
| :--- | :--- | :--- |
| Basic | $V = 9$ V, $R = 220$ Ω | $I = 40.909$ mA |
| Round | $V = 10$ V, $R = 100$ Ω | $I = 100$ mA |
| Power derived | $V = 12$ V, $R = 24$ Ω | $I = 0.5$ A, $P = 6$ W |
| Boundary | $V = 1$ V, $R = 10$ Ω | $I = 100$ mA (domain minimum) |
| Domain | $V = 0$ V | `EngineDomainError` |
| Determinism | Any pair, twice | Byte-identical result |

### 4.2 Series and Parallel Circuits

| Case | Input | Expected |
| :--- | :--- | :--- |
| Series | $V = 12$ V, $R = 100 + 200 + 300$ Ω | $R_{eq} = 600$ Ω, $I = 20$ mA, per-resistor $V$ = 2, 4, 6 V |
| Parallel | $V = 12$ V, $R = 100 \| 200 \| 400$ Ω | $R_{eq} = 57.14$ Ω, branch currents 120, 60, 30 mA |
| Mixed | $V = 24$ V, $(R_1 \| R_2) + R_3$ | $R_{eq}$ by the topology rule, KCL residual = 0 |
| KCL | Any set | Node residual ≤ 1e-9 A |
| KVL | Any loop | Loop residual ≤ 1e-9 V |
| Domain | $R = 0$ Ω in a parallel branch | Harness clamps, engine asserts |

### 4.3 Resistor Color Code and Power Rating

| Case | Input | Expected |
| :--- | :--- | :--- |
| 4-band | brown-black-red-gold | $R = 1\,000$ Ω ± 5 % |
| 5-band | red-violet-black-black-brown | $R = 270$ Ω ± 1 % |
| 6-band | brown-black-red-gold + temp coeff | Value and tolerance as 4-band, temp coeff displayed |
| Safe current | $R = 100$ Ω, $P_{rated} = 0.25$ W | $I_{max} = 50$ mA |
| Burnout | $V = 12$ V, $R = 100$ Ω, $P_{rated} = 0.25$ W | $P = 1.44$ W > rated → burnt flag, no numeric error |
| Table | Every band combination | Matches IEC 60062 row for row |

### 4.4 Digital Multimeter

| Case | Input | Expected |
| :--- | :--- | :--- |
| Correct mode | V DC, 9 V across the circuit | Reading 9.00 V |
| Range overload | 250 V measured in the 200 mV range | Range-valid flag false, no numeric reading |
| Probe error | Voltage measured in Ω mode | Meter-fuse failure flag, reading suppressed (`FR-SIM-008`) |
| Probe error | Current measured in parallel | Same fuse-failure behaviour |
| Safe mode | Probe error in safe mode | Correct reading shown; no fuse visualisation |

### 4.5 Electrical Protection

| Case | Input | Expected |
| :--- | :--- | :--- |
| Thermal trip | $I = 1.5 \cdot I_n$ sustained | Trip after the bimetal delay from the thermal curve |
| Magnetic trip | $I \ge 5 \cdot I_n$ | Instant trip (`FR-SIM-003`) |
| ELCB | Leakage ≥ 30 mA | ELCB trip |
| ELCB below | Leakage 20 mA | No trip |
| Reset | Trip then reset | Device returns to closed state, counter retained |
| Delay monotonic | Higher overload | Shorter delay (curve table, deterministic) |

### 4.6 Cable Sizing

| Case | Input | Expected |
| :--- | :--- | :--- |
| Safe combo | $I_b = 10$ A, NYA 2.5 mm², 20 m, 220 V | $\Delta V\%$ within 5 %, verdict safe |
| Ampacity fail | $I_b = 40$ A, NYA 1.5 mm² | $I_b > I_z$ → unsafe, violated inequality named |
| Voltage-drop fail | $I_b = 10$ A, NYA 1.5 mm², 150 m | $\Delta V\% > 5$ % → unsafe |
| Rule verdict | $I_b \le I_n \le I_z$ | Verdict computed and displayed (`FR-SIM-005`) |
| Table | Every section × cable type | Matches the encoded KHA table |

### 4.7 Power and Energy

| Case | Input | Expected |
| :--- | :--- | :--- |
| Resistive | $V = 230$ V, $I = 5$ A, $\cos\varphi = 1$ | $P = 1150$ W, $Q = 0$ var, $S = 1150$ VA |
| Inductive | $V = 230$ V, $I = 5$ A, $\cos\varphi = 0.8$ | $P = 920$ W, $Q = 690$ var, $S = 1150$ VA |
| Triangle | Same load | $S^2 = P^2 + Q^2$ within tolerance |
| kWh register | $P = 1000$ W for 1 h step | Register advances 1.0 kWh (`FR-SIM-010`) |

### 4.8 Kirchhoff's Laws

| Case | Input | Expected |
| :--- | :--- | :--- |
| Two-loop | $V_1 = 12$ V, $V_2 = 6$ V, $R_1 = R_2 = R_3 = 100$ Ω | Branch currents satisfy KCL and KVL; residuals ≤ 1e-9 |
| Symmetry | $V_1 = V_2$, equal resistors | No circulating current |
| Determinism | Same inputs twice | Identical branch currents |

### 4.9 Capacitor Charging and Discharging

| Case | Input | Expected |
| :--- | :--- | :--- |
| Time constant | $R = 1\,000$ Ω, $C = 100$ µF | $\tau = 100$ ms |
| Charge at $\tau$ | $V_0 = 10$ V | $V_C(\tau) = 6.32$ V (63.2 %) |
| Discharge at $\tau$ | Same | $V_C(\tau) = 3.68$ V (36.8 %) |
| Steady state | $t = 5\tau$ | $V_C = V_0$ within tolerance |
| Steps | Fixed step list | Every point equals the closed-form value |

## 5. Hand-Calculated Fixtures

| Rule | Detail |
| :--- | :--- |
| Source | Each fixture above is computed by hand (or by a symbolic formula) before the engine exists; the fixture is the expectation |
| Precision | Comparisons use a documented epsilon per quantity (e.g. 1e-9 A for residuals, 3 significant figures for displayed values) |
| Fraction | No fixture derives its expected value from the engine under test |
| Review | Fixtures are reviewed with the engine file before the milestone closes |

## 6. Error Conditions

| Error | Raised when | Response |
| :--- | :--- | :--- |
| `EngineDomainError` | Input outside the declared domain | Harness clamps first; a raw violation fails the test, never renders a wrong number |
| `EngineCombinationError` | No valid result for the combination | UI shows `Perhitungan tidak tersedia untuk kombinasi ini`, last valid values kept |
| Catalog mismatch | `engine_version` differs from the catalog | `OP-SIM-01` rejects with `VALIDATION_FAILED` |

## 7. Safety Verification

| Item | Verification |
| :--- | :--- |
| Hazard mode gating | Burnout/trip/overheat overlays appear only in hazard mode (`FR-EXTRA-004`) — state-machine test per simulation |
| Event announcement | Every event has a text announcement, never an overlay alone (`ACCESSIBILITY.md` §6) |
| Reset semantics | Tripped states always expose a reset; the reset restores the last valid configuration |
| Wrong-number prohibition | No error path ever returns a plausible-looking wrong value; it returns a flag or an exception |

## 8. Test Obligations

| Test | Expectation |
| :--- | :--- |
| Full fixture sweep | Every row of §4 passes in the engine unit suite |
| Determinism pair | Two runs of every fixture byte-identical |
| Domain sweep | Every boundary value from §4 passes; out-of-domain throws |
| Table integrity | IEC 60062 and PUIL tables row-verified against the encoded data |
| Frame trace | Drag trace ≤ 16 ms p95 on a mid-range Android device (`SM-09`) |
| Keyboard sweep | Every control operable by keyboard alone (`NFR-A11Y-001`) |
| Version check | A stale `engine_version` is rejected by `OP-SIM-01` |

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-05