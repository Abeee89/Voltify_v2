# M03 — Task Breakdown

Milestone: M03 — Simulation Engine
Purpose: the executable task list for M03, derived from `TASKS.md` §M03 (T03-001..T03-022) and
the chapters of `CHAPTER-MAP.md`. Each task is one bounded unit of work with its own exit
evidence.
Related: `IMPLEMENTATION-PLAN.md`, `CHAPTER-MAP.md`, `TEST-PLAN.md`, `DEPENDENCY-MAP.md`,
`docs/07-simulation/SIMULATION-MODULES.md` §2–§6, `docs/07-simulation/SIMULATION-UI-STANDARD.md`
§2–§6, `docs/04-api/API-SPEC.md` §6, §12, `docs/03-data/DATA-DICTIONARY.md` §5, §8,
`docs/02-architecture/adr/ADR-0007`.

## 1. Task Register

Chapter column: `C03-03/04` is the single chapter cell T03-011 carries in `TASKS.md`; the task
delivers the C03-03 scenes and the two C03-04 scenes.

| ID | Chapter | Task | Steps (summary) | Exit evidence |
| :--- | :--- | :--- | :--- | :--- |
| T03-001 | C03-01 | Engine core: `units.ts`, `tables.ts`, `types.ts` | Delivered 2026-12-07: SI quantities and formatters; IEC 60062 and PUIL tables; the ten input/result types, `EngineDomainError`, `NO_FLAGS`, `formulaIds`; exported through `index.ts` | U-301, U-302 green; accepted at G4 |
| T03-002 | C03-01 | Clamp and snapshot harness (`clamp.ts`, `snapshot.ts`) | Delivered 2026-12-07: `BOUNDARIES` per key, `clamp<Sim>` returning `{ params, clampedNames }`, `toSnapshot`, `snapshotBytes`, `SNAPSHOT_MAX_BYTES = 8 KB`, stable key order | snapshot/determinism/domain blocks green; accepted at G4 |
| T03-003 | C03-02 | `engine/resistor.ts` (ohm-law, color code) | Delivered 2026-12-07: `computeOhmLaw`, `computeResistor` with IEC band parsing, tolerance, `iMax`, burnout flag | U-303 fixtures green; accepted at G4 |
| T03-004 | C03-02 | `engine/circuit.ts` (series-parallel + Kirchhoff) | Delivered 2026-12-07: `computeCircuit` for series/parallel/mixed with KCL/KVL residuals, `computeKirchhoff` two-loop solver | U-304, U-305 fixtures green; accepted at G4 |
| T03-005 | C03-02 | `engine/protection.ts` (MCB thermal/magnetic, fuse, ELCB) | Delivered 2026-12-07: thermal-curve interpolation, magnetic multiple, ELCB 30 mA, `tripState`/`tripType`/`tripDelay` and the `reset` input | U-306 fixtures green; accepted at G4 |
| T03-006 | C03-02 | `engine/cable.ts` (ampacity + voltage drop) | Delivered 2026-12-07: KHA lookup by section and cable type, voltage-drop percentage, `I_b ≤ I_n ≤ I_z` verdict, 220/380 V limits | U-307 fixtures green; accepted at G4 |
| T03-007 | C03-02 | `engine/meter.ts` (multimeter modes + probe-error) | Delivered 2026-12-07: `METER_RANGES` per mode, display resolution, range-overload and probe-error fuse flags | U-308 fixtures green; accepted at G4 |
| T03-008 | C03-02 | `engine/wiring.ts` (one/two-way + intermediate) | Delivered 2026-12-07: three topologies, switch states, lamp state, phase-to-neutral fault detection | U-309 fixtures green; accepted at G4 |
| T03-009 | C03-02 | `engine/power.ts` (P/Q/S, kWh register, capacitor) | Delivered 2026-12-07: `computePower` (P, Q, S, triangle residual, kWh register advance) and `computeCapacitor` (τ, charge, discharge) | U-310 fixtures green; accepted at G4 |
| T03-010 | C03-03 | Simulation page shell (`/siswa/simulasi/[simId]`, RD-SIM-01) | 1. `app/(student)/siswa/simulasi/[simId]/page.tsx` resolves the key from `modules/simulation/registry.ts`; 2. header with name and `EngineVersionChip` (CMP-45); 3. deep-link parameter state from the M02 embed contract (FR-LEARN-004) seeds the controls; 4. loading/ready/error states of `SIMULATION-UI-STANDARD.md` §6; 5. C03-05 adds the catalog-backed enablement and enrollment guard as one added read | E-301, E-304 green; page renders the six C03-03 keys |
| T03-011 | C03-03/04 | Scene components (SVG, `role="img"`) | 1. C03-03: `OhmLawScene`, `ResistorScene`, `CircuitScene` (two-loop capable), `PowerScene` (capacitor tab), `CableScene`, `ProtectionScene`; 2. C03-04: `MeterScene` (mode, range, probe-error, fuse) and `WiringScene` (one-way, two-way, intermediate, fault); 3. every scene is one focusable group, `role="img"`, description naming the current values; 4. Motion interpolates between engine results and never recomputes | E-301 scene/value/panel agreement; E-302 covers both C03-04 scenes |
| T03-012 | C03-03 | Controls + formula panel + mode switch + hazard overlay + chip | 1. `ParameterControl` (CMP-41) over the native control of CMP-09, one per parameter; 2. `FormulaPanel` (CMP-42) from the engine trace only; 3. `ModeSwitch` (CMP-43) safe/K3 with the active mode in text; 4. `HazardOverlay` (CMP-44) only in K3, announced once; 5. `EngineVersionChip` (CMP-45) in the header | E-301 (panel agrees, chip `1.0.0`), E-303 (modes) green |
| T03-013 | C03-01 | Snapshot for `Tanya AI` (≤ 8 KB, OP-AI-04) | Delivered 2026-12-07 engine-side: `toSnapshot()` with stable key order and `snapshotBytes`; the payload contract check lands with the C03-03 surface | I-301/I-302 green (accepted); U-317 green at C03-03; the control itself is `NOT RUN (M07)` |
| T03-014 | C03-05 | Catalog + `engineVersion` parity (OP-SIM-01, RD-SIM-01) | 1. page reads the catalog row for the key (enablement, `engine_version`); 2. a disabled row or a non-enrolled student answers `RD-SIM-01` 404; 3. the version chip renders the catalog version and must equal the registry constant; 4. history of a disabled row stays readable in the table | E-306 green; U-313 and I-303 prove the parity |
| T03-015 | C03-02 | Hand-calculated fixtures for all 9 areas | Delivered 2026-12-07: 56 fixture assertions across `SIMULATION-VALIDATION.md` §4.1–§4.9 with the documented tolerances | U-303..U-310 green; accepted at G4 |
| T03-016 | C03-04 | Frame-budget trace instrumentation | 1. Playwright spec under `tests/e2e/simulation/` driving a parameter drag; 2. CDP CPU throttling ×4 on the dev build; 3. input-to-frame p95 ≤ 16 ms measured over the drag samples; 4. the method and its limit written into the spec comment; 5. the device-farm regression gate stays M11 `T11-002` | E-305 green with the limit recorded, or `PARTIAL` with the reason if the trace cannot run |
| T03-017 | C03-01 | Engine import-boundary lint rule (engine/** self only) | Delivered 2026-12-07: `tests/unit/engine/boundary.test.ts` asserts `engine/**` imports only sibling engine files and that `harness`/`index` import `engine`, never the reverse; C03-03/05 extend it to the new `registry.ts`/`schema.ts`/`service.ts` sitting beside `engine/` and `harness/` | boundary test green; accepted at G4; extended without loosening the rule |
| T03-018 | C03-03 | Engine corrections required by the UI (6-band resistor parse, meter range clamp, protection `reset`) | 1. write U-314/U-315/U-316 red under `tests/unit/simulation/`; 2. six-band parse in `modules/simulation/engine/resistor.ts`: digit bands `slice(0, -3)`, multiplier at `length - 3`, tolerance at `length - 2`, `tempcoPpm` from `IEC_TEMPCO` at `length - 1` (four- and five-band sets unchanged, `tempcoPpm` null); 3. `clampMeter` in `modules/simulation/harness/clamp.ts` clamps `rangeIndex` to `METER_RANGES[mode].length - 1`; 4. `clampProtection` returns `reset: raw.reset === true`; 5. re-run the 13 existing engine test files unchanged | U-314, U-315, U-316 green and the existing 81 tests green |
| T03-019 | C03-03 | Simulation registry: catalog constant + per-simulation clamp/compute/defaults dispatch | 1. `modules/simulation/registry.ts` holds `SIMULATION_CATALOG` with one entry per key (`key`, `name`, `topicTag`, `engineVersion`, `defaults`, `clamp`, `compute`) per `SIMULATION-MODULES.md` §3/§6; 2. `getSimulation(key)` is the single dispatch; 3. the file stays pure (no React, no DB) so the C03-05 seed and the unit tests import it; 4. the key → scene component map lives with the scenes | U-313 green; every key's defaults clamp with an empty `clampedNames` |
| T03-020 | C03-03 | Harness interaction layer: live-region throttle, clamped/error/tripped states, reduced motion, deep-link state | 1. `SimulationHarness` (CMP-39) owns clamp-before-compute and the state machine; 2. the live-region throttle helper announces ≤ 4 times per second while dragging and exactly once per key press, naming the changed quantity; 3. clamped, engine-error, reduced-motion and deep-link states of `SIMULATION-UI-STANDARD.md` §6; 4. parameter state survives the transition from the module embed | U-318, E-302, E-303 green |
| T03-021 | C03-05 | `simulations` + `simulation_attempts` schema, migration, catalog seed, version parity | 1. Drizzle tables per `DATA-DICTIONARY.md` §5/§8 and `DATABASE-DESIGN.md` §2 (`simulations`: `key`, `name`, `engine_version`, `description`, `topic_tag`, `is_enabled`; `simulation_attempts`: `id`, `student_id`, `simulation_id`, `module_id`, `engine_version`, `params`, `result`); 2. `drizzle-kit generate` → migration `0003_*`; 3. reference-seed step in `platform/db/seed/reference.ts` writes eight rows from the registry, idempotent via `seededUuid`; 4. `SIMULATION_CATALOG`, `recordAttempt` and `getSimulationForStudent` exported through `modules/simulation/index.ts` | U-319, I-303, I-306 green; migration applies to the disposable branch |
| T03-022 | C03-05 | `OP-SIM-01` `recordAttempt`: payload schema, version/enablement/enrollment guards, insert, 8 KB bound | 1. `modules/simulation/schema.ts`: Zod payload `simulation_key`, `module_id?`, `params`, `result`, `engine_version` with the 8 KB bound per field (U-320); 2. `modules/simulation/service.ts` `recordAttempt(actor, input)`: key exists in the catalog, `engine_version` equals the row's, the row is enabled, the `module_id` is one the student is enrolled in through `classes.isEnrolled`; refusals `VALIDATION_FAILED`/`FORBIDDEN`; 3. one insert into `simulation_attempts`, response `{ attempt_id }`; 4. no `learning_events` write (`OP-ANALYTICS-01` is M08); 5. the page action wires the call | U-320, I-304, I-305, I-307 green |

## 2. Acceptance per Task

### 2.1 Requirement coverage per task

| Task | Requirement |
| :--- | :--- |
| T03-001 | FR-SIM-001 |
| T03-002 | FR-SIM-006 |
| T03-003 | FR-SIM-002 |
| T03-004 | FR-SIM-004 |
| T03-005 | FR-SIM-003 |
| T03-006 | FR-SIM-005 |
| T03-007 | FR-SIM-008 |
| T03-008 | FR-SIM-009 |
| T03-009 | FR-SIM-010 |
| T03-010 | FR-SIM-006 |
| T03-011 | FR-SIM-002, FR-SIM-003, FR-SIM-004, FR-SIM-005 |
| T03-012 | FR-SIM-006, FR-EXTRA-004 |
| T03-013 | FR-SIM-007 |
| T03-014 | RD-SIM-01 |
| T03-015 | FR-SIM-001 |
| T03-016 | NFR-PERF-002 |
| T03-017 | FR-SIM-001 |
| T03-018 | FR-SIM-002, FR-SIM-003, FR-SIM-008 |
| T03-019 | FR-SIM-001, FR-SIM-006 |
| T03-020 | FR-SIM-006, FR-LEARN-004 |
| T03-021 | RD-SIM-01 |
| T03-022 | FR-SIM-001, FR-SIM-006 |

### 2.2 Passes when

| Task | Passes when |
| :--- | :--- |
| T03-001 | U-301/U-302 green; the formatters, tables and types are the ones the engine files import |
| T03-002 | every key has boundaries; `clamp` returns clamped params plus the clamped names; the snapshot is ≤ 8 KB |
| T03-003 | the ohm-law and color-code fixtures reproduce the hand-calculated values within tolerance |
| T03-004 | series, parallel and mixed give the documented currents; KCL/KVL residuals ≤ 1e-9; the two-loop solver is symmetric and deterministic |
| T03-005 | thermal delay, magnetic trip and the 30 mA ELCB threshold match the table; a trip is a state flag, not a numeric error |
| T03-006 | voltage drop percentage and the `I_b ≤ I_n ≤ I_z` verdict match the fixtures for both nominal voltages |
| T03-007 | each mode reads the correct value; range overload and probe errors suppress the reading with the fuse flag |
| T03-008 | each topology computes its lamp and switch states; the phase-to-neutral fault is reported |
| T03-009 | P/Q/S and the triangle residual match the fixtures; the kWh register advances discretely; τ, charge and discharge match |
| T03-010 | the page resolves every C03-03 key from the registry, renders the header and honours the deep-link state; no raw out-of-range value reaches the engine |
| T03-011 | every scene is `role="img"` with a description naming current values; the scene, the values and the panel agree for every parameter set |
| T03-012 | the panel rows come from the engine trace only; K3 overlays appear only in K3 and are announced once; the chip shows the catalog version |
| T03-013 | the `OP-AI-04` payload carries the catalog key and the engine version and serializes ≤ 8 KB for every key |
| T03-014 | the chip version equals the catalog row; a disabled or unenrolled key answers 404 while its history remains |
| T03-015 | every `SIMULATION-VALIDATION.md` §4–§5 case passes with its documented tolerance |
| T03-016 | the recorded p95 is ≤ 16 ms under the stated method, or the trace is `PARTIAL`/`NOT RUN` with its reason and the M11 owner named |
| T03-017 | the boundary test fails if any `engine/**` file imports React, the database, AI, `fetch` or a module outside `engine/` |
| T03-018 | the six-band fixture yields 1 000 Ω / ±1 % / 50 ppm; a `vac` index of 9 clamps to 3 without throwing; `reset: true` clears a trip; the 81 accepted tests stay green |
| T03-019 | eight keys ↔ eight compute functions ↔ one version; the seed and the page both read the same constant |
| T03-020 | ≤ 4 announcements per second while dragging, one per key press; clamp, error, tripped and reduced-motion states behave as `SIMULATION-UI-STANDARD.md` §6 states; the deep link restores the parameter state |
| T03-021 | the migration applies to the disposable branch; the eight seeded rows match the registry; a rerun writes no duplicate row |
| T03-022 | a matching attempt writes exactly one row; a mismatch, an unknown key, an oversized payload, a foreign `module_id` and a teacher caller are refused without a write |

## 3. Task Status

Per `TASKS.md` §2: a task becomes `DONE` only when the milestone's Definition of Done is met and
the closure report is signed; a passing implementation without the closure signoff is
`IN PROGRESS`. M03 is not closed: G4's 2026-12-07 signoff covers C03-01/C03-02 only.

| Rows | State on entry | Note |
| :--- | :--- | :--- |
| T03-001, T03-002, T03-013, T03-017 | `DONE` as delivered engine evidence | C03-01 articles accepted at G4; T03-013 receives U-317 at C03-03 |
| T03-003..T03-009, T03-015 | `DONE` as delivered engine evidence | C03-02 articles accepted at G4 |
| T03-010, T03-011, T03-012, T03-016 | `BLOCKED` on the M00 scaffold in `TASKS.md`; return to `OPEN`/`IN PROGRESS` when C03-03 opens | the scaffold landed 2026-12-14; the register text is rewritten at build time by the chapter that executes them |
| T03-014 | `PARTIAL` | engine-side parity green (I-301/I-302); the page-level guard lands with C03-05 |
| T03-018..T03-022 | `OPEN` | appended by this plan set; they start with their chapter |

Chapter status follows the same rule: C03-03, C03-04 and C03-05 stay `OPEN` until their exit
conditions of `CHAPTER-MAP.md` §1 are met.

---

Status: DRAFT
Owner: Research Student
Last Updated: 2026-12-16
