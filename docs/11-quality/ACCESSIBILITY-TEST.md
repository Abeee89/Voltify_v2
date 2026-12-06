# Accessibility Test

Stage: 8 — Quality and Deployment Planning
Scope: how student-facing pages meet WCAG 2.1 level AA (`NFR-A11Y-001` / `SM-13`) and how that
conformance is proven. The obligations on components come from `docs/05-ux/ACCESSIBILITY.md`
and `SIMULATION-UI-STANDARD.md` §8; this file is the test plan.
Related: `TEST-PLAN.md`, `docs/05-ux/ACCESSIBILITY.md`, `docs/05-ux/COMPONENT-INVENTORY.md`,
`SIMULATION-UI-STANDARD.md` §8.

## 1. Conformance Targets

| Page group | Pages | Level |
| :--- | :--- | :--- |
| Student | dashboard, module view, simulation page, assessment attempt, feedback, tutor panel, notes, flashcards | AA (zero critical/serious automated violations) |
| Teacher | class list, roster, module authoring, question bank, results, heatmap, export | AA where feasible; keyboard-operable without exception |
| Admin | accounts, master data, CP mapping, AI usage | Keyboard-operable; AA for form controls |

`SM-13` is a pass/fail gate: a single critical or serious violation fails the release.

## 2. Automated Audit

| ID | Check | Tool | Run |
| :--- | :--- | :--- | :--- |
| A-01 | Axe scan of every student route with a seeded session | axe-core via Playwright | staging deploy gate and G11 |
| A-02 | Contrast of text and UI components | axe colour-contrast rule + manual spot check | G11 |
| A-03 | Landmarks, headings and page title per view | axe rule set | G11 |
| A-04 | Form labels and error association | axe + manual check of the assessment form | G11 |

An automated violation is triaged: a false positive is recorded with the rule id and the
reason; anything else opens a task in the owning milestone.

## 3. Manual Keyboard and Screen-Reader Pass

| ID | Check | Procedure | Pass condition |
| :--- | :--- | :--- | :--- |
| A-05 | Full keyboard traversal of the student path | Tab through join → dashboard → module → simulation → assessment → feedback | Every control reachable; visible focus; no trap |
| A-06 | Simulation controls by keyboard alone | Stepper/slider keys on each parameter (`SIMULATION-UI-STANDARD.md` §2) | Every parameter adjustable without a pointer |
| A-07 | Mode switch and hazard overlay announced | `ModeSwitch` states text; overlay announced once (`SIMULATION-UI-STANDARD.md` §5, §8) | NVDA on Windows and VoiceOver on macOS report the state change |
| A-08 | Tutor panel keyboard access and collapse | Open, focus the input, type, send, collapse | The collapse control is reachable and focus returns to the trigger |
| A-09 | Reduced motion honoured | OS reduced-motion on; drag a parameter | No travelling particles; values update instantly (`SIMULATION-UI-STANDARD.md` §3) |
| A-10 | Screen-reader reading order of the formula panel | Read the `dl` rows in sequence | Values read after the formula name; units included |

The manual pass is executed on Chrome + NVDA (Windows) and Safari + VoiceOver (macOS) by the
Research Student; the recorded result names the browser, the assistive tech and the date.

## 4. Simulation-Specific Obligations (from SIMULATION-UI-STANDARD.md §8)

- Every scene is an `<svg role="img">` whose accessible description names the current values
  (not just "circuit diagram").
- Every `ParameterControl` over the base control (`CMP-41` over `CMP-09`) is keyboard operable
  and announces its value.
- The hazard overlay never is the only signal: the state change is also conveyed as text
  (`FR-EXTRA-004`).
- Nudging a parameter never moves focus out of the scene group.

## 5. Reporting

Each G11 run appends rows to the milestone test report: automated violations found and
triaged, manual pass results per ID, and any deferred item with its owner and date. `SM-13`
fails the release if a critical or serious violation is open at M12.

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-06