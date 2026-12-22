# Sitemap

Stage: 5 — UX and UI
Scope: every page the application serves, the route group and shell that owns it, the roles that may
reach it, and the navigation model each shell presents. Page paths and role boundaries are the
approved contract of `PROJECT-STRUCTURE.md` §1, `API-SPEC.md` §11 and `AUTH-RBAC.md` §4; this
document arranges them into a navigable interface and adds no surface that the contract does not
already contain.
Related: `USER-FLOW.md` (step-by-step journeys), `WIREFRAME-SPEC.md` (layout per page),
`RESPONSIVE-DESIGN.md` (breakpoint adaptation), `API-ENDPOINT-MAP.md` §6 (the guarded read surfaces).

## 1. Route Inventory

Every path below exists in `PROJECT-STRUCTURE.md` §1 or in `API-SPEC.md` §11. `Surface` names the
read identifier where one exists; `—` marks a page that hosts a form for an operation and has no
read identifier of its own (§4).

| Path | Group and shell | Surface | Admin | Teacher | Student |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `/masuk` | `(public)`, minimal shell | RD-AUTH-01 | anon | anon | anon |
| `/siswa/masuk` | `(public)`, minimal shell | RD-AUTH-01 | anon | anon | anon |
| `/gabung` | `(public)`, minimal shell | — | no | no | yes |
| `/reset-sandi` | `(public)`, minimal shell | — | anon | anon | anon |
| `/ganti-sandi` | `(public)`, minimal shell | — | yes | yes | yes |
| `/siswa` | `(student)`, student shell | RD-CLASS-02 | no | no | yes |
| `/siswa/modul/[moduleId]` | `(student)`, student shell | RD-LEARN-01 | no | no | yes |
| `/siswa/simulasi/[simId]` | `(student)`, student shell | RD-SIM-01 | no | no | yes |
| `/siswa/asesmen/[assessmentId]` | `(student)`, student shell | RD-ASSESS-01 | no | no | yes |
| `/siswa/asesmen/[assessmentId]/hasil` | `(student)`, student shell | RD-ASSESS-02 | no | no | yes |
| `/siswa/umpan-balik/[attemptId]` | `(student)`, student shell | RD-ASSESS-04 | no | no | yes |
| `/siswa/catatan` | `(student)`, student shell | — | no | no | yes |
| `/siswa/kartu` | `(student)`, student shell | — | no | no | yes |
| `/guru` | `(teacher)`, teacher shell | — | no | yes | no |
| `/guru/kelas` | `(teacher)`, teacher shell | RD-CLASS-01 | no | yes | no |
| `/guru/kelas/[id]` | `(teacher)`, teacher shell | RD-CLASS-01 | no | yes | no |
| `/guru/modul` | `(teacher)`, teacher shell | RD-LEARN-02 | no | yes | no |
| `/guru/modul/[id]` | `(teacher)`, teacher shell | RD-LEARN-02 | no | yes | no |
| `/guru/bank-soal` | `(teacher)`, teacher shell | — | no | yes | no |
| `/guru/asesmen` | `(teacher)`, teacher shell | — | no | yes | no |
| `/guru/asesmen/[id]` | `(teacher)`, teacher shell | RD-ASSESS-03 | no | yes | no |
| `/guru/peta` | `(teacher)`, teacher shell | RD-AI-01 | no | yes | no |
| `/guru/ekspor` | `(teacher)`, teacher shell | — | no | yes | no |
| `/admin` | `(admin)`, admin shell | — | yes | no | no |
| `/admin/pengguna` | `(admin)`, admin shell | RD-ADMIN-01 | yes | no | no |
| `/admin/data-master` | `(admin)`, admin shell | RD-ADMIN-01 | yes | no | no |
| `/admin/kurikulum` | `(admin)`, admin shell | RD-ADMIN-01 | yes | no | no |
| `/admin/ai` | `(admin)`, admin shell | RD-ADMIN-01 | yes | no | no |

`/siswa/asesmen/[assessmentId]/hasil` and `/siswa/umpan-balik/[attemptId]` are two views of one
attempt: `hasil` shows the score and per-item review, `umpan-balik` shows the AI evaluation. They
are separate pages because the review may be read while the evaluation is still generating.

## 2. Navigation Model

Three shells exist. The public shell has no navigation beyond the product name and a link back to
sign-in. The student shell, the teacher shell and the admin shell share one navigation component
that renders from a role-scoped item list, so a role never sees an item it cannot open.

### 2.1 Student shell

| Order | Item | Destination | Mobile | Desktop |
| :--- | :--- | :--- | :--- | :--- |
| 1 | Beranda | `/siswa` | bottom bar | sidebar |
| 2 | Modul | `/siswa/modul/[lastOrFirstModule]` | bottom bar | sidebar |
| 3 | Simulasi | `/siswa/simulasi/[lastSimulation]` | bottom bar | sidebar |
| 4 | Catatan | `/siswa/catatan` | overflow menu | sidebar |
| 5 | Kartu | `/siswa/kartu` | overflow menu | sidebar |
| 6 | Umpan balik | `/siswa/umpan-balik/[latestAttempt]` | overflow menu | sidebar |
| 7 | Notifikasi | bell in the header | header | header |

The bottom bar holds four destinations at most, because a fifth target below 360 px falls under the
44 px minimum width. Items 4–6 move into an overflow sheet, which keeps them one tap away without
crowding the bar. The tutor launcher is a floating control above the bottom bar, not a navigation
item (`WIREFRAME-SPEC.md` §9).

### 2.2 Teacher shell

| Order | Item | Destination | Mobile | Desktop |
| :--- | :--- | :--- | :--- | :--- |
| 1 | Kelas | `/guru/kelas` | bottom bar | sidebar |
| 2 | Modul | `/guru/modul` | bottom bar | sidebar |
| 3 | Asesmen | `/guru/asesmen` | bottom bar | sidebar |
| 4 | Bank soal | `/guru/bank-soal` | overflow menu | sidebar |
| 5 | Peta miskonsepsi | `/guru/peta` | overflow menu | sidebar |
| 6 | Ekspor | `/guru/ekspor` | overflow menu | sidebar |
| 7 | Notifikasi | bell in the header | header | header |

### 2.3 Admin shell

| Order | Item | Destination | Mobile | Desktop |
| :--- | :--- | :--- | :--- | :--- |
| 1 | Pengguna | `/admin/pengguna` | bottom bar | sidebar |
| 2 | Data master | `/admin/data-master` | bottom bar | sidebar |
| 3 | Kurikulum | `/admin/kurikulum` | overflow menu | sidebar |
| 4 | Penggunaan AI | `/admin/ai` | overflow menu | sidebar |

### 2.4 Shell chrome

| Region | Content | Behaviour |
| :--- | :--- | :--- |
| Header | Product name, current page title on mobile, notification bell, account menu | Sticky; compresses to 56 px on scroll on mobile |
| Sidebar | Role-scoped navigation, account block at the foot | Visible from 900 px; hidden below with a menu button that opens a sheet |
| Bottom bar | At most four primary destinations | Visible below 900 px only; respects the safe-area inset |
| Content | One `main` landmark per page | Maximum reading width 68 characters for prose |
| Footer | Product name, `Bantuan` link, version label | Static; omitted on the assessment attempt page, which must not offer an exit |

## 3. Page to Operation Map

Each page posts to the operation that owns its form, so a reviewer can trace a screen to a guarded
server entry point without opening the code.

| Page | Form posts to | Read source |
| :--- | :--- | :--- |
| `/masuk` | `OP-AUTH-02`, `OP-AUTH-04` | — |
| `/siswa/masuk` | `OP-AUTH-01` | — |
| `/reset-sandi` | `OP-AUTH-05` | — |
| `/ganti-sandi` | `OP-AUTH-06` | — |
| `/gabung` | `OP-CLASS-06` | — |
| `/siswa` | — | reads progress and the enrollment list of RD-CLASS-02 |
| `/siswa/modul/[moduleId]` | `OP-ANALYTICS-01`, `OP-EXTRA-01` | module content of RD-LEARN-01 |
| `/siswa/simulasi/[simId]` | `OP-SIM-01`, `OP-ANALYTICS-01` | simulation catalog row of RD-SIM-01 |
| `/siswa/asesmen/[assessmentId]` | `OP-ASSESS-08`, `OP-ASSESS-09` | attempt state of RD-ASSESS-01 |
| `/siswa/asesmen/[assessmentId]/hasil` | — | result of RD-ASSESS-02 |
| `/siswa/umpan-balik/[attemptId]` | `OP-AI-01` | evaluation of RD-ASSESS-04 |
| `/siswa/catatan` | `OP-EXTRA-01` | notes of the caller |
| `/siswa/kartu` | `OP-EXTRA-02`, `OP-EXTRA-03` | cards and review queue of the caller |
| `/guru` | — | class summary of the caller |
| `/guru/kelas`, `/guru/kelas/[id]` | `OP-CLASS-01`, `OP-CLASS-02`, `OP-CLASS-04`, `OP-CLASS-05`, `OP-CLASS-07`, `OP-CLASS-08` | roster of RD-CLASS-01 |
| `/guru/modul`, `/guru/modul/[id]` | `OP-LEARN-01`, `OP-LEARN-02`, `OP-LEARN-03`, `OP-LEARN-04`, `OP-LEARN-05`, `OP-LEARN-06`, `OP-LEARN-07` | module list and drafts of RD-LEARN-02 |
| `/guru/bank-soal` | `OP-ASSESS-02`, `OP-ASSESS-03`, `OP-ASSESS-04` | items of the caller |
| `/guru/asesmen`, `/guru/asesmen/[id]` | `OP-ASSESS-01`, `OP-ASSESS-05`, `OP-ASSESS-06`, `OP-ASSESS-07`, `OP-ASSESS-10`, `OP-AI-02`, `OP-AI-03` | results of RD-ASSESS-03 |
| `/guru/peta` | — | heatmap of RD-AI-01 |
| `/guru/ekspor` | `OP-ANALYTICS-02` | the export handler itself |
| `/admin`, `/admin/pengguna` | `OP-ADMIN-01`, `OP-ADMIN-02`, `OP-ADMIN-03` | account list of RD-ADMIN-01 |
| `/admin/data-master` | `OP-ADMIN-04`, `OP-ADMIN-05` | reference rows of RD-ADMIN-01 |
| `/admin/kurikulum` | `OP-ADMIN-06` | CP rows of RD-ADMIN-01 |
| `/admin/ai` | `OP-ADMIN-07` | usage and quota of RD-ADMIN-01 |
| Student layouts (tutor panel) | `OP-AI-04` | `getTutorPanelState` of RD-AI-03 |

Every page also hosts `OP-AUTH-03` in the account menu and `OP-NOTIF-01` / `OP-NOTIF-02` over the
`RD-NOTIF-01` list in the notification panel; those two operations are not repeated in the table.

## 4. Surfaces Without a Read Identifier

Six pages exist as a form over an operation and carry no `RD-` identifier in `API-SPEC.md` §11:
`/gabung`, `/siswa/catatan`, `/siswa/kartu`, `/guru`, `/guru/bank-soal`, `/guru/asesmen` and
`/guru/ekspor`. Their guards are those of the operation they post to, and their content is the
caller's own rows, which the operation already scopes. This document does not invent identifiers
for them. If the G5 reviewer wants them indexed as read surfaces, the change belongs in
`API-SPEC.md` §11 and then in `API-ENDPOINT-MAP.md` §6, with the next free identifier in the
matching group.

## 5. Access Summary

| Rule | Statement |
| :--- | :--- |
| Anonymous reach | `/masuk`, `/siswa/masuk` only; an authenticated visitor is redirected to the home of their role (RD-AUTH-01) |
| Student reach | `/siswa/**` and `/gabung`; a teacher or admin is refused, not silently redirected to the student home |
| Teacher reach | `/guru/**` |
| Admin reach | `/admin/**` |
| Cross-class reach | A teacher opening `/guru/kelas/[id]` for a foreign class receives the not-found state; the navigation never offers the link |
| Deep link while signed out | The intended path is kept in a query parameter and replayed after sign-in, except for the assessment attempt page, which restarts the attempt window check |
| Assessment attempt | No navigation, no footer, no tutor launcher while an attempt is open; leaving the page keeps the attempt open and the remaining time is shown on return |

## 6. URL Conventions

| Rule | Example | Reason |
| :--- | :--- | :--- |
| Route folders are Indonesian nouns in kebab-case | `bank-soal`, `peta`, `umpan-balik` | The visible URL matches the label the user reads |
| A dynamic segment is a noun identifier, never a verb | `/guru/modul/[id]`, `/siswa/asesmen/[assessmentId]` | `PROJECT-STRUCTURE.md` §2 |
| No query parameter changes what the user may see | `?tab=`, `?topic=` are presentation only | Authorization never depends on the URL |
| A page that mutates posts to its operation, not to a URL | `action:classes.createClass` | ADR-0003 |
| No path carries a version segment outside `/api/v1` | `/siswa/modul/...` | Only the HTTP contract is versioned (`API-VERSIONING.md`) |

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-14