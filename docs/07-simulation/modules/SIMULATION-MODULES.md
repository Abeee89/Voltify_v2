# Simulation Modules

Stage: 6 — Simulation
Scope: the module layout and public contract of the simulation subsystem: the engine files, the
harness, the page and component surfaces, and the per-simulation mapping to modules, objectives
and assessments. This is the implementation inventory behind `SIMULATION-ARCHITECTURE.md` §3–§4
and `PROJECT-STRUCTURE.md` §1.
Related: `SIMULATION-ARCHITECTURE.md`, `SIMULATION-ENGINE.md`, `PROJECT-STRUCTURE.md` §1,
`MODULE-MAP.md` §3, `CURRICULUM-MAPPING.md` §2–§3, `SEED-DATA-STRATEGY.md` §3.

## 1. Directory Layout

```
modules/simulation/
├─ engine/
│  ├─ types.ts        shared engine types, formula ids, result flags
│  ├─ units.ts        SI quantities, prefixes, display formatting
│  ├─ resistor.ts     ohm-law, resistor-color-code
│  ├─ circuit.ts      series-parallel, kirchhoff (two-loop solver)
│  ├─ protection.ts   protection-device
│  ├─ cable.ts        cable-sizing
│  ├─ meter.ts        meter-reading
│  ├─ wiring.ts       wiring-installation
│  ├─ power.ts        power-energy, capacitor extension
│  └─ tables.ts       IEC 60062 and PUIL tables
├─ harness/
│  ├─ clamp.ts        clampParams per simulation
│  └─ snapshot.ts     toSnapshot serialization
└─ index.ts           public entry: compute, clampParams, toSnapshot, engineVersion
```

## 2. Public Contract

| Export | Signature intent | Requirement |
| :--- | :--- | :--- |
| `compute<Sim>` | Per-simulation typed compute | `FR-SIM-001` |
| `clampParams<Sim>` | Returns clamped params and clamped-name list | `FR-SIM-006` |
| `toSnapshot()` | Current input + output, ≤ 8 KB | `FR-AI-008`, `OP-AI-04` |
| `engineVersion` | Semantic version per engine file | `RD-SIM-01`, `OP-SIM-01` |
| `formulaIds` | Trace ids used by the formula panel | `FR-SIM-006` |

Import boundary (`PROJECT-STRUCTURE.md` §2): `engine/**` imports its own files only — no React,
no database, no AI, no `fetch`.

## 3. Simulation to Engine Mapping

| Simulation key | Engine file | Compute fn | Page component | Requirement |
| :--- | :--- | :--- | :--- | :--- |
| `ohm-law` | `engine/resistor.ts` | `computeOhmLaw` | `OhmLawScene` | `FR-SIM-001` |
| `resistor-color-code` | `engine/resistor.ts` | `computeResistor` | `ResistorScene` | `FR-SIM-002` |
| `series-parallel` | `engine/circuit.ts` | `computeCircuit` | `CircuitScene` | `FR-SIM-004` |
| `power-energy` | `engine/power.ts` | `computePower`, `computeCapacitor` | `PowerScene` | `FR-SIM-010` |
| `meter-reading` | `engine/meter.ts` | `computeMeter` | `MeterScene` | `FR-SIM-008` |
| `cable-sizing` | `engine/cable.ts` | `computeCable` | `CableScene` | `FR-SIM-005` |
| `protection-device` | `engine/protection.ts` | `computeProtection` | `ProtectionScene` | `FR-SIM-003` |
| `wiring-installation` | `engine/wiring.ts` | `computeWiring` | `WiringScene` | `FR-SIM-009` |
| Kirchhoff mode | `engine/circuit.ts` | `computeKirchhoff` | `CircuitScene` (two-loop) | `FR-SIM-004` |
| Capacitor mode | `engine/power.ts` | `computeCapacitor` | `PowerScene` (RC tab) | enrichment |

## 4. Page and Component Surfaces

| Surface | Path / component | Contract |
| :--- | :--- | :--- |
| Simulation page | `app/siswa/simulasi/[simId]` | `RD-SIM-01` view model: engine version, clamped defaults; 404 when disabled or not enrolled |
| Module embed | `components/simulation/SimulationEmbed` (`CMP-84`, M02 mount) → `components/simulation/SimulationHarness` (`CMP-39`, M03) | M02 renders one mount per `module_simulation_links` row with `data-testid="simulation-embed"` and the deep link `/siswa/simulasi/<simId>`; the harness replaces the mount when its catalog lands (`F-138`). Parameter state lives in the URL query string and survives the transition; the snapshot is ≤ 8 KB (`SNAPSHOT_MAX_BYTES`) and computed by the engine, never by the paragraph |
| Scene | `components/simulation/*Scene` (`CMP-40`) | SVG, `role="img"`, description names current values |
| Controls | `CMP-41` `ParameterControl` over `CMP-09` | Native slider/stepper/select, keyboard operable |
| Formula panel | `CMP-42` `FormulaPanel` | `dl` rows from the engine trace |
| Mode switch | `CMP-43` `ModeSwitch` | safe / K3, active mode stated in text |
| Hazard overlay | `CMP-44` `HazardOverlay` | Burnout, trip, overheat; announced once as text |
| Version chip | `CMP-45` `EngineVersionChip` | Engine version in the header |

The M02 mount is the contract boundary: the reading view does not compute, persist or validate
simulation state. M03 C03-05 must render `SimulationHarness` inside the same slot, keep
`/siswa/simulasi/<simId>` addressable, and carry the same parameter values through the
transition. E-203 stays `BLOCKED` until that chapter lands; its unit-level mount contract is
U-209.

## 5. Module and Curriculum Links

| Simulation | Module | TP | Assessment indicators |
| :--- | :--- | :--- | :--- |
| `protection-device` | MOD-01 Keselamatan dan Kesehatan Kerja | TP-01 | IND-01, IND-02 |
| `ohm-law` | MOD-02 Besaran dan Konsep Dasar Kelistrikan | TP-02 | IND-03 |
| `power-energy` | MOD-02 | TP-02 | IND-04, IND-11 |
| `resistor-color-code` | MOD-03 Komponen Pasif dan Material Penghantar | TP-03 | IND-05 |
| `cable-sizing` | MOD-03 | TP-03 | IND-06 |
| `series-parallel` | MOD-04 Rangkaian Listrik Arus Searah | TP-04 | IND-07, IND-08 |
| `meter-reading` | MOD-05 Alat Ukur dan Alat Uji Kelistrikan | TP-05 | IND-09, IND-10 |
| `wiring-installation` | MOD-06 Arus Bolak-Balik dan Penerangan Dasar | TP-06 | — |
| Capacitor mode | MOD-06 | TP-06 | enrichment |

All module and indicator references are provisional while `BLK-001` is open; the mapping is
updated in place when the official document closes the blocker (`CURRICULUM-MAPPING.md` §1).

## 6. Catalog Alignment

| Rule | Detail |
| :--- | :--- |
| Keys | The eight catalog keys of `SEED-DATA-STRATEGY.md` §3 map 1:1 to engine files and page components |
| Topic tags | `dasar-komponen`, `hukum-ohm`, `rangkaian`, `daya-energi`, `pengukuran`, `instalasi`, `proteksi` — the six curriculum topics; the two installation simulations share `instalasi` |
| Version | Each catalog row ships `engine_version = '1.0.0'`, matching `engineVersion`; a changed engine bumps the catalog row, never the key |
| Disabled | A disabled simulation hides but keeps history (`DATA-DICTIONARY.md` §5) |

## 7. Test Obligations

| Test | Expectation |
| :--- | :--- |
| Import boundary | `engine/**` imports only its own files — enforced by the dependency rule test |
| Catalog parity | Eight catalog rows ↔ eight page components, one compute fn each |
| Snapshot size | `toSnapshot()` of every simulation ≤ 8 KB serialized |
| Version parity | Catalog `engine_version` equals the engine constant for every row |
| Module links | Every simulation is linked to exactly one module and the module is enrolled before the page serves |

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-05