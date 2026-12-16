# C01-05 — Admin Account Lifecycle, Public Screens and Seeds

Stage: 5 — Implementation (chapter record, not a milestone closure report)
Scope: chapter C01-05 of milestone M01 (`CHAPTER-MAP.md` line 18) and its four tasks T01-008..T01-011:
`modules/admin/{schema,service,index}.ts`, the entry and member screens under `app/(public)/` with
`components/auth/`, `platform/db/seed/*`, `playwright.config.ts` and the tests. It is the last chapter
of the M01 chapter map, so it also builds the two pages C01-03 named (`/reset-sandi`, `/ganti-sandi`)
and the class-join screen C01-04 handed over (F-127). It does **not** close M01: the milestone test
and completion reports and the G2 decision remain (`AC-08`), and no milestone acceptance criterion is
signed off here.
Related: `docs/10-tasks/milestones/M01/{CHAPTER-MAP,IMPLEMENTATION-PLAN,TASK-BREAKDOWN,TEST-PLAN,ACCEPTANCE-CRITERIA}.md`,
`docs/04-api/{API-SPEC,AUTH-RBAC,API-ERROR-HANDLING}.md` §1, §4, §5, §10, §12,
`docs/03-data/{DATABASE-DESIGN,DATA-DICTIONARY,SEED-DATA-STRATEGY}.md` §2–§5,
`docs/10-tasks/IMPLEMENTATION-LOG.md` entry L-008.

## 1. Deliverables

| File | State | Content |
| :--- | :--- | :--- |
| `modules/admin/schema.ts` | new | the transport boundary: `createStaffSchema` (name 1–80, email, role enum `teacher|admin`, `initial_secret` at the eight-character transport floor), `setUserStatusSchema` (`user_id` UUID, `status` enum `active|inactive`), `resetCredentialSchema` (`user_id` UUID, `new_secret` at the six-character transport floor); the constants `STAFF_NAME_MAX_LENGTH` 80, `EMAIL_MAX_LENGTH` 254, `STAFF_SECRET_MIN_LENGTH` 8, `STAFF_SECRET_MAX_LENGTH` 128, `RESET_SECRET_MIN_LENGTH` 6, `RESET_SECRET_MAX_LENGTH` 128, `ADMIN_SECRET_MIN_LENGTH` 12, `STAFF_ROLES`, `MANAGED_STATUSES`; `adminSecretFloorProblem(secret)` (the one role-dependent floor: an administrator's first credential needs twelve characters) and `adminFields(error)`. Imports `zod` only, so the schema unit test loads no server-only module |
| `modules/admin/service.ts` | new | OP-ADMIN-01 `createStaff`, OP-ADMIN-02 `setUserStatus`, OP-ADMIN-03 `resetCredential`, each guarding with `requireRole`, parsing with its schema and answering either a value or an `AppError`; `server-only`. It imports the identity barrel (guards, `secretPolicyOf`, `nextSecretProblem`, `hashCredential`) and the tables `users`, `accounts`, `sessions`, `classEnrollments`, `classes` |
| `modules/admin/index.ts` | new | the module's public surface: the three operations, `adminSecretFloorProblem`, the three schemas, the constants and the inferred input types (`CreateStaff`, `SetUserStatus`, `ResetCredential`) |
| `modules/identity/schema.ts` | extended | `secretPolicyOf(role)` — `AUTH-RBAC.md` §1's `Role → SecretPolicy` mapping — plus the type-only `Role` import it needs; one definition now serves creation, reset, change and reset confirmation |
| `modules/classes/service.ts` | extended | `listOwnEnrollments(headers)`: the signed-in student's live enrollments with the class name **and the owning teacher's name**, which is the name the frozen OP-CLASS-06 payload cannot carry (F-132) |
| `platform/config/env.ts` | extended | `SEED_ADMIN_NAME`, `SEED_ADMIN_EMAIL`, `SEED_ADMIN_SECRET` through a local `blankAsAbsent()` helper, so an empty template value means "not set" and a present value is validated; `.env.example` lists all three, the frozen variable register does not (F-135) |
| `platform/errors/http-map.ts` | new | the action seam: `runAction` maps a thrown `AppError` (or an unexpected error) to the state a form renders, so no action redirects on failure and no screen re-derives a message |
| `platform/obs/request-id.ts` | new | `newRequestId()` — the server-generated request identifier of `API-ERROR-HANDLING.md` §7, generated rather than read from a client header |
| `app/(public)/layout.tsx` | new | the public shell: brand banner link, one `main`, a footer carrying the version and the school name |
| `app/(public)/_lib/visitor.ts` | new | the page-side guards: `readVisitor`, `landingPathFor(session)`, `redirectAuthenticatedVisitor()`, `requirePageActor(role)` and `requireChangeCredentialSession()` |
| `app/(public)/_lib/auth-tabs.ts` | new | the CMP-10 entries `Siswa` and `Guru dan Admin` (`/siswa/masuk`, `/masuk`) shared by the two sign-in pages |
| `app/(public)/actions.ts` | new | `signOutAction` (OP-AUTH-03) as a server action, redirected back to `/masuk` |
| `app/(public)/masuk/{page.tsx,actions.ts}` | new | the staff sign-in page plus `signInStaffAction` (OP-AUTH-01) and `requestResetAction` (OP-AUTH-04) |
| `app/(public)/siswa/masuk/{page.tsx,actions.ts}` | new | the student sign-in page plus `signInStudentAction` (OP-AUTH-02) and the same reset request |
| `app/(public)/gabung/{page.tsx,actions.ts}` | new | the class-join screen and `joinClassAction` (OP-CLASS-06), which also reads `listOwnEnrollments` to name the teacher |
| `app/(public)/reset-sandi/{page.tsx,actions.ts}` | new | the tokenised reset page and `confirmResetAction` (OP-AUTH-05) |
| `app/(public)/ganti-sandi/{page.tsx,actions.ts}` | new | the forced and voluntary credential change and `changeCredentialAction` (OP-AUTH-06) |
| `app/(student)/siswa/page.tsx`, `app/(teacher)/guru/page.tsx`, `app/(admin)/admin/page.tsx` | new | the three member shells (`h1` `Beranda siswa` / `Beranda guru` / `Beranda admin` and one `SignOutButton`), which exist so `homePathForRole` has a destination — the `/admin/**` surfaces are M02 (RD-ADMIN-01) |
| `components/ui/{input,tabs,error-banner}.tsx` | new | CMP-03, CMP-10 and CMP-27 on the shadcn API |
| `components/auth/*` | new | CMP-71 `SignInForm` (mode `staff|student`), CMP-72 `ResetRequestForm`, CMP-73 `ResetConfirmForm`, CMP-74 `ResetLinkProblem`, CMP-75 `ChangeCredentialForm`, CMP-76 `JoinForm`, CMP-77 `SignOutButton`, and the `error-notice` helpers that turn an action's field map into one caption per input |
| `platform/db/seed/{namespace,connection,reference,demo}.ts` | new | the two seed tiers: `seededUuid()` (UUIDv5 over `4f56bba0-edec-4278-958b-d4bb7162ae3b`), a seed-local `Pool`/Drizzle client (no `@/` import, no `platform/config/env.ts`, no `platform/db/client.ts`), the reference rows (`roles`, `subjects`, `academic_years`, and the administrator from `SEED_ADMIN_*`) and the demo rows (the teacher `guru1@example.test`, the students `siswa01`/`siswa02` with PIN `123456`, the class `X TITL 1`, its live code, and one deliberate non-enrollment so the join screen has something to do); `--reset-demo` deletes the demo identifiers' throttle rows and reset tokens, then enrollments, codes, class and users |
| `tests/unit/admin/admin-schema.test.ts` | new | 13 cases: the OP-ADMIN-01 payload (trim, bounds, role enum, secret floor), the OP-ADMIN-02 status enum and UUID, the OP-ADMIN-03 secret floor boundaries, `adminSecretFloorProblem` for both roles, the constants' relationship, `adminFields` ordering |
| `tests/unit/auth/error-notice.test.ts` | new | 7 cases for the two readers every auth form shares: the catalogue sentence verbatim for the codes that have one, `RATE_LIMITED` rendered as whole minutes rounded up (`540` seconds is `Coba lagi dalam 9 menit.`), the fallback to the catalogue sentence when `retry_after_seconds` is missing, unparsable or zero, the per-mode credential caption for `AUTH_REQUIRED`, the deferred banner for every other code, and the first-declared field of a refusal |
| `tests/integration/admin-lifecycle.test.ts` | new | eight scenarios against the disposable branch: OP-ADMIN-01 (create, duplicate, floor), OP-ADMIN-02 (deactivate revokes sessions, reactivate), the last-admin rule under parked administrators (**I-107**, **A-12**), OP-ADMIN-03 (administrative reset, teacher scope, refusals) and `listOwnEnrollments` |
| `playwright.config.ts` | new | the E2E harness: `testDir ./tests/e2e`, `testMatch '**/*.spec.ts'`, `workers: 1`, `baseURL` from `E2E_BASE_URL` else `http://localhost:3000`, a `webServer` running `npm run dev` only when `E2E_BASE_URL` is unset, chromium, `outputDir test-results` |
| `tests/e2e/{support/demo.ts,sign-in,join-class,sign-out-and-reset}.spec.ts` | new | the demo credentials and three journeys: **E-101**/**E-102** (both sign-ins and their refusals), **E-103** (join, already enrolled, dead code, anonymous redirect), **E-104** (inert session after sign-out, reset request for a real and an invented identifier, unusable token, OP-AUTH-06 change and restore) |
| `docs/09-specifications/{FEATURE-SPEC-ADMIN,API-SPEC-ADMIN}.md` | new | the two instances the admin surface owes: actors, FR-ADMIN-001/002, the flow, acceptance criteria, error states, tables touched, the OP-ADMIN-01..03 request/response schemas, validation rules, refusals and the `audited`/rate-limit gaps (F-133, F-134) |
| `docs/09-specifications/{FEATURE-SPEC-IDENTITY,API-SPEC-IDENTITY}.md` | new | the instances F-130 recorded as missing: sign-in (staff and student), reset and change, OP-AUTH-01..06 |
| no migration | — | the chapter adds no table, column or index: it writes columns M01 already carried (`users.status`, `users.must_change_credential`, `accounts.password_hash`, `sessions.revoked_at`) |

## 2. Decisions

| Decision | Reason |
| :--- | :--- |
| The admin lifecycle lives in a new `admin` module, not in `identity` | `MODULE-MAP.md` §1 already gives `admin` the account lifecycle and `identity` the credential/session machinery; the chapter follows that split and leaves the identity operations untouched |
| OP-ADMIN-02 revokes the target's sessions in the same transaction | `AUTH-RBAC.md` §4: a deactivation that leaves a live session is not a deactivation. The revocation is a guarded `UPDATE … WHERE revoked_at IS NULL` inside the transaction that flips the status, so a failure leaves neither half done |
| The last-admin rule is a locked count, not a read-then-write | `FR-ADMIN-001` allows deactivating an administrator *except the last active one*; two concurrent calls could each see two administrators. The count runs under `SELECT … FOR UPDATE` on the administrator rows inside the transaction, so the second call waits and then refuses with `CONFLICT { status }` |
| `reset_required` is only ever entered from `active` | A deactivated account must not come back to life through a reset. Targeting an `inactive` user installs the hash, sets `must_change_credential` and keeps `status = 'inactive'`, so a reset cannot undo an administrative decision |
| The teacher's reset scope is an enrolment join inside the transaction | `AUTH-RBAC.md` §4 scopes a teacher's reset to their own students. The check joins `class_enrollments` to `classes` on `teacher_id = $actor AND removed_at IS NULL AND archived_at IS NULL` in the same transaction as the write, so a class archived in between cannot widen the scope |
| The administrator creation floor is twelve characters, the transport floor eight | `AUTH-RBAC.md` §1 sets the staff floor at eight and the administrator's first credential higher; the schema keeps the transport floor and `adminSecretFloorProblem` answers the role-dependent one, so a teacher created with eight characters is not refused by a rule about administrators |
| The policy lives in `modules/identity/schema.ts` | `secretPolicyOf` is one mapping for four call sites; putting it in the client-safe schema module (a type-only `Role` import) keeps it out of `platform/db/client.ts` and inside the unit tests |
| Every action returns a state; the action that succeeds redirects | `runAction` and the `app/(public)/*/actions.ts` shape follow C01-02's invariant, so a refusal stays on the page with its captions and a success crosses to the next screen (`/masuk`, `/siswa/masuk`, `/gabung`, `/reset-sandi`, `/ganti-sandi`) |
| Refusals are asserted by caption in E2E, never by `role="alert"` | Next renders its own route announcer with `role="alert"` in every document (F-136), so that role identifies the framework, not the error banner |
| A refused credential shows one sentence per mode | The catalogue sentence for `AUTH_REQUIRED` speaks about a session; the sign-in form replaces it with "Email atau kata sandi tidak cocok." (staff) and the student equivalent (F-114), and keeps the typed values |
| `/gabung` shows the teacher's name through `listOwnEnrollments` | The frozen OP-CLASS-06 response carries `class_id` and `class_name` only (F-132), so the screen reads its own enrolment list after the join instead of widening the contract |
| The seeds are standalone Node programs | `SEED-DATA-STRATEGY.md` §7 runs them outside the app; importing `platform/db/client.ts` would demand the whole `envSchema`, so the tiers build their own small Pool and name whichever `SEED_ADMIN_*` value is missing |
| Seed ids are UUIDv5 over the natural key | §6 requires identical keys on two machines, and `--reset-demo` identifies its rows by those keys rather than by name matching; a re-run therefore rewrites the same four user ids, one class id and one code id |
| The E2E suite runs against the demo dataset and tolerates a second run | **E-103** accepts the already-enrolled answer as a success and **E-104** uses a per-run invented identifier for the request that must not be counted, so a second `npx playwright test` without a reseed still passes; `--reset-demo` clears the counters the demo identifiers accumulate |

## 3. Test Evidence

Rows: `TEST-PLAN.md` §1.3 registers `E-101`..`E-104`, and `ACCEPTANCE-CRITERIA.md` maps
`FR-ADMIN-001`/`FR-ADMIN-002` to `I-107` plus the admin service tests. Both unit files are
supporting coverage (the M01 plan is frozen and registers `U-101..U-106` only).

| Row | What it proves | Result |
| :--- | :--- | :--- |
| `tests/unit/admin/admin-schema.test.ts` | the three payloads at their bounds, the role-dependent administrator floor at 11 and 12 characters, the teacher floor at 8, the status enum, the UUID-only `user_id`, and `adminFields` producing one Indonesian sentence per field in request order | PASS (13 tests) |
| OP-ADMIN-01 | an administrator creates a teacher and a second administrator; the row carries the requested role and `active`; the credential signs in and lands on the role home; the duplicate email is `CONFLICT { email }`; a teacher calling it is `FORBIDDEN`; a `role: 'student'` payload is `VALIDATION_FAILED`; the eleven-character administrator secret is refused on `initial_secret` while eight characters pass for a teacher | PASS |
| `tests/unit/auth/error-notice.test.ts` | the banner text of the shared refusal readers: the catalogue sentence for the codes that have one, the minute form of `RATE_LIMITED` (540 s → 9 minutes, 61 s → 2, 1 s → 1), the fallback when the wait field is absent, textual or zero, the per-mode sign-in caption, and the first-declared field of a refusal | PASS (7 tests) |
| OP-ADMIN-02 (FR-ADMIN-001) | deactivation flips `status` and revokes the live session in the same call — the previous cookie opens no guarded page; reactivation restores `active`; an unknown `user_id` is `VALIDATION_FAILED { user_id }`; a student calling it is `FORBIDDEN` | PASS |
| **I-107** / **A-12** | with every other administrator parked as `inactive`, deactivating the last active one answers `CONFLICT { status: 'Administrator terakhir tidak dapat dinonaktifkan.' }` and leaves the row `active`; the parked rows are restored afterwards, so the branch is left as it was found | PASS |
| OP-ADMIN-03 (FR-AUTH-006) | an administrator resets a student: the new secret signs in, the answer is `{ must_change: true }`, the status becomes `reset_required`, and the previous session is revoked; a teacher resets a student of their own class and gets `FORBIDDEN` for a student of another teacher's class and for a teacher colleague; a secret under the target's floor is `VALIDATION_FAILED { new_secret }`; targeting an `inactive` account leaves it `inactive` with `must_change_credential` set | PASS |
| `listOwnEnrollments` | a student reads the class name and the teacher name of their own enrollments and nothing else: another student's list is empty, an account with no class gets `[]`, and a teacher calling it is `FORBIDDEN` | PASS |
| `E-101` (staff sign-in) | the teacher and the administrator each sign in through `/masuk` and land on `/guru` and `/admin`; a wrong secret keeps the page with `Email atau kata sandi tidak cocok.` and the typed value still in `#secret`; a student identifier is refused on `#email-error` as an invalid email rather than tried against the password | PASS |
| `E-102` (student sign-in) | `/siswa/masuk` accepts `siswa01` with the PIN and lands on `/siswa`, where the student's class and teacher are listed and `/gabung` is reachable; a wrong PIN keeps the page with `Nama pengguna atau NISN dan PIN tidak cocok.` and the identifier still filled in | PASS |
| `E-103` (class join) | `siswa02` types `demo01` and the field up-cases it to `DEMO01`; the confirmation is a heading naming the class with `Guru: ...` and a `Mulai belajar` link; the class and its teacher then appear on `/siswa`; on a second run, when the student is already enrolled, the screen answers `Anda sudah terdaftar di kelas ini.` and the assertion accepts either outcome; a dead code keeps the CMP-27 banner sentence plus `#code-error` `Kode kelas sudah tidak berlaku.` with the typed code still in place; an anonymous visit lands on `/siswa/masuk` | PASS |
| `E-104` (sign-out and reset) | a signed-out student opens nothing (both guarded redirects hold); the staff sign-out returns `/masuk`; the reset request is accepted for a real and for an invented identifier with the same wording; an unusable token replaces the form with `ResetLinkProblem`; OP-AUTH-06 changes the teacher's secret, the old secret stops working and the demo secret is restored | PASS |
| A-02, A-03, A-09, A-10, A-11 | owned by M02–M08 per `AUTH-RBAC.md` §10 | NOT RUN (owning milestone) |
| FR-ADMIN-002 student creation | no operation creates a student in M01 | NOT RUN (F-133) |
| the `audited` row of OP-ADMIN-01..03 | no `audit_logs` table exists in M01 | NOT RUN (F-134) |
| per-hour limits of OP-ADMIN-01..03 | no persisted counter exists in the M01 schema | NOT RUN (F-124) |
| the delivered-token leg of the reset | no mail provider is approved in M01 | NOT RUN (F-118) — covered with a database fixture by `I-104` |

Commands, final state:

| Command | Result |
| :--- | :--- |
| `npm run typecheck` | exit 0 |
| `npm run lint` | exit 0, no problems |
| `npm run test:unit` | 29 files / 195 tests PASS (27 / 175 before the chapter: 13 admin-schema and 7 error-notice cases are new) |
| `npm run test:unit` mid-session | one failure: `U-311` (M03 engine) timed out at 5130 ms against Vitest's 5 s default on a loaded machine; the same test passes at 1521 ms alone and the whole suite is green on the re-run |
| `npm run test:integration` with `DATABASE_URL` and `AUTH_SECRET` | 6 files / 26 tests PASS against the disposable branch (5 / 18 before), and green on a branch that also carries the demo tier |
| `npm run test:integration` without them | the database-backed files skip themselves, which is the shape CI runs (KI-1) |
| `npm run db:seed:reference` twice | the second run writes nothing new; `roles`, `subjects` and `academic_years` hold one row each and the administrator keeps its id |
| `npm run db:seed:demo` twice, then `--reset-demo`, then once more | the same four user ids, the same class id and the same live code `DEMO01`; `--reset-demo` reproduces the dataset and sweeps the counters its own run created |
| `npx playwright test` | 14 passed in 1.1 m, twice in a row with no reseed between the runs; the second run took the already-enrolled branch of `E-103` |
| branch inspection after the final `--reset-demo` and a counter sweep | `users` 4 (one active administrator, one teacher, two students), `accounts` 4, `classes` 1, `class_codes` 1 (`DEMO01`, live), `class_enrollments` 1 (`siswa02` deliberately unenrolled), `academic_years` 1, `subjects` 1; `sessions`, `verifications` and `login_attempts` empty |
| `npm run db:generate` | not re-run: the chapter changes no schema file, so there is nothing to diff |

## 4. Findings

| ID | Finding | State |
| :--- | :--- | :--- |
| F-133 | `FR-ADMIN-002` says an administrator creates student accounts, but OP-ADMIN-01's frozen role enum is `{teacher, admin}` and OP-CLASS-07 enrolls an existing student; no operation creates a student | RECORDED — not invented. In M01 a student account exists only through the demo seed, the seed creates the two students the milestone exit names, and the capability is not faked behind another operation. The owning decision is whether M02's admin screens get a student-creation operation or FR-ADMIN-002 narrows to staff accounts |
| F-134 | `API-SPEC.md` §10 marks OP-ADMIN-01..03 "audited", while the M01 schema has no `audit_logs` table (`DATABASE-DESIGN.md` §8 owns it) | RECORDED — none of the three operations writes an audit row, and none pretends to: each is written so the insert fits its existing transaction once the table exists. `API-SPEC-ADMIN.md` and `FEATURE-SPEC-ADMIN.md` carry the gap |
| F-135 | `SEED_ADMIN_NAME`, `SEED_ADMIN_EMAIL` and `SEED_ADMIN_SECRET` are read by the reference tier but absent from the frozen `ENVIRONMENT-VARIABLES.md` register, and the demo tier is narrower than `SEED-DATA-STRATEGY.md` §4 (two teachers, thirty students, two classes, thirty enrollments, plus modules/assessments/attempts) | RECORDED — `platform/config/env.ts` declares the three variables (optional, empty means unset) and `.env.example` lists them; the frozen register is not editable, so the owner has to add them or the seeds stay undocumented. The demo tier is the M01 reading of the milestone exit ("teacher, admin, two students, one class"): §4's remaining volume needs tables of M02+ and is not simulated |
| F-136 | Next.js renders a route announcer with `role="alert"` in every document, so `role="alert"` cannot select an application error banner | RECORDED — the E2E suite asserts refusals through their caption text; `ACCESSIBILITY.md`'s `role="alert"` requirement for CMP-27 still holds for people, and any future test that selects by role would find the framework's node. No screen changed |
| F-137 | `modules/admin` writes `users`, `accounts` and `sessions` and reads `classes`/`class_enrollments` directly, while `MODULE-MAP.md` §4 rule 1 says a module reaches another module's data only through its exported function (`classes` already reads `users` for its roster) | RECORDED — `identity` exposes no write surface for status, credential replacement or session revocation, and adding one would make identity own the administrative lifecycle that `MODULE-MAP.md` §1 assigns to `admin`. The binding is written into `MODULE-MAP.md` §1 with this finding id; the module boundary is an M02 decision |
| F-114, F-118, F-124, F-127, F-132 | the per-mode refused-credential sentence, the missing mail channel, the missing rate-limit counter, the `/gabung` hand-over and the teacher name the frozen join response omits | CLOSED for F-114 and F-127 (the forms show the caption, the join screen exists), PARTIAL for F-132 (the screen reads the name through `listOwnEnrollments`; the frozen response still omits it), OPEN unchanged for F-118 and F-124 |
| F-130 | the FEATURE-SPEC/API-SPEC instances for the auth operations were missing | CLOSED — `FEATURE-SPEC-IDENTITY.md` and `API-SPEC-IDENTITY.md` exist, and this chapter added the admin pair as well |

## 5. Security Notes

- **RBAC is server-side only.** Each operation starts with `requireRole`: OP-ADMIN-01 and OP-ADMIN-02
  accept `admin` alone, OP-ADMIN-03 accepts `admin` and `teacher` and then narrows the teacher's scope
  by the enrolment join. The pages use `requirePageActor`/`requireChangeCredentialSession` for their
  redirect, but no screen is trusted for a decision (`AUTH-RBAC.md` §3, NFR-SEC-002).
- **Deactivation means revocation.** OP-ADMIN-02 revokes every live session of the target inside the
  transaction that flips its status; the previous cookie opens no guarded page (asserted in
  `admin-lifecycle.test.ts` and in `E-104`'s sign-out half).
- **A reset cannot resurrect an account.** `status = 'reset_required'` is reachable from `active`
  only; an `inactive` target keeps its status and gains `must_change_credential`, and the reset
  revokes every session either way.
- **The last administrator cannot be removed by a race.** The count runs under `SELECT … FOR UPDATE`,
  so two concurrent deactivations serialize and the second one refuses.
- **No account enumeration at sign-in or at reset.** A refused credential answers one sentence per
  mode and a reset request answers `accepted: true` for a known and an unknown identifier alike; the
  E2E suite asserts the equality of the two answers (F-115's timing side channel stays open, C01-02).
- **The tokens are never stored in the clear.** Sessions keep a digest only (C01-01) and reset tokens
  are hashed on the way in (C01-03); `--reset-demo` deletes the demo identifiers' reset rows so a
  demonstration does not inherit a live token.
- **No secret reaches the client.** The three operations are server actions, the credential hash is
  computed server-side, and the provider/seed secrets are read in server-only modules
  (`AI-ARCHITECTURE.md` §7 rule 5, `SEC-*` of `SECURITY.md`).
- **No seed secret is a literal.** The administrator comes from `SEED_ADMIN_*`; the demo teacher and
  students use documented demo credentials, which is what `SEED-DATA-STRATEGY.md` §4 specifies for a
  development tier and what the E2E suite reads from `tests/e2e/support/demo.ts`.

## 6. Known Issues

| ID | Issue | Effect |
| :--- | :--- | :--- |
| KI-1 | CI carries no database secret | The identity, class and admin integration files skip themselves in the pipeline (`AC-06` of M00 stays PARTIAL); they run locally against the disposable branch |
| KI-2 | No mail or SMS provider is approved in M01 (F-118) | A reset token has no delivery channel: `E-104` asserts the request leg and the refusal of an unusable token, and the delivered-token leg is `I-104`'s database fixture |
| KI-3 | `--reset-demo` deletes no sessions | Sessions of the administrator created from `SEED_ADMIN_*` survive a reset, because that account is reference-tier data the demo sweep never deletes; the six rows observed after two E2E runs (one of them signs in as the admin) were removed by hand, and the gap is recorded rather than fixed here |
| KI-4 | The E2E suite reads the demo dataset and its throttle windows | A run leaves refused-credential rows behind; the demo identifiers carry five failures per ten minutes and three reset requests per hour, so `--reset-demo` (which sweeps them) is the documented step before a run. The invented identifier of `E-104` is per-run by design and is never swept |
| KI-5 | `U-311` of the M03 engine suite runs a Node child process inside Vitest's 5 s default timeout | It timed out once (5130 ms) on a loaded host and passes at 1521 ms alone; not this chapter's file, but the timeout has no headroom |
| KI-6 | `tsconfig.tsbuildinfo` is tracked (KI-6 of C01-04) and the user's commit `25422ab` captured this session's scratch files | The chapter deletes `tmp-probe.mjs`, `e2e-out*.txt`, `probe-out.txt`, `verify-out.txt` and `det-out.txt` in the working tree, so the next commit removes them; the build cache stays tracked |

## 7. Remaining Work

1. M01 closure: the milestone test report and completion report over C01-01..C01-05, then the G2
   decision (`AC-08`); A-02, A-03, A-09, A-10 and A-11 stay `NOT RUN (owning milestone)`.
2. Wire the disposable Neon branch into CI as repository secrets (KI-1).
3. Decide the three gaps this chapter recorded — student creation (F-133), the audit table (F-134)
   and the direct write to the identity tables (F-137) — with the rate-limit backing store (F-124) and
   the mailer (F-118).
4. M02 owns the `/admin/**` surfaces (RD-ADMIN-01) that call these operations; the member shell is a
   placeholder, not a screen.
5. Add `SEED_ADMIN_*` to the frozen variable register (F-135) and grow the demo tier to
   `SEED-DATA-STRATEGY.md` §4's volume as the owning tables arrive.

---

Status: DRAFT
Owner: Research Student
Last Updated: 2026-12-16