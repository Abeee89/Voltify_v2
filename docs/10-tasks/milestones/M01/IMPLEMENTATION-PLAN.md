# M01 — Identity, Roles and Classes Implementation Plan

Milestone: M01 — Identity, Roles and Classes (G2 at exit)
Stage: 9 — Implementation Planning (prompt `9_plan_implementation.md`)
Scope: three-role authentication with server-side RBAC and class-code enrollment
(`MILESTONE-ROADMAP.md` §4): `identity`, `classes`, `admin` (account creation) modules;
sign-in and class-join screens; session revocation; throttle; credential reset and change;
role matrix enforced. This plan raises gate G10; the human decision is the `Status:` of the
`docs/10-tasks/milestones/M01/` plan set.
Related: `MILESTONE-ROADMAP.md` §4, `TASKS.md` §M01 (T01-001..T01-012),
`docs/04-api/AUTH-RBAC.md` §1–§10, `docs/04-api/API-SPEC.md` §3–§4, §12,
`docs/03-data/DATABASE-DESIGN.md` §2–§4, §7, §11, `docs/03-data/DATABASE-CONSTRAINTS.md`
§3–§6, `docs/03-data/SEED-DATA-STRATEGY.md` §3–§4, `docs/02-architecture/SDD.md` §10,
`docs/02-architecture/adr/ADR-0003`, `ADR-0004`, `ADR-0008`,
`docs/11-quality/TEST-PLAN.md` §2, §5.

## 1. Objective

Deliver M01: three-role authentication (student username/NISN + PIN, staff email + password),
server-side RBAC and class-code enrollment, with sessions, revocation, throttling, credential
reset and change, and the admin account lifecycle. The acceptance suite is A-01..A-12 of
`AUTH-RBAC.md` §10, scoped to M01 as §8 below. This milestone builds only `identity`,
`classes` and the account-lifecycle surface of `admin`; every other module starts in a later
milestone.

## 2. Scope In and Out

| In | Out (later milestones) |
| :--- | :--- |
| `platform/db` Drizzle client and generated M01 migrations | any migration for M02+ tables (M02) |
| `platform/config/env.ts` with server-only validation; `platform/config/limits.ts` rate-limit values | provider credentials, AI config (M04) |
| `platform/auth` Better Auth wiring; ADR-0004 capability check and optional thin credential adapter | AI provider adapters (M04) |
| `modules/identity` (FR-AUTH-001–007): credentials, sessions, revocation, role guard, throttle, reset/change | `learning`, `assessment`, `analytics` reads of identity (M02, M05, M08) |
| `modules/classes` (FR-CLASS-001–007): create, update, archive, code issue/revoke/rotate, join, roster | assessment publication to a class (M05) |
| `modules/admin` account lifecycle (FR-ADMIN-001–002): createStaff, setUserStatus, resetCredential | CP mapping, subjects, usage view (M02, M04) |
| Sign-in screens `(public)/masuk`, `(public)/siswa/masuk`; join screen `(public)/gabung` | teacher/student dashboards and class pages (M01 screen shells only, M02 content) |
| M01 schema and seeds: reference (academic year, subject, admin) + demo tier (1 teacher, 2 students, 1 class) | full demo dataset of `SEED-DATA-STRATEGY.md` §4 (M02+) |
| A-01, A-04, A-05, A-06, A-07, A-08, A-12 of `AUTH-RBAC.md` §10 | A-02, A-03, A-09, A-10, A-11 (owning milestones M05/M07/M08) |

## 3. Chapters

| Chapter | Name | Boundary |
| :--- | :--- | :--- |
| C01-01 | Platform DB and auth primitives | `platform/db` client + M01 Drizzle schema and generated migrations; `platform/config/env.ts` and `limits.ts`; `platform/auth` Better Auth wiring; ADR-0004 capability check resolved. No app or module code. |
| C01-02 | Identity module — credentials, sessions, revocation, guard, throttle | `modules/identity/{service,schema,policy,index}.ts` for FR-AUTH-001, 002, 004, 005, 007. No reset/change, no admin surface. |
| C01-03 | Credential reset and change | `action:auth.requestReset`, `action:auth.confirmReset`, `action:auth.changeCredential` (FR-AUTH-006), `must_change_credential` gate. Reuses C01-02's session/credential primitives. |
| C01-04 | Classes module | `modules/classes/{service,schema,index}.ts` for FR-CLASS-001–007; OP-CLASS-01..08 wired. Uses identity's actor context and `academic_years`/`subjects` rows. |
| C01-05 | Admin account lifecycle and seeds | `modules/admin/{service,schema,index}.ts` for FR-ADMIN-001–002; reference + demo seeds; sign-in and join screens. |

## 4. Tasks

| ID | Chapter | Task | Requirement |
| :--- | :--- | :--- | :--- |
| T01-001 | C01-01 | Platform DB client and config (`platform/db`, `platform/config`) | FR-AUTH-004 |
| T01-002 | C01-01 | Better Auth configuration (`platform/auth`), incl. ADR-0004 capability check | FR-AUTH-001, 004 |
| T01-003 | C01-02 | Identity module: credentials, sessions, revocation | FR-AUTH-001–007 |
| T01-004 | C01-02 | Role matrix and `requireRole` guard | FR-AUTH-005 |
| T01-005 | C01-02 | Throttling and lockout via `login_attempts` | FR-AUTH-007 |
| T01-006 | C01-03 | Credential reset and change (incl. `must_change_credential`) | FR-AUTH-006 |
| T01-007 | C01-04 | Classes module: create, join code, enrollment, roster, rotate | FR-CLASS-001–007 |
| T01-008 | C01-05 | Admin account lifecycle (create/deactivate/reactivate, PIN reset) | FR-ADMIN-001, 002 |
| T01-009 | C01-05 | Sign-in screens (staff + student) | FR-AUTH-001, 002 |
| T01-010 | C01-05 | Class-join screen (`/gabung`) | FR-AUTH-003 |
| T01-011 | C01-05 | Seeds: teacher, admin, two students, one class | FR-CLASS-001 |
| T01-012 | C01-02 | Modal: login_attempts unique per identifier+window | FR-AUTH-007 |

## 5. Implementation Order

1. C01-01 — DB and auth primitives. Verify `platform/db` (Drizzle client + config),
   `platform/config/env.ts` (Zod schema validates `DATABASE_URL`, `AUTH_SECRET`, and the three
   session lifetimes of `SDD.md` §10: student 30 d, teacher 7 d, admin 8 h) and
   `platform/config/limits.ts`. Run the ADR-0004 username-capability check; if Better Auth's
   username support with a custom hash policy is missing, write the thin credential adapter in
   `platform/auth/credential-adapter.ts` and record the finding. No app code.
2. C01-02 — Identity module: sign-in (student `username_nisn` + PIN; staff email + password),
   session issue (row in `sessions`, `__Host-sid` cookie per `AUTH-RBAC.md` §2, opaque 256-bit
   token with SHA-256 digest stored), revocation on sign-out, `requireRole(role)` guard
   resolving `{ userId, role, status }`, throttle via persisted `login_attempts` per
   `AUTH-RBAC.md` §7 (case-fold + SHA-256 the identifier, 5 failures/10 min → 10-min lock,
   `RATE_LIMITED` with `retry_after_seconds`, success resets the counter, uniform generic
   failure for unknown identifier and wrong secret). Every function takes the explicit actor
   and applies its ownership predicate inside the query (ADR-0008). Uniform
   `FORBIDDEN`/`NOT_FOUND` per `AUTH-RBAC.md` §5.
3. C01-03 — Credential reset and change: `action:auth.requestReset` (always `accepted: true`,
   3/hour), `action:auth.confirmReset` (single-use `verifications` token, SHA-256 digested,
   15-min expiry, revokes all sessions, sets `must_change_credential`), `action:auth.changeCredential`
   (own account only, clears `must_change_credential`, revokes other sessions, validates the
   next-secret policy per role). The admin reset path is C01-05 but shares these mechanics.
4. C01-04 — Classes module: create (teacher; `subject_id` + `academic_year_id` exist, year
   active; duplicate-name `CONFLICT`), update/archive (owner teacher; archived read-only;
   `CONFLICT` while an assessment is open), code issue/revoke/rotate (globally unique 6-char
   uppercase, default TTL 14 d, `class_codes_code_key` unique), join by code (OP-CLASS-06;
   live+unexpired code → one enrollment row, `CONFLICT` on duplicate/expired/revoked, message
   "Kode kelas sudah tidak berlaku"), roster add/remove (owner; `addStudent` by
   `username_nisn`; remove sets `removed_at` keeping attempts/results; partial unique index
   `class_enrollments_live_unique`). Ownership predicate
   `classes.teacher_id = $actor AND archived_at IS NULL`. FR-CLASS-005 roster shows enrollment
   date + last activity rounded to the minute.
5. C01-05 — Admin lifecycle + seeds: `action:admin.createStaff` (teacher/admin, `CONFLICT` on
   duplicate email), `action:admin.setUserStatus` (cannot deactivate last active admin →
   `CONFLICT`; revoke sessions on deactivate; restore data on reactivate — FR-ADMIN-001),
   `action:admin.resetCredential` (teacher resets only own-class student → `FORBIDDEN`
   otherwise; sets `must_change_credential` — FR-ADMIN-002). Seeds per
   `SEED-DATA-STRATEGY.md` §3–§4: reference (academic year 2025/2026 active, subject DDTK,
   admin from `SEED_ADMIN_*` env) + demo tier (1 teacher, 2 students, 1 class). Sign-in
   screens: `(public)/masuk` (staff), `(public)/siswa/masuk` (student), `(public)/gabung`
   (class join); RD-AUTH-01 redirects an authenticated session to its home.

## 6. Files Expected

| File | Chapter | Purpose |
| :--- | :--- | :--- |
| `platform/db/client.ts` | C01-01 | Drizzle client on the Neon serverless driver (ADR-0002) |
| `platform/config/env.ts`, `platform/config/limits.ts` | C01-01 | Zod env schema (DB + AUTH vars, session lifetimes) and rate-limit values |
| `platform/auth/server.ts`, `platform/auth/client.ts` (+ optional `platform/auth/credential-adapter.ts`) | C01-01 | Better Auth config / thin credential adapter |
| `platform/db/schema/` (users, accounts, sessions, verifications, login_attempts, classes, class_codes, class_enrollments, academic_years, subjects) + generated migrations | C01-01/C01-04 | M01 schema via `drizzle-kit generate` |
| `modules/identity/{service,schema,policy,index}.ts` | C01-02/03 | identity services |
| `modules/classes/{service,schema,index}.ts` | C01-04 | class services |
| `modules/admin/{service,schema,index}.ts` | C01-05 | admin lifecycle services |
| `app/(public)/masuk`, `app/(public)/siswa/masuk`, `app/(public)/gabung` | C01-02/04/05 | sign-in + join screens |
| `tests/unit/`, `tests/integration/` M01 suites | C01-02..05 | per §7 and `docs/11-quality/TEST-PLAN.md` §2 |
| `docs/09-specifications/` FEATURE-SPEC + API-SPEC instances (sign-in, join, classes; auth ops; class ops) | each chapter | DoD docs, created during implementation |
| `docs/10-tasks/PROGRESS.md`, `PROJECT-STATUS.md` | C01-05 | M01 record + G2 gate |
| `.env.example` | C01-01 | `DATABASE_URL`, `AUTH_SECRET` placeholders, no secrets (`ENVIRONMENT-VARIABLES.md` §1) |

## 7. Required Tests

Prefixes per `docs/11-quality/TEST-PLAN.md` §5 (U-, I-, E-). Minimum set, mapped to the
roadmap §4 test strategy (unit: schema/policy/Argon2id; integration: rollback/ownership/
lockout; e2e: sign-in/join/logout/reset):

| ID | Level | Test | Acceptance |
| :--- | :--- | :--- | :--- |
| U-101 | unit | env schema rejects missing `DATABASE_URL` / `AUTH_SECRET` | `parse()` throws naming the key |
| U-102 | unit | session lifetimes differ by role (30 d / 7 d / 8 h) | three distinct config values asserted |
| U-103 | unit | session token is 256-bit random; only the SHA-256 digest is stored | digest stored, plaintext never |
| U-104 | unit | login_attempts throttle-window math (5 per 10 min, retry_after_seconds) | window and expiry math exact |
| U-105 | unit | `requireRole` actor resolution; inactive account refused | `{userId, role, status}` resolved, `FORBIDDEN` for inactive |
| U-106 | unit | PIN/password hashing via Argon2id; identical secrets differ | hash + salt verify; no plaintext |
| I-101 | integration | A-01 student → teacher action `FORBIDDEN`, no row/audit write | class row unchanged, no audit row |
| I-102 | integration | A-04 no-cookie guarded page redirects to sign-in | redirect observed |
| I-103 | integration | A-05 five failures/10 min → sixth `RATE_LIMITED` with `retry_after_seconds`; success after window; retained hashed rows | throttle + expiry + hash assertions |
| I-104 | integration | A-06 double `confirmReset` same token | first succeeds and revokes all sessions; second `VALIDATION_FAILED` |
| I-105 | integration | A-07 two devices, credential change on one | other device `AUTH_REQUIRED`; `sessions.revoked_at` set |
| I-106 | integration | A-08 reset blocks the change-credential gate until the flag clears | `FORBIDDEN` until `changeCredential` succeeds; flag false afterwards |
| I-107 | integration | A-12 deactivate the only active admin | `CONFLICT`; account stays `active`, sessions valid |
| I-108 | integration | class ownership `FORBIDDEN`/`NOT_FOUND` (OP-CLASS-02/05/07) | foreign/archived class `NOT_FOUND`, student `FORBIDDEN` |
| I-109 | integration | enrollment idempotency + expiry message | second join `CONFLICT`; expired/revoked code "Kode kelas sudah tidak berlaku" |
| E-101 | e2e | student sign-in with `username_nisn`+PIN reaches join screen | join screen rendered |
| E-102 | e2e | staff sign-in reaches teacher dashboard | teacher home rendered |
| E-103 | e2e | class join enrolls once and shows class/teacher names | one enrollment; names visible |
| E-104 | e2e | sign-out revokes; logout+reset flow | revoked cookie inert; reset flow completes |

Integration and e2e runs follow `docs/11-quality/TEST-PLAN.md` §3: fixture class with fixed
identifiers, fixed clock for expiry/throttle windows, disposable Neon branch, never `prod`.

## 8. Definition of Done

- All A-01..A-12 of `AUTH-RBAC.md` §10 relevant to M01 pass on integration tests. Five rows
  belong to later milestones (A-02, A-03 → M05; A-09, A-10 → M07; A-11 → M08) and are recorded
  `NOT RUN (owning milestone)` in the closure report, never silently omitted.
- FR-AUTH-001–007, FR-CLASS-001–007, FR-ADMIN-001–002 all verified (§7 + feature specs).
- Seeds create a teacher, an admin, two students and one class
  (`SEED-DATA-STRATEGY.md` §3–§4).
- DoD documentation instances exist in `docs/09-specifications/`: FEATURE-SPEC for sign-in
  (staff + student), class join, classes; API-SPEC instances for the auth operations
  (OP-AUTH-01..06) and the class operations (OP-CLASS-01..08).
- G2 signed by the human owner (the roadmap §4 "G1" literal is a typo; per `TASKS.md` §3 and
  `PROGRESS.md`, the exit gate is G2).

## 9. Documentation Updates

- `PROGRESS.md` M01 row → `IN PROGRESS` at C01-01, `DONE` at G2; `PROJECT-STATUS.md` M01
  record. Executed in the first build session, not by this plan.
- FEATURE-SPEC instances: sign-in (staff + student), class join, classes roster — created
  during C01-02/C01-04/C01-05.
- API-SPEC instances: auth operations (OP-AUTH-01..06), class operations (OP-CLASS-01..08) —
  created during C01-02/C01-04.
- `API-SPEC.md`, `API-ENDPOINT-MAP.md`, `AUTH-RBAC.md` unchanged: contracts are frozen,
  implementation only fills them.
- `ENVIRONMENT-VARIABLES.md` unchanged: keys are already listed.

## 10. Gate

G10 is raised by this plan set; G2 closes the milestone after implementation (prompt 14). No
deployment of any kind occurs in M01.

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-06
