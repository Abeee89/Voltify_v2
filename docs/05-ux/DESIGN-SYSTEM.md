# Design System

Stage: 5 — UX and UI
Scope: the tokens, type scale, spacing, elevation, motion and interaction states every screen uses.
Values are normative: a component that needs a value outside this table adds a token here first.
Stack is fixed by `TECH-STACK.md` (Tailwind CSS, shadcn/ui, Motion, KaTeX, SVG); this document
decides how those primitives are themed, not which primitives are used.
Related: `COMPONENT-INVENTORY.md` (components built from these tokens), `RESPONSIVE-DESIGN.md`
(breakpoints and scaling), `ACCESSIBILITY.md` (the contrast and motion obligations these tokens
satisfy).

## 1. Principles

1. One accent colour carries "this is the action". Everything else is neutral, so a page has at
   most one filled button in view.
2. Indonesian text sets the measure. Labels are short, sentences are one idea, and nothing relies on
   English abbreviations.
3. Numbers are engineering values. Every measured quantity uses tabular figures and a named unit, so
   a column of values lines up and a student can compare readings without re-reading units.
4. Colour never carries meaning alone. A state is always colour plus text plus, where relevant, an
   icon.
5. Motion explains a change of state, never decorates it. A user who reduces motion loses no
   information.
6. Density is deliberate: the student surface is airy, the teacher table surface is compact, and
   both share the same tokens with a different spacing step.

## 2. Colour Tokens

One light theme ships in version 1. Every pair below is a measured WCAG 2.1 contrast ratio computed
from the sRGB values with the standard relative-luminance formula; the ratio in the last column is
the value the pair must keep.

| Token | Value | Used for | Measured pair | Ratio |
| :--- | :--- | :--- | :--- | :--- |
| `--surface` | `#FFFFFF` | Page and card background | text on surface | 16.51 |
| `--surface-muted` | `#F5F7FA` | Section bands, table header, inset panels | text on muted | 15.39 |
| `--surface-disabled` | `#E7EBF0` | Disabled control background | disabled text on it | 3.81 |
| `--border-subtle` | `#D5DCE5` | Decorative dividers only, never a control boundary | — | 1.38 |
| `--border-strong` | `#7E8E9F` | Input, card and table boundaries | border on surface | 3.36 |
| `--text` | `#12202E` | Body and heading text | on surface | 16.51 |
| `--text-muted` | `#4A5A6A` | Secondary text, captions, units | on surface / on muted | 7.09 / 6.61 |
| `--text-disabled` | `#6B7785` | Disabled label | on disabled surface | 3.81 |
| `--primary` | `#0B5FA5` | Primary action, active navigation, links | on surface | 6.57 |
| `--primary-hover` | `#094C84` | Primary hover and pressed | on-primary on it | 8.83 |
| `--primary-soft` | `#EAF2FA` | Selected row, active tab background | primary on it / text on it | 5.82 / 14.61 |
| `--on-primary` | `#FFFFFF` | Label on a filled primary control | on primary | 6.57 |
| `--success` | `#166534` | Correct answer after close, saved state | on surface / on soft | 7.13 / 6.81 |
| `--success-soft` | `#F0FDF4` | Success banner background | success on it | 6.81 |
| `--warning` | `#92400E` | Expiring code, time under five minutes | on surface | 7.09 |
| `--warning-soft` | `#FFF4E5` | Warning banner background | text on it | 15.19 |
| `--danger` | `#B91C1C` | Wrong answer after close, destructive action, field error | on surface / on soft | 6.47 / 5.91 |
| `--danger-soft` | `#FEF2F2` | Error banner background | danger on it | 5.91 |
| `--focus` | `#0B5FA5` | Focus ring and focus border | on surface | 6.57 |

Rules that follow from the table:

1. `--border-subtle` may separate blocks but never outlines an input, a checkbox or a card that is
   itself interactive; those use `--border-strong` so the boundary reaches 3:1.
2. `--text-muted` on `--surface-muted` stays at 6.61, which leaves room for the smallest caption
   size without dropping under 4.5:1.
3. Text on a filled control is always `--on-primary`; no state uses white text on `--warning` or
   `--success`, because those tones are used as text on a soft background instead.
4. A soft background is never used behind another soft background; one tint per surface.
5. Chart series use the four semantic tones plus `--primary` and `--text-muted`, and every series is
   also labelled, so the chart remains readable in greyscale.

Token declaration shape (Tailwind reads the same custom properties, so one declaration drives
utilities and raw CSS):

```css
:root {
  --surface: #FFFFFF;
  --text: #12202E;
  --primary: #0B5FA5;
  --focus: #0B5FA5;
  /* remaining tokens follow the table above */
}
```

## 3. Typography

| Token | Family | Weight | Size mobile / desktop | Line height | Used for |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `--font-sans` | System UI stack (`ui-sans-serif`, `system-ui`, `Segoe UI`, `Roboto`, `Arial`) | 400 | — | — | All interface text |
| `--font-mono` | `ui-monospace`, `SFMono-Regular`, `Consolas` | 400 | — | — | Measurements, codes, CSV column names |
| `display` | sans | 700 | 28 / 36 | 1.15 | Page title on a dashboard |
| `h1` | sans | 700 | 24 / 30 | 1.2 | One per page |
| `h2` | sans | 600 | 20 / 24 | 1.3 | Section heading |
| `h3` | sans | 600 | 18 / 20 | 1.4 | Subsection, card title |
| `body` | sans | 400 | 16 / 16 | 1.6 | Prose and labels |
| `body-strong` | sans | 600 | 16 / 16 | 1.6 | Emphasis inside prose, table key column |
| `small` | sans | 400 | 14 / 14 | 1.5 | Captions, helper text, table cells |
| `caption` | sans | 600 | 12 / 12 | 1.4 | Units, badges, overline labels |
| `measure` | mono | 500 | 16 / 16 | 1.4 | Any computed electrical value, tabular figures |

Rules:

1. No webfont is downloaded. The system stack avoids a render-blocking request on the school link
   (`NFR-PERF-001`) and renders Indonesian Latin text correctly on every supported platform.
2. KaTeX fonts load only on a page that contains a formula, and formulas render with
   `output: htmlAndMathml` so the MathML branch is available to a screen reader.
3. Body text never goes below 16 px; `small` is for secondary text only, never for prose.
4. A computed value is set in `measure` with `font-variant-numeric: tabular-nums`, its unit in
   `caption` immediately after it with a non-breaking space, so `12,5 V` never wraps between the
   number and the unit.
5. Line length is capped at 68 characters for prose; a table or a simulation may exceed it.
6. Headings carry meaning, not size hops: `h1` once, `h2` per section, `h3` per card. A visual size
   change that is not a heading uses a body token.

## 4. Spacing, Grid and Layout Tokens

| Token | Value | Used for |
| :--- | :--- | :--- |
| `--space-1` | 4 px | Icon to label gap |
| `--space-2` | 8 px | Tight stack inside a badge row |
| `--space-3` | 12 px | Form field to helper text |
| `--space-4` | 16 px | Default gap between related blocks; mobile page padding |
| `--space-5` | 20 px | Card padding on mobile |
| `--space-6` | 24 px | Card padding from tablet up; section gap |
| `--space-8` | 32 px | Gap between page sections |
| `--space-10` | 40 px | Page top padding on desktop |
| `--space-16` | 64 px | Separation before a major page block |
| `--gutter` | 16 / 24 / 24 px | Grid gutter at mobile / tablet / desktop |
| `--page-max` | 1200 px | Content maximum width |
| `--measure-max` | 640 px | Prose column |
| `--control-h` | 44 px | Minimum height of any interactive control |
| `--tap-min` | 44 px | Minimum touch target in both dimensions |

Spacing steps are a 4 px rhythm. A component never invents an in-between value; if 12 px is too
tight and 16 px too loose, the layout is wrong, not the scale.

## 5. Radius, Border and Elevation

| Token | Value | Used for |
| :--- | :--- | :--- |
| `--radius-sm` | 4 px | Badge, checkbox, small chip |
| `--radius-md` | 8 px | Button, input, card |
| `--radius-lg` | 12 px | Sheet, dialog, tutor panel |
| `--radius-full` | 999 px | Avatar, progress dot, pill |
| `--border-w` | 1 px | Every boundary; 2 px for the focus ring |
| `--shadow-1` | `0 1px 2px rgb(18 32 46 / 0.06)` | Card resting on a muted band |
| `--shadow-2` | `0 4px 12px rgb(18 32 46 / 0.10)` | Dropdown, popover, tutor panel |
| `--shadow-3` | `0 12px 32px rgb(18 32 46 / 0.16)` | Dialog and mobile sheet |

Elevation is a depth cue, never the only boundary: every raised surface also has a
`--border-strong` edge, because a shadow is invisible in high-contrast mode and on a projector. The
tutor panel uses `--shadow-2` and sits above the bottom bar; a dialog uses `--shadow-3` and blocks
the page behind it.

## 6. Motion Tokens

| Token | Value | Used for |
| :--- | :--- | :--- |
| `--dur-instant` | 0 ms | State change that must feel immediate: answer selection, key press feedback |
| `--dur-fast` | 120 ms | Hover, focus ring, button press |
| `--dur-base` | 180 ms | Panel open, tab change, accordion |
| `--dur-slow` | 240 ms | Sheet and dialog enter, page-level reveal |
| `--ease-out` | `cubic-bezier(0.2, 0, 0, 1)` | Entering element |
| `--ease-in-out` | `cubic-bezier(0.4, 0, 0.2, 1)` | Moving between two positions |
| `--spring-panel` | Motion spring, stiffness 320, damping 32 | Tutor panel and sheets |

Rules:

1. Animate only `transform`, `opacity` and `filter`. A layout property that must change is animated
   by the simulation canvas at frame budget (`NFR-PERF-002`), not by a UI transition.
2. Nothing animates for longer than 320 ms.
3. `prefers-reduced-motion: reduce` collapses `--dur-fast` through `--dur-slow` to 0 ms and replaces
   the spring with a fade; the simulation keeps its state transitions but drops decorative motion
   and updates readouts instantaneously (`ACCESSIBILITY.md` §7).
4. A toast or a banner appears without motion when it carries an error, so the message cannot be
   missed by an animation that is disabled or interrupted.
5. The tutor stream is not animated per token; text arrives as it is received and the bubble grows.

## 7. Iconography and Illustration

| Element | Rule |
| :--- | :--- |
| Icon set | Inline SVG, 1.75 px stroke, 24 px box, current colour; no icon font, no sprite request |
| Icon-only control | Always has an accessible name; visually hidden text or `aria-label` is mandatory |
| Icon plus label | The label is the action name; the icon is decorative and hidden from assistive technology |
| Sizing | 16 px inside a dense table, 20 px in a button, 24 px in navigation, 32 px in an empty state |
| Illustration | Line drawings built from the same stroke, tinted with `--primary-soft`; never a photographic asset, so no large download |
| Simulation visuals | SVG for circuits, meter faces and switch positions; Canvas only where the particle count exceeds the SVG budget (ADR-0007) |
| Logo | Text wordmark set in `h2` weight; no image asset is required to render the interface |

## 8. Interaction States

Every interactive component defines the same seven states. A component that omits one is
incomplete for review.

| State | Visual rule | Additional requirement |
| :--- | :--- | :--- |
| Default | `--border-strong` boundary, `--text` label | Meets 3:1 boundary and 4.5:1 label |
| Hover | `--primary-hover` for a filled control; `--surface-muted` for a quiet control | Hover never carries information that is absent at rest |
| Focus visible | 2 px `--focus` ring with a 2 px `--surface` offset, on every control and on the tutor panel | Keyboard focus is never removed; `:focus-visible` is used so a pointer press does not ring |
| Active or pressed | One step darker than hover, no size change | The press is visible within 120 ms |
| Selected | `--primary-soft` background plus a left 3 px `--primary` bar | Selection is announced with `aria-selected` or `aria-current` |
| Disabled | `--surface-disabled` background, `--text-disabled` label, no shadow | The control keeps its size; a disabled control states why in helper text when the reason is not obvious |
| Error | `--danger` boundary and `--danger` helper text below the field | The message is associated with the input and the input is marked invalid |

Loading is a state of the control, not a separate component: a button keeps its width, swaps its
label for a spinner plus the present participle (`Menyimpan…`), and is not focusable again until
the result arrives.

## 9. Token Implementation

| Concern | Decision |
| :--- | :--- |
| Source of truth | The custom properties of §2–§6 are declared once in `app/globals.css`: raw tokens on `:root`, then an `@theme` block that maps them to utilities (`bg-surface`, `text-body`, `duration-base`) so a utility and a raw CSS rule read the same value. Tailwind CSS 4 is configured CSS-first, so no `tailwind.config.ts` exists |
| Naming | Tokens are semantic (`--surface`, `--danger`), never a raw hue (`--blue-600`); a hue change edits one line |
| Forbidden | A hard-coded hex value, pixel spacing or duration inside a component; an arbitrary Tailwind value such as `text-[#0B5FA5]` |
| shadcn/ui mapping | The copied primitives are configured to read these tokens; a primitive's default palette is replaced, not supplemented |
| Charts | Series colours come from the same tokens; the heatmap steps are generated as five opacity steps of `--primary` on `--surface-muted`, each with a text label |
| Print | The module reading view prints with `--surface` white, borders kept and shadows removed; the simulation prints its current numeric reading and its formula panel |

## 10. Deferred Decisions

| Decision | Status | Reason |
| :--- | :--- | :--- |
| Dark theme | Deferred past version 1 | No requirement asks for it; a second theme doubles the contrast pairs that must be verified, and the audience uses the interface in a bright laboratory |
| Brand illustration set | Deferred to the first milestone | Line illustrations are produced with the module that first needs one; inventing a set now would create assets with no owner |
| Custom display typeface | Rejected | A webfont costs a blocking request on a 10 Mbps shared link and adds nothing to legibility for this audience |

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-14