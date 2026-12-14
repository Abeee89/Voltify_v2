# User Flow

Stage: 5 — UX and UI
Scope: the step-by-step journeys a student, a teacher and an administrator walk through, with the
screen at each step, the action offered, and the state the system returns. `USER-FLOW.mmd` carries
the same journeys as one machine-readable flowchart at surface granularity.
Related: `SITEMAP.md` (routes and navigation), `WIREFRAME-SPEC.md` (layout of each screen),
`API-SPEC.md` (the operations a step invokes), `AUTH-RBAC.md` §4 (who may take the step).

## 1. Flow Conventions

1. One primary action per screen. A screen may offer at most one filled button; every other action
   is a text button, an icon button or a menu item.
2. No dead end. Every terminal state offers one way forward and one way back to the caller's home.
3. Labels are Indonesian and name the outcome, not the mechanism: `Simpan modul`, not `Submit`.
4. A destructive action is confirmed in place with the object named: `Arsipkan modul "Rangkaian
   Seri"?`, and the confirm button repeats the verb.
5. Leaving a form with unsaved changes asks once, then discards on the second confirmation.
6. A long operation shows progress where the result will appear; it never blocks the whole page
   behind a modal.
7. An error keeps the user's input, names the field, and states the next action in Indonesian
   (`API-ERROR-HANDLING.md` §4).
8. The assessment attempt is the one surface with no navigation escape; every other flow can be
   left at any step without losing committed work.

## 2. Flows

### UF-01 Sign in

| Step | Screen | User action | Result or state |
| :--- | :--- | :--- | :--- |
| 1 | `/masuk` | Chooses the student or staff form | The page switches form without a reload; the choice is remembered in the URL |
| 2 | `/siswa/masuk` | Enters username or NISN and PIN | Submits `OP-AUTH-01`; a spinner replaces the button label |
| 3 | `/masuk` | Enters email and password | Submits `OP-AUTH-02`; the same spinner and the same failure message |
| 4 | Any | — | Success redirects to the role home; `must_change_credential` redirects to the change-credential screen instead |
| 5 | Any | — | Failure shows one message above the form; five failures lock the form for ten minutes with `retry_after_seconds` shown as minutes |

### UF-02 Join a class (first student entry)

| Step | Screen | User action | Result or state |
| :--- | :--- | :--- | :--- |
| 1 | `/siswa` | Sees the empty enrollment state | The empty state explains that a class code is needed and links to `/gabung` |
| 2 | `/gabung` | Enters the six-character code | The field uppercases as the student types; submits `OP-CLASS-06` |
| 3 | `/gabung` | — | Success shows the class and teacher name, then offers `Mulai belajar` to `/siswa` |
| 4 | `/gabung` | — | An expired, revoked or duplicate code shows `Kode kelas sudah tidak berlaku` and keeps the typed value for correction |
| 5 | `/siswa` | Returns to the dashboard | The class appears with its module list and the next assessment, if one is scheduled |

### UF-03 Read a module and finish it

| Step | Screen | User action | Result or state |
| :--- | :--- | :--- | :--- |
| 1 | `/siswa` | Opens a module card | Navigates to `/siswa/modul/[moduleId]`; the reading progress of that module resumes where it stopped |
| 2 | `/siswa/modul/[moduleId]` | Scrolls the section list | The section list marks the current section; reading time accumulates into `OP-ANALYTICS-01` |
| 3 | `/siswa/modul/[moduleId]` | Opens the embedded simulation | The simulation renders inline; `Buka penuh` deep-links to `/siswa/simulasi/[simId]` with the parameter state kept |
| 4 | `/siswa/modul/[moduleId]` | Reaches the last section | The module is marked complete once, and `Modul berikutnya` becomes enabled |
| 5 | `/siswa/modul/[moduleId]` | — | A module with a linked assessment shows one link to it and no other call to action |

### UF-04 Simulation workspace

| Step | Screen | User action | Result or state |
| :--- | :--- | :--- | :--- |
| 1 | `/siswa/simulasi/[simId]` | Opens the page | The simulation island loads on demand; the shell shows the title, the engine version and the clamped defaults |
| 2 | Workspace | Drags or keys a parameter | The reading updates within one frame; the formula panel names the formula and the substituted values |
| 3 | Workspace | Switches to hazard mode | Burnout, trip and overheat visuals become available; the mode is visible at all times |
| 4 | Workspace | Presses `Tanya AI tentang Simulasi Ini` | The tutor panel opens with the current parameters, results and module identifier attached (`OP-AI-04`) |
| 5 | Workspace | Presses `Simpan catatan` | A note sheet opens prefilled with the current values; saving posts `OP-EXTRA-01` |
| 6 | Workspace | Leaves and returns | The last parameter set is restored from the URL, not from a client store |

### UF-05 Take an assessment

| Step | Screen | User action | Result or state |
| :--- | :--- | :--- | :--- |
| 1 | `/siswa` | Opens a scheduled assessment card | The card shows the window, the time limit and the number of items |
| 2 | `/siswa/asesmen/[assessmentId]` | Presses `Mulai asesmen` | A confirmation names the time limit and states that the attempt cannot be paused; confirming posts `OP-ASSESS-08` |
| 3 | Attempt screen | Answers item 1 | The selection is marked, the counter shows `1 dari 12`, and `Berikutnya` advances without a page reload |
| 4 | Attempt screen | Returns to an earlier item | The saved selection is shown; no answer key and no diagnosis is ever present in the payload |
| 5 | Attempt screen | Watches the timer | The timer turns to the warning colour under five minutes and announces the remaining time once per minute |
| 6 | Attempt screen | Presses `Kumpulkan` | A confirmation lists unanswered items; confirming posts `OP-ASSESS-09` with an idempotency key |
| 7 | Attempt screen | — | Expiry submits automatically with the answers held; the result page states that the attempt expired |
| 8 | `/siswa/asesmen/[assessmentId]/hasil` | — | Shows the score and per-item review; keys appear only after the assessment closes |

### UF-06 Read AI feedback and take a remedial set

| Step | Screen | User action | Result or state |
| :--- | :--- | :--- | :--- |
| 1 | `/siswa/asesmen/[assessmentId]/hasil` | Presses `Lihat umpan balik` | Navigates to `/siswa/umpan-balik/[attemptId]` |
| 2 | `/siswa/umpan-balik/[attemptId]` | Waits while the evaluation is generated | A skeleton shows the four feedback regions; the score is already visible above them |
| 3 | Feedback page | Reads the narrative | Four regions appear in order: achievement summary, misconception map, recommendation, remedial offer |
| 4 | Feedback page | — | A fallback evaluation is marked `Hasil sementara tanpa AI` and offers `Coba lagi` to the owning teacher only |
| 5 | Feedback page | Presses the remedial offer | The offer stays disabled with `Menunggu persetujuan guru` until the teacher approves the set |
| 6 | Feedback page | — | After approval the offer becomes a link to a two-to-three item micro-quiz with the same topic tag |

### UF-07 Ask the tutor

| Step | Screen | User action | Result or state |
| :--- | :--- | :--- | :--- |
| 1 | Any student page | Presses the floating tutor launcher | The panel opens from the right on desktop and as a sheet from the bottom on mobile; focus moves into the input |
| 2 | Tutor panel | Types a question and sends | The question appears as a user message, then the answer streams into an assistant bubble |
| 3 | Tutor panel | — | The composer is disabled while a response streams, with `Hentikan` available |
| 4 | Tutor panel | — | While an attempt is open, the panel shows `Mode asesmen: petunjuk saja` and the answer contains hints, never an option |
| 5 | Tutor panel | — | On `RATE_LIMITED` the panel states the wait in minutes; on `AI_UNAVAILABLE` it offers the page's own material and no retry loop |
| 6 | Tutor panel | Closes the panel | The conversation is persisted; reopening restores the last turns with a `Lanjutkan` affordance |

### UF-08 Manage a class and its roster

| Step | Screen | User action | Result or state |
| :--- | :--- | :--- | :--- |
| 1 | `/guru/kelas` | Presses `Buat kelas` | A side sheet asks for the name, the subject and the academic year; saving posts `OP-CLASS-01` |
| 2 | `/guru/kelas/[id]` | — | The class page shows the roster, the live join code with its expiry, and the class assessments |
| 3 | `/guru/kelas/[id]` | Presses `Buat kode` | `OP-CLASS-04` returns the code and the expiry; the code is shown large enough to read from a projector and copied by one button |
| 4 | `/guru/kelas/[id]` | Presses `Putar kode` | A confirmation states that the previous code stops working immediately; `OP-CLASS-04` with `rotate: true` |
| 5 | `/guru/kelas/[id]` | Removes a student | A confirmation names the student and states that attempts and results are kept; `OP-CLASS-08` |
| 6 | `/guru/kelas/[id]` | Adds a student by identifier | `OP-CLASS-07`; a student outside the class is refused with `Siswa tidak ditemukan` |
| 7 | `/guru/kelas/[id]` | Presses `Arsipkan kelas` | Refused with `CONFLICT` while an assessment is open; otherwise `OP-CLASS-03` |

### UF-09 Author and publish a module

| Step | Screen | User action | Result or state |
| :--- | :--- | :--- | :--- |
| 1 | `/guru/modul` | Presses `Modul baru` | The draft form opens with the metadata section first; saving posts `OP-LEARN-01` |
| 2 | `/guru/modul/[id]` | Adds a section | A section editor opens with a Markdown field, a content-type selector and a live preview; saving posts `OP-LEARN-02` |
| 3 | `/guru/modul/[id]` | Reorders sections | Drag handle and keyboard move both work; the new order posts `OP-LEARN-03` as one transaction |
| 4 | `/guru/modul/[id]` | Adds an objective | `OP-LEARN-04` validates the `TP-\d{2}` code and the cognitive level |
| 5 | `/guru/modul/[id]` | Presses `Pratinjau` | Renders the student view with a banner naming it as a preview, using the same components as the student page |
| 6 | `/guru/modul/[id]` | Presses `Terbitkan` | A check panel lists missing objectives or empty sections; publishing posts `OP-LEARN-06` and reports the chunk count |
| 7 | `/guru/modul/[id]` | — | A publication that could not build chunks shows `Diterbitkan tanpa indeks AI` with a retry offered, and the module remains usable by students |

### UF-10 Author, publish and monitor an assessment

| Step | Screen | User action | Result or state |
| :--- | :--- | :--- | :--- |
| 1 | `/guru/asesmen` | Presses `Asesmen baru` | The metadata form asks for class, type, title, window and optional time limit; saving posts `OP-ASSESS-01` |
| 2 | `/guru/bank-soal` | Creates or reuses an item | `OP-ASSESS-02` then `OP-ASSESS-03`; the option editor requires one correct option and a diagnosis for each wrong option |
| 3 | `/guru/asesmen/[id]` | Adds items from the bank | Filtering by topic and cognitive level is a URL filter, so the view is shareable |
| 4 | `/guru/asesmen/[id]` | Presses `Terbitkan` | The completeness panel lists each failing question; `OP-ASSESS-05` reports how many students were notified |
| 5 | `/guru/asesmen/[id]` | Watches the attempt list | Submitted and in-progress counts refresh on navigation, not by polling |
| 6 | `/guru/asesmen/[id]` | Grants a retake | The row is a student with a submitted attempt; `OP-ASSESS-07` then a pending badge on the student row |
| 7 | `/guru/asesmen/[id]` | Voids an attempt | A reason of 10–300 characters is required; `OP-ASSESS-10` keeps the result as `voided` |
| 8 | `/guru/asesmen/[id]` | Presses `Tutup asesmen` | A confirmation states that open attempts keep their own expiry; `OP-ASSESS-06` |

### UF-11 Read analytics and export

| Step | Screen | User action | Result or state |
| :--- | :--- | :--- | :--- |
| 1 | `/guru/peta` | Chooses a class and a topic | The heatmap renders as a table-first grid; each cell states the share of wrong answers |
| 2 | `/guru/peta` | Activates a cell | A drill-down lists the items that produced the share, with counts per option |
| 3 | `/guru/peta` | Switches to the table view | The same data as a sortable table, which is the accessible alternative to the grid |
| 4 | `/guru/ekspor` | Chooses a class and a date range | The form states the 366-day limit before submission |
| 5 | `/guru/ekspor` | Presses `Unduh CSV` | `GET /api/v1/exports/attempts` returns the file; a fifth request inside the hour shows the wait in minutes |

### UF-12 Administer accounts and master data

| Step | Screen | User action | Result or state |
| :--- | :--- | :--- | :--- |
| 1 | `/admin/pengguna` | Presses `Tambah pengguna` | A form creates a teacher or an admin with an initial secret; `OP-ADMIN-01` |
| 2 | `/admin/pengguna` | Resets a credential | The result states that the user must change it at next sign-in; `OP-ADMIN-03` |
| 3 | `/admin/pengguna` | Deactivates an account | A confirmation states that sessions are revoked; the last active admin is refused with `CONFLICT` |
| 4 | `/admin/data-master` | Edits an academic year and activates it | `OP-ADMIN-04` reports the previously active year that was deactivated |
| 5 | `/admin/kurikulum` | Marks a CP row validated | The form requires the official reference in the element field; `OP-ADMIN-06` |
| 6 | `/admin/ai` | Reviews usage and sets a quota | Usage is read-only; setting limits posts `OP-ADMIN-07` and rejects tokens below requests times 200 |

### UF-13 Recover a credential and change it

| Step | Screen | User action | Result or state |
| :--- | :--- | :--- | :--- |
| 1 | `/masuk` | Presses `Lupa kata sandi` | A form asks for the identifier; `OP-AUTH-04` always answers that the request was accepted, and refuses the fourth request of an hour with the wait in seconds |
| 2 | `/reset-sandi` | Opens the tokenised link | The token is consumed on confirmation only, so a reload does not burn it; a used or expired link is refused with `VALIDATION_FAILED` |
| 3 | `/reset-sandi` | Enters and confirms a new secret | `OP-AUTH-05` revokes every session of the account and redirects to `/masuk`; the new secret must be changed again at the next sign-in |
| 4 | `/ganti-sandi` | Signs in with the secret the reset installed | Only the change-credential form is reachable; every other navigation item is disabled with an explanation, and `FORBIDDEN` answers every operation but sign-out and this change |
| 5 | `/ganti-sandi` | Sets a new secret | `OP-AUTH-06` clears `must_change_credential`, ends every other session of the account, and the screen returns to the role home |

## 3. Cross-Flow States

| Surface family | Loading | Empty | Error |
| :--- | :--- | :--- | :--- |
| Sign-in and join | Button label replaced by a spinner, form disabled | Not applicable | One message above the form, input kept, throttle shown in minutes |
| Lists (classes, modules, items, accounts) | Three skeleton rows with the real column widths | One sentence naming the next action, with the primary button that creates the first row | Inline banner with the code's Indonesian message and a `Coba lagi` that repeats the read |
| Reading view | Server-rendered; no skeleton needed | `Modul ini belum memiliki bagian` for a draft module | Not-found page naming the module and a link to `/siswa` |
| Simulation | Shell with a reserved canvas box and the control skeleton | `Simulasi tidak tersedia` when disabled or not enrolled | `VALIDATION_FAILED` names the parameter and restores the clamped value |
| Assessment | Attempt shell with the timer visible before the first item renders | `Belum ada asesmen` on the class card | `ASSESSMENT_CLOSED` replaces the attempt with the stored result and a link to review |
| AI feedback and tutor | Four-region skeleton for feedback; streaming bubble for the tutor | Feedback not yet requested offers the action; tutor empty state offers three sample questions | Fallback marking, quota wait, or `AI_UNAVAILABLE` with the deterministic result kept |
| Analytics and export | Chart box reserved at its final height; table skeleton below | `Belum ada data untuk filter ini` and a `Reset filter` action | `FORBIDDEN` becomes the not-found state; `RATE_LIMITED` states the wait |

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-14