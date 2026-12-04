# Wireframe Specification

Stage: 5 — UX and UI
Scope: the region layout of every surface named by prompt `5`: the three dashboards, the
authentication pages, the learning and simulation surfaces, the assessment and feedback interfaces,
the tutor widget, analytics, and account settings. Each surface states its regions, its mobile
order, its desktop placement and its states.
Related: `DESIGN-SYSTEM.md` (tokens used here), `SITEMAP.md` (route and shell of each surface),
`USER-FLOW.md` (the step that lands on each surface), `RESPONSIVE-DESIGN.md` (breakpoint deltas).

## 1. How to Read a Wireframe

Sketches are drawn at the 360 px mobile width, one column, top to bottom. Bracketed labels name a
region or a component; `[ … ]` marks a repeated list. Desktop placement is stated in the region
table that follows each sketch, so the sketch never has to show two layouts at once.

Rules that hold on every surface:

1. A page has exactly one `h1`; the sketch shows it as the first text block.
2. The primary action sits at the end of the reading order on mobile and in the top bar on desktop.
3. A list with no rows renders its empty state in the list's own box, so the heading and the primary
   action stay where the user expects them.
4. Every state keeps the page height stable: skeleton rows match the real row height, and a message
   occupies the box the content would have filled.

## 2. Authentication Pages

```text
+------------------------------------------+
|  [wordmark]                              |
|                                          |
|  Masuk                                   |
|  [ Siswa | Guru dan Admin ]              |
|                                          |
|  Nama pengguna atau NISN                 |
|  [____________________________]          |
|  PIN                                     |
|  [____________________________] [lihat]  |
|                                          |
|  [ Masuk ]                               |
|  Lupa kata sandi?                        |
|                                          |
|  (error banner sits above the button)    |
+------------------------------------------+
```

| Region | Content | Mobile order | Desktop placement |
| :--- | :--- | :--- | :--- |
| Brand | Text wordmark, no image request | 1 | Top-left of the card column |
| Mode switch | Two tabs: `Siswa`, `Guru dan Admin`; the tab changes the form in place | 2 | Above the form, same card |
| Form | Identifier, secret with a show/hide toggle, submit, reset link | 3 | Centred card, 400 px wide, on a muted band |
| Error banner | One Indonesian sentence from `API-ERROR-HANDLING.md` §4 | Above the submit button, in reading order | Same position |
| Footer | Product name and version | 4 | Bottom of the card column |

The staff form swaps `Nama pengguna atau NISN` for `Email` and `PIN` for `Kata sandi`; everything
else is identical, so a teacher recognises the screen. `/gabung` reuses this layout with one field:
a six-character code in `measure` type, letter-spaced, plus the class name and teacher name on
success.

States: default, submitting (button label becomes `Memproses…`), field error, throttle
(`RATE_LIMITED` shown as `Coba lagi dalam 9 menit`), locked (form disabled with the remaining time),
forced credential change (the form is replaced by the change-credential form, with every other
route blocked).

## 3. Student Dashboard

```text
+------------------------------------------+
| [menu] Beranda            [bell] [akun]  |
|                                          |
|  Selamat datang, Rani                    |
|  Kelas X TITL 1 - Bpk. Budi              |
|                                          |
|  [Lanjutkan: Rangkaian Seri  ###----]    |
|                                          |
|  Asesmen berikutnya                      |
|  [ Kuis Hukum Ohm - buka 2 hari lagi ]   |
|                                          |
|  Modul                                   |
|  [ Modul 1 - Selesai              > ]    |
|  [ Modul 2 - Sedang dibaca 45%    > ]    |
|  [ Modul 3 - Belum dimulai        > ]    |
|                                          |
|  [Catatan] [Kartu] [Umpan balik]         |
|  (tutor launcher floats above bottom bar)|
|------------------------------------------|
| [Beranda] [Modul] [Simulasi] [Lainnya]   |
+------------------------------------------+
```

| Region | Content | Mobile order | Desktop placement |
| :--- | :--- | :--- | :--- |
| Header | Menu button below 900 px, page title, notification bell, account menu | 1 | Sticky top bar across the content column |
| Greeting block | Name, class name, teacher name; one line, no card | 2 | Left column, above the resume card |
| Resume card | The module in progress with its completion bar and one primary action | 3 | Left column, 8 of 12 grid columns |
| Next assessment | Title, type, relative window; a link only when published | 4 | Right column, top |
| Module list | One row per module: title, state, chevron | 5 | Left column below the resume card |
| Quick links | Notes, cards, feedback | 6 | Right column below the assessment card |
| Bottom bar | Four destinations plus `Lainnya` | Fixed | Hidden; the sidebar carries the same items |

States: no enrollment (the resume card is replaced by an empty state with `Gabung kelas`), no
assessment scheduled (the card is absent, not empty), all modules complete (the resume card becomes
`Semua modul selesai` with the last feedback link), loading (three skeleton rows at 72 px).

## 4. Learning Material Pages

```text
+------------------------------------------+
| [back] Modul 2             [progress]    |
|------------------------------------------|
| 1 Pendahuluan  2 Hukum Ohm  3 Latihan    |
|------------------------------------------|
|  Hukum Ohm                               |
|  Tujuan: menjelaskan hubungan V, I, R    |
|                                          |
|  [text block]                            |
|  [formula block with KaTeX]              |
|  [worked example]                        |
|  [embedded simulation + Buka penuh]      |
|                                          |
|  [Sebelumnya]              [Berikutnya]  |
+------------------------------------------+
```

| Region | Content | Mobile order | Desktop placement |
| :--- | :--- | :--- | :--- |
| Module header | Back link, module title, completion indicator | 1 | Sticky sub-header of the reading column |
| Section rail | Ordered section titles with the current one marked | 2 | Left rail, 3 of 12 columns, sticky |
| Objective block | The `Tujuan Pembelajaran` list and the CP row with its `REQUIRING SCHOOL VALIDATION` marker while `BLK-001` is open | 3 | Top of the reading column |
| Body | Text, formula, example and procedure blocks in authoring order | 4 | Reading column, 68-character measure, 6 of 12 columns |
| Embedded simulation | One instance, its controls and `Buka penuh` | Inside the body where the author placed it | Same position, 24 px gutter |
| Pager | Previous and next section; the last section's next button reads `Selesaikan modul` | 5 | Foot of the reading column |

States: draft preview (banner `Pratinjau - belum terbit`), empty module (message plus a link back),
formula-only page (KaTeX loaded, no simulation bundle), archived module (read-only with the archive
notice and no completion write), not enrolled (not-found state, never a partial render).

## 5. Interactive Simulation Workspace

```text
------------------------------------------+
| [back] Resistor - versi mesin 1.2        |
|------------------------------------------|
|  [ scene                          ]      |
|  [  SVG, aspect 4:3, keyboard     ]      |
|  [  focusable, arrow-key nudges   ]      |
|------------------------------------------|
|  Tegangan            9,0 V   [-----o]    |
|  Hambatan           220 ohm  [---o--]    |
|  Daya nominal       0,25 W   [------o]   |
|                                          |
|  [ Mode aman | Mode K3 ]                 |
|------------------------------------------|
|  Hasil                                   |
|  I = V / R = 9,0 / 220 = 40,9 mA         |
|  P = V x I = 0,37 W  (melebihi nominal)  |
|------------------------------------------|
|  [Tanya AI]  [Simpan catatan]            |
------------------------------------------+
```

| Region | Content | Mobile order | Desktop placement |
| :--- | :--- | :--- | :--- |
| Header | Back link, simulation name, engine version | 1 | Sub-header, full width |
| Scene | SVG scene, aspect ratio 4:3, one focusable group with arrow-key parameter nudge | 2 | Left column, 7 of 12 columns, sticky at its top |
| Controls | One control per parameter: label, live value in `measure`, slider or stepper | 3 | Right column, 5 of 12 columns |
| Mode switch | `Mode aman` and `Mode K3`, with the active mode stated in text | 4 | Above the controls on desktop |
| Formula panel | The formula, the substitution and the result per quantity, each row labelled | 5 | Right column below the controls |
| Actions | `Tanya AI tentang Simulasi Ini`, `Simpan catatan` | 6 | Right column footer |

Controls are operable without a pointer: each slider is a native range input with a visible value,
arrow keys move one step, `Home` and `End` move to the bound, and the value is announced through a
polite live region at most four times per second while dragging. A parameter change updates the
scene, the values and the formula panel in the same frame.

States: safe mode, hazard mode with the burnout overlay, tripped protection state with a reset
button, clamped value (`Nilai dibatasi ke batas aman`), reduced-motion mode (no travelling
particles, values update instantly), engine error (`Perhitungan tidak tersedia untuk kombinasi ini`
with the last valid values kept).

## 6. Assessment Interface

```text
------------------------------------------+
| Soal 3 dari 12            [18:42]        |
|  [====================      ]            |
|------------------------------------------|
|  [question stem, Markdown]               |
|                                          |
|  ( ) A. 12 volt                          |
|  (o) B. 24 volt                          |
|  ( ) C. 36 volt                          |
|  ( ) D. 48 volt                          |
|                                          |
|  [< Sebelumnya]            [Berikutnya >]|
|                                          |
|  [ Kumpulkan jawaban ]                   |
|------------------------------------------|
|  Dijawab 3 - Ragu 1 - Belum 8            |
------------------------------------------+
```

| Region | Content | Mobile order | Desktop placement |
| :--- | :--- | :--- | :--- |
| Attempt header | `Soal n dari m`, timer, linear progress | 1, sticky | Sticky top bar of the attempt column |
| Stem | Markdown with formulas and figures, no answer-key data in the payload | 2 | Left column, 8 of 12 columns |
| Options | Four radio rows, each a full-width label with a 44 px target; the selected row carries `--primary-soft` and a bar | 3 | Same column, below the stem |
| Navigation | Previous, next, submit | 4 | Same column footer; submit also mirrored in the header on desktop |
| Item status strip | Answered, flagged, unanswered counts plus a jump list | 5 | Right column, 4 of 12 columns, sticky |
| Submit dialog | Lists unanswered and flagged items, names the attempt, confirms | On demand | Centred dialog |

No header chrome, no footer, no tutor launcher, no navigation. The only exits are submit and expiry.
The timer is not animated in its last minute; it changes colour to `--warning` at five minutes and
announces the remaining time once per minute through a polite live region. A right-click and a
back-navigation attempt warn once, then the attempt continues with its server-side expiry intact.

States: starting (skeleton with the timer already counting), saved answer (instant, no spinner),
submit in flight, submitted (result link), expired (`Asesmen sudah ditutup` plus `Lihat hasil`),
retake approved (a new attempt entry appears on the result page).

## 7. AI Feedback Interface

```text
------------------------------------------+
| Feedback - Kuis Hukum Ohm   [skor 8/10]  |
|------------------------------------------|
|  Ringkasan capaian                       |
|  [generated paragraph, 3-4 sentences]    |
|------------------------------------------|
|  Peta miskonsepsi                        |
|  [ topic | misconception | evidence ]    |
|------------------------------------------|
|  Rekomendasi                             |
|  [ module card ] [ simulation card ]     |
|------------------------------------------|
|  Latihan remedial                        |
|  [ Menunggu persetujuan guru ]           |
|------------------------------------------+
|  [Kembali ke hasil]                      |
------------------------------------------+
```

| Region | Content | Mobile order | Desktop placement |
| :--- | :--- | :--- | :--- |
| Result header | Assessment title, score, date, status chip | 1 | Top bar of the feedback column |
| Achievement summary | Narrative paragraph, at most four sentences | 2 | Left column, 8 of 12 columns |
| Misconception map | Table of topic, misconception and evidence, one row per chosen wrong option | 3 | Same column |
| Recommendations | One to three cards linking to a module or a simulation | 4 | Same column |
| Remedial block | Offered set with its state: waiting, approved, rejected | 5 | Right column, 4 of 12 columns |
| Provisional notice | `Hasil sementara tanpa AI` with the reason and the offer to the teacher | Above the summary when present | Same position |

States: generating (four-region skeleton in the final layout, score already visible), fallback
(provisional notice, no misconception map, recommendations from the deterministic score), quota
refused (the block states the wait and keeps the score), rejected remedial (`Guru menolak set ini`
with the teacher's reason when one was given), empty evaluation (offer the generation action to the
student or the teacher).

## 8. AI Tutor Chat Widget

```text
  DESKTOP (right dock, 380 px)      MOBILE (bottom sheet, full width)
  +-----------------------------+   +-----------------------------+
  | Tutor - Modul 2        [x]  |   |       [handle]              |
  | Mode asesmen: petunjuk saja |   | Tutor                  [x]  |
  +-----------------------------+   +-----------------------------+
  | [assistant bubble]          |   | [assistant bubble]          |
  | Socratic question + hint    |   |                             |
  |                             |   | [user bubble]               |
  |               [user bubble] |   |                             |
  +-----------------------------+   +-----------------------------+
  | [Tanya tentang halaman ini] |   | [saran: 3 pertanyaan]       |
  | [__________________] [kirim]|   | [__________________] [kirim]|
  +-----------------------------+   +-----------------------------+
```

| Region | Content | Mobile order | Desktop placement |
| :--- | :--- | :--- | :--- |
| Launcher | Floating button above the bottom bar, labelled `Tanya AI`, with a keyboard shortcut advertised in its tooltip | Fixed | Fixed bottom-right, above the footer |
| Panel header | Title, the module or simulation context, guardrail mode chip, close button | 1 | Top of a 380 px right dock, `--shadow-2` |
| Message list | Alternating bubbles, assistant text streams in place, chunk sources are not shown to the student | 2, scrollable | Same, `max-height` 60 vh |
| Suggestions | Three page-grounded questions when the conversation is empty | 3 | Above the composer |
| Composer | Multi-line input, send button, `Hentikan` while streaming | 4 | Foot of the dock |
| Status line | Quota remaining, `Mode asesmen`, or the failure message | Above the composer | Same position |

The panel opens without covering the reading column on desktop and as a sheet that can be dragged
down on mobile. Focus moves into the composer on open and returns to the launcher on close; `Escape`
closes it. Streaming text is announced at sentence boundaries, not per token, so a screen reader does
not read a partial word.

States: empty (suggestions), streaming (composer disabled, `Hentikan` enabled), guardrail
(`petunjuk saja` chip and a hint-only answer), quota reached (`Batas pemakaian tercapai - coba lagi
dalam 25 menit`), provider failure (`Layanan AI sedang tidak tersedia` plus a link to the page's
material), sign-out (panel closes and the conversation is cleared from view).

## 9. Teacher Dashboard

| Region | Content | Mobile order | Desktop placement |
| :--- | :--- | :--- | :--- |
| Header | Page title `Beranda`, notification bell, account menu | 1 | Sticky top bar |
| Class summary | One card per class: name, student count, open assessment count, next code expiry | 2 | Left column, stacked cards |
| Action row | `Buat kelas`, `Modul baru`, `Asesmen baru` | 3 | Top-right of the content header |
| Attention list | Codes expiring within three days, assessments closing today, submissions awaiting review | 4 | Right column, 4 of 12 columns |
| Recent activity | Last five submissions with student, assessment and score | 5 | Left column, below the class cards |

The teacher dashboard answers one question: what needs attention now. Every row in the attention
list links to the object it names, so the dashboard is a router, not a report.

States: no class yet (one empty card with the class-creation action), class with no assessment
(attention list says `Tidak ada yang perlu ditindaklanjuti`), loading (three skeleton cards).

## 10. Learning Analytics

| Region | Content | Mobile order | Desktop placement |
| :--- | :--- | :--- | :--- |
| Filter bar | Class selector, assessment type, date range; filters live in the URL | 1 | Top of the content column |
| Summary row | Attempts, average score, weakest topic | 2 | Three stat cards, 4 columns each |
| Heatmap | Topic rows by misconception columns; each cell shows a share and is reachable by keyboard | 3 | Left column, 8 of 12 columns |
| View switch | `Peta` and `Tabel` tabs over the same data | 4 | Above the heatmap |
| Drill-down | Items behind the selected cell with per-option counts | 5 | Right column, 4 of 12 columns |
| Export card | Date-range limit, `Unduh CSV`, last export time | 6 | Right column footer |

The heatmap is a table in the accessibility tree and a grid visually: each cell is a cell of the
table, so a screen reader reads row and column headers, and the `Tabel` tab renders the same rows
with numeric shares for a reader who prefers numbers. Colour is a five-step tint scale with the
share printed in every cell, so the grid is readable in greyscale and on a projector.

States: no data for the filter (`Belum ada data untuk filter ini` plus `Reset filter`), cell with no
attempts (dash, not zero), export throttled (wait shown in minutes), class with one attempt
(summary warns that shares are not representative below five attempts).

## 11. Admin Dashboard

| Region | Content | Mobile order | Desktop placement |
| :--- | :--- | :--- | :--- |
| Header | `Beranda admin`, environment label, account menu | 1 | Sticky top bar |
| Account summary | Teachers, students, inactive accounts | 2 | Three stat cards |
| Usage summary | Requests and tokens for the current period against the configured limits | 3 | Full-width card with two progress bars |
| Attention list | Quota exceeded, inactive admin count, CP rows still provisional | 4 | Right column |
| Master-data links | Academic year, subjects, CP mapping | 5 | Left column |

The admin surface is a control room, not a content editor: it links to pedagogical objects but never
opens an editor for them, and no screen here shows a student answer row or chat text.

States: usage unavailable (the card states that the call log is empty for the period, not that the
system failed), quota exceeded (the account row is marked and links to the quota form), last active
admin (the deactivate action is disabled with the reason stated inline).

## 12. Profile and Settings

No settings route exists in `PROJECT-STRUCTURE.md`, so settings are a sheet opened from the account
menu in any shell. It contains only what an approved operation can change; anything else would need
a new operation before it could appear here.

| Region | Content | Mobile order | Desktop placement |
| :--- | :--- | :--- | :--- |
| Identity block | Name, role label, class and NISN for a student, email for staff; all read-only | 1 | Top of a right sheet, 420 px |
| Credential block | `Ubah kata sandi` or `Ubah PIN` form: current, new, confirmation, policy hint per role | 2 | Middle of the sheet |
| Notification block | Unread count with `Tandai semua dibaca` | 3 | Middle of the sheet |
| Session block | `Keluar` with the session lifetime stated | 4 | Foot of the sheet |

States: default, saving (`Menyimpan…`), success (the sheet stays open and states the change, because
a credential change revokes other sessions), validation error (`Kata sandi baru harus berbeda dari
yang sekarang`), `must_change_credential` (the sheet opens automatically and only this block is
interactive).

## 13. State Coverage Summary

| Surface | Loading | Empty | Error |
| :--- | :--- | :--- | :--- |
| Authentication | Button spinner | Not applicable | Banner above the submit button |
| Student dashboard | Three skeleton rows | No-enrollment card with the join action | Banner plus retry |
| Module reading | Server-rendered | `Modul ini belum memiliki bagian` | Not-found page with a home link |
| Simulation | Reserved scene box plus control skeleton | `Simulasi tidak tersedia` | Inline message, last valid values kept |
| Assessment | Timer visible before items | `Belum ada asesmen` | Closed notice with the result link |
| AI feedback | Four-region skeleton | Generate action offered | Provisional notice, score retained |
| Tutor | Typing indicator before the first token | Three suggestions | Status line with the code's message |
| Teacher dashboard | Three skeleton cards | One empty class card | Banner plus retry |
| Analytics | Chart box at final height | `Belum ada data untuk filter ini` | Not-found state for a foreign class |
| Admin dashboard | Stat skeletons | Zero-value cards, not empty boxes | Banner naming the unavailable section |
| Settings | Sheet opens instantly | Not applicable | Field-level messages |

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-05