# Simulation Test

Stage: 8 — Quality and Deployment Planning
Scope: the executable test plan for the simulation subsystem: electrical formula validation,
determinism, standards verification, interaction behaviour and the frame budget. The fixtures
and per-simulation cases are defined in `docs/07-simulation/SIMULATION-VALIDATION.md`; this
file wires them to the CI and milestone gates.
Related: `SIMULATION-VALIDATION.md`, `SIMULATION-ENGINE.md`, `SIMULATION-UI-STANDARD.md`,
`docs/02-architecture/PROJECT-STRUCTURE.md` §5, `PERFORMANCE-PLAN.md` P-02.

## 1. Validation Pyramid Applied

| Layer | Tool | Location | Covers |
| :--- | :--- | :--- | :--- |
| Engine unit | Vitest (node) | `tests/unit/engine/` | Every formula, hand-calculated fixtures, boundaries |
| Harness unit | Vitest | `tests/unit/engine/` | `clampParams`, `toSnapshot` size and shape |
| Catalog integration | Vitest + Neon | `tests/integration/` | `OP-SIM-01` version match, `RD-SIM-01` enablement |
| Interaction e2e | Playwright | `tests/e2e/simulation/` | Drag, formula panel, modes, hazard, keyboard |
| Frame trace | Playwright + instrumentation | e2e harness | `P-02` budget |

## 2. Electrical Formula Validation (SIM-01..SIM-09)

Every test case of `SIMULATION-VALIDATION.md` §4.1–§4.9 runs with its exact inputs and the
documented tolerance:

| ID | Case set | Expected |
| :--- | :--- | :--- |
| SIM-01 | Ohm's Law fixtures | Exact values within the stated tolerance |
| SIM-02 | Series-parallel (incl. Kirchhoff two-loop) | Branch currents satisfy KCL/KVL within tolerance |
| SIM-03 | Resistor color code | Resistance and tolerance from band sets incl. 5-band |
| SIM-04 | Multimeter modes | Correct reading per mode; probe-error failure per mode |
| SIM-05 | Protection: MCB thermal/magnetic, fuse, ELCB | Trip delay table and 30 mA ELCB threshold |
| SIM-06 | Cable sizing | Voltage drop % and `I_b ≤ I_n ≤ I_z` verdict |
| SIM-07 | Power/energy | P, Q, S and kWh register advance |
| SIM-08 | Kirchhoff solver | Deterministic for the fixed two-loop topology |
| SIM-09 | Capacitor charge/discharge | Time-constant curve values |

The PUIL KHA/voltage-drop and MCB B-curve values remain `REQUIRING SCHOOL VALIDATION` while
`BLK-001` is open; the fixtures test the encoded values, and the validation marker is lifted
only when the school document replaces them (`SIMULATION-VALIDATION.md` §3).

## 3. Determinism Procedure (SIM-10)

For every engine entry point: run the same input ten times in one process and across two
processes; assert byte-identical results (IEEE-754 determinism, no `Math.random`, no clock
dependence). The procedure is the `SIMULATION-VALIDATION.md` §2 script, executed in CI on
merge to `dev`.

## 4. Catalog and Version Integrity (SIM-11..SIM-13)

| ID | Test | Expected |
| :--- | :--- | :--- |
| SIM-11 | Eight catalog rows ↔ eight engine files, one compute fn each | `SIMULATION-MODULES.md` §6 parity holds |
| SIM-12 | Catalog `engine_version` equals the engine constant per row | `OP-SIM-01` accepts; a mismatch is rejected |
| SIM-13 | `toSnapshot()` ≤ 8 KB serialized for every simulation | Snapshot accepted by `OP-AI-04` |

## 5. Interaction Testing (SIM-14..SIM-18)

| ID | Journey | Asserted |
| :--- | :--- | :--- |
| SIM-14 | Drag each parameter on a mid-range Android emulation | Frame trace p95 ≤ 16 ms (P-02); output tracks the engine |
| SIM-15 | Keyboard-only control of every parameter | Each control operable; focus stays in the scene group |
| SIM-16 | Safe ↔ K3 mode switch | Overlays appear only in K3; the mode is stated in text; overlay is announced once |
| SIM-17 | Clamp at a boundary | The clamped-name list reports the clamped parameter; no numeric error |
| SIM-18 | `Tanya AI tentang Simulasi Ini` | The tutor opens with a snapshot ≤ 8 KB attached (`FR-SIM-007`) |

## 6. Standards Values Checklist

The values of `SIMULATION-ENGINE.md` §3 and §6 are checked at G11: IEC 60062 verbatim rows
against the standard text, PUIL rows against the marker state, and any value that changed
since the last run is diffed and justified. A value whose marker is still `REQUIRING SCHOOL
VALIDATION` is reported as `BLOCKED` by `BLK-001`, never as passed.

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-06