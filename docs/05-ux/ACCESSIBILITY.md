# Accessibility

Stage: 5 — UX and UI
Scope: the accessibility contract every surface must satisfy: the standard, the structure, the keyboard
model, the form and error behaviour, the simulation controls, motion, reflow and the evidence used to
claim conformance.
Related: `DESIGN-SYSTEM.md` §2 (measured contrast pairs), `RESPONSIVE-DESIGN.md` §9 (width and zoom
checks), `WIREFRAME-SPEC.md` (state coverage), `PRD.md` `NFR-A11Y-001`, `FR-SIM-006`.

## 1. Standard and Obligations

The obligation is `NFR-A11Y-001`: student-facing pages conform to **WCAG 2.1 level AA**, with zero
critical or serious automated violations and keyboard operability of every simulation control. Teacher
and admin surfaces meet the same criteria, because the cost of applying one standard twice is lower
than the cost of auditing two.

| Success criterion | Level | How this interface satisfies it |
| :--- | :--- | :--- |
| 1.1.1 Non-text Content | A | Every SVG carries a text description; a decorative icon is hidden from assistive technology |
| 1.3.1 Info and Relationships | A | Real landmarks, headings, tables, lists and `fieldset` groups; no layout table anywhere |
| 1.3.2 Meaningful Sequence | A | The mobile order of `WIREFRAME-SPEC.md` is the DOM order; CSS never reorders content |
| 1.3.4 Orientation | AA | Landscape is supported on every surface, including the simulation and the attempt |
| 1.3.5 Identify Input Purpose | AA | Sign-in fields carry `autocomplete="username"` and `current-password`; a new secret carries `new-password` |
| 1.4.2 Audio Control | A | No audio plays automatically anywhere in the product |
| 1.4.3 Contrast (Minimum) | AA | Every text pair in `DESIGN-SYSTEM.md` §2 is at or above 4.5:1; the lowest for text on an enabled surface is 5.82, and the 3.81 disabled label is covered by the disabled-control exception of the criterion |
| 1.4.4 Resize Text | AA | Sizes are relative units; 200 % text-only zoom is tested per surface |
| 1.4.10 Reflow | AA | 320 px width produces one column with no two-dimensional scrolling |
| 1.4.11 Non-text Contrast | AA | Control boundaries use `--border-strong` at 3.36:1; only decorative dividers use the subtle tone |
| 1.4.12 Text Spacing | AA | No fixed height on a text container; the layout survives the spacing overrides of the criterion |
| 1.4.13 Content on Hover or Focus | AA | Tooltips are dismissible with `Escape` and never the only source of a label |
| 2.1.1 Keyboard | A | Every action is reachable, including simulation parameters, the heatmap cells and the tutor panel |
| 2.1.2 No Keyboard Trap | A | Dialogs and sheets trap focus deliberately and release it on close; no other component traps |
| 2.1.4 Character Key Shortcuts | AA | The tutor shortcut is a two-key combination, and it can be turned off in the settings sheet |
| 2.2.1 Timing Adjustable | A | The only time limit is the attempt window, which is essential to assessment integrity; the remaining time is always visible and announced once per minute |
| 2.2.2 Pause, Stop, Hide | A | Streaming text has `Hentikan`; nothing else moves or auto-advances |
| 2.3.1 Three Flashes | A | Hazard visuals never flash more than three times per second and never flash the full viewport |
| 2.4.1 Bypass Blocks | A | A skip link is the first focusable element of every shell |
| 2.4.3 Focus Order | A | Focus order follows the visual order; a sheet moves focus in and restores it on close |
| 2.4.4 Link Purpose | A | Link text names its destination; `Baca selengkapnya` alone is not used |
| 2.4.6 Headings and Labels | AA | One `h1`, no skipped level, every input labelled |
| 2.4.7 Focus Visible | AA | A 2 px `--focus` ring with a 2 px offset on every control, never removed |
| 2.5.5 Target Size | AAA | Adopted as a house rule: 44 px minimum, which also satisfies 2.5.8 of WCAG 2.2 at level AA |
| 3.1.1 Language of Page | A | `<html lang="id">` on every page |
| 3.1.2 Language of Parts | AA | An English technical term inside Indonesian prose is marked with `lang="en"`; unit symbols such as `V` and `A` are not |
| 3.2.2 On Input | A | A filter changes the list only after an explicit `Terapkan` action or a deliberate link; a `select` never navigates on change |
| 3.3.1 to 3.3.3 Error Identification, Labels, Suggestion | A / AA | Field-level messages in Indonesian, associated with the input, stating the correction |
| 3.3.4 Error Prevention | AA | Voiding an attempt, archiving a class and deactivating an account are confirmed, named and reversible where the data model allows |
| 4.1.2 Name, Role, Value | A | Every custom control is a native element or carries the required ARIA state |
| 4.1.3 Status Messages | AA | Saves, streamed answers, timer warnings and validation results are announced through a live region |

Two WCAG 2.2 additions are adopted although they are not required by `NFR-A11Y-001`, because they cost
nothing here: **2.4.11 Focus Not Obscured** (a sticky header or bottom bar never covers the focused
element, and the browser scrolls it into view) and **2.5.8 Target Size (Minimum)** (already exceeded
by the 44 px rule).

## 2. Structure and Landmarks

| Rule | Detail |
| :--- | :--- |
| Landmarks | One `banner`, one `main`, one `contentinfo` per page; `nav` elements are labelled (`Navigasi utama`, `Navigasi bawah`, `Bagian modul`) |
| Heading order | One `h1` per page, `h2` per section, `h3` per card; a card title is an `h3` even when it is not visually a heading-sized text |
| Skip link | `Lewati ke konten` is the first focusable element; it becomes visible on focus and scrolls to `main` |
| Lists | Every repetition is a `ul` or `ol`; a card grid is a list, so a screen reader announces `3 dari 12` |
| Tables | A caption, `th` with `scope`, and the mobile card fallback of `RESPONSIVE-DESIGN.md` §5 |
| Document title | `Halaman — E-Learning Dasar Listrik` with the page name in Indonesian; the assessment page adds the item number while an attempt is open |
| Reading order | DOM order equals the mobile order; a CSS grid reorders nothing visually that the DOM does not already order that way |

## 3. Keyboard and Focus

| Context | Keys | Behaviour |
| :--- | :--- | :--- |
| Every page | `Tab`, `Shift+Tab` | Forward and backward through interactive elements in DOM order |
| Navigation | `Enter`, `Space` | Activate; the bottom bar and sidebar are lists of links |
| Overflow menu | `Enter` to open, arrow keys to move, `Escape` to close | Focus returns to the trigger |
| Sheet and dialog | `Escape` closes; `Tab` cycles inside | Focus moves to the first control or the heading, and returns to the trigger on close |
| Tutor | Two-key combination to open, `Escape` to close | The combination is stated in the launcher tooltip and can be disabled in settings |
| Simulation slider | Arrows step, `Home` and `End` reach the bounds, `PageUp` and `PageDown` take a larger step | Each step updates the scene and the formula panel and announces the new value politely |
| Heatmap | Arrow keys move between cells, `Enter` opens the drill-down | The grid is a table, so a reader can also use table navigation |
| Attempt | `1`–`4` select an option, `ArrowLeft` and `ArrowRight` move between items | Shortcuts are documented above the first item; they never fire while a text field has focus |
| Timer and live regions | — | Never a focus target; announcements are polite and never steal focus |

A single-character shortcut is only used inside the attempt, where it is documented, and it is
disabled whenever a text input or the tutor composer holds focus (`2.1.4`).

## 4. Forms and Errors

1. Every input has a visible label; the hint text inside the field is never a substitute for it.
2. Helper text and an error message are linked to the input with `aria-describedby`; the input is
   marked with `aria-invalid` on failure and the message takes the `--danger` tone.
3. Validation runs on the server and is reported per field; the summary of a failed form links to the
   first invalid field and moves focus there.
4. An error never clears the user's input, and a failed submission keeps the scroll position.
5. A required field is stated in text (`Wajib diisi`), not by an asterisk alone.
6. A disabled submit button states why it is disabled in helper text, unless the reason is visible on
   the field itself.
7. The secret fields carry the `autocomplete` hints of §1, so a password manager works and a cue is
   announced.
8. Destructive confirmations repeat the object name and the verb; the safe action holds focus
   (`3.3.4`).

## 5. Colour, Contrast and Meaning

1. Text pairs are fixed by `DESIGN-SYSTEM.md` §2 and are not re-derived per component; the lowest
   ratio for enabled text is 5.82:1, the lowest boundary ratio is 3.36:1, and the disabled label at
   3.81:1 is exempt under `1.4.3`.
2. A state is never colour alone: correctness uses a label (`Benar`, `Salah`) plus an icon, the
   heatmap prints its share in every cell, and a notification count is a number.
3. The focus ring is visible against both `--surface` and `--primary-soft`, because the ring sits on
   a 2 px `--surface` offset.
4. A chart or heatmap is readable in greyscale: five tint steps plus a printed number per cell.
5. A high-contrast user agent setting is respected: meaning does not depend on a background image, a
   shadow or a gradient, and the interface is legible with forced colours because borders carry the
   boundaries.

## 6. Simulation Accessibility (`FR-SIM-006`)

The simulation is the one surface where the requirement names keyboard operability explicitly, so the
contract is stated in full.

| Requirement | Decision |
| :--- | :--- |
| Keyboard operable controls | Every parameter is a native `input[type=range]` or a stepper; no custom drag surface is the only path |
| Named values | A control's accessible name contains the parameter, the current value and the unit, so it reads `Hambatan, 220 ohm` |
| Live updates | One polite live region per simulation reports the changed quantity at most four times per second while dragging, and once per key press |
| Text alternative for the scene | The scene is `role="img"` with a description naming the topology and the current readings; the values are also present as text in the formula panel, so no information exists only inside the graphic |
| Formula and substitution | The formula panel shows the formula, the substituted values and the result as text, which is also the deterministic record (`FR-SIM-005`) |
| Hazard states | A burnout, a trip or an overheat is announced once as text and stated in the panel; the overlay is decorative |
| No flashing | Hazard visuals do not flash the viewport and stay under three flashes per second |
| Reduced motion | Particles do not travel; state changes render instantly; no information is lost |
| Reset | A keyboard-reachable reset restores the documented defaults |
| Embedded instance | The module view embeds the same harness with the same contract; a second live region is never created on the same page |

## 7. Motion, Time and Interruption

| Concern | Decision |
| :--- | :--- |
| Reduced motion | `prefers-reduced-motion: reduce` collapses the durations of `DESIGN-SYSTEM.md` §6 to zero and replaces the panel spring with a fade |
| Streaming text | Announced at sentence boundaries, with `Hentikan` available (`2.2.2`); the composer can be used again as soon as the stream ends or stops |
| Timer | The attempt timer is the only countdown; it is visible as text, turns to the warning tone at five minutes, and announces the remaining time once per minute and at one minute left |
| Automatic refresh | No surface polls; a list refreshes on navigation or on an explicit action |
| Toasts | An error toast does not auto-dismiss; a success toast dismisses after six seconds or on interaction |
| Interruption | A sign-out or a session expiry mid-attempt states that the answers held are submitted by the server's expiry rule, then offers sign-in to view the result |

## 8. Zoom, Reflow and Text Spacing

1. Page zoom to 200 % on a 1024 px viewport reflows to the mobile arrangement; no horizontal scrolling
   of the page body (`1.4.10`).
2. Text-only zoom to 200 % keeps every control usable; a button label may wrap to two lines but the
   control keeps its 44 px height.
3. The spacing overrides of `1.4.12` are applied in the audit: line height 1.5, paragraph spacing
   2 em, letter spacing 0.12 em, word spacing 0.16 em. No content is clipped and no control overlaps
   its neighbour.
4. A simulation scene scales with its container and never requires a fixed pixel width; its values
   remain DOM text, so they scale with the browser setting.
5. Landscape orientation is supported on every surface, including the attempt and the simulation.

## 9. Screen Reader and Language

| Item | Decision |
| :--- | :--- |
| Page language | `<html lang="id">`; the interface and all learning content are Indonesian |
| English terms | A term such as "heatmap" or a configuration key inside Indonesian prose is wrapped with `lang="en"`, so pronunciation is correct |
| Formulas | KaTeX renders with `htmlAndMathml`, giving a MathML branch a screen reader can read; the formula panel repeats the same content as plain text with units |
| Values | `40,9 mA` reads as a value and a unit because the unit is text, not an image or a glyph from an icon font |
| Icons | Decorative icons are `aria-hidden`; an icon-only control carries a name |
| Abbreviations | `MCB`, `ELCB`, `NISN` and `PIN` are expanded once on first use in a page through a `<abbr>` with a title, and are normal words elsewhere |
| Numbers | Tabular figures are visual only; no number is announced character by character |

## 10. Evidence and Known Limits

The automated and manual pass runs as `docs/11-quality/ACCESSIBILITY-TEST.md` (planned, stage 8) for
each milestone that touches the interface, and covers:

1. An automated audit of the student path with zero critical or serious violations, one page at a time
   (`NFR-A11Y-001`).
2. A keyboard-only pass of the six critical journeys: sign-in, join class, read a module, run a
   simulation, take an assessment, ask the tutor.
3. A screen-reader pass of the same journeys with one desktop reader and one mobile reader.
4. A contrast verification that re-measures the pairs of `DESIGN-SYSTEM.md` §2 rather than trusting
   the table.
5. A reflow check at 320 px and at 200 % zoom, and the text-spacing override check of §8.

Known limits, recorded rather than hidden:

| Limit | Consequence | Mitigation |
| :--- | :--- | :--- |
| The circuit scene is a graphic, and a screen reader cannot explore its geometry | A student using a reader cannot visually trace the wiring | The description names the topology and the panel gives every value; the simulation never requires reading the picture to answer |
| KaTeX MathML support differs between readers | A formula may read with unusual phrasing | The plain-text formula panel states the same relation, so the answer never depends on the math rendering |
| No dark theme | A reader who prefers a dark interface sees a light one at high contrast | The light theme already meets AA; a dark theme is deferred in `DESIGN-SYSTEM.md` §10 |
| HV colour-blind feedback for correctness | A red or green tone alone could mislead | Correctness is always labelled, and the heatmap prints its share |

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-05