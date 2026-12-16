# M03 — Test Plan

Milestone: M03 — Simulation Engine
Purpose: the test run for M03. It follows `docs/11-quality/TEST-PLAN.md` §2 (milestone suite)
and §5 (test ID prefixes U-, I-, E-), and maps the roadmap §6 test strategy — engine unit tests
per formula with fixtures, integration for `OP-SIM-01`/`RD-SIM-01`, e2e drag/panel/mode, and the
keyboard sweep of `NFR-A11Y-001`.
Related: `IMPLEMENTATION-PLAN.md` §7, `CHAPTER-MAP.md`, `TASK-BREAKDOWN.md`,
`docs/11-quality/SIMULATION-TEST.md` §2–§5, `docs/07-simulation/SIMULATION-VALIDATION.md` §2–§5,
`docs/07-simulation/SIMULATION-UI-STANDARD.md` §2, §6, §10, `docs/05-ux/ACCESSIBILITY.md` §6.

## 1. Suite

The accepted engine rows (U-301..U-312, I-301/I-302 in `tests/unit/engine/`, 13 files / 81 tests)
were delivered at G4 on 2026-12-07 and run unchanged in every M03 run; the ids below are the new
tests this milestone adds.

### 1.1 Unit (U-)

| ID | What | Acceptance |
| :--- | :--- | :--- |
| U-313 | registry parity: eight keys ↔ eight compute functions ↔ `engineVersion`, and each entry's `defaultParams` clamps cleanly | each catalog key resolves one compute fn and one clamp fn, the version matches, and every `defaultParams` set survives the clamp with an empty `clampedNames` |
| U-314 | six-band resistor fixture (bands `brown,black,black,brown,brown,red` → 1 000 Ω, ±1 %, tempco 50) | the parse reads three digit bands, the multiplier at `length - 3`, the tolerance at `length - 2` and `tempcoPpm` 50; fails on today's `slice(0, -2)` parse |
| U-315 | `clampMeter` clamps `rangeIndex` to the selected mode's last range (vdc 0..4, vac 0..3, ohm 0..4, ma 0..3) and never hands `computeMeter` an out-of-range index | an index of 9 under `vac` clamps to 3 and `clampedNames` contains `rangeIndex`; every clamped output computes without throwing |
| U-316 | `clampProtection` passes `reset` through unchanged alongside the clamped numeric parameters | `reset: true` survives the clamp and a tripped input computes `tripState: 'closed'`; `reset: undefined` yields `false` |
| U-317 | the `OP-AI-04` payload built from `toSnapshot()` for all eight keys is ≤ 8 KB and carries `{ key, params, result }` with the catalog key and engine version | every key serializes under `SNAPSHOT_MAX_BYTES` and the payload names the catalog key and `engineVersion` |
| U-318 | live-region throttle helper: at most four announcements per second while dragging, exactly one per key press, the changed quantity named | a burst of drag events yields ≤ 4 announcements in a second, one key press yields exactly one, and each names the changed quantity |
| U-319 | catalog seed mapping: registry entry → `simulations` row (`key`, `name`, `engine_version`, `topic_tag`, `is_enabled`) for all eight rows | eight rows map 1:1 to the registry, `engine_version` is `'1.0.0'`, `is_enabled` defaults true |
| U-320 | `recordAttempt` Zod schema: unknown key, `engine_version` ≠ `'1.0.0'`, `params`/`result` > 8 KB, non-UUID `module_id` each `VALIDATION_FAILED` on the named field | each malformed payload fails with the error naming the offending field; a valid payload parses |

### 1.2 Integration (I-)

| ID | Scenario | Expected outcome |
| :--- | :--- | :--- |
| I-303 | catalog parity and version integrity | the eight seeded rows match the registry and `engineVersion` (SIM-11, SIM-12) |
| I-304 | `recordAttempt` for an enrolled student | exactly one `simulation_attempts` row is written and the response is `{ attempt_id }` |
| I-305 | version mismatch, unknown key and oversized payload | each refused `VALIDATION_FAILED`; no row written |
| I-306 | a disabled catalog row | not served (`RD-SIM-01` 404) while its history stays in `simulation_attempts` |
| I-307 | a `module_id` outside the student's enrollment; a teacher calling `recordAttempt` | both refused `FORBIDDEN`; nothing written |

### 1.3 E2E (E-)

| ID | Journey | Expected outcome |
| :--- | :--- | :--- |
| E-301 | drag a parameter on `/siswa/simulasi/ohm-law` | the scene, the values and the formula panel agree; the version chip shows `1.0.0` (FR-SIM-006) |
| E-302 | keyboard-only sweep over every control (arrows, Home/End, PageUp/PageDown) | every control operates, focus stays inside the scene group, the live region announces at most four times per second (FR-SIM-008, FR-SIM-009, NFR-A11Y-001) |
| E-303 | safe ↔ K3 mode switch | overlays appear only in K3, the mode is announced once as text, and it is never the only signal (FR-EXTRA-004) |
| E-304 | a parameter beyond its bound | the value is clamped, named (`Nilai dibatasi ke batas aman`) and the engine sees the bound (FR-SIM-006) |
| E-305 | frame trace under CDP CPU throttling ×4 on the dev build | input-to-frame p95 ≤ 16 ms with the method and its limit recorded in the spec (NFR-PERF-002) |
| E-306 | the `RD-SIM-01` guard | a not-enrolled student and a disabled key both get 404; an enrolled student records one attempt after an interaction (RD-SIM-01) |

### 1.4 Mapping to `SIMULATION-TEST.md` §2–§5

| SIMULATION-TEST row | M03 owner | Note |
| :--- | :--- | :--- |
| SIM-01..SIM-10 | U-301..U-312 (accepted 2026-12-07) | fixtures and the determinism procedure already green |
| SIM-11, SIM-12 | U-313 + I-303 | registry parity and version parity, unit and integration |
| SIM-13 | U-317 | snapshot ≤ 8 KB for every key |
| SIM-14 | E-305 | frame trace, dev build under CPU throttling ×4; the device-farm gate is M11 `T11-002` |
| SIM-15 | E-302 | keyboard-only control of every parameter |
| SIM-16 | E-303 | safe ↔ K3 mode switch |
| SIM-17 | E-304 | clamp at a boundary named in the UI |
| SIM-18 | U-317 | the `OP-AI-04` payload contract; the `Tanya AI` control itself is M07's and is `NOT RUN (M07)` |

## 2. Fixtures and Isolation

- Unit tests are pure node; they import `modules/simulation/registry.ts` and the engine, never the
  database, and never a React component.
- Integration runs against the disposable Neon branch with the M01 demo tier
  (`npm run db:seed:demo -- --allow-demo-host --reset-demo`) plus the catalog rows of the reference
  tier (`npm run db:seed:reference`); it reuses the M01 fixture identifiers (one teacher, two
  students, one class, subject DDTK) and skips when `DATABASE_URL` is absent, exactly like the
  M01/M02 integration rows.
- E2E runs one worker on the dev build through `playwright.config.ts` (`workers: 1`, chromium),
  against the same seeded branch; the frame trace throttles the CPU through CDP inside the spec
  rather than adding a Playwright project, so the trace carries its own method and limit.
- E2E fixtures are seeded, not produced by the test: a key's enablement is flipped directly in the
  catalog for I-306/E-306 and restored afterwards, so no test leaves the catalog disabled.
- The clock is never stubbed for the engine (it is deterministic by construction, U-311); the
  live-region throttle helper (U-318) takes its clock as a parameter so the test asserts the
  throttle without waiting.

## 3. Reporting

Each run is captured in the M03 milestone test report in `docs/13-reports/` at closure (prompt 14)
with the PASS/FAIL/PARTIAL/BLOCKED/NOT RUN/DEFERRED vocabulary of `TEST-STRATEGY.md` §6. A failing
test blocks its chapter until green; a criterion that cannot be measured because a blocker or a
missing dependency is open is reported `BLOCKED` or `NOT RUN` with its owner, never as passed.

## 4. Non-Runs

- `OP-ANALYTICS-01` and the `learning_events` write of a simulation interaction belong to M08, so
  the page's event write is `NOT RUN (M08)`.
- The `Tanya AI tentang Simulasi Ini` control and `OP-AI-04` itself belong to M07 (`T07-004`,
  `T07-005`): M03 verifies the payload contract (U-317) only.
- `SIMULATION-TEST.md` SIM-06's standards checklist runs at G11 and stays `BLOCKED (BLK-001)`: the
  PUIL and IEC values keep their `REQUIRING SCHOOL VALIDATION` marker.
- The mid-range Android frame-trace gate is M11 `T11-002`; E-305 records the dev-build trace and
  its method instead.
- Performance, accessibility and security suites proper run in M11/M12; the M03 contributions are
  E-302/E-303 and the U-317 payload contract.

---

Status: DRAFT
Owner: Research Student
Last Updated: 2026-12-16
