# Component Inventory

Stage: 5 — UX and UI
Scope: the components the interface is composed from, the shadcn/ui primitive each one is built on,
the variants and states it must implement, and the surfaces that use it. A component that is not in
this table is not built; a need met by an existing row adds a variant, not a component.
Related: `DESIGN-SYSTEM.md` (tokens), `WIREFRAME-SPEC.md` (where each component appears),
`ACCESSIBILITY.md` (the obligations repeated in the last column).

## 1. Primitives

Copied from shadcn/ui into `components/ui/` and owned by this repository (`TECH-STACK.md` §1). Each
one reads the tokens of `DESIGN-SYSTEM.md`; a primitive keeps its shadcn API so an upstream fix can
be ported, and its palette, radius and focus ring are replaced by tokens.

| ID | Component | Base | Variants | States | Accessibility note | Used on |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| CMP-01 | `Button` | `button` | primary, secondary, quiet, danger; three sizes | default, hover, focus, pressed, disabled, loading | Keeps its width in the loading state; icon-only use is forbidden here, use CMP-02 | Every surface |
| CMP-02 | `IconButton` | `button` | ghost, outline | same as CMP-01 | Requires an accessible name from a visually hidden label or `aria-label` | Header, close buttons, row actions |
| CMP-03 | `Input` | `input` | text, password with reveal, code | default, focus, invalid, disabled, read-only | `aria-describedby` links the helper and the error text; `aria-invalid` on failure | Forms, filters |
| CMP-04 | `Textarea` | `textarea` | auto-grow up to 8 rows | same as CMP-03 | Character counter is announced only past 80 % of the limit | Notes, question stems, tutor composer; as built in C02-02: label, helper, error and auto-grow, no counter yet |
| CMP-05 | `Select` | `select` | native on mobile, listbox on desktop | default, open, disabled | The native element is kept where a long list is expected, so the platform picker is used | Filters, class and year pickers; as built in C02-02 as the native element only — the desktop listbox is not built (F-148) |
| CMP-06 | `Checkbox` | `checkbox` | single, group | default, checked, indeterminate, disabled | 44 px label target; the label is the whole row | Options, filters, bulk actions |
| CMP-07 | `RadioRow` | `radio` | single choice | default, selected, focus, disabled | The whole row is a label; selection is visible without colour | Assessment options |
| CMP-08 | `Switch` | `switch` | on, off | default, checked, disabled | State is announced as `on` or `off`, never as `checked` alone | Hazard mode, active flags |
| CMP-09 | `Slider` | `range` | single value, stepped | default, dragging, focus, disabled | Native range input; arrow keys step, `Home` and `End` reach the bounds | Simulation parameters |
| CMP-10 | `Tabs` | `tabs` | underline, pill | default, active | Arrow-key navigation between tabs; `aria-controls` names the panel | Auth mode, heatmap view, settings |
| CMP-11 | `Badge` | `span` | neutral, primary, success, warning, danger | static | Text carries the meaning; colour is redundant | Status chips, counts, modes |
| CMP-12 | `Card` | `div` | flat, raised, interactive | static, hover (interactive only) | An interactive card is a link, not a `div` with a click handler | Dashboards, lists |
| CMP-13 | `Sheet` | `dialog` | right dock, bottom sheet | closed, open, dragging (mobile) | Focus trap, `Escape` to close, focus returns to the trigger | Tutor, settings, creation forms |
| CMP-14 | `Dialog` | `dialog` | confirm, form | closed, open | Named by its title, described by its body; the destructive action is never the default focus | Submit attempt, destructive confirmations |
| CMP-15 | `Popover` | `div` | menu, filter panel | closed, open | Dismisses on `Escape` and on outside press; the trigger states its expanded state | Account menu, row actions |
| CMP-16 | `Tooltip` | `div` | text only | hidden, visible | Never the only source of a label; appears on focus and on hover | Icon buttons, engine version |
| CMP-17 | `Toast` | `div` | success, error, neutral | entering, visible, dismissed | `role="status"` for success, `role="alert"` for error; no auto-dismiss for an error | Saves, copies, background failures |
| CMP-18 | `Progress` | `div` | linear, determinate only | value changes | Exposes `aria-valuenow` with a text label beside it | Module completion, quota usage |
| CMP-19 | `Table` | `table` | compact, comfortable | static, sorted, empty | Real `th` with `scope`, a caption, and a mobile card fallback | Roster, results, bank of questions, users, admin curriculum; as built in C02-02 with its own scroll container and `scope="col"` on every header |
| CMP-20 | `Skeleton` | `div` | row, block, card | static | `aria-hidden`, with one polite announcement per region when content arrives | Every list and chart |
| CMP-21 | `Pagination` | `nav` | cursor, page | static | Current page announced; the export has no pagination and uses none | Lists with more than 20 rows |

## 2. Shell Components

| ID | Component | Base | Variants | States | Accessibility note | Used on |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| CMP-22 | `AppHeader` | header | public, student, teacher, admin | default, scrolled | One `banner` landmark; the skip link is its first focusable child | Every shell |
| CMP-23 | `SidebarNav` | nav | three role lists | default, active item | `nav` landmark with a label; the active item uses `aria-current="page"` | Desktop shells |
| CMP-24 | `BottomBar` | nav | four destinations plus overflow | default, active item | Targets at least 44 px; the overflow opens CMP-13 | Mobile shells |
| CMP-25 | `PageHeader` | section | title only, title with actions | static | Contains the single `h1` of the page | Every page |
| CMP-26 | `EmptyState` | section | neutral, action-bearing | static | The message names the next action; the action is a real link or button | Every list |
| CMP-27 | `ErrorBanner` | div | inline, page | static | `role="alert"`, message from `API-ERROR-HANDLING.md` §4, optional retry | Forms, reads |
| CMP-28 | `DataTable` | CMP-19 | server-sorted, filtered | loading, empty, error | Filters are URL state, so a filtered view is shareable and survives reload | Roster, results, users, bank |
| CMP-29 | `ConfirmAction` | CMP-14 | destructive, neutral | closed, open, pending | Names the object and repeats the verb on the confirm button | Archive, void, remove, deactivate |
| CMP-30 | `NotificationPanel` | CMP-13 | list | unread, read, empty | Unread count is text, not a coloured dot alone | Header bell |
| CMP-31 | `AccountMenu` | CMP-15 | three roles | closed, open | Contains `Pengaturan akun` and `Keluar`; the name is the trigger label | Header |

The seven rows below are the entry screens of `SITEMAP.md` §1, built by C01-05 in
`components/auth/`. Their identifiers continue the table rather than its section, because every id
above was already assigned when they landed.

| ID | Component | Base | Variants | States | Accessibility note | Used on |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| CMP-71 | `SignInForm` | form | staff, student | idle, submitting, invalid field, throttled, refused credential | A refused credential shows one caption per mode instead of the session-shaped catalogue sentence of `AUTH_REQUIRED` (F-114); focus moves to the first invalid field | `/masuk`, `/siswa/masuk` |
| CMP-72 | `ResetRequestForm` | form | one field | idle, submitting, accepted, throttled | The accepted panel is a heading that takes focus; its wording is identical for an identifier no account carries | Inside both sign-in forms (`Lupa kata sandi?`) |
| CMP-73 | `ResetConfirmForm` | form | one field plus a hidden token | idle, submitting, secret below policy, refused token | A refused token replaces the form with CMP-74, because the field it names has no control to focus | `/reset-sandi` |
| CMP-74 | `ResetLinkProblem` | CMP-27 | token-less, refused | static | One sentence for both arrivals, with the only remedy that exists as a link | `/reset-sandi` |
| CMP-75 | `ChangeCredentialForm` | form | student, staff | idle, submitting, wrong current, policy breach | Two fields, both carrying the policy of the role as helper text; the forced change is this page, not CMP-70's sheet, because a flagged session must reach no member surface (`AUTH-RBAC.md` §1 rule 4) | `/ganti-sandi` |
| CMP-76 | `JoinForm` | form | one field | idle, submitting, joined, dead code, already enrolled | The field up-cases what is typed; the success panel names the class and its teacher and takes focus on its heading (`FR-AUTH-003`) | `/gabung` |
| CMP-77 | `SignOutButton` | CMP-01 | one | default, pending | Submits `OP-AUTH-03`; the label is `Keluar` | Every member shell |

## 3. Learning Components

| ID | Component | Base | Variants | States | Accessibility note | Used on |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| CMP-32 | `ModuleCard` | CMP-12 | student, teacher draft, archived | default, complete, in progress | The whole card is one link; the state is text plus a bar. As built: C02-03 added the `teacher` and `archived` variants; C02-04 added the `student` variant with the progress chip and the CMP-38 bar (`FR-LEARN-005`) | Student dashboard, module list; as built: `/siswa`, `/siswa/modul`, `/guru/modul` |
| CMP-33 | `SectionRail` | nav | horizontal on mobile, vertical on desktop | current, visited, upcoming | `aria-current` on the current section; the rail is not a tab list. As built in C02-04: ordered links to `?bagian=<sectionId>`, visited by position, the whole rail is URL state | `/siswa/modul/[moduleId]` |
| CMP-34 | `ContentBlock` | article | text, formula, example, procedure, diagram | static | A formula block carries the same content as text in its MathML branch. As built in C02-04: `formula` shows CMP-35 plus the TeX source caption, `diagram` extracts a closed `diagram <key>` fence and renders CMP-87 plus the rest as Markdown, every other type uses CMP-37 | `/siswa/modul/[moduleId]` |
| CMP-35 | `Formula` | CMP-34 | inline, display, with substitution | static | KaTeX renders `htmlAndMathml`; the source is also exposed as text in the block's caption. As built in C02-04: server-rendered with `trust: false`, `throwOnError: false`, source-text fallback; the KaTeX stylesheet is imported by the two route entries that render a formula | `/siswa/modul/[moduleId]`, `/guru/modul/[id]` (preview) |
| CMP-36 | `ObjectiveList` | ul | student, authoring | static | The CP row is a separate labelled row, not a list item. As built in C02-03: the `authoring` variant adds the cognitive level and an `Ubah` link; C02-04 uses the `student` variant on the reading page and CMP-85 for the CP row | Module header; as built: `/siswa/modul/[moduleId]`, `/guru/modul/[id]` (both variants via the preview) and `/guru/modul/[id]?pratinjau=1` |
| CMP-37 | `MarkdownRenderer` | article | prose, sanitised | static | Sanitised server-side; links inside content are ordinary links with visible text. As built in C02-03: a declared subset (headings, paragraphs, ordered and unordered lists, fenced code, rules, bold, italic, inline code, links) built as React elements with no `dangerouslySetInnerHTML` and a scheme allow-list on every `href`; a table, an image, a nested list or a raw HTML block prints as its own source text (F-151). C02-04 added inline `$…$` and display `$$…$$` math through CMP-35 | Module reading, question stems; as built: `/siswa/modul/[moduleId]`, the section editor's live preview and `/guru/modul/[id]?pratinjau=1` |
| CMP-38 | `CompletionBar` | CMP-18 | module, attempt | static | Percentage as text beside the bar. As built in C02-04: `percent` and `label` props, `role="progressbar"` with `aria-valuenow`; the completion action and stored-completion states live in CMP-86 | `/siswa`, `/siswa/modul`, `/siswa/modul/[moduleId]` |
| CMP-79 | `ModuleMetaForm` | form | create, edit | idle, submitting, invalid field, conflict, saved | Field ids are the request field names, so the failure banner can focus the first invalid one; the CP picker says that the reference is cleared when the subject changes | `/guru/modul?baru=1`, `/guru/modul/[id]?meta=1` |
| CMP-80 | `ModuleSectionEditor` | form | new, edit | idle, submitting, invalid field, saved, deleting, delete refused | The live preview sits above the actions and is not a second form; `Hapus bagian ini` is a separate form carrying the same section id, and its refusal is its own banner | `/guru/modul/[id]?bagian=baru`, `/guru/modul/[id]?bagian=<id>` |
| CMP-81 | `ModuleObjectiveEditor` | form | new, edit | idle, submitting, invalid field, saved | The `TP-\d{2}` pattern and the cognitive level are the two helper texts; there is no delete control, because the frozen operation set has none (F-150) | `/guru/modul/[id]?tujuan=baru`, `/guru/modul/[id]?tujuan=<id>` |
| CMP-82 | `ModuleSectionList` | ol | one row per section | moving, refused | Each move button's accessible name names the section it moves; `Naik`/`Turun` are the keyboard path §9 records, and the position is stated by the `ol` (F-152) | `/guru/modul/[id]` |
| CMP-83 | `PublishPanel` | section | draft complete, draft incomplete, published | idle, publishing, published, archiving, failed | The missing pieces are a list of sentences rather than colour, and `Terbitkan` is disabled while the list is not empty with the reason stated above it | `/guru/modul/[id]` |
| CMP-84 | `SimulationEmbed` | section | one per `module_simulation_links` row | linked, catalog absent | M02 mount surface: `data-testid="simulation-embed"` names the simulation and order, and one `Buka penuh` link goes to `/siswa/simulasi/<simId>`; the M03 `SimulationHarness` (CMP-39) replaces the mount when its catalog lands (`F-138`) | `/siswa/modul/[moduleId]` |
| CMP-85 | `CpReference` | section | none, provisional, validated | static | Labelled `dl` of code, element and statement; a provisional row carries the frozen `REQUIRING SCHOOL VALIDATION` marker as text, and a module with no reference says so | `/siswa/modul/[moduleId]` |
| CMP-86 | `CompleteModulePanel` | form | first completion, stored completion | idle, submitting, completed, error | A real form POST with hidden module and section ids; one automatic submission on mount when not completed; success is a `role="status"` sentence, and a stored completion is distinguished from the first | `/siswa/modul/[moduleId]` (last section) |
| CMP-87 | `InlineDiagram` | svg | series, parallel | static | `role="img"` with a `<title>` naming the circuit; the diagram key comes from a closed set, so no external request or markup injection is possible | `/siswa/modul/[moduleId]` |

## 4. Simulation Components

| ID | Component | Base | Variants | States | Accessibility note | Used on |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| CMP-39 | `SimulationHarness` | section | per simulation, seven total | loading, ready, error, disabled | The harness owns the single live region of the page and throttles its announcements | Simulation page, embedded module view |
| CMP-40 | `SceneSvg` | svg | circuit, protection, meter, wiring | static per state | `role="img"` with a description that names the current values, plus the text values in the panel | Simulation page |
| CMP-41 | `ParameterControl` | CMP-09 | slider, stepper, select | default, changing, clamped | Label, unit and current value are one accessible name; the value is announced politely | Simulation page |
| CMP-42 | `FormulaPanel` | dl | one row per quantity | static, recalculating | Each row is a term and a value pair, so a screen reader reads `I, 40,9 mA` | Simulation page, worked examples |
| CMP-43 | `ModeSwitch` | CMP-08 | safe, hazard | default, active | The active mode is stated in text next to the control | Simulation page |
| CMP-44 | `HazardOverlay` | div | burnout, trip, overheat | hidden, visible | The event is announced once as text; the overlay is never the only signal | Simulation page in hazard mode |
| CMP-45 | `EngineVersionChip` | CMP-11 | static | static | States the engine version that produced the reading | Simulation header |

## 5. Assessment Components

| ID | Component | Base | Variants | States | Accessibility note | Used on |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| CMP-46 | `QuestionCard` | article | stem only, stem with figure | static | The stem is the article's heading; the item number is part of the heading text | Attempt, bank, review |
| CMP-47 | `AttemptTimer` | div | running, warning, expired | ticking, warning, expired | Not announced every second; one polite announcement per minute and at one minute left | Attempt header |
| CMP-48 | `ItemStatusStrip` | nav | counts plus jump list | static | Announces `Dijawab 3, ragu 1, belum 8`; the jump list is a real list of links | Attempt footer |
| CMP-49 | `SubmitDialog` | CMP-14 | with unanswered items, all answered | closed, open, pending | Lists every unanswered item as a link so the student can return to it | Attempt |
| CMP-50 | `ScoreCard` | CMP-12 | score, voided, expired | static | The score is text with its denominator; no gauge is the only representation | Result page |
| CMP-51 | `ItemReview` | CMP-19 | key revealed, key hidden | static | While the assessment is open, the row shows the selection and no correctness flag at all | Result page |
| CMP-52 | `RetakeBadge` | CMP-11 | pending, approved | static | Text names the state and who must act | Result page, roster |

## 6. AI Components

| ID | Component | Base | Variants | States | Accessibility note | Used on |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| CMP-53 | `TutorPanel` | CMP-13 | desktop dock, mobile sheet | closed, open, streaming | Focus moves in on open and back to the launcher on close; `Escape` closes | Student shell |
| CMP-54 | `TutorMessage` | article | assistant, user | static, streaming | The streaming bubble is one live region updated at sentence boundaries | Tutor panel |
| CMP-55 | `TutorComposer` | CMP-04 | single turn | idle, streaming, disabled | `Enter` sends, `Shift+Enter` adds a line, `Hentikan` is a button | Tutor panel |
| CMP-56 | `TutorSuggestions` | ul | empty conversation only | static | The suggestions are buttons, so they are reachable in order | Tutor panel |
| CMP-57 | `GuardrailChip` | CMP-11 | standard, assessment mode | static | States `petunjuk saja` in text, never as an icon alone | Tutor panel |
| CMP-58 | `FeedbackRegions` | section | full, provisional | generating, ready | Region headings follow the four mandatory components in order | Feedback page |
| CMP-59 | `MisconceptionTable` | CMP-19 | one row per wrong option | static | Topic, misconception and evidence are column headers | Feedback page |
| CMP-60 | `RecommendationCard` | CMP-12 | module, simulation | static | The card is a link with the destination named in its text | Feedback page |
| CMP-61 | `RemedialOffer` | section | awaiting, approved, rejected | static | Each state names the actor and the next step in text | Feedback page |

## 7. Analytics and Admin Components

| ID | Component | Base | Variants | States | Accessibility note | Used on |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| CMP-62 | `StatCard` | CMP-12 | count, average, share | static, loading | The label precedes the value; a delta is text, not an arrow alone | Dashboards, analytics |
| CMP-63 | `HeatmapGrid` | CMP-19 | five tint steps | static, empty cell, selected cell | Rendered as a table with row and column headers; every cell prints its share | Analytics |
| CMP-64 | `HeatmapTable` | CMP-19 | numeric | static | The same data with explicit numbers, the default for a screen reader | Analytics |
| CMP-65 | `DrilldownPanel` | aside | items, attempts | closed, open | The panel is named by the cell that opened it; focus moves to its heading | Analytics |
| CMP-66 | `ExportForm` | form | CSV only | idle, submitting, throttled | States the 366-day limit before submission and the wait after a refusal | Export page |
| CMP-67 | `UserRow` | CMP-19 row | teacher, student, inactive | default, disabled action | The last-admin rule is stated inline when the action is unavailable | Admin users |
| CMP-68 | `QuotaForm` | form | student scope, class scope | idle, invalid, saved | States the `tokens >= requests x 200` rule as helper text | Admin AI usage |
| CMP-69 | `CpMappingRow` | CMP-19 row | provisional, validated | default, needs reference | The `REQUIRING SCHOOL VALIDATION` marker is text inside the row while `BLK-001` is open | Admin curriculum |
| CMP-70 | `CredentialSheet` | CMP-13 | password, PIN | idle, saving, error, success | Policy hint per role; the confirmation field is validated against the new secret | Settings, forced change |
| CMP-78 | `CpMappingForm` | form | create, edit | idle, submitting, invalid field, conflict, saved | Four fields whose ids are the request field names, so the error banner can focus the first invalid one; the status helper states the `validated` rule before it is submitted | `/admin/kurikulum`; reached from CMP-69's edit link |

## 8. Composition Rules

1. A page composes components; it never styles a raw element beyond a layout wrapper. A new visual
   need adds a variant to the nearest row above, and only then a new row.
2. A component reads tokens, never a literal value. `COMPONENT-INVENTORY.md` and `DESIGN-SYSTEM.md`
   together are the review checklist for a UI pull request.
3. One live region per page, owned by the most specific component on it (`CMP-39` on a simulation,
   `CMP-54` in the tutor panel). Two competing regions make a screen reader unusable.
4. A component that fetches nothing receives data and callbacks through props; the loading, empty
   and error states are explicit props, not inferred from an undefined value.
5. Components under `components/` import only components, types and the simulation types
   (`PROJECT-STRUCTURE.md` §3); no component imports a service or a database client.

## 9. Deliberate Non-Components

| Not built | Reason |
| :--- | :--- |
| A generic charting library wrapper | The only chart in version 1 is the heatmap, which is a table with tinted cells; a chart dependency would be larger than the component (`TECH-STACK.md` §3) |
| A rich-text editor | Section content is Markdown with a live preview (`CMP-37`); a WYSIWYG editor would introduce a second content format |
| A client-side state store | Server rendering plus URL state covers every screen (`TECH-STACK.md` §3); the tutor panel keeps only its open state |
| A date-picker component | Native `input type="date"` is sufficient for three fields and is better on Android |
| A drag-and-drop library | Section reordering works with a move-up and move-down control, which is also the keyboard path |
| A Markdown library | `CMP-37` renders the declared subset that authored material uses (headings, paragraphs, lists, fences, rules, bold, italic, inline code, links) as React elements, so nothing from a body can become executable markup and no third-party parser or sanitiser is shipped; what the subset does not cover prints as source text (F-151) |

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-16