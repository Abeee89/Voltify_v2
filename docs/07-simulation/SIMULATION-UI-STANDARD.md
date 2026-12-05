# Simulation UI Standard

Stage: 6 — Simulation
Scope: the interaction and visual contract of every simulation: controls, scene rendering,
animation rules, the formula panel, modes and the accessibility obligations. The contract is
fixed by `WIREFRAME-SPEC.md` §Simulation, `COMPONENT-INVENTORY.md` §4 (CMP-39 … CMP-45) and
`ACCESSIBILITY.md` §6; this document makes the per-simulation surface uniform so the nine areas
share one interaction language.
Related: `WIREFRAME-SPEC.md` §Simulation, `COMPONENT-INVENTORY.md` §4, `ACCESSIBILITY.md` §6,
`DESIGN-SYSTEM.md` §6, `FR-SIM-006`, `FR-SIM-007`, `FR-EXTRA-004`, `SIMULATION-ENGINE.md`.

## 1. Page Layout

| Region | Content | Mobile order | Desktop placement |
| :--- | :--- | :--- | :--- |
| Header | Back link, simulation name, engine version chip (`CMP-45`) | 1 | Sub-header, full width |
| Scene | SVG scene, aspect ratio 4:3, one focusable group with arrow-key parameter nudge | 2 | Left column, 7 of 12 columns, sticky at its top |
| Controls | One control per parameter: label, live value in `measure`, slider or stepper | 3 | Right column, 5 of 12 columns |
| Mode switch | `Mode aman` and `Mode K3`, active mode stated in text (`CMP-43`) | 4 | Above the controls on desktop |
| Formula panel | One row per quantity: formula, substitution, result (`CMP-42`) | 5 | Right column below the controls |
| Actions | `Tanya AI tentang Simulasi Ini`, `Simpan catatan` | 6 | Right column footer |

## 2. Control Contract

| Rule | Detail |
| :--- | :--- |
| Native controls | Every parameter is a native `range` input, stepper or select (`CMP-09`, `CMP-41`); no custom drag surface |
| Keyboard | Arrows step one increment, `Home` and `End` reach the bounds, `PageUp`/`PageDown` a larger step (`ACCESSIBILITY.md` §6) |
| Accessible name | Label, unit and current value are one accessible name; the value is announced politely |
| Live region | One polite live region per simulation, at most four announcements per second while dragging, once per key press |
| Clamping | A parameter out of range is clamped and named (`Nilai dibatasi ke batas aman`); the engine never sees a raw out-of-range value |
| Focus | The scene is one focusable group; arrow keys nudge the active parameter, focus never wanders |

## 3. Scene and Animation

| Rule | Detail |
| :--- | :--- |
| Rendering | SVG for circuits, meter faces, switch positions and component internals; Canvas only where the particle count exceeds the SVG budget (ADR-0007) |
| Motion | Motion (`motion/react`) transitions between engine states; the engine result is the state, animation only interpolates |
| Particle flow | Current flow speed and density proportional to $I$; travelling particles disabled in reduced-motion mode (values update instantly) |
| Event overlays | Burnout, trip and overheat overlays (`CMP-44`) run only in hazard mode; the event is announced once as text, never only as an overlay |
| Print | The simulation prints its current numeric reading and formula panel (`DESIGN-SYSTEM.md` §Print) |
| Scene description | `role="img"` with a description naming the current values, plus the text values in the panel (`CMP-40`) |

## 4. Formula Panel

| Rule | Detail |
| :--- | :--- |
| Source | Rows come from the engine result trace (`ADR-0007`); the panel and the animation cannot disagree |
| Row shape | One `dl` row per quantity: formula, substitution, result, unit (`CMP-42`) |
| Example | `I = V / R = 9,0 / 220 = 40,9 mA` |
| Live | A parameter change updates the scene, the values and the panel in the same frame |
| Math | KaTeX for formula rendering; a screen reader reads the row as term-and-value pairs |

## 5. Modes

| Mode | Visual behaviour | Always available |
| :--- | :--- | :--- |
| `Mode aman` | No burnout, trip or overheat visualisations; numeric results and the formula panel fully available | Yes (default) |
| `Mode K3` | Burnout, trip and overheat visualisations enabled; the active mode is stated in text next to the control (`FR-EXTRA-004`) | Yes |

The engine computes identically in both modes; the mode only gates rendering. The mode switch is
a `CMP-08` segmented control with the active value in the accessible name.

## 6. States

| State | Behaviour |
| :--- | :--- |
| Loading | Simulation island loads on demand; the shell shows the title, the engine version and the clamped defaults (`USER-FLOW.md` UF-08) |
| Ready | Controls live, scene rendered from the last engine result |
| Clamped | `Nilai dibatasi ke batas aman`, the clamped value shown and announced |
| Tripped | Protection device or meter fuse state with a reset button; last valid values kept |
| Engine error | `Perhitungan tidak tersedia untuk kombinasi ini`, last valid values kept (`WIREFRAME-SPEC.md` §Simulation states) |
| Disabled | `Simulasi tidak tersedia` when disabled or not enrolled (`RD-SIM-01` 404) |
| Reduced motion | No travelling particles; values update instantly; motion tokens follow `DESIGN-SYSTEM.md` §6 |

## 7. Tutor Handoff

| Rule | Detail |
| :--- | :--- |
| Trigger | `Tanya AI tentang Simulasi Ini` opens the tutor with the current parameters, computed results and module id attached (`FR-SIM-007`, `FR-AI-008`) |
| Snapshot | `toSnapshot()` output, ≤ 8 KB, validated by `OP-AI-04`; the snapshot renders as a compact context chip in the tutor panel (`AI-TUTOR-SPEC.md` §5) |
| Scope | Only simulations linked to an enrolled module offer the action |
| Persistence | The snapshot is stored on the assistant turn that carried it (`chat_messages.simulation_snapshot`) |

## 8. Accessibility Obligations

| Rule | Detail |
| :--- | :--- |
| Keyboard | Every control operable without a pointer (`ACCESSIBILITY.md` §6) |
| Announcement | One polite live region, throttled, announcing the changed quantity |
| Focus | The scene is one focusable group; parameter nudging never moves focus |
| Text alternative | `role="img"` scene description naming current values; the formula panel is real text |
| Motion | Reduced-motion mode disables travelling particles and decorative transitions |
| Contrast | Safety colours (green/yellow/red conductor states) meet WCAG 2.1 AA contrast in text form; colour is never the only signal |
| Reflow | The scene scales with its container; no fixed pixel width; landscape supported (`ACCESSIBILITY.md` §6) |

## 9. Consistency Rules

1. All nine simulations share this document's layout, control and panel contract; a simulation
   that needs a custom interaction must document the deviation here and justify it against the
   accessibility obligations.
2. A quantity's display format comes from `engine/units.ts`; no scene formats a value itself.
3. The same event (trip, burnout, overheat) uses the same overlay and the same announcement text
   in every simulation that can produce it.
4. The engine version chip appears on every simulation surface and matches the catalog row
   (`RD-SIM-01`, `OP-SIM-01`).

## 10. Test Obligations

| Test | Expectation |
| :--- | :--- |
| Keyboard sweep | Every control reachable and operable by keyboard alone (`NFR-A11Y-001`) |
| Live region throttle | Dragging produces at most four announcements per second |
| Panel agreement | The formula panel row and the animated value agree for every parameter set |
| Reduced motion | Reduced-motion mode has no travelling particles and instant value updates |
| Focus integrity | Nudging a parameter never moves focus out of the scene group |
| Snapshot round-trip | A `Tanya AI` action attaches a snapshot that `OP-AI-04` accepts |

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-05