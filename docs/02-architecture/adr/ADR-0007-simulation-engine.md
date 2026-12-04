# ADR-0007: Framework-Free Simulation Engine with Motion and SVG Rendering

Stage: 2 — Architecture
Date: 2026-12-05
Decision status: Recommended, pending G2 approval

## Context

`AGENTS.md` §3 and §4 require deterministic simulation results and forbid delegating electrical
calculation to a model; `PRD.md` `FR-SIM-001` requires one engine whose output is reproducible
and unit-tested. The design reference (`Resume` §2, §5) proposes Motion with SVG and HTML5
Canvas for particle flow, bimetal bending, and heat colour. The devices are low-end Android
phones and laboratory PCs, and `NFR-PERF-002` allows 16 ms per update at p95.

## Decision

- One pure TypeScript engine in `modules/simulation/engine/`, with no React, no database, no AI
  and no `fetch`. Each simulation is one file exporting `compute(input)` returning a typed result
  with every displayed quantity and the flags the animation layer reads.
- Validation and clamping live in the harness (`engine` receives already-valid inputs); the
  engine still asserts its input domain and throws on violation, so a harness defect is caught in
  tests rather than rendered as a wrong number.
- Rendering uses Motion for state transitions and SVG for wire, component and instrument
  geometry. Canvas is permitted only for a scene whose particle count exceeds the SVG budget, and
  only through an approved change to this ADR.
- The formula panel reads the engine's trace, so the displayed steps and the animated result come
  from the same computation and cannot disagree.
- Standard-derived tables (IEC 60062 colour bands, PUIL ampacity and voltage drop) live in the
  engine as explicit data tables. Clause numbers are not cited until the school supplies the
  official documents (`BLK-001`).

## Alternatives Considered

| Alternative | Advantages | Disadvantages | Verdict |
| :--- | :--- | :--- | :--- |
| General physics library (matter.js or similar) | Rigid-body and collision handling free | Not built for circuit semantics; results depend on solver tolerances; hard to prove the displayed number equals the textbook formula | Rejected |
| Canvas-only rendering | Uniform drawing model, high particle counts | Loses DOM semantics, text selection and accessibility; harder to make keyboard-operable controls | Rejected |
| WebGL rendering | Highest particle counts | Unnecessary complexity and a heavy bundle for the device class; no accessibility path | Rejected |
| Server-computed results per parameter change | One implementation of physics | A network round trip per slider movement; fails `NFR-PERF-002` and the offline-tolerant intent | Rejected |
| Pure engine plus Motion and SVG (chosen) | Deterministic, testable, inspectable, accessible, fast enough at this scale | SVG particle counts are bounded; heavy scenes need the Canvas exception | Accepted |

## Consequences

- Positive: engine tests are plain function tests with hand-calculated fixtures; no browser and no
  mock needed.
- Positive: the formula panel is generated from the same trace as the animation, which removes a
  class of "the text says 2 A but the particles move like 4 A" defects.
- Negative: the engine must be duplicated in no other place; any page that needs a quantity calls
  the engine rather than re-deriving it.
- Negative: animation performance depends on discipline in the render layer (memoized results,
  no per-frame computation), which must be reviewed.

## Verification

- Unit tests cover every formula with hand-calculated expectations and boundary values
  (`FR-SIM-001`).
- A frame-timing trace on a mid-range Android device demonstrates `NFR-PERF-002` at p95.
- A determinism test runs the same input twice and compares the serialized result byte for byte.
- Keyboard operation of every control is confirmed for `NFR-A11Y-001`.

## References

`SDD.md` §7; `SYSTEM-ARCHITECTURE.md` §3.3; `PROJECT-STRUCTURE.md` §1–§3;
`PRD.md` `FR-SIM-001`–`FR-SIM-010`; `NFR-PERF-002`; `BLOCKERS.md` `BLK-001`.

---

Status: DRAFT
Owner: Research Student
Last Updated: 2026-12-05