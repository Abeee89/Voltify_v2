# Responsive Design

Stage: 5 — UX and UI
Scope: how every surface adapts from the 360 px minimum viewport to a desktop laboratory monitor, and
what changes at each breakpoint. The student surface is designed at 360 px first, because that is the
device most students hold; the teacher and admin surfaces are designed at 1280 px first, because
those roles work on a laboratory PC.
Related: `DESIGN-SYSTEM.md` §4 (spacing and grid tokens), `WIREFRAME-SPEC.md` (region order per
surface), `ACCESSIBILITY.md` §8 (zoom and reflow), `TARGET-USERS.md` §1 (device and network reality).

## 1. Breakpoints and Supported Targets

| Name | Width | Grid columns | Gutter | Page padding | Sidebar |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `sm` mobile | 360–599 px | 4 | 16 px | 16 px | absent, bottom bar plus sheet |
| `md` tablet | 600–899 px | 8 | 24 px | 24 px | absent, bottom bar plus sheet |
| `lg` laptop | 900–1199 px | 12 | 24 px | 32 px | 240 px persistent |
| `xl` desktop | 1200 px and above | 12 | 24 px | 40 px | 240 px persistent, content capped at 1200 px |

The layout is fluid between breakpoints; nothing is fixed to a device pixel width. The support
matrix is `Chrome and Edge >= 120` and `Android Chrome >= 120` (`NFR-COMPAT-001`), which permits
modern CSS: grid, container queries, `:has()`, `aspect-ratio`, `env(safe-area-inset-*)` and
`prefers-reduced-motion` are all available and used without a fallback layer.

Minimum supported width is 360 px, tested at 360 px exactly, plus 320 px as a defensive check for a
narrow device: at 320 px the bottom bar drops to three destinations and the overflow sheet carries
the rest.

## 2. Layout Grid

1. Content is a single column below 900 px and a 12-column grid from 900 px.
2. A reading surface keeps a 68-character measure inside its grid span, aligned left, never centred,
   so the eye does not move between pages.
3. A form is 400 px wide on desktop, one column on mobile; a form field never spans the full 1200 px.
4. A table gains columns with width: the least important column is dropped from the card fallback,
   never truncated with an ellipsis.
5. Sticky regions: the header on every surface, the section rail on the reading surface, the scene
   and the item status strip on the attempt and simulation surfaces. A sticky region never occupies
   more than 40 % of the viewport height.

## 3. Shell Adaptation

| Element | Below 900 px | 900 px and above |
| :--- | :--- | :--- |
| Navigation | Bottom bar with up to four destinations, overflow sheet for the rest | Left sidebar, all destinations visible, account block at its foot |
| Header | 56 px, menu button opens the navigation sheet, page title shown | 64 px, no menu button, breadcrumb path shown |
| Page title | In the page body | In the page body as an `h1`, with actions in the header row |
| Footer | Product name and version only | Product name, `Bantuan` link, contact and version |
| Tutor | Bottom sheet, opened from a floating launcher above the bar | Right dock, 380 px, page content reflows beside it |
| Settings | Bottom sheet | Right sheet |
| Dialog | Full-width sheet from the bottom | Centred dialog, max 560 px wide |

The bottom bar reserves its own height plus `env(safe-area-inset-bottom)` as page padding, so the
last row of a list is never hidden behind it.

## 4. Surface Adaptation

| Surface | Mobile 360 px | Tablet 600 px | Desktop 900 px and above |
| :--- | :--- | :--- | :--- |
| Sign-in | One column, form fills the width, 24 px side padding | Card 400 px, centred | Card 400 px, centred on a muted band with the wordmark beside it |
| Join class | Code field full width, numeric-friendly keyboard | Card 400 px | Card 400 px |
| Student dashboard | Stacked: greeting, resume card, assessment, module list, quick links | Two columns: resume card and assessment side by side | 12-column grid: content 8, side 4 |
| Module reading | Single column; section rail horizontal and sticky under the header | Same, measure capped at 640 px | Rail 3 of 12 columns sticky; reading column 6; figure or simulation may use 8 |
| Simulation | Scene on top at 4:3, controls stacked under it, formula panel last | Scene and controls stacked, formula panel beside the controls | Scene 7 of 12 sticky; controls and formula panel 5 of 12 |
| Assessment | Stem full width, options as full-width rows, item strip as counts only | Same, with a compact jump list | Stem 8 of 12, item strip 4 of 12 sticky |
| Result and feedback | Score card, four regions stacked, remedial block last | Score and provisional notice side by side | Feedback 8 of 12, remedial 4 of 12 |
| Tutor | Bottom sheet, full width, `max-height` 80 vh | Bottom sheet, 480 px wide, right-aligned | Right dock, 380 px, content reflows |
| Teacher dashboard | Stacked cards, attention list first after the header | Two columns | Class cards 8 of 12, attention list 4 of 12 |
| Analytics | Filter bar stacked, summary cards in one column, heatmap scrolls horizontally with a sticky first column, `Tabel` view recommended | Summary cards in two columns, heatmap full width | Summary cards in three columns, heatmap 8 of 12, drill-down 4 of 12 |
| Admin | Same as the teacher surface | Two columns | Stat cards in three columns, usage card full width |
| Settings | Bottom sheet, blocks stacked | Right sheet 420 px | Right sheet 420 px |

## 5. Tables to Cards

Below 600 px a data table renders as a list of cards. The pattern is fixed, so the same rows look the
same on every surface:

| Slot | Content |
| :--- | :--- |
| Card title | The row's primary identifier, in `body-strong` |
| Secondary line | One line with at most two secondary facts joined by a separator |
| Status | A `CMP-11` badge on the title line |
| Actions | A `CMP-15` overflow menu, with the primary row action also present as a text button |
| Numeric facts | A two-column definition list of label and value, values right-aligned in `measure` |

The table view is not simply hidden: the card list is the only markup below 600 px, so a screen
reader reads five cards rather than a horizontally scrolling table. A table with more than four
columns always gets the card fallback; a table with three or fewer keeps a real table with a
horizontal scroll wrapper, its first column sticky.

## 6. Simulation on a Small Screen

| Concern | Decision |
| :--- | :--- |
| Aspect ratio | The scene keeps a fixed aspect ratio so the page never reflows while a parameter changes |
| Control placement | Parameters are full-width rows under the scene; a stepper is used where a slider would give a 1 px per unit precision that a finger cannot hit |
| Finger target | Every control row is at least 44 px tall, with the label on its own line above the value and the slider below |
| Orientation | Landscape is supported: the scene and the controls sit side by side, and the formula panel moves below |
| Performance | The scene is one SVG tree with transform-only updates and no per-frame DOM creation; the canvas path is used only above the particle threshold (`NFR-PERF-002`) |
| Text | Every value is rendered as DOM text, not drawn into the canvas, so it scales with the browser font size and remains selectable |

## 7. Touch, Pointer and Safe Areas

| Rule | Value |
| :--- | :--- |
| Minimum target | 44 x 44 px for every interactive element, including a table row action and a close button |
| Spacing between targets | At least 8 px, so a mistap does not hit a neighbour |
| Tap highlight | Removed in favour of the pressed state of `DESIGN-SYSTEM.md` §8 |
| Hover-only affordance | Forbidden; anything revealed on hover is also revealed on focus and on press |
| Safe area | Page padding adds `env(safe-area-inset-bottom)` where the bottom bar is present and `env(safe-area-inset-top)` on a full-bleed sheet |
| Gesture | No custom gesture is required to complete any task; a drag on the simulation is an alternative to the arrow keys, never the only path |
| Text selection | Enabled everywhere except on a control surface that consumes the gesture |

## 8. Content, Media and Load Budget

| Concern | Decision | Reason |
| :--- | :--- | :--- |
| Fonts | System stack only; KaTeX fonts load on a formula page | Avoids a render-blocking request on a shared 10 Mbps link |
| Images | Figures are SVG; a raster image is used only if a raster source is unavoidable, and then it is served at two widths in `avif` and `webp` with explicit dimensions | Prevents layout shift and keeps a module page small |
| Simulation bundle | Loaded on demand when the scene enters the viewport or when its page is opened | A module without a simulation downloads no simulation code |
| KaTeX | Loaded per page that contains a formula; the rendered output is server-rendered where the content is static | Formula-heavy pages stay fast and readable without JavaScript |
| Tables and lists | Server-rendered with a bounded page size; no client-side virtualisation | A virtualised list breaks find-in-page and screen-reader order |
| Charts | No chart runtime; the heatmap is a table with tinted cells | One dependency fewer, and the accessible view is the only view |
| Skeleton | Rendered for each region with the height of the loaded content, so cumulative layout shift stays near zero | `NFR-PERF-001` |

## 9. Testing the Adaptation

Every surface is checked at four widths before it is accepted. The check is part of the milestone
test report, not an optional review step.

| Width | Device profile | What must hold |
| :--- | :--- | :--- |
| 360 px | Android Chrome 120, mid-range | No horizontal scroll on the page body, no clipped text, bottom bar not covering the last row, every target 44 px |
| 768 px | Tablet portrait | Two-column surfaces keep their reading order, tables may scroll horizontally with a sticky first column |
| 1024 px | Laboratory PC, 1366 x 768 viewport in practice | Sidebar visible, no persistent bottom bar, tutor dock does not overlap the reading column |
| 1440 px | Laboratory monitor | Content centred within 1200 px, prose measure still 68 characters, no line longer than the reading column |

Browser zoom to 200 % is tested on the student path at 1024 px, where the effective width drops
under 600 px: the layout must reflow to the mobile arrangement rather than clip (`ACCESSIBILITY.md`
§8). Text resized to 200 % in browser settings must not break a card, a table header or the attempt
header.

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-05