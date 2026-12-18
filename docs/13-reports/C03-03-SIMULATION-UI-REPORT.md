# C03-03 — Simulation UI

Stage: 5 — Implementation (chapter record, not a milestone closure report)
Scope: chapter C03-03 of milestone M03 (`CHAPTER-MAP.md` §1 row C03-03, `TASK-BREAKDOWN.md`
rows T03-010, T03-011, T03-012, T03-018, T03-019 and T03-020): the simulation page shell, the
pure registry, the SVG scene set, parameter controls, the formula panel, the safe/K3 mode switch,
the hazard overlay, the live region, the version chip and the deep-link state. It does not
implement C03-04's meter/wiring surfaces, C03-05's catalog/`OP-SIM-01` persistence, the M03 test
and completion reports, frame-budget instrumentation, or any milestone acceptance criterion.
Related: `docs/10-tasks/milestones/M03/{CHAPTER-MAP,TASK-BREAKDOWN,TEST-PLAN,IMPLEMENTATION-PLAN}.md`,
`docs/07-simulation/SIMULATION-UI-STANDARD.md`, `docs/07-simulation/SIMULATION-ENGINE.md`,
`docs/09-specifications/SIMULATION-SPEC-*.md`, `docs/10-tasks/IMPLEMENTATION-LOG.md` L-014.

## 1. Deliverables

| File | State | Content |
| :--- | :--- | :--- |
| `modules/simulation/registry.ts` | new | `SIMULATION_CATALOG` (the eight architecture keys in architecture order), `SIMULATION_KEYS`, `getSimulation`, `isSimulationKey`, `getSimulationMode`, `readSimulationSearch`, `buildSimulationSearch`, `formatParameterValue`, `BAND_COLOR_OPTIONS`, `POWER_RATING_OPTIONS`, `SIMULATION_TOPIC_TAGS`; the `ParameterSpec` union (`range`, `select`, `switch`, `bands`) and the clamp/compute/defaults dispatch per mode. Six keys are `available: true`; `meter-reading` and `wiring-installation` are `available: false` until C03-04, with empty parameter lists |
| `modules/simulation/engine/version.ts` | new | `engineVersion = '1.0.0'` as the one source the engine barrel and the registry share; the boundary test forbids the barrel importing `./registry.ts`, so the constant lives inside `engine/` |
| `modules/simulation/engine/resistor.ts` | extended | six-band parse: digits are `bands.length - (sixBand ? 3 : 2)`, multiplier at `length - (sixBand ? 3 : 2)`, tolerance at `length - (sixBand ? 2 : 1)`, temperature coefficient at the last band; `IEC_TEMPCO` lookup, `tempcoPpm` in the result (`null` for 4/5-band), `F-COD-TEMP` trace row, `EngineDomainError` when the sixth band has no tempco value |
| `modules/simulation/engine/types.ts` | extended | `'F-COD-TEMP'` added to `FormulaId`; `ResistorResult.tempcoPpm: number \| null`; no widening of the input/result unions |
| `modules/simulation/harness/clamp.ts` | extended | `clampMeter` imports `METER_RANGES` and clamps `rangeIndex` per mode (`METER_RANGES[mode].length - 1`), naming `rangeIndex` when changed or invalid; `clampProtection` passes the exact `reset: raw.reset === true` boolean |
| `modules/simulation/index.ts` | extended | re-exports `engineVersion` from `./engine/version.ts`; every specifier still resolves under `./engine/` or `./harness/` |
| `components/simulation/simulation-harness.tsx` | new | the client interaction layer: initial state from clamped search/ defaults, mode select, controls, reset, protection reset, clamped banner, engine-error sentence, unavailable sentence, `history.replaceState` URL sync, live region and hazard announcement |
| `components/simulation/parameter-control.tsx` | new | range (linear and logarithmic mappings), select, switch and four/five/six-band selectors; ids `sim-<name>` and per-band `sim-bands-<n>`; keyboard activity feeds the drag/key live-region budget |
| `components/simulation/formula-panel.tsx` | new | `TraceRow[]` to a definition list; every value formatted by `engine/units` (`formatQuantity`, `formatNumber`, `formatPercent`, `formatKwh`), never by a model |
| `components/simulation/mode-switch.tsx` | new | `SimulationSafetyMode = 'safe' \| 'k3'`; two radios named `Mode aman` and `Mode K3`, with the current state exposed as `data-testid="simulation-mode-state"` |
| `components/simulation/hazard-overlay.tsx` | new | pure `hazardFor(key, result)` over the engine's own flags (`burnt`, `tripState`, `overheated`/`verdict`) and the overlay with `data-testid="simulation-hazard-overlay"` |
| `components/simulation/live-region.ts` | new | `createLiveRegion(now?)` with a four-per-second drag budget, an always-published keyboard path and one controller per harness |
| `components/simulation/version-chip.tsx` | new | `data-testid="simulation-version"`, reads `Versi mesin {version}` from the registry definition |
| `components/simulation/simulation-scene.tsx` | new | dispatcher with `data-testid="simulation-scene"`, `data-scene-key` and `data-scene-mode` |
| `components/simulation/scenes/{types,ohm-law,circuit,power,cable,protection,resistor}-scene.tsx` | new | six SVG scenes with `role="img"`, Indonesian `aria-label`/`<title>`, a keyboard target for the primary range and `animateMotion` particles; particles are omitted when reduced motion is requested |
| `app/(student)/siswa/simulasi/[simId]/page.tsx` | new | server component: `requirePageActor('student')` before the catalog lookup, `getSimulation`, `notFound()`, `generateMetadata`, and the harness with `searchParams` and the optional `view` mode |
| `app/(student)/siswa/simulasi/[simId]/not-found.tsx` | new | `Simulasi tidak ditemukan` with a link to `/siswa/modul` |
| `tests/unit/simulation/{resistor-bands,meter-clamp,protection-reset,live-region,registry}.test.ts` | new | U-314 (3), U-315 (3), U-316 (2), U-318 (3), U-313 (6) and U-317 (1 snapshot bound) |
| `tests/e2e/simulation/simulation-ui.spec.ts` | new | E-301..E-304 with the demo student sign-in and a `DATABASE_URL` self-skip |
| no schema/API/AI change | — | no migration, no `platform/` write, no provider call, no new dependency |

## 2. Decisions

| Decision | Reason |
| :--- | :--- |
| The registry is a pure module over `engine/` and `harness/` | The page, the unit tests and the future catalog seed all need one view model. Keeping React, Drizzle and AI out of it preserves the `engine/**` boundary and lets the registry be imported from a server component and a client component alike |
| `engineVersion` lives in `engine/version.ts` | `tests/unit/engine/boundary.test.ts` requires every specifier in `modules/simulation/index.ts` to start with `./engine/` or `./harness/`. A top-level `version.ts` would have forced an exporting barrel outside that rule; the constant is engine metadata, so the engine owns it |
| The registry imports named result types, not `ReturnType<typeof computeX>` | The project style requires explicit public types. The result interfaces already exist in `engine/types.ts`, and naming them keeps the registry signatures readable |
| Six surfaces are available; meter and wiring are explicit placeholders | U-313 must cover all eight catalog keys, while C03-04 owns the multimeter and wiring interactions. `available: false` makes the page render `Simulasi tidak tersedia` instead of a half-built surface, and the two rows carry no parameters that could silently drift |
| Animation is CSS/SVG, not `motion` | `motion` is named in `AGENTS.md` §3 but is absent from `package.json` and the lockfile. Installing it inside a chapter would be an unapproved dependency, so the scenes use SVG `animateMotion` and CSS tokens; reduced motion removes the particles. The divergence is F-164 |
| The hazard overlay reads flags, never physics | `hazardFor` only maps `burnt`, `tripState`/`tripType` and `overheated`/`verdict` that the deterministic engine already produced. The UI cannot turn a safe result into a K3 event, and no LLM is involved |
| Safe mode is the initial mode | `SIMULATION-UI-STANDARD.md` treats K3 content as the opt-in layer. The page starts in `safe`; choosing `Mode K3` reveals the overlay and publishes one live-region warning per distinct hazard |
| URL state is written with `history.replaceState` | The deep link stays shareable without adding a browser-history entry for every slider step. `view` is written only for a non-first mode; unknown or malformed query values are dropped, and the mode's clamp reports a changed value in the banner |
| The page has no index route and no new navigation link | C03-03 owns `/siswa/simulasi/[simId]`; `/siswa/simulasi` would be a second surface without a specified catalog listing. The existing module deep link and the E2E direct paths reach the page |
| `liveRegion.test.ts` uses the extensionless import style of `tests/unit/simulation/` | That directory follows the Vitest/Vite resolver; `tests/unit/engine/` deliberately uses `.ts` specifiers for the Node test runner. Both conventions already existed and were not unified in this chapter |

## 3. Test Evidence

| Check | Command | Result |
| :--- | :--- | :--- |
| Type checking | `npm run typecheck` | PASS — `tsc --noEmit`, no output |
| Linting | `npm run lint` | PASS — exit 0, 0 problems (`eslint app components modules platform tests`) |
| Unit tests | `npm run test:unit` | PASS — 44 files, 291 tests (39 files / 273 before; C03-03 adds five files / 18 cases) |
| Targeted simulation and engine units | `npx vitest run tests/unit/simulation tests/unit/engine` | PASS — 18 files, 99 tests (5 simulation files / 18 tests; 13 engine files / 81 tests) |
| U-313/U-317 registry | included above | PASS — eight keys in order, every mode clamps/computes its defaults without a clamp, both extension modes resolve, the URL round-trips, unknown keys are undefined, every snapshot is ≤ 8 KB |
| U-314 six-band resistor | included above | PASS — six-band value with tempco, four/five-band `tempcoPpm: null`, invalid sixth band refused |
| U-315 meter range clamp | included above | PASS — each mode clamps to its own last range and names `rangeIndex` |
| U-316 protection reset | included above | PASS — the exact boolean reaches the clamp and the result |
| U-318 live region | included above | PASS — four drag messages per second, keyboard always published, an old window cannot suppress a fresh one |
| Integration tests | `npm run test:integration` | PARTIAL — 2 files / 4 tests passed, 8 files / 53 tests skipped because the checkout has no `DATABASE_URL`/`AUTH_SECRET` (KI-2); C03-03 adds no integration scenario |
| Production build | `npm run build` with placeholder `DATABASE_URL` and `AUTH_SECRET` | PASS — exit 0, `.next/BUILD_ID` = `Dvke9MkuMAr7t-T3uYudB`, route table generated under `.next/` |
| E2E discovery | `npx playwright test --list` | PASS — 22 matches in 7 files; the four C03-03 journeys are listed under `simulation/simulation-ui.spec.ts` |
| E-301..E-304 execution | `npm run test:e2e` | NOT RUN — no seeded disposable database; each journey self-skips without `DATABASE_URL` |
| SSR scene smoke (throwaway) | Vitest + `renderToStaticMarkup` over all six available keys | PASS — 2 cases (all scenes contain `Panel rumus`, `simulation-scene` and `Versi mesin 1.0.0`; the Ohm law defaults contain `40,9 mA`); the temporary file was deleted after the run |
| Browser visual check | Playwright/Chromium | NOT RUN — the student page is behind the database-backed sign-in; the SSR smoke and the production build are the local surface evidence |

The production build is not a substitute for interaction evidence. The harness event paths
(mode change, slider key presses, balanced clamp, K3 reveal) are not claimed as executed e2e until
E-301..E-304 run against a seeded branch.

## 4. Findings

| ID | Finding | Resolution |
| :--- | :--- | :--- |
| F-164 | `AGENTS.md` §3 names Motion as a preferred baseline library, but `package.json` and `package-lock.json` contain no `motion` entry | C03-03 does not install an unapproved dependency; the scenes use SVG `animateMotion` and CSS, and `prefers-reduced-motion` removes the moving particles. If the project wants Motion, the dependency decision needs an ADR and an approved install, not a chapter-local `npm install` |
| F-165 | `CircuitResult` inherits `overheated` from `SimFlags`, but `computeCircuit` never sets it; a series/parallel overload therefore cannot raise the K3 overheat overlay | `hazardFor` returns `null` for `series-parallel` rather than inventing a thermal threshold. The engine owns the missing thermal rule; C03-03 does not add physics. The limitation is recorded here and in the milestone report |
| F-166 | The page's deep link is reachable directly, but there is no `/siswa/simulasi` index or navigation entry; a student discovers a simulation only through a module embed or a known URL | C03-05 owns the catalog/read surface and the module link resolution. C03-03 deliberately does not invent a listing page; the direct route and the existing C02-04 `SimulationEmbed` deep link are the contract |

## 5. Security Notes

- **The page guard is server-side.** `requirePageActor('student')` runs before
  `getSimulation` and before any client component is sent. A missing session or a teacher/admin
  session is handled by the existing visitor/guard path, not by hiding a control in the browser.
- **No credential, provider key or model call exists in this chapter.** The registry and all six
  scenes are deterministic functions of the clamped parameters. The only text placed in the live
  region is derived from labels, engine trace rows and formatted numbers.
- **The UI does not trust URL input.** `readSimulationSearch` accepts only the mode's declared
  parameters and only values of the declared kind; unknown keys are ignored and invalid values are
  dropped or clamped. React escapes the rendered values; no raw query string is inserted into
  markup.
- **No HTML injection surface was added.** SVG scenes are static JSX with fixed shapes and
  `animateMotion` paths; there is no `dangerouslySetInnerHTML`, no external `href`, no script and no
  user-authored markup in the harness.
- **The snapshot contract remains bounded.** U-317 asserts every registry snapshot is within
  `SNAPSHOT_MAX_BYTES` (8 KiB), so the C03-05 `OP-AI-04` path has a tested upper bound.

## 6. Known Issues

- **E2E and visual evidence are not run (KI-2).** The four journeys are written and discoverable,
  but the checkout has no `DATABASE_URL`/`AUTH_SECRET`; there is no seeded student to sign in and no
  browser interaction record. The report does not call the UI `DONE` on the strength of the build.
- **Meter and wiring are disabled.** `meter-reading` and `wiring-installation` render the
  unavailable state until C03-04 adds their scenes, controls and engine wiring. The registry rows
  exist so U-313 can cover all eight keys.
- **Series/parallel has no K3 overheat event.** F-165: the engine's `overheated` flag is never
  true for `computeCircuit`, so the overlay cannot fire for that scene. The safe/K3 switch itself
  works; the hazard is simply absent.
- **The catalog is static in C03-03.** The eight definitions and their `engineVersion` are an
  in-memory constant. C03-05 owns the `simulations` table, the seed/catalog parity check,
  enrollment checks and `OP-SIM-01` persistence.
- **Frame-budget instrumentation is still unimplemented.** T03-016 needs Playwright/Android
  emulation; the CSS/SVG particles are not measured in this checkout.
- **`motion` is not installed.** F-164 records the approved-list/lockfile divergence. No
  animation dependency was added to make the scenes work.

## 7. Remaining Work

1. C03-04: add the multimeter and wiring scenes/controls, flip their `available` flag, and cover
   E-302's meter/wiring half. Keep the registry and harness contracts unchanged.
2. C03-05: create the `simulations` catalog and migration, seed the eight definitions, enforce
   version/enablement/enrollment, implement `OP-SIM-01` `recordAttempt` with the 8 KB snapshot
   bound, and run the page-level catalog parity check.
3. Apply the migrations to a disposable Neon branch, seed the demo tier, and run E-301..E-304 and
   the frame trace; record the interaction evidence and the reduced-motion check (KI-2).
4. Decide whether the project adopts Motion (F-164) and, if so, record the dependency decision in
   an ADR before any scene migrates from CSS/SVG.
5. Decide the series/parallel thermal rule or explicitly leave the K3 overlay absent for that
   scene (F-165); the current behavior is documented, not hidden.

---

Status: DRAFT
Owner: Research Student
Last Updated: 2026-12-19