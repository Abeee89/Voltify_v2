# Identity and Session Feature Specification

Milestone: M01
Owner: All three roles (the sign-in, reset and change screens are the only surfaces a signed-out
visitor has)
Requirement IDs: FR-AUTH-001, FR-AUTH-002, FR-AUTH-004, FR-AUTH-005, FR-AUTH-006, FR-AUTH-007

## Purpose

An account is useless until its owner can prove it is theirs and carry that proof from one request to
the next. This feature is the entry and exit of every session: a staff sign-in by email and password,
a student sign-in by NISN or username and PIN, the sign-out that ends a session server-side, the
reset a locked-out user asks for, and the credential change a forced rotation demands. It also owns
the two screens' answer to a refusal: one generic sentence per sign-in mode that never says which of
the two fields was wrong. The observable outcome is a server-side session row whose cookie opens the
caller's role home, and a credential that a wrong secret cannot exchange for one.

The class-join operation this feature's screens lead to is `FR-AUTH-003`; it is specified in
`FEATURE-SPEC-CLASSES.md`, because the enrollment it writes belongs to the class feature.

## Actors

| Actor | Role in this feature | Access boundary |
| :--- | :--- | :--- |
| Teacher, Admin | Sign in with `email` + password, sign out, change their own credential, request their own reset | OP-AUTH-02/03/04/05/06; `/ganti-sandi` is open to every authenticated role |
| Student | Sign in with `username_nisn` + PIN, sign out, request a reset, change the credential a reset or an admin issued | OP-AUTH-01/03/04/05/06; a student has no email column in use and cannot sign in on `/masuk` |
| Anonymous visitor | Every sign-in, reset-request and reset-confirmation screen | RD-AUTH-01: the screens render only for a caller without a live session; a live session is redirected to its role home |
| Admin or Teacher | Not an actor here: the credential reset of another account is `OP-ADMIN-03` (`FEATURE-SPEC-ADMIN.md`) | `FR-AUTH-006`'s reset half is the admin operation, not a screen of this feature |

## Requirement IDs

| ID | Requirement (short form, from PRD.md) | Priority (MUST / SHOULD / MAY) |
| :--- | :--- | :--- |
| FR-AUTH-001 | Teacher and Admin sign in with email and password | MUST |
| FR-AUTH-002 | Student signs in with username or NISN plus password or PIN, with no email required | MUST |
| FR-AUTH-004 | Sessions are server-side, HttpOnly, expiring and revocable | MUST |
| FR-AUTH-005 | Every protected route and server action enforces role and ownership server-side | MUST |
| FR-AUTH-006 | Admin or Teacher can reset a student credential and force a change at next login | SHOULD |
| FR-AUTH-007 | Repeated failed sign-ins are throttled and locked per account | SHOULD |

The credential change screen is the visible half of `FR-AUTH-006`: a session carrying
`must_change_credential` reaches no member surface until its owner has replaced the secret
(`AUTH-RBAC.md` §1 rule 4). `FR-AUTH-003` is specified with the class feature.

## User Flow

```mermaid
flowchart TD
    A[/masuk or /siswa/masuk/] --> B[action:auth.signInStaff or signInStudent]
    B --> C{identifier and secret valid, account active?}
    C -->|no| D[401 AUTH_REQUIRED: one generic caption per mode]
    C -->|throttled| E[429 RATE_LIMITED: Coba lagi dalam N menit]
    C -->|yes| F[session row, role carried on it]
    F --> G{must_change_credential?}
    G -->|yes| H[/ganti-sandi/]
    G -->|no| I[role home: /admin, /guru, /siswa]
    H --> J[action:auth.changeCredential]
    J --> K{policy of the role met?}
    K -->|no| L[422 VALIDATION_FAILED on the named field]
    K -->|yes| M[other sessions revoked, flag cleared, role home]
    I --> N[/masuk: Lupa kata sandi?]
    N --> O[action:auth.requestReset]
    O --> P[generic acceptance panel, same answer for every identifier]
    P --> Q[/reset-sandi?token=…/]
    Q --> R[action:auth.confirmReset]
    R --> S{token live and unclaimed?}
    S -->|no| T[422 VALIDATION_FAILED: tautan tidak berlaku]
    S -->|yes| U[new secret installed, all sessions revoked, flag set]
```

## Acceptance Criteria

- FR-AUTH-001: a valid email and password pair creates a session whose row carries the account role,
  and the cookie is `HttpOnly` (`FR-AUTH-004`); an invalid pair answers one generic message that
  names no field.
- FR-AUTH-001: the sign-in lands the caller on the home of its role (`/admin`, `/guru`, `/siswa`)
  and nowhere else.
- FR-AUTH-002: an account holding a `username_nisn` and no email authenticates on `/siswa/masuk`;
  the identifier is matched case-insensitively and the PIN is six to thirty-two digits.
- FR-AUTH-004: sign-out deletes the session row, so the cookie the browser still holds opens no
  guarded page; a stale cookie on a guarded page answers `AUTH_REQUIRED` and the page redirects.
- FR-AUTH-004: a session expires per role (`SESSION_STUDENT_DAYS` 30, `SESSION_TEACHER_DAYS` 7,
  `SESSION_ADMIN_HOURS` 8) and `changeCredential` and `confirmReset` revoke the account's other
  sessions.
- FR-AUTH-005: every page of this feature resolves its actor server-side before rendering; no screen
  decides access. An anonymous visit to a member surface is redirected to its sign-in page, and a
  session whose role does not own the surface is redirected to its own home.
- FR-AUTH-006: a session with `must_change_credential` set reaches `/ganti-sandi` and no member
  surface; the change clears the flag and the new secret is the one that signs in afterwards.
- FR-AUTH-006: the change refuses a `next` that equals `current` and a `next` below the policy of the
  role (a student's PIN of six digits is accepted, a staff password needs eight characters).
- FR-AUTH-007: five failures for one identifier inside ten minutes answer `RATE_LIMITED` with
  `retry_after_seconds`, and the screen renders it as whole minutes.
- OP-AUTH-04: every reset request answers the same acceptance panel, whether or not the identifier
  matches an account, so the screen cannot be used to enumerate accounts.
- OP-AUTH-05: the second use of one token is refused, and a confirmation revokes every session of the
  account it belongs to.
- An inactive account whose secret is correct is refused `FORBIDDEN` and gets no session row.

## Error and Empty States

| Condition | User-visible behaviour (Indonesian) | Server behaviour (code + log) |
| :--- | :--- | :--- |
| Wrong email or password on `/masuk` | `message`: "Email atau kata sandi tidak cocok." | 401 `AUTH_REQUIRED`, no `fields` — the catalogue sentence of `AUTH_REQUIRED` is session-shaped, so the screen captions this case itself (F-114) |
| Wrong NISN or PIN on `/siswa/masuk` | "Nama pengguna atau NISN dan PIN tidak cocok." | 401 `AUTH_REQUIRED`, no `fields` (F-114) |
| Email field empty or malformed | next to the input: "Email wajib diisi." / "Masukkan alamat email yang valid." | 422 `VALIDATION_FAILED`, `fields.email` |
| Identifier empty or of the wrong shape | "NISN atau nama pengguna wajib diisi." / "Gunakan 6–20 karakter huruf atau angka tanpa spasi." | 422 `VALIDATION_FAILED`, `fields.identifier` |
| PIN of the wrong shape | "PIN wajib diisi." / "PIN terdiri dari 6–32 angka." | 422 `VALIDATION_FAILED`, `fields.secret` |
| Correct secret on a deactivated account | the catalogue sentence: "Anda tidak memiliki akses ke halaman atau tindakan ini." | 403 `FORBIDDEN`; the session the library created is dropped, so no cookie is returned |
| Fifth failure in ten minutes | "Coba lagi dalam N menit." | 429 `RATE_LIMITED`, `fields.retry_after_seconds` |
| Signed-out cookie on a guarded page | "Sesi Anda telah berakhir. Silakan masuk kembali." | 401 `AUTH_REQUIRED`; the page redirects to its sign-in form |
| A live session opens a sign-in screen | no message: the visitor is sent to the home of its role | RD-AUTH-01 redirect |
| Reset requested | heading "Permintaan reset diterima", body "Bila akun itu ada, permintaannya tercatat." | 200; the same panel for an identifier no account carries |
| Reset link expired, used or invented | "Tautan reset sudah tidak berlaku. Minta tautan baru." — the page renders no form | 422 `VALIDATION_FAILED`, `fields.token`; a page opened without a token renders the same refusal |
| `current` is wrong in the change form | the catalogue sentence of `VALIDATION_FAILED`; next to the input the clause naming the field | 422 `VALIDATION_FAILED`, `fields.current` — a wrong current secret is not `AUTH_REQUIRED`, which would eject a signed-in caller (F-122) |
| `next` equals `current`, or misses the role policy | next to the input: "PIN minimal 6 angka, atau kata sandi minimal 8 karakter." (student) / "Kata sandi minimal 8 karakter." (staff) | 422 `VALIDATION_FAILED`, `fields.next` |

The `message` of every refusal is the catalogue sentence of `API-ERROR-HANDLING.md` §5 for its code;
the clause that names the specific problem travels in `fields` and is rendered next to the input.

## Data Touched

| Entity | Operation | Ownership rule enforced |
| :--- | :--- | :--- |
| `users` | read (sign-in, reset request, the actor of every page) | the identifier of the request only; a sign-in reads no other row |
| `users` | read (`secret_hash`, `role`, `status`, `must_change_credential`) | server-side only — no screen receives the hash |
| `accounts`, `sessions` (Better Auth tables) | read / insert / delete | the library's tables; the credential column of `accounts` holds the Argon2id hash |
| `sessions` | delete (sign-out, credential change, reset confirmation) | the caller's own session for sign-out; every session of the account for the two credential writes |
| `verifications` | insert / delete (reset token) | the row is created by `requestReset`; the plaintext token exists only in the answer, never in the table |
| `login_attempts` | insert / read (throttle) | append-only; keyed by `identifier_hash`, never by a plaintext identifier |

## Tests

| Level | Test | Requirement covered |
| :--- | :--- | :--- |
| Unit (Vitest) | `tests/unit/identity/*.test.ts` — credential schemas, `secretPolicyOf`, `homePathForRole`, the session lifetime map | FR-AUTH-001, FR-AUTH-002, FR-AUTH-004, FR-AUTH-006 |
| Integration | `tests/integration/identity-signin.test.ts` — I-101..I-103: sign-in, throttle and lockout, role guard | FR-AUTH-001, FR-AUTH-002, FR-AUTH-005, FR-AUTH-007 |
| Integration | `tests/integration/identity-credential.test.ts` — I-104..I-106: reset confirmation, reset request, credential change | FR-AUTH-004, FR-AUTH-006 |
| E2E (Playwright) | `tests/e2e/sign-in.spec.ts` — E-101, E-102: both sign-ins, the two refusal captions, the role homes | FR-AUTH-001, FR-AUTH-002 |
| E2E (Playwright) | `tests/e2e/sign-out-and-reset.spec.ts` — E-104: the inert cookie, the reset request, the unusable link, the change journey | FR-AUTH-004, FR-AUTH-006 |
| E2E (Playwright) | `tests/e2e/join-class.spec.ts` — E-103: the join screen's guards and the enrollment it writes | FR-AUTH-003 (`FEATURE-SPEC-CLASSES.md`) |

The screens were also verified by hand against the demo dataset on the disposable branch, because the
unit and integration rows cover the operations and not the rendered copy.

## Dependencies

| Dependency | Type | Notes |
| :--- | :--- | :--- |
| `identity` module (`MODULE-MAP.md` §1) | module | the operations this feature's screens call: `signInStaff`, `signInStudent`, `signOut`, `requestReset`, `confirmReset`, `changeCredential`, `homePathForRole`, `requireSessionActor`, `requirePageActor` |
| Better Auth | library | owns the `accounts`/`sessions` tables and the `HttpOnly` cookie; `ADR-0004` records the capability check |
| `users.email`, `users.username_nisn` | data | the unique index on `email` is what makes a duplicate staff account a `CONFLICT`; `username_nisn` is `citext`, so a student may type its NISN in any case |
| `login_attempts` | data | append-only counter behind `FR-AUTH-007` (F-113) |
| `verifications` | data | the reset token; no delivery channel exists in M01 (F-118) |
| `platform/config/env.ts` | config | `SESSION_*` lifetime values and `AUTH_SECRET` |
| `USER-FLOW.md` UF-01/UF-13, `SITEMAP.md` §1 | UX contract | the screen inventory and the step order of both journeys |

---

Status: DRAFT
Owner: Research Student
Last Updated: 2026-12-16
