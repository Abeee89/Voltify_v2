# M01 — Test Plan

Milestone: M01 — Identity, Roles and Classes
Purpose: the test run for M01. It follows `docs/11-quality/TEST-PLAN.md` §2 (milestone
suite) and §5 (test ID prefixes U-, I-, E-), and maps the roadmap §4 test strategy — unit
(schema, policy, Argon2id hashing), integration (rollback, ownership predicates, lockout),
e2e (sign-in, join, logout, reset) — plus the A-01..A-12 obligations of `AUTH-RBAC.md` §10
that M01 owns.
Related: `IMPLEMENTATION-PLAN.md` §7, `docs/11-quality/TEST-PLAN.md`,
`docs/11-quality/TEST-STRATEGY.md` §3, §5, `docs/04-api/AUTH-RBAC.md` §10,
`docs/02-architecture/adr/ADR-0004`.

## 1. Suite

### 1.1 Unit (U-)

| ID | What | Acceptance |
| :--- | :--- | :--- |
| U-101 | env schema rejects a missing required variable | `parse()` throws and names the key |
| U-102 | session lifetimes differ by role | three distinct config values (30 d student, 7 d teacher, 8 h admin) asserted |
| U-103 | session token generation and digesting | 256-bit random token; only SHA-256 digest stored; constant-time comparison |
| U-104 | login_attempts throttle window math | 5 failures per 10-min window, lock 10 min, `retry_after_seconds` exact |
| U-105 | `requireRole` actor resolution | `{userId, role, status}` resolved from the session; inactive account refused |
| U-106 | PIN/password hashing via Argon2id | same secret → different hashes; verify passes; no plaintext retained |

### 1.2 Integration (I-)

| ID | Scenario | Expected outcome |
| :--- | :--- | :--- |
| I-101 | A-01: a student session calls a teacher-only action (`action:classes.archiveClass`) | `FORBIDDEN`; the class row is unchanged and no audit row is written |
| I-102 | A-04: a guarded page without a cookie | redirect to sign-in |
| I-103 | A-05: five failed sign-ins per identifier inside ten minutes, then a sixth with the correct secret, then a success after the lock expires | sixth `RATE_LIMITED` with `retry_after_seconds`; success after the window; `login_attempts` rows retained, holding no plaintext identifier |
| I-104 | A-06: `action:auth.confirmReset` twice with the same token | first succeeds and revokes every session; second `VALIDATION_FAILED` |
| I-105 | A-07: sign in on two devices, `action:auth.changeCredential` on one | next request from the other device `AUTH_REQUIRED`; `sessions.revoked_at` set on that row |
| I-106 | A-08: reset a student credential, then attempt the change-credential gate with the temporary secret | `FORBIDDEN` until `action:auth.changeCredential` succeeds; `must_change_credential` false afterwards |
| I-107 | A-12: deactivate the only active administrator | `CONFLICT`; the account remains `active` and its sessions remain valid |
| I-108 | class ownership: teacher on a foreign or archived class (OP-CLASS-02/05/07); student on a teacher operation | `NOT_FOUND` for foreign/archived class; `FORBIDDEN` for the student; byte-identical to the never-existed response |
| I-109 | enrollment idempotency and expiry | second join `CONFLICT`; expired/revoked code returns `CONFLICT` with "Kode kelas sudah tidak berlaku" |

### 1.3 E2E (E-)

| ID | Journey | Expected outcome |
| :--- | :--- | :--- |
| E-101 | student sign-in with `username_nisn` + PIN | reaches the join screen |
| E-102 | staff sign-in with email + password | reaches the teacher dashboard |
| E-103 | class join by code | enrolls once; class and teacher names visible |
| E-104 | sign-out; logout + reset flow | cookie inert after sign-out; reset flow completes |

## 2. Fixtures and Isolation

- Integration and e2e run against a seeded fixture class with fixed identifiers on a
  disposable Neon branch; no run depends on the production branch (`docs/11-quality/TEST-PLAN.md`
  §3).
- Where a window matters (throttle, code expiry, reset token), the test overrides the clock and
  asserts the override in setup.
- Unit tests are pure-node; U-101 restores the prior env in `afterAll` so the suite is
  order-independent.

## 3. Reporting

Each run is captured in the M01 milestone test report in `docs/13-reports/` at closure
(prompt 14) with the PASS/FAIL/PARTIAL/BLOCKED/NOT RUN/DEFERRED vocabulary of
`TEST-STRATEGY.md` §6. A failing test blocks its chapter until green.

## 4. Non-Runs

A-02, A-03 (assessment surfaces) belong to M05; A-09, A-10 (tutor stream, item projection)
belong to M07; A-11 (export) belongs to M08. They are recorded `NOT RUN (owning milestone)`
in the closure report, never silently omitted. Performance, accessibility and security
suites run in later milestones.

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-06
