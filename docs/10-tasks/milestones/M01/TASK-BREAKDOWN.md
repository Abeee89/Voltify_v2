# M01 — Task Breakdown

Milestone: M01 — Identity, Roles and Classes
Purpose: the executable task list for M01, derived from `TASKS.md` §M01 (T01-001..T01-012)
and the chapters of `CHAPTER-MAP.md`. Each task is one bounded unit of work with its own exit
evidence.
Related: `IMPLEMENTATION-PLAN.md`, `CHAPTER-MAP.md`, `TEST-PLAN.md`, `DEPENDENCY-MAP.md`,
`docs/04-api/AUTH-RBAC.md` §1–§10, `docs/04-api/API-SPEC.md` §3–§4.

## 1. Task Register

| ID | Chapter | Task | Steps (summary) | Exit evidence |
| :--- | :--- | :--- | :--- | :--- |
| T01-001 | C01-01 | Platform DB client and config | 1. Drizzle client on the Neon serverless driver (`platform/db/client.ts`); 2. Zod env schema validating `DATABASE_URL`, `AUTH_SECRET` and the three session lifetimes (student 30 d, teacher 7 d, admin 8 h); 3. `platform/config/limits.ts` with throttle values (5 per 10 min, reset 3/hour, join 10/hour); 4. `.env.example` placeholders; 5. M01 schema in `platform/db/schema/` mirroring `DATABASE-DESIGN.md` §2–§4, §7, §11 and generate migrations | `npm run typecheck` green; a node script proves the env schema rejects a missing required var; migrations generated and reviewed |
| T01-002 | C01-01 | Better Auth configuration | 1. `platform/auth/server.ts` + `client.ts`; 2. run the ADR-0004 username-capability check (non-email identifier, custom hash policy); 3. if unsupported, write the thin credential adapter `platform/auth/credential-adapter.ts` | capability check documented as a task finding; adapter present if needed; no app code |
| T01-003 | C01-02 | Identity module: credentials, sessions, revocation | 1. student sign-in (`username_nisn` + PIN) and staff sign-in (email + password) per OP-AUTH-01/02; 2. session row + `__Host-sid` HttpOnly/Secure/SameSite=Lax cookie with opaque 256-bit token, SHA-256 digest stored; 3. sign-out deletes the row (OP-AUTH-03) | A-01, A-04, A-07 green; Argon2id hashing U-106; token U-103 |
| T01-004 | C01-02 | Role matrix and `requireRole` guard | 1. `requireRole(role)` resolving `{userId, role, status}` and refusing inactive accounts; 2. uniform `FORBIDDEN`/`NOT_FOUND` per `AUTH-RBAC.md` §5; 3. guard wired into sign-in screens and the class-join action | U-105 green; A-01 green |
| T01-005 | C01-02 | Throttling and lockout via `login_attempts` | 1. persisted counters (case-fold + SHA-256 identifier); 2. 5 failures/10 min → 10-min lock with `RATE_LIMITED` + `retry_after_seconds`; 3. success resets; 4. identical generic failure for unknown identifier and wrong secret | A-05 green; U-104 green; rows retained, no plaintext |
| T01-006 | C01-03 | Credential reset and change | 1. `action:auth.requestReset` (always `accepted: true`, 3/hour); 2. `action:auth.confirmReset` (single-use `verifications` token, SHA-256 digested, 15-min expiry, revokes all sessions, sets `must_change_credential`); 3. `action:auth.changeCredential` (own account, clears flag, revokes other sessions, per-role next-secret policy) | A-06, A-08 green; flag blocks all but OP-AUTH-03/06 |
| T01-007 | C01-04 | Classes module | 1. create/update/archive with ownership predicate; 2. code issue/revoke/rotate (unique 6-char uppercase, TTL default 14 d); 3. join by code (OP-CLASS-06, one enrollment, `CONFLICT` + "Kode kelas sudah tidak berlaku"); 4. roster add/remove (`removed_at` keeps history) | FR-CLASS-001..007 verified; I-108, I-109 green |
| T01-008 | C01-05 | Admin account lifecycle | 1. `action:admin.createStaff` (`CONFLICT` on duplicate email); 2. `action:admin.setUserStatus` (last-admin rule, revoke sessions on deactivate, restore on reactivate); 3. `action:admin.resetCredential` (teacher own-class only, sets `must_change_credential`) | A-12 green; FR-ADMIN-001, 002 verified |
| T01-009 | C01-05 | Sign-in screens | 1. `(public)/masuk` staff form → OP-AUTH-02; 2. `(public)/siswa/masuk` student form → OP-AUTH-01; 3. RD-AUTH-01 redirects authenticated sessions to their home | E-101, E-102 green |
| T01-010 | C01-05 | Class-join screen | `(public)/gabung` form → OP-CLASS-06 with Indonesian error states | E-103 green |
| T01-011 | C01-05 | Seeds: teacher, admin, two students, one class | 1. reference tier: academic year 2025/2026 active, subject DDTK, admin from `SEED_ADMIN_*` env; 2. demo tier: 1 teacher, 2 students, 1 class | seed script runs; validation asserts the rows |
| T01-012 | C01-02 | Modal: login_attempts unique per identifier+window | define the persisted-throttle window as a unique key per identifier+window (bigserial rows, `attempted_at`, `succeeded`); document the counting rule in a task finding | U-104 green; A-05 green |

## 2. Acceptance per Task

| Task | Passes when |
| :--- | :--- |
| T01-001 | env schema rejects a missing required var and names it; typecheck green; migrations apply to a disposable branch |
| T01-002 | the capability finding is recorded; the adapter (if needed) satisfies the identity contract |
| T01-003 | A-01, A-04, A-07 green; no plaintext secret or token anywhere in `sessions` |
| T01-004 | a student session on a teacher entry point returns `FORBIDDEN`; inactive account refused |
| T01-005 | the sixth attempt inside the window is `RATE_LIMITED` with `retry_after_seconds`; lock expires; rows hold hashes only |
| T01-006 | double confirm of one token fails the second time; other devices are revoked; flag clears on change |
| T01-007 | create/join/enroll/roster/rotate integration tests pass; duplicate and expired codes return `CONFLICT` |
| T01-008 | last-active-admin deactivation returns `CONFLICT`; reset forces a change; teacher scope enforced |
| T01-009 | student and staff journeys reach their home screens; authenticated visitors are redirected |
| T01-010 | joining once enrolls once; the join screen shows the Indonesian error for a dead code |
| T01-011 | the seed asserts teacher + admin + two students + one class against the strategy §3–§4 |
| T01-012 | the throttle window math is unit-tested and the persisted-counter design is recorded |

## 3. Task Status

All twelve tasks start `OPEN` and close only with the milestone's Definition of Done
(`IMPLEMENTATION-PLAN.md` §8). Per `TASKS.md` §2, a task becomes `DONE` only when the
milestone's DoD is met and the closure report at G2 is signed; a passing implementation
without the closure signoff is `IN PROGRESS`.

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-06
