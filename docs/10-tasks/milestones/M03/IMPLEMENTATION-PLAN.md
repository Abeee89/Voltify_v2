# M03 — Simulation Engine Implementation Plan

Milestone: M03 — Simulation Engine (G4 at exit)
Stage: 9 — Implementation Planning (prompt `9_plan_implementation.md`)
Scope: the deterministic electrical engine and its UI — `modules/simulation/` (engine, harness,
registry, service), the simulation page `app/(student)/siswa/simulasi/[simId]`, the scene and
control components CMP-39..CMP-45, the two extension modes (Kirchhoff, capacitor), the catalog
tables `simulations` + `simulation_attempts` with their seed and `OP-SIM-01` `recordAttempt`, and
the snapshot ≤ 8 KB for `OP-AI-04` (`MILESTONE-ROADMAP.md` §6).

**Correction carried by this plan set:** the roadmap's §6 line `Gate at exit: G2` is the same
copy-paste literal M02 recorded for its own section; the M03 exit gate is **G4**
(`MILESTONE-ROADMAP.md` §1 table row M03, `TASKS.md` §3, `PROJECT-STATUS.md` §5). The G4 signoff
of 2026-12-07 covers the engine and harness chapters C03-01 and C03-02 only; C03-03..C03-05 remain
open, so nothing in this plan set closes M03. Closure stays with prompt `14_Milestone Closure.md`.

**State on entry:** M03 was built out of order on 2026-12-07. C03-01 (engine core, clamp,
snapshot) and C03-02 (per-simulation engines) are ACCEPTED at G4: `modules/simulation/` holds 13
source files (ten under `engine/`, two under `harness/`, plus `index.ts` — `PROJECT-STATUS.md` §3's
"11" is stale) and `tests/unit/engine/` holds 13 files / 81 tests green, including the 56
hand-calculated fixtures of `SIMULATION-VALIDATION.md` §4–§5. The UI chapters C03-03..C03-05 were
deferred to the M00 scaffold, which landed 2026-12-14 (`PROJECT-STATUS.md` §6); they are the
executable work of this plan.

**Decision for implementer:** the three engine defects T03-018 names are in scope (user decision
2026-12-16) and are fixed inside the accepted C03-01/C03-02 files with their regression tests
written red first (U-314..U-316). The `Tanya AI tentang Simulasi Ini` control is M07's (user
decision 2026-12-16): M03 verifies the `OP-AI-04` payload contract only (U-317) and records the
control `NOT RUN (M07)`. The `simulations` and `simulation_attempts` tables belong to
`modules/simulation` even though the frozen `MODULE-MAP.md` §1 assigns them no owner: §5 of that
document maps every `FR-SIM-*` to `simulation`, and roadmap §6 puts C03-05 inside M03.

## 1. Objective

Deliver M03: eight catalog rows plus the two extension modes render and compute from the accepted
engine, through a page shell and harness that clamp before compute, announce changes accessibly,
and carry parameter state across the module deep link; the catalog tables and `recordAttempt`
persist an attempt with version, enablement and enrollment enforced server-side; the snapshot stays
attachable to `OP-AI-04` at ≤ 8 KB; and the first frame trace is recorded with its method and its
limit. Acceptance: every id of §7 green or explicitly recorded `NOT RUN` with its owning
milestone; the hand-calculated fixtures of `SIMULATION-VALIDATION.md` §4–§5 pass exactly;
`engineVersion` equals every catalog row's `engine_version`; the frame trace p95 ≤ 16 ms on the dev
build under CDP CPU throttling ×4.

## 2. Scope In and Out

|In|Out (later milestones)|
|:---|:---|
|C03-01, C03-02 as accepted records — only the three T03-018 corrections touch their files|any other change to the accepted engine behaviour, boundary or fixture set|
|C03-03 page shell, harness, registry, six scenes, controls, formula panel, mode switch, hazard overlay, version chip|the `Tanya AI tentang Simulasi Ini` control and the tutor panel itself (M07 `T07-004`, `T07-005`)|
|C03-04 `MeterScene` and `WiringScene` (FR-SIM-008, FR-SIM-009)|probe calibration hardware models beyond the documented probe-error states|
|C03-05 `simulations` + `simulation_attempts`, migration, catalog seed, `recordAttempt`, `getSimulationForStudent`|`learning_events` ingestion and `OP-ANALYTICS-01` (M08); the page's `simulation_interaction` event is `NOT RUN (M08)`|
|the `OP-AI-04` payload contract for the snapshot (U-317)|`Simpan catatan` / notes (M09), assessment links on the page (M05)|
|the catalog rows as the page's enablement source (I-306)|the full demo tier beyond the eight catalog rows (M01 seed runner, M14 `T14-002`)|
|frame trace on the dev build under CPU throttling ×4 (E-305)|the mid-range Android regression gate (M11 `T11-002`) and the WCAG audit (M12)|

## 3. Chapters

|Chapter|Name|State|Exit (done when)|
|:---|:---|:---|:---|
|C03-01|Engine core: `units`, `tables`, `types`, clamp, snapshot|ACCEPTED 2026-12-07|`engine/{units,tables,types}.ts` + `harness/{clamp,snapshot}.ts` + `index.ts` export the formatters, the IEC 60062/PUIL tables, the ten input/result types, per-simulation clamps, `toSnapshot`/`snapshotBytes`/`SNAPSHOT_MAX_BYTES` and `engineVersion = '1.0.0'`; U-301 (units) and U-302 (tables) green, and the snapshot, determinism and domain-sweep blocks of `tests/unit/engine/{snapshot,determinism,domain}.test.ts` including I-301/I-302 green|
|C03-02|Per-simulation engines: eight catalog keys + Kirchhoff and capacitor modes|ACCEPTED 2026-12-07|seven engine files compute every key; 56 hand-calculated fixture assertions of `SIMULATION-VALIDATION.md` §4–§5 plus determinism, domain sweep, snapshot size, catalog parity I-301/I-302 and the import boundary T03-017 green (13 files / 81 tests)|
|C03-03|Simulation UI: harness component, registry, page shell, scenes, controls, formula panel, modes, hazard overlay, version chip|OPEN|`app/(student)/siswa/simulasi/[simId]/page.tsx` and `components/simulation/*` (CMP-39..CMP-45) render and compute the six catalog keys that are not meter/wiring; `modules/simulation/registry.ts` is the single key → clamp/compute/defaults dispatch; the three engine corrections of T03-018 green; E-301..E-304 green for those keys|
|C03-04|Multimeter and wiring scenes (FR-SIM-008, FR-SIM-009)|OPEN|`MeterScene` (selector, range, probe-error states) and `WiringScene` (one-way/two-way/intermediate, phase-to-neutral fault) render and compute; the meter range clamp is exercised end to end; E-302 covers both; E-305 records the frame trace|
|C03-05|Catalog versioning and `OP-SIM-01` `recordAttempt`|OPEN|`simulations` + `simulation_attempts` tables, one generated migration, the reference-seed step writing the eight rows from the registry, `recordAttempt` guarded and validated; U-319, U-320, I-303..I-307 green; the page reads enablement and enrollment from the catalog|

Chapter boundary lines (repeated in `CHAPTER-MAP.md` §2):
C03-03 excludes the catalog table, the seed and `recordAttempt` (C03-05) and the meter/wiring
scenes (C03-04); C03-04 excludes catalog and persistence; C03-05 excludes any new scene and the
tutor control.

## 4. Tasks

Task → chapter (`CHAPTER-MAP.md` §4 and `TASK-BREAKDOWN.md` §1 carry the same mapping). Existing
rows keep their register text; T03-018..T03-022 are the five rows appended to `TASKS.md` §1 by this
plan set, which brings the register to the roadmap's `T03-001..T03-022`.

|ID|Chapter|Task|Requirement|
|:---|:---|:---|:---|
|T03-001|C03-01|Engine core: `units.ts`, `tables.ts`, `types.ts`|FR-SIM-001|
|T03-002|C03-01|Clamp and snapshot harness (`clamp.ts`, `snapshot.ts`)|FR-SIM-006|
|T03-003|C03-02|`engine/resistor.ts` (ohm-law, color code)|FR-SIM-002|
|T03-004|C03-02|`engine/circuit.ts` (series-parallel + Kirchhoff)|FR-SIM-004|
|T03-005|C03-02|`engine/protection.ts` (MCB thermal/magnetic, fuse, ELCB)|FR-SIM-003|
|T03-006|C03-02|`engine/cable.ts` (ampacity + voltage drop)|FR-SIM-005|
|T03-007|C03-02|`engine/meter.ts` (multimeter modes + probe-error)|FR-SIM-008|
|T03-008|C03-02|`engine/wiring.ts` (one/two-way + intermediate)|FR-SIM-009|
|T03-009|C03-02|`engine/power.ts` (P/Q/S, kWh register, capacitor)|FR-SIM-010|
|T03-010|C03-03|Simulation page shell (`/siswa/simulasi/[simId]`, RD-SIM-01)|FR-SIM-006|
|T03-011|C03-03/04|Scene components (SVG, `role="img"`)|FR-SIM-002–005|
|T03-012|C03-03|Controls + formula panel + mode switch + hazard overlay + chip|FR-SIM-006, FR-EXTRA-004|
|T03-013|C03-01|Snapshot for `Tanya AI` (≤ 8 KB, OP-AI-04)|FR-SIM-007|
|T03-014|C03-05|Catalog + `engineVersion` parity (OP-SIM-01, RD-SIM-01)|RD-SIM-01|
|T03-015|C03-02|Hand-calculated fixtures for all 9 areas|FR-SIM-001|
|T03-016|C03-04|Frame-budget trace instrumentation|NFR-PERF-002|
|T03-017|C03-01|Engine import-boundary lint rule (engine/** self only)|FR-SIM-001|
|T03-018|C03-03|Engine corrections required by the UI (6-band resistor parse, meter range clamp, protection `reset`)|FR-SIM-002, FR-SIM-003, FR-SIM-008|
|T03-019|C03-03|Simulation registry: catalog constant + per-simulation clamp/compute/defaults dispatch|FR-SIM-001, FR-SIM-006|
|T03-020|C03-03|Harness interaction layer: live-region throttle, clamped/error/tripped states, reduced motion, deep-link state|FR-SIM-006, FR-LEARN-004|
|T03-021|C03-05|`simulations` + `simulation_attempts` schema, migration, catalog seed, version parity|RD-SIM-01|
|T03-022|C03-05|`OP-SIM-01` `recordAttempt`: payload schema, version/enablement/enrollment guards, insert, 8 KB bound|FR-SIM-001, FR-SIM-006|

## 5. Implementation Order

1. **C03-03** — corrections first, then the registry, then the surface.
   1.1 T03-018, tests red first (`tests/unit/simulation/resistor-bands.test.ts`,
   `tests/unit/simulation/meter-clamp.test.ts`, `tests/unit/simulation/protection-reset.test.ts`):
   - 6-band resistor parse: `modules/simulation/engine/resistor.ts` reads the band roles by length —
   for a six-band set the three digit bands are `bands.slice(0, -3)`, the multiplier is
   `bands[bands.length - 3]`, the tolerance `bands[bands.length - 2]` and the temperature
   coefficient `bands[bands.length - 1]` through `IEC_TEMPCO` (four- and five-band sets keep their
   current roles). `ResistorResult` gains `tempcoPpm: number | null` (`null` for four- and
   five-band sets) with one trace row; the `BandSet` union in `engine/types.ts` already admits six
   bands, so no type change is needed there. Fixture: `brown, black, black, brown, brown, red` →
   1 000 Ω, ±1 %, tempco 50 ppm.
   - meter range clamp: `modules/simulation/harness/clamp.ts` `clampMeter` clamps `rangeIndex` to
   `METER_RANGES[mode].length - 1` for the selected mode (vdc 0..4, vac 0..3, ohm 0..4, ma 0..3)
   instead of the hardcoded 0..9, so `computeMeter` never receives an index its mode does not have
   (today `METER_RANGES[mode][rangeIndex]` is `undefined` and the engine throws).
   - protection `reset` passthrough: `clampProtection` returns `reset: raw.reset === true`
   alongside the clamped numeric parameters; today the boolean is dropped by the numeric clamp, so
   the UI's reset button can never clear a trip.
   1.2 T03-019 — `modules/simulation/registry.ts`: `SIMULATION_CATALOG` with one entry per catalog
   key of `SIMULATION-MODULES.md` §3/§6 (`key`, `name`, `topicTag`, `engineVersion`, `defaults`,
   `clamp`, `compute`), and the dispatch the page uses (`getSimulation(key)`). The two extension
   modes are addressed as modes of their keys (`series-parallel` two-loop, `power-energy`
   capacitor). The file stays pure (no React, no DB) so the seed of C03-05 and the unit tests can
   import it; the key → scene component map lives with the scenes.
   1.3 T03-020 — `components/simulation/`: `SimulationHarness` (CMP-39), the scene components
   (CMP-40) `OhmLawScene`, `ResistorScene`, `CircuitScene`, `PowerScene`, `CableScene`,
   `ProtectionScene` (meter and wiring are C03-04), `ParameterControl` (CMP-41) over the native
   slider/stepper/select of CMP-09, `FormulaPanel` (CMP-42) from the engine trace, `ModeSwitch`
   (CMP-43) safe/K3, `HazardOverlay` (CMP-44) and `EngineVersionChip` (CMP-45), plus the
   live-region throttle helper. States of `SIMULATION-UI-STANDARD.md` §6: Loading (title, engine
   version, clamped defaults), Ready, Clamped (`Nilai dibatasi ke batas aman`, value shown and
   announced), Engine error (`Perhitungan tidak tersedia untuk kombinasi ini`, last valid values
   kept) and Reduced motion (no travelling particles, values update instantly); Tripped belongs to
   C03-04 and Disabled to C03-05. Clamp runs before compute for every control event; the engine
   never sees a raw out-of-range value (U-312's contract).
   1.4 T03-010 — `app/(student)/siswa/simulasi/[simId]/page.tsx` (RD-SIM-01) resolves the key from
   the registry, renders the header (name, version chip) and the harness, and honours the deep-link
   parameter state carried by the M02 embed contract (FR-LEARN-004). C03-03 resolves keys from the
   registry only; the catalog-backed enablement and enrollment guard land with C03-05, and the page
   must be built so that guard is a single added read.
   1.5 E-301..E-304 green for the six keys this chapter ships; `npm run typecheck` and
   `npm run lint` green; the 13 existing engine test files byte-unchanged and green.
2. **C03-04** — T03-011 remainder, T03-016. `MeterScene` (mode selector, range select, probe-error
   states and the fuse state, reset reachable by keyboard) and `WiringScene` (one-way, two-way and
   intermediate switch topologies, phase-to-neutral fault) under `components/simulation/`, wired to
   `computeMeter` and `computeWiring` through the registry. The meter range clamp is exercised end
   to end (U-315 plus the control path), the Tripped state of `SIMULATION-UI-STANDARD.md` §6 is
   complete (protection or meter fuse state with a reset button, last valid values kept), and E-302
   covers both scenes' keyboard sweep. E-305 records the frame trace: Playwright with CDP CPU
   throttling ×4 on the dev build, p95 input-to-frame ≤ 16 ms, method and limit written into the
   spec; the device-farm gate stays M11 `T11-002`. The wiring build has no `SIMULATION-ENGINE.md`
   §4.x subsection (R-305): build from `SIMULATION-SPEC-WIRING-INSTALLATION.md` and
   `SIMULATION-MODULES.md` §3 and record the documentation gap as a finding.
3. **C03-05** — T03-021 then T03-022, T03-014. Schema `simulations` and `simulation_attempts` in
`platform/db/schema/` exactly as `DATA-DICTIONARY.md` §5/§8 and `DATABASE-DESIGN.md` §2 define
   them (`simulation_attempts`: `id`, `student_id`, `simulation_id`, `module_id`, `engine_version`,
   `params`, `result`; no timestamp — see R-306), one generated migration `0003_*` via
   `drizzle-kit generate`; the reference-seed step in `platform/db/seed/reference.ts` writes the
   eight catalog rows from the registry (`key`, `name`, `engine_version = '1.0.0'`, `topic_tag`,
   `is_enabled`), idempotent through `seededUuid` like the M01 reference rows. `modules/simulation/schema.ts`
   holds the `OP-SIM-01` Zod payload (`simulation_key`, `module_id?`, `params`, `result`,
   `engine_version`) with the 8 KB bound per field; `modules/simulation/service.ts` implements
   `recordAttempt` (guards: catalog key exists, `engine_version` equals the row's, the row is
   enabled, the `module_id` is one the student is enrolled in through `classes.isEnrolled`;
   refusals `VALIDATION_FAILED`/`FORBIDDEN`; one insert; response `{ attempt_id }`) and
   `getSimulationForStudent` (enabled row + enrollment, `NOT_FOUND` otherwise). The page adds the
   catalog read (enablement, version) and the `actions.ts` server action. T03-014 closes here: the
   page-level catalog parity and the `RD-SIM-01` guard. U-319, U-320, I-303..I-307, E-306 green;
   integration rows run against the disposable Neon branch and are skipped when `DATABASE_URL` is
   absent, exactly like the M01/M02 integration rows.

## 6. Files Expected

|File|Chapter|Purpose|
|:---|:---|:---|
|`modules/simulation/engine/{resistor,meter}.ts`, `modules/simulation/harness/clamp.ts`|C03-03|the three T03-018 corrections (accepted files, corrected in place)|
|`modules/simulation/registry.ts`|C03-03|`SIMULATION_CATALOG` + `getSimulation` dispatch (new)|
|`modules/simulation/{schema,service}.ts`|C03-05|`OP-SIM-01` payload schema, `recordAttempt`, `getSimulationForStudent` (new)|
|`modules/simulation/index.ts`|C03-05|public entry gains the registry constant and the service exports|
|`components/simulation/*`|C03-03/04|CMP-39..CMP-45, the six C03-03 scenes, the C03-04 scenes, the live-region helper (new)|
|`app/(student)/siswa/simulasi/[simId]/{page.tsx,actions.ts}`|C03-03/05|RD-SIM-01 page shell; the `recordAttempt` server action (new)|
|`platform/db/schema/` additions + `platform/db/migrations/0003_*`|C03-05|`simulations`, `simulation_attempts`, generated migration (new)|
|`platform/db/seed/reference.ts`|C03-05|catalog seed step writing the eight rows from the registry|
|`tests/unit/simulation/*.test.ts`|C03-03/05|U-313..U-320 (new)|
|`tests/integration/simulation-*.test.ts`|C03-05|I-303..I-307 (new)|
|`tests/e2e/simulation/*`|C03-03/04/05|E-301..E-306 (new)|
|`docs/10-tasks/PROGRESS.md`, `docs/00-governance/PROJECT-STATUS.md`|C03-05|chapter records (§9)|

## 7. Required Tests

Prefixes per `docs/11-quality/TEST-PLAN.md` §5 (U-, I-, E-). U-301..U-312 and I-301/I-302 already
exist in `tests/unit/engine/` (13 files / 81 tests, accepted at G4) and stay green unchanged; the
ids below are new and never collide with them.

### 7.1 Unit (U-)

|ID|Level|What|Acceptance|
|:---|:---|:---|:---|
|U-313|unit|registry parity: eight keys ↔ eight compute functions ↔ `engineVersion`, and each entry's `defaultParams` clamps cleanly|each catalog key resolves one compute fn and one clamp fn, the version matches, and every `defaultParams` set survives `clamp` with an empty `clampedNames`|
|U-314|unit|six-band resistor fixture (bands `brown,black,black,brown,brown,red` → 1 000 Ω, ±1 %, tempco 50)|the parse reads three digit bands, the multiplier at `length - 3`, the tolerance at `length - 2` and `tempcoPpm` 50; fails on today's `slice(0, -2)` parse|
|U-315|unit|`clampMeter` clamps `rangeIndex` to the selected mode's last range (vdc 0..4, vac 0..3, ohm 0..4, ma 0..3) and never hands `computeMeter` an out-of-range index|an index of 9 under `vac` clamps to 3 and `clampedNames` contains `rangeIndex`; every clamped output computes without throwing|
|U-316|unit|`clampProtection` passes `reset` through unchanged alongside the clamped numeric parameters|`reset: true` survives the clamp and a tripped input computes `tripState: 'closed'`; `reset: undefined` yields `false`|
|U-317|unit|the `OP-AI-04` payload built from `toSnapshot()` for all eight keys is ≤ 8 KB and carries `{ key, params, result }` with the catalog key and engine version|every key serializes under `SNAPSHOT_MAX_BYTES` and the payload names the catalog key and `engineVersion`|
|U-318|unit|live-region throttle helper: at most four announcements per second while dragging, exactly one per key press, the changed quantity named|a burst of drag events yields ≤ 4 announcements in a second, one key press yields exactly one, and each names the changed quantity|
|U-319|unit|catalog seed mapping: registry entry → `simulations` row (`key`, `name`, `engine_version`, `topic_tag`, `is_enabled`) for all eight rows|eight rows map 1:1 to the registry, `engine_version` is `'1.0.0'`, `is_enabled` defaults true|
|U-320|unit|`recordAttempt` Zod schema: unknown key, `engine_version` ≠ `'1.0.0'`, `params`/`result` > 8 KB, non-UUID `module_id` each `VALIDATION_FAILED` on the named field|each malformed payload fails with the error naming the offending field; a valid payload parses|

### 7.2 Integration (I-)

|ID|Level|Scenario|Expected outcome|
|:---|:---|:---|:---|
|I-303|integration|catalog parity and version integrity|the eight seeded rows match the registry and `engineVersion` (SIM-11, SIM-12)|
|I-304|integration|`recordAttempt` for an enrolled student|exactly one `simulation_attempts` row is written and the response is `{ attempt_id }`|
|I-305|integration|version mismatch, unknown key and oversized payload|each refused `VALIDATION_FAILED` and no row written|
|I-306|integration|a disabled catalog row|not served (`RD-SIM-01` 404) while its history stays in `simulation_attempts`|
|I-307|integration|a `module_id` outside the student's enrollment; a teacher calling `recordAttempt`|both refused `FORBIDDEN`; nothing written|

### 7.3 E2E (E-)

|ID|Level|Journey|Expected outcome|
|:---|:---|:---|:---|
|E-301|e2e|drag a parameter on `/siswa/simulasi/ohm-law`|the scene, the values and the formula panel agree; the version chip shows `1.0.0`|
|E-302|e2e|keyboard-only sweep over every control (arrows, Home/End, PageUp/PageDown)|every control operates, focus stays inside the scene group, the live region announces at most four times per second|
|E-303|e2e|safe ↔ K3 mode switch|overlays appear only in K3, the mode is announced once as text, and it is never the only signal|
|E-304|e2e|a parameter beyond its bound|the value is clamped, named (`Nilai dibatasi ke batas aman`) and the engine sees the bound|
|E-305|e2e|frame trace: input-to-frame p95 ≤ 16 ms with CDP CPU throttling ×4 on the dev build|the trace passes, and its method and its limit are recorded in the spec|
|E-306|e2e|the `RD-SIM-01` guard|a not-enrolled student and a disabled key both get 404; an enrolled student records one attempt after an interaction|

## 8. Definition of Done

- Eight catalog rows + two modes render and compute (`MILESTONE-ROADMAP.md` §6 DoD).
- All fixture tests green: the 56 hand-calculated assertions of `SIMULATION-VALIDATION.md` §4–§5
  (U-301..U-312) plus the correction fixtures U-314..U-316.
- The snapshot attaches to `OP-AI-04` (FR-SIM-007): the payload contract is verified by U-317; the
  control itself is M07's and is recorded `NOT RUN (M07)`.
- The frame trace is recorded (p95 ≤ 16 ms, dev build, CDP CPU throttling ×4) with its method and
  its limit; the device-farm gate stays M11 `T11-002`.
- `engineVersion` equals every catalog row's `engine_version`; a disabled row is hidden but keeps
  history.
- The accessibility obligations of `ACCESSIBILITY.md` §6 hold for the shipped scenes.
- Eight `SIMULATION-SPEC-*.md` instances exist (they do) and the frozen contracts are unchanged.
- G4 is signed by the human owner for the whole milestone; M03 closure is prompt 14's.

## 9. Documentation Updates

- `docs/10-tasks/TASKS.md` §1 — the five appended rows, then each M03 row's status at its chapter.
- `docs/10-tasks/PROGRESS.md` — M03 row and one paragraph per chapter.
- `docs/00-governance/PROJECT-STATUS.md` — §1 stage rows, §3 artifact rows (`components/simulation/`,
  schema/migration count, tests), §5 M03 record (including the `harness/` → C03-01 attribution that
  §5 already states against the three file headers).
- `docs/10-tasks/IMPLEMENTATION-LOG.md` — `L-009` for M03.
- `docs/02-architecture/MODULE-MAP.md` — §1 `simulation` row owns `simulations` +
  `simulation_attempts` and depends on `identity` + `platform/db`; §2 one edge `simulation --> identity`;
  §3 contract row gains `recordAttempt`, `getSimulationForStudent`, `SIMULATION_CATALOG`.
- `docs/07-simulation/SIMULATION-ARCHITECTURE.md` §2 — the diagram's `OP-SIM-01 → learning_events`
  label is corrected to `simulation_attempts`, with the analytics event named `OP-ANALYTICS-01`.
- `docs/09-specifications/SIMULATION-SPEC-*.md` — body/`Last Updated` only (never the `Status:` field).
- `docs/13-reports/` — the M03 test report and completion report at closure, not by this plan set.
- Frozen documents stay byte-identical: `AGENTS.md`, prompts `0_*`–`17_*`, `docs/03-data`,
  `docs/04-api`, `docs/12-deployment/ENVIRONMENT-VARIABLES.md`, the M01/M02 plan sets.

## 10. Gate

G4 is the M03 exit gate (roadmap §6's `G2` literal is a typo, corrected here). The 2026-12-07
signoff covers C03-01/C03-02; this plan set raises no new gate. The human approves this plan set
(G10), the chapters execute in the order of §5, and prompt 14 closes the milestone with the test
and completion reports. No deployment of any kind occurs in M03.

---

Status: DRAFT
Owner: Research Student
Last Updated: 2026-12-16
