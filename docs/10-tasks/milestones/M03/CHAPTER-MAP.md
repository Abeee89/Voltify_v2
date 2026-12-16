# M03 — Chapter Map

Milestone: M03 — Simulation Engine
Purpose: the chapter boundaries of M03, each independently executable, each with a clear entry
and exit. Chapters follow `MILESTONE-ROADMAP.md` §6 and the task register `TASKS.md` §M03
(T03-001..T03-022).
Related: `IMPLEMENTATION-PLAN.md`, `TASK-BREAKDOWN.md`, `DEPENDENCY-MAP.md`,
`docs/07-simulation/SIMULATION-MODULES.md` §3–§6, `docs/07-simulation/SIMULATION-UI-STANDARD.md`
§1–§6, `docs/02-architecture/MODULE-MAP.md` §1–§4, `docs/03-data/DATA-DICTIONARY.md` §5, §8,
`docs/02-architecture/adr/ADR-0007`.

## 1. Chapter Table

| Chapter | Name | Entry (must already exist) | Exit (done when) | Files touched |
| :--- | :--- | :--- | :--- | :--- |
| C03-01 | Engine core: `units`, `tables`, `types`, clamp, snapshot | M00 scaffold, M01 `platform/db` (for the later chapters only) | ACCEPTED 2026-12-07: `engine/{units,tables,types}.ts` + `harness/{clamp,snapshot}.ts` + `index.ts` export the formatters, the IEC 60062/PUIL tables, the ten input/result types, per-simulation clamps, `toSnapshot`/`snapshotBytes`/`SNAPSHOT_MAX_BYTES` and `engineVersion = '1.0.0'`; U-301 (units) and U-302 (tables) green plus the snapshot, determinism and domain-sweep blocks of `tests/unit/engine/{snapshot,determinism,domain}.test.ts` including I-301/I-302 | `modules/simulation/engine/{units,tables,types}.ts`, `modules/simulation/harness/{clamp,snapshot}.ts`, `modules/simulation/index.ts`, `tests/unit/engine/` |
| C03-02 | Per-simulation engines: eight catalog keys + Kirchhoff and capacitor modes | C03-01 | ACCEPTED 2026-12-07: seven engine files compute every key; 56 hand-calculated fixture assertions of `SIMULATION-VALIDATION.md` §4–§5 plus determinism, domain sweep, snapshot size, catalog parity I-301/I-302 and the import boundary T03-017 green (13 files / 81 tests) | `modules/simulation/engine/{resistor,circuit,protection,cable,meter,wiring,power}.ts`, `tests/unit/engine/` |
| C03-03 | Simulation UI: harness component, registry, page shell, scenes, controls, formula panel, modes, hazard overlay, version chip | C03-01/C03-02 (clamp, compute, snapshot), M00 scaffold (App Router, Tailwind, `components/ui/*`, Motion, Vitest, Playwright) | `app/(student)/siswa/simulasi/[simId]/page.tsx` and `components/simulation/*` (CMP-39..CMP-45) render and compute the six catalog keys that are not meter/wiring; `modules/simulation/registry.ts` is the single key → clamp/compute/defaults dispatch; the three engine corrections of T03-018 green; E-301..E-304 green for those keys | `modules/simulation/registry.ts`, `modules/simulation/engine/{resistor,meter}.ts`, `modules/simulation/harness/clamp.ts`, `components/simulation/*`, `app/(student)/siswa/simulasi/[simId]/page.tsx`, `tests/unit/simulation/`, `tests/e2e/simulation/` |
| C03-04 | Multimeter and wiring scenes (FR-SIM-008, FR-SIM-009) | C03-03 (harness, controls, registry, page shell), C03-02 (`computeMeter`, `computeWiring`) | `MeterScene` (selector, range, probe-error states) and `WiringScene` (one-way/two-way/intermediate, phase-to-neutral fault) render and compute; the meter range clamp is exercised end to end; E-302 covers both; E-305 records the frame trace | `components/simulation/*` (meter and wiring scenes), `tests/e2e/simulation/` |
| C03-05 | Catalog versioning and `OP-SIM-01` `recordAttempt` | C03-03 (registry, page shell), M01 (identity actor, `classes.isEnrolled`, seed runner, `platform/db`), M02 `C02-01` (`learning_modules` as the `module_id` FK target) | `simulations` + `simulation_attempts` tables, one generated migration, the reference-seed step writing the eight rows from the registry, `recordAttempt` guarded and validated; U-319, U-320, I-303..I-307 green; the page reads enablement and enrollment from the catalog | `platform/db/schema/`, `platform/db/migrations/0003_*`, `platform/db/seed/reference.ts`, `modules/simulation/{schema,service}.ts`, `modules/simulation/index.ts`, `app/(student)/siswa/simulasi/[simId]/{page.tsx,actions.ts}`, `tests/unit/simulation/`, `tests/integration/`, `tests/e2e/simulation/`, `docs/10-tasks/PROGRESS.md`, `docs/00-governance/PROJECT-STATUS.md` |

C03-01 and C03-02 carry a state, not an exit to reach: they were built out of order on
2026-12-07 and accepted at G4 for those chapters (`PROJECT-STATUS.md` §5). Only T03-018 touches
their files, and only in the three named places.

## 2. Chapter Boundaries

| Chapter | Includes | Excludes |
| :--- | :--- | :--- |
| C03-01 | `engine/{units,tables,types}.ts`, `harness/{clamp,snapshot}.ts`, `index.ts`, the formatters, tables, types, clamps and snapshot; U-301/U-302 and the snapshot/determinism/domain blocks | the seven per-simulation engines (C03-02), any UI, any database |
| C03-02 | `engine/{resistor,circuit,protection,cable,meter,wiring,power}.ts`, the 56 fixture assertions, determinism, domain sweep, catalog parity I-301/I-302, the import boundary T03-017 | UI, registry, database, `ai-core` |
| C03-03 | the T03-018 corrections, `registry.ts`, `components/simulation/*` (CMP-39..CMP-45) and the six scenes that are not meter/wiring, the page shell, the deep-link state, E-301..E-304 | the catalog table, the seed and `recordAttempt` (C03-05); the meter/wiring scenes (C03-04) |
| C03-04 | `MeterScene`, `WiringScene`, the Tripped state, the meter range clamp end to end, E-302 both scenes, E-305 frame trace | catalog and persistence (C03-05); any change to the accepted engine files beyond T03-018 |
| C03-05 | `simulations` + `simulation_attempts`, migration `0003_*`, the catalog seed, `schema.ts`/`service.ts`, `recordAttempt`, `getSimulationForStudent`, `RD-SIM-01` enablement/enrollment guard, I-303..I-307, E-306, U-319/U-320 | any new scene; the `Tanya AI` control (M07); `learning_events` writes (`OP-ANALYTICS-01`, M08) |

## 3. Executability Notes

- C03-01 and C03-02 are accepted records, not work items. Only the three T03-018 corrections touch
  their files, and the 13 existing engine test files stay unchanged and green.
- C03-03 needs no database and no M02, so it can run before C03-05; C03-04 follows C03-03 because it
  reuses the harness, the controls and the registry.
- C03-05 is the only chapter with a schema change and the only one blocked by M02: it cannot exit
  before `learning_modules` exists for the `simulation_attempts.module_id` FK (R-301), and it
  creates no stub table and no fake FK in the meantime.
- C03-05 is the only chapter whose page read depends on its own tables: C03-03 ships the page with
  the registry as the key source, so the catalog read of C03-05 is one added server-side read
  rather than a page rewrite.
- Every chapter clamps before compute; the engine never sees a raw out-of-range value
  (`SIMULATION-UI-STANDARD.md` §2, U-312's contract).
- A chapter that hits a blocking ambiguity stops and records it per `AGENTS.md` §8 before the human
  decides (`RISKS-AND-BLOCKERS.md` §3).

## 4. Traceability

| Chapter | Roadmap section | Tasks | Acceptance criterion |
| :--- | :--- | :--- | :--- |
| C03-01 | §6 Chapters, C03-01 | T03-001, T03-002, T03-013, T03-017 | FR-SIM-001, FR-SIM-006, FR-SIM-007 verified; 81 tests green |
| C03-02 | §6 Chapters, C03-02 | T03-003, T03-004, T03-005, T03-006, T03-007, T03-008, T03-009, T03-015 | FR-SIM-002–005, FR-SIM-008–010 verified; fixtures exact |
| C03-03 | §6 Chapters, C03-03 | T03-010, T03-011, T03-012, T03-018, T03-019, T03-020 | FR-SIM-001, FR-SIM-002, FR-SIM-003, FR-SIM-006, FR-SIM-007, FR-SIM-008, FR-EXTRA-004 verified for the six keys |
| C03-04 | §6 Chapters, C03-04 | T03-011, T03-016 | FR-SIM-008, FR-SIM-009 verified; frame trace recorded |
| C03-05 | §6 Chapters, C03-05 | T03-014, T03-021, T03-022 | RD-SIM-01, FR-SIM-001, FR-SIM-006 verified; catalog parity and the attempt guards green |

---

Status: DRAFT
Owner: Research Student
Last Updated: 2026-12-16
