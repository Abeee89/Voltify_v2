# Progress

Stage: 7 — Workflow, Tasks and Specifications
Scope: rolling progress of the milestone roadmap M00–M15. `MILESTONE-ROADMAP.md` defines the
milestones; `TASKS.md` is the task register; this file records where each milestone stands,
which gates are open, and what the next action is. The update rule of
`docs/00-governance/PROJECT-STATUS.md` §1 makes this file the per-chapter progress log for the
implementation stages, so `PROJECT-STATUS.md` stays a gate record only.

## 1. Milestone Progress

| Milestone | Status | Next action | Blocked by |
| :--- | :--- | :--- | :--- |
| M00 | IN PROGRESS — C00-01..C00-03 implemented 2026-12-14 | milestone closure: prompt 14 → G11 | G10 (M00) record still OPEN in §2 |
| M01 | IN PROGRESS — C01-01..C01-05 implemented 2026-12-14 (C01-04 on 2026-12-15, C01-05 on 2026-12-16); every chapter of `CHAPTER-MAP.md` is built | milestone closure: the M01 test and completion reports, then G2 | CI skips the identity, class and admin integration rows because the pipeline carries no database secret (KI-1); `AC-08` waits on the human |
| M02 | IN PROGRESS — C02-01..C02-05 implemented 2026-12-16/18 (5 of 5 chapters; closure evidence and the human gate remain) | M02 test and completion reports, then G11/G2 as the roadmap requires | `DATABASE_URL` absent, so `0003_noisy_blue_blade`, `0004_square_satana` and `0005_nebulous_nightmare` are generated but unapplied, the M02 integration rows and E-201..E-203 are skipped and no page could be rendered (KI-2); E-203 also waits on the M03 catalog (F-138), the assessment link on M05 (F-145), the embedding on M04 (F-161) and the simulation-link rows on M03 (F-162) |
| M03 | IN PROGRESS — C03-01/C03-02 accepted at G4 2026-12-07; C03-03 implemented 2026-12-19; C03-04 meter/wiring scenes implemented 2026-12-19 | C03-05 catalog/`OP-SIM-01`, then the M03 test and completion reports | C03-05 remains; E-301..E-304 and the frame trace are NOT RUN without a seeded database (KI-2); T03-016 needs Playwright/Android emulation |
| M04 | IN PROGRESS — C04-01..C04-05 implemented 2026-12-19/20 (5 of 5 chapters; closure evidence and the human gate remain) | M04 test and completion reports, then G5 | `BLK-003` for a production provider; C04-05 unit suite green (42 tests), but I-406/I-408 database rows are BLOCKED without `DATABASE_URL` (KI-2); the hourly-vs-daily quota window needs a human decision (`IMPLEMENTATION-C04-05.md` §8) and the C04-01 stub contract still has 3 failing fixtures |
| M05 | IN PROGRESS — C05-01..C05-06 implemented 2026-12-20/21 (6 of 6 chapters; closure evidence and the human gate remain) | M05 test and completion reports, then the human gate | `DATABASE_URL` absent, so `0007_careless_mephistopheles` is generated but unapplied and I-501..I-514 are BLOCKED (KI-2); `audit_logs` is absent (F-126), so the `deleteQuestion`, `assessment.publish`, `assessment.close`, `attempt.void` and `retake.grant` audit rows are PARTIAL; M10's `notifyAssessmentPublished` is not built, so `publishAssessment` requires the injected writer; C05-05 projections and U-512/U-513/U-517 are complete locally while I-508/I-512 wait on the disposable branch; C05-06 bank/reuse/distribution and U-514/U-515/U-516 are complete locally while I-513/I-514 wait on the disposable branch; the three M05 specification instances exist |
| M06 | IN PROGRESS — C06-01..C06-03 implemented 2026-12-21 (3 of 3 chapters; the documentation half, closure evidence and the human gate remain) | M06 documentation pass (plan step 9: the two FEATURE-SPEC instances and the listed contract rows, including the two new `AssessmentPort` reads), then the integration suite on a disposable Neon branch and the closure report/G7 | `DATABASE_URL`/`AUTH_SECRET` absent, so `0008_bitter_black_widow` is generated but unapplied and I-601..I-616 (including the new I-608/I-609/I-610/I-613/I-614) are BLOCKED (KI-2); `tests/unit/feedback` green (5 files, 70 tests) with U-607 added by C06-03; `AssessmentPort` gained `getRemedialSetForActor` and `getRemedialQuizItems` (contract delta to document in `MODULE-MAP.md` §3); `audit_logs` absent (F-126), so the `remedial.decide` audit leg is injected through `AuditPort` and a missing port refuses with `INTERNAL`; the S-05 trigger is appended manually to the migration; G7 is not raised and M06 tasks remain `OPEN` per plan decision 2 |
| M07 | IN PROGRESS — C07-01..C07-04 implemented 2026-12-22 (4 of 4 chapters; the documentation half, closure evidence and the human gate remain) | M07 closure preparation: apply `0009_low_lethal_legion` and run the §7 suite on a disposable Neon branch, write `docs/13-reports/M07-TEST-REPORT.md`, then raise `G8` for the human | `DATABASE_URL`/`AUTH_SECRET` absent, so `0009_low_lethal_legion` is generated but unapplied and I-701..I-716 are BLOCKED (KI-2); `tests/unit/tutor` green (6 files, 73 tests) covering U-701..U-712; the refusal classifier is deterministic keyword matching, so an unusual paraphrase reaches the provider and is bounded by the guarded scan instead; M08's `ProgressPort` is a fake, so `FR-AI-008`'s weak-topic leg is PARTIAL with owner M08 (decision 15); `E-701..E-703`, `CMP-53..CMP-57`, the `/api/v1/tutor/stream` route file and the `RD-AI-03` page are DEFERRED with the M00 scaffold (decision 14); the panel read reports `quota: null` because the frozen `AiCorePort` has no quota reader; no other module's adapter exists yet — the four ports are injected |
| M08 | IN PROGRESS — C08-01..C08-02 implemented 2026-12-24 (2 of 5 chapters; planning approved) | C08-03..C08-05 and closure (or run `tests/integration/analytics` on a disposable Neon branch) | `DATABASE_URL`/`AUTH_SECRET` absent, so `tests/integration/analytics` (I-801..I-804, I-805, I-806, I-812, I-814, I-815) is BLOCKED and I-810 is BLOCKED on `R-805` (KI-2); production port adapters wait for the M00 scaffold (decision 18); no producer page for four event types (`R-813`) |
| M09 | NOT STARTED | prompt 9 plan after G9 | G9 |
| M10 | NOT STARTED | prompt 9 plan after G9 | G9 |
| M11 | NOT STARTED | prompt 9 plan after G9 | G9 |
| M12 | NOT STARTED | prompt 9 plan after G9 | G9 |
| M13 | NOT STARTED | prompt 9 plan after G9 | G9 |
| M14 | NOT STARTED | school supply of official curriculum (`BLK-001`) plus G9 | `BLK-001`, `BLK-002`, G9 |
| M15 | NOT STARTED | after M13 and M14 close | G9 |

## 2. Gate Status

| Gate | State | Decision artifact |
| :--- | :--- | :--- |
| G1–G8 | CLOSED | approved docs of stages 0–7 (see `PROJECT-STATUS.md` §2); G8 approved 2026-12-06 |
| G9 | CLOSED — approved 2026-12-06 | `docs/11-quality/`, `docs/12-deployment/` (prompt 8) |
| G10 (M00) | OPEN — raised 2026-12-06, awaiting human decision | `docs/10-tasks/milestones/M00/` (prompt 9) |
| G10 (M03) | CLOSED — signed off 2026-12-07 | engine + harness chapters accepted at the human G4 decision; UI chapters C03-03..C03-05 deferred to the M00 scaffold (see §3) |
| G10 (M01) | CLOSED — plan set `Status: APPROVED` 2026-12-06; the human issued the C01-01 and C01-02 build prompts 2026-12-14 | `docs/10-tasks/milestones/M01/` (prompt 9) |
| G10 (M02) | CLOSED — plan set `Status: APPROVED` 2026-12-07; the human issued the C02-01 build prompt 2026-12-16 | `docs/10-tasks/milestones/M02/` (prompt 9) |
| G11 | NOT YET RAISED | `docs/13-reports/` closure reports (prompt 14) |

## 3. Current Position

Prompt `8_Quality & Deployment Planning.md` closed G9 (2026-12-06). Prompt
`9_plan_implementation.md` has raised G10 for M00: the seven-document plan set in
`docs/10-tasks/milestones/M00/` awaits the human decision. No milestone starts before its own
G10 plan approval; the first to implement after approval is M00.

**M00 (Project Foundation)** — the human issued build prompt `10_Build_Chapter x.md` for
chapter C00-01 and it was implemented on 2026-12-14: Next.js App Router scaffold, strict
TypeScript, the Tailwind 4 token layer, the `components/ui` primitives, the Drizzle / Vitest /
Playwright configurations, the `platform/` skeleton (`config/env`, `errors/app-error`,
`obs/logger`) and the `tests/` layout with U-001..U-003 and I-001. Evidence: `npm run build`,
`npm run typecheck` and `npm run lint` green, `npm test` 18 files / 94 tests green, and both
`next start` and `next dev` serve the homepage with the four security headers (report:
`docs/13-reports/C00-01-SCAFFOLD-REPORT.md`). The G10 row in §2 still reads OPEN and the
milestone is not complete: C00-03 (CI workflow) remains, and closure is prompt 14 → G11.

Chapter C00-02 (governance skeleton) followed on the same day: the six governance documents,
the nineteen workflow prompts and environment-file hygiene were audited (report:
`docs/13-reports/C00-02-GOVERNANCE-AUDIT.md`), `.env.example` was added, and two regression
tests now guard key-set parity (U-004) and the footer / env rules (I-002). Suite: 20 files /
101 tests. The audit also recorded that 77 milestone-plan files carry a qualified
`Status: APPROVED (…)` token and four specification templates carry a date slot — both belong
to the documents' own owners, not to this chapter.

Chapter C00-03 (CI pipeline) closed the implementation work: `.github/workflows/ci.yml` runs
the four push jobs — typecheck, lint, unit + integration, build — on a lockfile install with
the Node pin from `.nvmrc`. Every command the workflow runs was executed locally on the same
day (report: `docs/13-reports/C00-03-CI-EVIDENCE.md`): `npm ci` exit 0 with an unchanged
lockfile hash, typecheck and lint clean, 18 files / 97 unit tests and 2 files / 4 integration
tests green, `next build` exit 0. `AC-06` stays PARTIAL until the first push; the milestone
closure is prompt 14 → G11, and `GOVERNANCE.md` has not raised it.

**M03 (Simulation Engine)** — engine + harness chapters accepted at G4 on 2026-12-07
(human signoff):
engine core and harness (C03-01), all eight engines plus the two extension modes (C03-02),
public entry `modules/simulation/index.ts`, and the test suite (`tests/unit/engine/`,
13 files, 81 tests green — fixtures, determinism, domain sweep, snapshot size, catalog
parity, import boundary). The simulation UI chapters (C03-03..C03-05: page shell, scene
components, controls, formula panel, modes, hazard overlay, version chip, `OP-SIM-01` /
`RD-SIM-01` integration, e2e and frame trace) are DEFERRED: the repository has no Next.js
scaffold (`app/`, `package.json` are absent; M00 C00-01 pending), so no page-level
integration or e2e test can run; they move with the M00 scaffold decision and stay tracked
in `TASKS.md` as BLOCKED.

**M01 (Platform DB and Auth)** — chapter C01-01 was implemented on 2026-12-14 after the human
issued the build prompt for it. It delivered the database client (`platform/db/client.ts`), the
M01 Drizzle schema and its generated migration `0001_lively_loki`, the three session
lifetimes in `platform/config/env.ts`, `platform/config/limits.ts`, and the Better Auth wiring
(`platform/auth/{session-lifetime,server,client}.ts`). The ADR-0004 capability check is
resolved: Better Auth's username plugin authenticates a user row with `email = null`, so the
conditional credential adapter is not needed. Evidence: typecheck, lint and 107 unit tests +
4 integration tests green, `drizzle-kit generate` reports no drift, and a permanent test drives
the shipped configuration to prove every logical field maps to an M01 column (report:
`docs/13-reports/C01-01-DB-AUTH-REPORT.md`). Open findings handed to C01-02: Argon2id hashing
(F-103), session-token digest at rest (F-102), the `revoked_at` policy (F-106). No migration has
been applied to a Neon branch yet (no `DATABASE_URL` in this environment).

Chapter C01-02 (identity module) followed on the same day and closed the three findings C01-01
handed over: `platform/auth/credential-hash.ts` hashes PINs and passwords with Argon2id through
the library's `emailAndPassword.password` hooks (F-103), `platform/auth/session-token-store.ts`
wraps the Drizzle adapter so that only a SHA-256 digest of each session token reaches the
database (F-102), and `modules/identity/policy.ts` treats `sessions.revoked_at` as the session
revocation marker (F-106). The chapter also delivered the sign-in and sign-out operations
(OP-AUTH-01..03) in `modules/identity/service.ts`, the sliding throttle over `login_attempts` in
`modules/identity/throttle.ts`, the transport schemas in `modules/identity/schema.ts` and the
counter index migration `0001_rapid_la_nuit`. Evidence: typecheck and lint clean, 141 unit tests
green (34 new: U-103..U-106), and then, against the disposable Neon branch the human supplied,
`npm run db:migrate` applied both migrations and `npm run test:integration` passed 9 of 9 —
including I-101, I-102, I-103, I-105 and the OP-AUTH-02 case of the new
`tests/integration/identity-signin.test.ts`, which self-skips when no `DATABASE_URL` is set (today's
CI behaviour). The first apply attempt also exposed two C01-01 defects that only PostgreSQL can
catch — an `IMPLIES` operator in a check constraint and the missing `CREATE EXTENSION "citext"`
(F-116, F-107) — both corrected in the schema, the migration and its snapshot (report:
`docs/13-reports/C01-02-IDENTITY-REPORT.md`).

Chapter C01-03 (credential reset and change) completed the authentication surface on the same day:
`requestReset` (OP-AUTH-04) writes the single-use `verifications` row that the three-per-hour limit
counts and answers `accepted: true` for a known and an unknown identifier alike; `confirmReset`
(OP-AUTH-05) claims the token inside one transaction (`used_at IS NULL` and a live fifteen-minute
expiry in the predicate), installs the new secret under the account's role floor, revokes every
session of the account and sets `must_change_credential`; `changeCredential` (OP-AUTH-06) verifies
the current secret, replaces the hash, clears the flag (leaving `reset_required` for `active`),
revokes every other session, and stays reachable while the flag is set — the guard already refused
every other operation with `FORBIDDEN`, so A-08's gate needed only `requireSessionActor` as its
seam. The chapter also named the two screens UF-13 had left unnamed (`/reset-sandi`,
`/ganti-sandi`) in `SITEMAP.md`, `USER-FLOW.md` and `PROJECT-STRUCTURE.md`, closing F-110, and
corrected `verifications.identifier` to `citext` per the frozen dictionary (F-120), which needed a
migration whose `ALTER` `drizzle-kit` had generated with a schema-qualified type name (F-121).
Evidence: typecheck and lint clean, 160 unit tests green (19 new), and `npm run test:integration`
passed 13 of 13 against the disposable branch, including I-104 (double confirmation), I-105 (the
other device ends) and I-106 (the flag blocks until the change, then clears). No mail provider is
approved in M01, so a requested token has no delivery channel yet (F-118): the reset is exercised by
issuing the row the way a delivery client would. Report:
`docs/13-reports/C01-03-IDENTITY-CREDENTIAL-REPORT.md`.

Chapter C01-04 (classes) followed on 2026-12-15 and made the platform class-aware:
`modules/classes/{schema,service,index}.ts` implements OP-CLASS-01..08 — `createClass` (an
administrator names the owning teacher, a teacher may name only themselves, F-125), `updateClass`,
`archiveClass` (which revokes the live code in the same transaction), `issueCode` with `rotate: true`
(six characters from a 31-character alphabet drawn with `crypto.randomInt`, retried inside a savepoint
so a collision never fails the caller's transaction), `revokeCode`, `joinClass`, `addStudent` and
`removeStudent` (`removed_at` keeps the row, so attempts keep their reference and the same student can
be added again) — plus the read surface `listClassesForTeacher`, `getClassForTeacher`, `listRoster`
and the shared `isEnrolled(studentId, classId)` that M05/M06 will call. Every owner operation runs
through one predicate (`teacher_id = $actor AND archived_at IS NULL`), so a foreign class, an archived
class and a class that never existed are the same `NOT_FOUND` body (I-108), and `joinClass` resolves
code, lifetime and class state in one query so every dead code answers the single FR-CLASS-002 message
(I-109). The chapter also created the two specification instances the M01 plan owes for the class
surface (`FEATURE-SPEC-CLASSES.md`, `API-SPEC-CLASSES.md`) and recorded seven findings: the class rate
limits have no counter table (F-124), OP-CLASS-01's frozen request cannot name the owning teacher
(F-125), FR-CLASS-005's last activity and OP-CLASS-03's assessment check and audit row need M08/M05
(F-126, FR-CLASS-005 PARTIAL), the `/gabung` screen belongs to C01-05 (F-127), the name index is not
partial so an archived class keeps its name (F-128), `MODULE-MAP.md` §3's intent names were replaced by
the frozen operation names (F-129, closed) and the auth specification instances are still missing
(F-130). Evidence: typecheck and lint clean, 27 files / 175 unit tests green (15 new), and
`npm run test:integration` passed 18 of 18 against the disposable branch with I-108 and I-109 among
them; `npm run db:generate` reports no schema change, so the chapter needed no migration, and the
branch is back to zero rows in all ten tables. Report:
`docs/13-reports/C01-04-CLASSES-REPORT.md`.

Chapter C01-05 (admin account lifecycle) followed on 2026-12-16 and closed the M01 chapter map. It
made account administration a service (`modules/admin/{schema,service,index}.ts`): `createStaff`
(OP-ADMIN-01) validates the role and installs the first credential under a twelve-character floor for
an administrator, `setUserStatus` (OP-ADMIN-02) revokes every session of an account it deactivates
and refuses the last active administrator under a locking count so two concurrent calls cannot both
win, and `resetCredential` (OP-ADMIN-03) serves an administrator for any account and a teacher only
for a student of their own class, setting `reset_required` from `active` alone (an inactive target
keeps its state and only gains `must_change_credential`). The chapter also built every public screen
the flow documents — `/masuk`, `/siswa/masuk`, `/gabung`, `/reset-sandi`, `/ganti-sandi` — plus the
three member shells `/siswa`, `/guru` and `/admin` that `homePathForRole` needs, on the primitives
CMP-03, CMP-10 and CMP-27 and seven auth components CMP-71..CMP-77 (F-114's per-mode credential
sentence is what those forms show); and the seeds of the milestone: `platform/db/seed/*` writes
`roles`, `subjects` and `academic_years` in the reference tier, and the administrator, `guru1`, the
two students and the class `X TITL 1` with its live code in the demo tier, all under UUIDv5 ids so a
rerun is idempotent and `--reset-demo` reproducible. Findings: student creation has no operation at
all (F-133), `audit_logs` does not exist so the "audited" note of the three operations has no table
(F-134), `SEED_ADMIN_*` is absent from the frozen variable register and the demo tier is narrower
than `SEED-DATA-STRATEGY.md` §4 (F-135), Next's route announcer carries `role="alert"` in every
document so a refusal can only be asserted by caption (F-136), and the admin module writes
`users`/`accounts`/`sessions` directly where `MODULE-MAP.md` §4 rule 1 asks for the owner's exported
function (F-137). Evidence: typecheck and lint clean, 29 files / 195 unit tests green (20 new), and
`npm run test:integration` passed 26 of 26 against the disposable branch with I-107/A-12 among them,
against a branch that also carried the demo tier; `npx playwright test` passed 14 of 14 twice in a
row without a reseed between the runs (E-101..E-104). Report:
`docs/13-reports/C01-05-ADMIN-SCREENS-SEEDS-REPORT.md`.

**M02 (Learning and Curriculum)** — the human issued the C02-01 build prompt on 2026-12-16 with an
unfilled implementation-scope placeholder, so the chapter was taken from the approved plan set
(`CHAPTER-MAP.md` §1 row C02-01, `TASK-BREAKDOWN.md` row T02-001). Chapter C02-01 built the M02 schema
and the learning service: `platform/db/schema/index.ts` gained the four enums of
`DATABASE-DESIGN.md` §7 (`validation_status`, `module_status`, `section_content_type`,
`cognitive_level`) and the five tables `cp_mappings`, `learning_modules`, `module_objectives`,
`module_sections` and `module_simulation_links` with the unique keys, checks and delete rules of
`DATABASE-CONSTRAINTS.md` §3–§5; migration `0003_noisy_blue_blade` (4 types, 5 tables, 8 FKs, 9
indexes, additive only) was generated from that diff. `modules/learning/{schema,service,index}.ts`
carries the OP-LEARN-01..07 payloads, a dependency-free markdown policy (`sanitizeSectionBody`
removes tags and comments and the schema refuses `javascript:`/`vbscript:`/`data:` destinations), the
set-equality guard `sectionOrderProblem`, the seven operations with one ownership predicate
(`saveModuleMeta`, `saveSection`, `reorderSections` as a two-phase permutation in one transaction,
`saveObjective`, `deleteSection`, `publishModule` under `SELECT … FOR UPDATE` with the completeness
gate, `archiveModule`), the `saveModule` facade and the RD-LEARN-01 read half
(`listModulesForStudent`, `getModuleForStudent`, `getModuleSequence`); `modules/classes` gained
`enrolledSubjectIds` so the enrollment join stays with its owner (`MODULE-MAP.md` §4 rule 1).
Evidence: typecheck clean, lint 0 problems, 31 files / 223 unit tests green (U-201 21 cases, U-202 7
cases) and `npm run test:integration` 2 files / 4 tests green with 4 files / 22 skipped because this
environment has no `DATABASE_URL`; `npx drizzle-kit check` reports "Everything's fine". Findings: the
`simulations` FK C03-05 must add (F-138), two indexes that duplicate unique keys and are not created
(F-139), the absent `chunk_count` (F-140), the missing rate-limit counter (F-141), the missing audit
table (F-142), the `saveModule` facade over the five frozen operations (F-143), render-time
sanitisation owed by C02-04 (F-144) and the absent module topic tag (F-145). The migration is
**generated but unapplied** (KI-2): no credentials reach a database from this environment, so
T02-001's "applies to a disposable branch" line and the M02 integration rows stay `NOT RUN`. Report:
`docs/13-reports/C02-01-LEARNING-SERVICE-REPORT.md`.


**C02-02 (CP mapping)** — the human issued the C02-02 build prompt on 2026-12-16, again with an
unfilled implementation-scope placeholder, so the chapter was taken from the plan set
(`CHAPTER-MAP.md` §1 row C02-02, `TASK-BREAKDOWN.md` row T02-002). It implements OP-ADMIN-06
(`FR-ADMIN-003`) over C02-01's `cp_mappings` table and the first administrative surface of
`RD-ADMIN-01`. `modules/admin/schema.ts` carries `upsertCpMappingSchema` with the transition rule
(`validated` requires a non-empty trimmed `element`, refused by a `superRefine` on `fields.element`),
`modules/admin/service.ts` carries `upsertCpMapping` (insert without `id`, update by primary key with
it, `CONFLICT { cp_code }` translated from `cp_mappings_subject_code_key`, `VALIDATION_FAILED { id }`
and `{ subject_id }` for the two missing references, and no audit write — F-134) and the
`listCpMappings` read grouped by subject; the barrel exports both. The UI is CMP-19
`components/ui/table.tsx`, CMP-04 `components/ui/textarea.tsx`, CMP-05 `components/ui/select.tsx`
(native element only, F-148), CMP-69 `components/admin/cp-mapping-row.tsx` (the
`REQUIRING SCHOOL VALIDATION` marker as text inside a provisional row, and the same row as a card
below `md`) and CMP-78 `components/admin/cp-mapping-form.tsx` (a new component id, recorded in the
inventory); `/admin/kurikulum` reveals at most one form from `?cp=`/`?subject=` and redirects after
`runAction`, and `app/(admin)/admin/layout.tsx` now carries the container, the admin navigation and
the sign-out for both admin pages. Evidence: typecheck clean, lint exit 0 with 0 problems, 32 files /
238 unit tests green (U-201's 15 administrative cases among them) and `npm run test:integration` 2
files / 4 tests green with 5 files / 30 skipped — I-206's eight scenarios are written, self-skipping
and named, because this environment has no `DATABASE_URL` (KI-2); `npm run db:generate` reports no
schema change, so C02-02 adds no migration, and `npm run build` fails without environment variables
while passing with placeholder values, where `/admin` and `/admin/kurikulum` build as dynamic routes.
The rendered page is `NOT RUN` (no session, no database) and is reported as such. Findings: the
`CHAPTER-MAP.md` cell that attributes the transition rule to U-203 while `TEST-PLAN.md` defines U-203
as the publication gate (F-146), the `is_active` flag `listCpMappings` does not select (F-147) and
the CMP-05 listbox variant the inventory row names but this chapter did not build (F-148). Report:
`docs/13-reports/C02-02-CP-MAPPING-REPORT.md`.

**C02-03 (module authoring UI)** — the C02-03 build prompt, also issued 2026-12-16, carried the same
unfilled implementation-scope placeholder, so the chapter was taken from the plan set again
(`CHAPTER-MAP.md` §1 row C02-03, its §2 boundary row and `TASK-BREAKDOWN.md` row T02-003). It builds
the teacher's authoring surface of `RD-LEARN-02` over the frozen OP-LEARN-01..07 of C02-01:
`/guru/modul` lists the caller's own modules in every status, grouped under the subject labels a new
`modules/admin.listSubjectOptions` serves, with the `?baru=1` create form; `/guru/modul/[id]` holds
the metadata (a read-only summary or CMP-79 `ModuleMetaForm`), CMP-36 `ObjectiveList` with CMP-81
`ModuleObjectiveEditor`, CMP-82 `ModuleSectionList` with CMP-80 `ModuleSectionEditor` and its live
CMP-37 preview, CMP-83 `PublishPanel` with its checklist, and the `?pratinjau=1` reading preview; a
foreign or absent identifier renders an inline `MissingModule` card instead of a bare 404. The eight
actions of `app/(teacher)/guru/modul/actions.ts` wrap `runAction('OP-LEARN-0x')` and revalidate the
module path after the result, and `app/(teacher)/layout.tsx` is the shell both teacher pages now
share (the home page was slimmed to its landing text). `modules/learning` gained `RD-LEARN-02`'s read
surface — `listModulesForTeacher` over `author_id = actor` in every status, and
`getModuleForTeacher`, which adds the published-module-of-a-taught-subject branch of `API-SPEC.md`
§11 through the new `classes.taughtSubjectIds` while every write stays author-only, and answers a
foreign draft, a foreign subject and an identifier that never named a module with one `NOT_FOUND`
body (F-149). The `OP-LEARN-06` completeness rule moved into the pure `publicationGaps` of
`modules/learning/schema.ts`, so `publishModule`, the panel's checklist and U-203 cannot drift apart.
Evidence: typecheck clean, lint exit 0 with 0 problems, 34 files / 254 unit tests green (238 before
the chapter, with U-206's 10 renderer cases and U-203's 6 gate cases added) and
`npm run test:integration` 2 files / 4 tests green with 6 files / 43 skipped — I-207's 13 scenarios
are written, self-skipping and named, because this environment has no `DATABASE_URL` (KI-2); E-201
is written in `tests/e2e/authoring.spec.ts` and `NOT RUN` for the same reason, and its
student-visibility half is `BLOCKED (student reading surface is C02-04)`. `npm run db:generate`
reports no schema change, so the chapter adds no migration, and `npm run build` compiles with
placeholder environment values, where `/guru/modul` and `/guru/modul/[id]` build as dynamic routes.
Findings: the §11-only "subject teacher" branch (F-149), the frozen set's missing objective delete
(F-150), the declared Markdown subset that stands in for a renderer dependency (F-151), keyboard-only
reordering against UF-09's drag handle (F-152) and the C02-02 report's C02-03 mislabel (F-153).
Report: `docs/13-reports/C02-03-MODULE-AUTHORING-REPORT.md`.

**C02-04 (student reading view + completion)** — the C02-04 build prompt carried the same unfilled
placeholder on 2026-12-18, so the chapter was taken from `CHAPTER-MAP.md` §1 row C02-04, its §2
boundary row and `TASK-BREAKDOWN.md` rows T02-005..T02-008. The schema gained `student_progress` and
`learning_events` with the `progress_status`/`event_type` enums and migration `0004_square_satana`;
`modules/analytics/{schema,service,index}.ts` carries the pure `planModuleCompletion` (U-205) and
`completeModule` (role + Zod, `getModuleSequence` last-section guard, `FOR UPDATE` /
`onConflictDoNothing` once-only transaction, first-writer-only `module_complete` event). The
reading page `/siswa/modul/[moduleId]` renders the section rail (`?bagian`), objectives, CP row with
the provisional marker, CMP-34 content, KaTeX formulas (CMP-35 on installed `katex@0.19.1`),
inline SVG diagrams, simulation mounts and deep links, forward/backward paging, the last-section
completion panel and a post-completion next-module card; `/siswa` carries progress module cards and
`/siswa/modul` lists every reachable published module, under a new student shell. The assessment
link is not rendered because `assessments` and the topic tag are M05 (F-145), and the simulation
harness is not faked because its catalog is M03 (F-138); the chapter renders CMP-84's mount surface
and the stable `/siswa/simulasi/<id>` contract instead. Evidence: typecheck clean, lint 0 problems,
37 files / 268 unit tests green (254 before; U-205 5, U-207 4, U-208 3, U-209 2), `npm run
test:integration` 2 files / 4 tests green with 7 files / 48 skipped (I-208's five scenarios written
and self-skipping without credentials, KI-2), `npm run db:generate` no schema change, `npx
drizzle-kit check` green, `npm run build` PASS with placeholder values, `npx playwright test --list`
18 matches; E-202 is written and self-skips without a seeded branch, E-203 is `BLOCKED` by F-138.
Findings: KaTeX installed to satisfy the already-adopted stack (F-154), no completion-specific
operation or 60/min counter (F-155), the M03 harness gap (F-156), the M05 assessment gap (F-157),
the M08 `in_progress`/`reading_seconds` projection (F-158) and the new component ids CMP-84..87
(F-159). Report: `docs/13-reports/C02-04-STUDENT-READING-REPORT.md`.

**C02-05 (RAG chunking at publication + seed modules)** — the chapter added `material_chunks` and
migration `0005_nebulous_nightmare` (with the pgvector extension), the pure
`platform/content/chunking.ts` (200-token target, 300-token cap, CP→topic mapping), chunk
delete-and-rebuild inside `publishModule` with `chunk_count` in the result, and chunk deletion in
`archiveModule`. A repeated publish of an already-published module leaves its chunk set untouched,
so existing citations stay valid; archive → publish is the replacement path and I-204 asserts it.
The six `content/modules/MOD-0N-*.md` proof files, the interim parser
`platform/db/seed/module-content.ts`, provisional CP rows `CP-DDTK-01..06`, six published seed
modules with objectives/sections/chunks and six `MODULE-SPEC-MOD-0N.md` instances are in place.
Evidence: typecheck clean, lint 0 problems, 39 files / 273 unit tests green (37/268 before; U-204 3
and the seed-content contract 2), `npm run test:integration` 2 files / 4 tests green with 8 files /
53 skipped (I-204/I-205's five scenarios written and self-skipping without credentials, KI-2),
`npm run db:generate` no schema change, `npx drizzle-kit check` green, `npm run build` PASS with
placeholder values (`.next/BUILD_ID` `ZC9w28FXCFemRDL9KOOTE`), `npx playwright test --list` 18
matches. Findings: F-140 closed; no authoring `learning_events` value (F-160), nullable embedding
and the M02/M04 table split (F-161), simulation links deferred to M03 (F-162) and the interim seed
parser (F-163). Report: `docs/13-reports/C02-05-RAG-CHUNKING-SEEDS-REPORT.md`.

**C03-03 (Simulation UI)** — the chapter added the pure `modules/simulation/registry.ts` (eight
architecture keys, six available modes, meter/wiring disabled for C03-04), the shared
`engine/version.ts`, the T03-018 engine corrections (six-band resistor parse and `tempcoPpm`,
per-mode `METER_RANGES` clamp, protection `reset` passthrough), and the UI under
`components/simulation/`: `SimulationHarness`, `ParameterControl`, `FormulaPanel`, `ModeSwitch`,
`HazardOverlay`, `VersionChip`, `LiveRegion` and six SVG scenes. The student page
`/siswa/simulasi/[simId]` guards with `requirePageActor('student')`, resolves the catalog entry
and renders the harness; unknown keys reach `not-found.tsx`. The harness clamps URL/deep-link
values, writes the current parameters with `history.replaceState`, publishes throttled live-region
messages and reveals the K3 hazard overlay from the engine's own flags. Animation is SVG
`animateMotion`/CSS only because `motion` is not in the lockfile (F-164); the circuit engine has
no `overheated` flag (F-165) and there is no catalog index route (F-166).
Evidence: typecheck clean, lint 0 problems, 44 files / 291 unit tests green (39/273 before;
`tests/unit/simulation` adds five files / 18 cases, including U-313/U-317 and U-314..U-316/U-318),
`npx vitest run tests/unit/simulation tests/unit/engine` 18 files / 99 tests green,
`npm run test:integration` 2 files / 4 passed with 8 files / 53 skipped (KI-2), `npm run build`
PASS with placeholder values (`.next/BUILD_ID` `Dvke9MkuMAr7t-T3uYudB`), `npx playwright test --list`
22 matches in 7 files; E-301..E-304 written in `tests/e2e/simulation/simulation-ui.spec.ts`
and NOT RUN without a seeded database. Report:
`docs/13-reports/C03-03-SIMULATION-UI-REPORT.md`.

**C06-01 (AI feedback evaluation orchestration and persistence)** — implemented 2026-12-21:
`platform/db/schema/ai-feedback.ts` adds `remedial_status`, `ai_evaluations`, `remedial_sets` and
`remedial_items`, with migration `0008_bitter_black_widow.sql` and the manually appended S-05
student/attempt trigger. `modules/ai-feedback/{ports,policy,selection,fallback,service,index}.ts`
implements create-or-read `evaluateAttempt`, owning-teacher regeneration capped at revision 4,
the three-leg evaluation/proposal/notification transaction, the deterministic fallback for quota
refusal/provider failure/invalid output, and pure `getEvaluationForAttempt`. Unit tests
`tests/unit/feedback` (25 tests) and `npx eslint` pass; `npx tsc --noEmit` has only pre-existing
errors outside M06. Integration scenarios in `tests/integration/feedback/evaluation.test.ts` are
collected and skipped without `DATABASE_URL`/`AUTH_SECRET`; C06-02 validators and C06-03
lifecycle/serving remain. Report: `docs/10-tasks/milestones/M06/IMPLEMENTATION-C06-01.md`.

**C06-02 (Narrative composition and validation)** — implemented 2026-12-21:
`modules/ai-feedback/validators.ts` exports `validateEvaluationPayload`, running the nine checks
of M06 plan decision 8 in fixed order (`schema_invalid`, `summary_too_long`,
`misconception_ungrounded`, `recommendation_unresolved`, `number_untraceable`,
`weak_topics_mismatch`, `remedial_offer_invalid`, `markup_rejected`, `language_rejected`) and
returning the derived `weak_topics` regardless of the model's echo. `service.ts` now calls it in
place of the C06-01 interim gate (which was deleted); `index.ts` re-exports the validator surface.
Unit tests `tests/unit/feedback/validators.test.ts` (26 tests) cover U-603/U-604/U-605; the
service suite gained two validator-wiring cases. `tests/unit/feedback` 53 tests PASS, `npx eslint`
PASS, `npx tsc --noEmit` has only pre-existing errors outside M06, `npm run db:generate` reports
no schema change. `I-603` remains BLOCKED without `DATABASE_URL`/`AUTH_SECRET`. Report:
`docs/10-tasks/milestones/M06/IMPLEMENTATION-C06-02.md`.

**C06-03 (Remedial set lifecycle and micro-quiz serving)** — implemented 2026-12-21:
`policy.ts` adds the forward-only predicates `canDecide`/`canComplete` plus `canDecideRemedialSet`,
`canViewRemedialQuiz` and the `RemedialStatus` type; `service.ts` adds `approveRemedialSet`
(`OP-AI-02`), `rejectRemedialSet` (`OP-AI-03`), `getRemedialQuiz` (`RD-AI-02` backing) and
`submitRemedialQuiz` (`OP-AI-05`). Approval/rejection share one transaction-scoped path: ownership
`NOT_FOUND`, non-`proposed` `CONFLICT`, the `approved_by`/`approved_at` decision record, exactly
one `remedial.decide` audit row, and — on approval only — the student notification through
`notifyFeedbackReady` on the evaluation's own attempt (M10's dedupe key makes it a no-op, so no
fourth ADR-0009 event). `AssessmentPort` gained `getRemedialSetForActor` and
`getRemedialQuizItems` (contract delta: `remedial_sets` has no `class_id` and the item projection
reads assessment-owned tables, which `MODULE-MAP.md` §4.1 forbids M06 from querying directly).
The quiz projection is key-free by construction and empty while the set is `proposed`/`rejected`;
completion sets `completed_at` and scores nothing. `tests/unit/feedback/lifecycle.test.ts` adds 18
tests (U-607); `tests/unit/feedback` 70 tests PASS, `npx eslint` exit 0, `npx tsc --noEmit` has
only pre-existing errors outside M06, `npm run db:generate` reports no schema change.
`tests/integration/feedback/remedial.test.ts` (I-608, I-609, I-610, I-613, I-614) is written and
BLOCKED without `DATABASE_URL`/`AUTH_SECRET`. Report:
`docs/10-tasks/milestones/M06/IMPLEMENTATION-C06-03.md`.

**C07-01 (Tutor service, context assembly and conversation persistence)** — implemented
2026-12-22: `platform/db/schema/ai-tutor.ts` declares `chat_role`, `chat_sessions` and
`chat_messages` with the two uniques, four foreign keys, three checks and two indexes of
`IMPLEMENTATION-PLAN.md` §5 step 1, and the generated migration is `0009_low_lethal_legion`.
`modules/ai-tutor/{ports,policy,snapshot,context,service,index}.ts` carries the four injected
ports, the prompt-key policy, `acceptSnapshot`, the fixed five-block assembly with its caps and
drop order, and `askTutor`/`getConversation`/`appendMessage` with session resolution, replay and
resume. `tests/unit/tutor` (validation, context, session) is 41 tests PASS; `tests/integration/
tutor/{schema,turn,session}.test.ts` (I-701, I-702, I-703, I-704, I-709, I-710, I-714, I-715) is
written and BLOCKED without `DATABASE_URL`/`AUTH_SECRET`. `npx tsc --noEmit` has only
pre-existing errors outside M07, `npx eslint` exit 0, `npm run db:generate` reports no drift.
Report: `docs/10-tasks/milestones/M07/IMPLEMENTATION-C07-01.md`.

**C07-02 (Streaming contract and transport guards)** — implemented 2026-12-22:
`modules/ai-tutor/frames.ts` adds the four decision-9 frame shapes with their builders,
`encodeFrame`, `TutorSentenceSplitter` and the pure `checkTransport` guard (content type → origin →
session). `service.ts` splits the decision-7 pipeline into `beginTurn` (validation → replay →
session → page scope → snapshot gate → guardrail → quota → retrieval → assembly) and
`runTurnFrames` (provider stream → sentence split → incremental validation → persistence →
terminal frame), exposes `streamTutor` as the route-facing generator and keeps `askTutor` as the
frame-drained wrapper with its C07-01 result shape. Endings: `Hentikan` races the provider iterator
so the partial pair is persisted, a mid-stream validation failure stops the stream with
`invalid_output`, a pre-delta provider failure writes no row with `provider_error`, a post-delta
failure stores the partial pair, a quota refusal records `quota_blocked` with a `RATE_LIMITED`
frame, and a replay yields the stored `done` frame with no provider call. `tests/unit/tutor` is
53 tests PASS (frames: U-702, U-708); `tests/integration/tutor/transport.test.ts` (I-705, I-706,
I-707, I-708, I-711, I-712, I-713, I-716 and the frame-path replay) is written and BLOCKED without
`DATABASE_URL`/`AUTH_SECRET`. `npx tsc --noEmit` has only pre-existing errors outside M07,
`npx eslint` exit 0. Report: `docs/10-tasks/milestones/M07/IMPLEMENTATION-C07-02.md`.

**C07-03 (Assessment guardrail and refusal logging)** — implemented 2026-12-22:
`modules/ai-tutor/guardrail.ts` adds `scanGuardedAnswer` (whole-token, case-insensitive option-label
match: `10 V` never matches `100 V`), `guardedRefusalAnswer` (the fixed refusal plus the
deterministic hint), `classifyTutorQuestion` (the three question-triggered refusal cases of
`AI-TUTOR-SPEC.md` §6, with `live_assessment_answer` reachable only while an attempt is open) and
`refusalAnswer`. `service.ts` scans every sentence before it becomes a frame, so a label never
reaches a frame or a stored row; a hit stores the refusal with `prompt_key='tutor-guarded'` and the
attempt id and records one `fallback` call with `live_assessment_answer`; a classified question
refusal (or a page-empty, retrieval-empty turn) answers from the fixed text with no provider call
and the trigger as `errorCode`. `tests/unit/tutor` is 64 tests PASS (guardrail: U-703, U-707,
U-709); `tests/integration/tutor/guardrail.test.ts` (I-705, I-706, I-716) is written and BLOCKED
without `DATABASE_URL`/`AUTH_SECRET`. `npx tsc --noEmit` has only pre-existing errors outside M07,
`npx eslint` exit 0. Report: `docs/10-tasks/milestones/M07/IMPLEMENTATION-C07-03.md`.

**C07-04 (Panel contract and deferred UI)** — implemented 2026-12-22:
`modules/ai-tutor/service.ts` adds `getTutorPanelState(actor, { moduleId? }, deps)` returning
`{ mode, turns, snapshot, suggestions, quota }` (decision 14): `mode` from `currentMode` (the same
`getOpenAttempt` call the pipeline uses), `turns` from the same last-six read as `getConversation`,
`snapshot` the newest turn in that window that carried one, `suggestions` from
`deriveSuggestions` of `LearningPort.getPageContext` only while the conversation is empty, and
`quota: null` because the only quota port member is the admission guard `checkQuota` and a page
load must not spend the budget. `index.ts` exports `getTutorPanelState`, `TutorPanelState` and
`TutorPanelQuota`. `tests/unit/tutor/panel.test.ts` adds 9 tests (U-712); `tests/unit/tutor` is
73 tests PASS; I-715 in `tests/integration/tutor/turn.test.ts` also asserts the panel snapshot.
`docs/09-specifications/AI-TUTOR-PANEL-SPEC.md` is written (states, `CMP-53..CMP-57`, one live
region, deferred surfaces) and the plan §9 contract rows are applied to `DATA-DICTIONARY.md`,
`DATABASE-CONSTRAINTS.md`, `API-SPEC.md`, `API-ENDPOINT-MAP.md` (read surfaces 13 → 14),
`AUTH-RBAC.md`, `MODULE-MAP.md`, `SITEMAP.md`, `AI-TUTOR-SPEC.md` and `TEST-PLAN.md`.
`E-701..E-703`, `CMP-53..CMP-57`, the route file and `RD-AI-03` stay `DEFERRED` (owner Research
Student, 2026-12-08). `npx tsc --noEmit` has only pre-existing errors outside M07, `npx eslint`
exit 0. Report: `docs/10-tasks/milestones/M07/IMPLEMENTATION-C07-04.md`.

**C08-01 (Event logging and progress projection)** — implemented 2026-12-23:
`platform/db/schema/analytics.ts` owns the `progress_status`/`event_type` enums, `student_progress`
and `learning_events` (re-exported by `schema/index.ts`; DDL already in M02 migration
`0004_square_satana`, no new migration). `modules/analytics/{policy,ports,events,progress}.ts`
add the eight-type decision-9 validation and payload bound, the seven decision-7 injected ports
with recording/throwing fakes, class resolution (`one live class → classId, else null`), and the
decision-10 projection reducer + transactional upsert. `service.ts` adds `recordEvent` (student-only,
rate-limit seam 60/60s, transaction), `getStudentProgress` (actor-scoped reads, hostile-fact filter,
submitted-only average) and `getWeakTopics` (student-self / owning teacher via `getClassScope` /
admin refused; 75% and three-answered floor). `index.ts` exports the new surface. Tests:
`tests/unit/analytics` 5 files / 36 tests PASS (new U-801, U-802, U-803, U-804, U-811; U-205
preserved); `tests/integration/analytics` 2 files / 8 tests skipped BLOCKED without
`DATABASE_URL`/`AUTH_SECRET` (KI-2), with I-810 additionally BLOCKED on `R-805`. `npx eslint`
exit 0; `npx tsc --noEmit` has only the pre-existing errors outside M08. Docs: decision-17
C08-01 rows in `DATA-DICTIONARY.md`, `DATABASE-CONSTRAINTS.md`, `MODULE-MAP.md`, `AUTH-RBAC.md`;
new DRAFT `docs/09-specifications/ANALYTICS-DASHBOARD-SPEC.md`. Report:
`docs/10-tasks/milestones/M08/IMPLEMENTATION-C08-01.md`.

**C08-02 (Misconception heatmap)** — implemented 2026-12-24:
`modules/analytics/heatmap.ts` adds the pure decision-12 builder (`computeClassHeatmap`,
`filterHeatmapAttempts`, `HEATMAP_MIN_ATTEMPTS = 5`) with topic rows, indicator columns,
row-derived cell denominators, `null` shares for unanswered topics, drill-down option counts
and distractor diagnosis; `modules/analytics/schema.ts` adds the strict `getClassHeatmapSchema`
(UUID class, optional pretest/quiz/posttest, paired `from`/`to` instants, `from < to`, ≤ 366
days); `getClassHeatmap(actor, input, deps)` rejects non-teacher/non-admin actors before
validation, resolves class scope and requests `statuses: ['submitted', 'expired']`,
`closedOnly: true` facts through the existing `ClassesPort`/`AssessmentPort` seams. Unit:
`tests/unit/analytics/heatmap.test.ts` covers U-805, U-806 and U-813; `npx vitest run
tests/unit/analytics` is 6 files / 50 tests PASS. Integration:
`tests/integration/analytics/heatmap.test.ts` adds I-805/I-806; `tests/integration/analytics`
is 3 files / 10 tests skipped (BLOCKED KI-2). `npx eslint` exit 0; `npx tsc --noEmit` has only
the pre-existing errors outside M08. Docs: new DRAFT
`docs/09-specifications/ANALYTICS-EXPORT-SPEC.md`; `MODULE-MAP.md` §3. Report:
`docs/10-tasks/milestones/M08/IMPLEMENTATION-C08-02.md`.

## 4. Next Actions

1. Close M01: write the milestone test and completion reports from the green evidence of
   C01-01..C01-05 and raise G2 for the human decision (`AC-01`..`AC-09`; A-02, A-03, A-09, A-10 and
   A-11 stay `NOT RUN (owning milestone)`, and `AC-05` passes under the M01 reading of
   `CHAPTER-MAP.md` while `SEED-DATA-STRATEGY.md` §4's full demo volume waits for M02+ tables,
   F-135).
2. Wire the disposable Neon branch into CI as repository secrets so the identity, class and admin
   integration rows stop being skipped (KI-1), and record its ownership.
3. Decide the three M02-boundary gaps the admin chapter recorded — student creation (F-133), the
   audit table (F-134) and the direct write to `users`/`accounts`/`sessions` from `modules/admin`
   (F-137) — together with the rate-limit backing store (F-124).
4. Close M00 with prompt 14 → G11 (all three chapters implemented; the first push turns `AC-06` from
   PARTIAL to PASS).
5. M03 C03-03 is implemented 2026-12-19 (page shell, scenes, controls, formula panel, modes, hazard
   overlay, version chip); C03-04 (meter/wiring surfaces) and C03-05 (catalog, `OP-SIM-01`/`RD-SIM-01`,
   seed, frame trace) remain, then the M03 test and completion reports. E-301..E-304 still need a
   seeded disposable branch (KI-2).
6. Apply `0003_noisy_blue_blade`, `0004_square_satana` and `0005_nebulous_nightmare` to a disposable
   Neon branch, run `npm run db:seed:reference` and `npm run db:seed:demo`, then run the M02
   integration and end-to-end rows (KI-2): I-204/I-205 and I-206..I-208, E-201..E-203, the six
   seeded modules and their chunk rows, the rendered `/admin/kurikulum`, both authoring pages and
   the student reading view. C02-02's report §7 items 2 and C02-03's report §7 item 5 read C02-03
   and the master data differently from `CHAPTER-MAP.md` §1, which is F-153; no master-data chapter
   exists in M02, and `subjects.is_active` is now served by `listSubjectOptions`.
7. Write the M02 milestone test and completion reports from the green local evidence and the
   database run above, then close M02 with the human gate. Remaining owning-milestone work:
   M04 embeddings/retrieval (F-161), M03 simulation catalog and link rows (F-138, F-162), M05
   assessment link (F-145), M14 full parser/content (F-163), and T02-007/E-203 plus T02-008 stay
   `BLOCKED` until those land.

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-24