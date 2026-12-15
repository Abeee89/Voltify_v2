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
| M01 | IN PROGRESS — C01-01..C01-04 implemented 2026-12-14 (C01-04 on 2026-12-15) | C01-05 (admin account lifecycle, sign-in screens, `/gabung`, seeds) after the human issues its build prompt | C01-01..C01-04 need nothing; CI still skips the identity and class integration rows because the pipeline carries no database secret |
| M02 | NOT STARTED | prompt 9 plan after G9 | G9 |
| M03 | DONE (engine chapters) — UI chapters deferred | engine + harness chapters accepted at G4 (signoff 2026-12-07); C03-03..C03-05 move with the M00 scaffold | M00 C00-01 scaffold for the UI chapters |
| M04 | NOT STARTED | prompt 9 plan after G9 | G9; `BLK-003` for production provider |
| M05 | NOT STARTED | prompt 9 plan after G9 | G9 |
| M06 | NOT STARTED | prompt 9 plan after G9 | G9; `BLK-002` for corpus |
| M07 | NOT STARTED | prompt 9 plan after G9 | G9; `BLK-002`, `BLK-003` |
| M08 | NOT STARTED | prompt 9 plan after G9 | G9 |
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

## 4. Next Actions

1. Implement C01-05 (T01-008..T01-011): the admin account lifecycle, the two sign-in screens, the
   `/gabung` join screen with `E-103` (F-127) and the seeds; it also builds the pages for
   `/reset-sandi` and `/ganti-sandi` and gives the class operations their forms.
2. Wire the disposable Neon branch into CI as repository secrets so the identity and class
   integration rows stop being skipped (KI-1 of the C01-04 report), and record its ownership.
3. Catch up the FEATURE-SPEC/API-SPEC instances for the auth operations (F-130) while C01-05 runs or
   at M01 closure, and decide the rate-limit backing store (F-124).
4. Close M00 with prompt 14 → G11 (all three chapters implemented; the first push turns `AC-06` from
   PARTIAL to PASS).
5. M03 follow-up, now unblocked by C00-01: implement C03-03..C03-05 (page shell, scene components,
   controls, formula panel, modes, hazard overlay, version chip), re-open the deferred tasks, then run
   the e2e and frame-trace obligations.

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-15