# Identity and Session API Specification

Requirement IDs: FR-AUTH-001, FR-AUTH-002, FR-AUTH-004, FR-AUTH-005, FR-AUTH-006, FR-AUTH-007
Milestone: M01
Owner: Research Student

## Authentication and Session Assumptions

Every entry point below is a server action (`API-SPEC.md` §1) invoked by a form on one of the public
screens. OP-AUTH-01/02/04/05 are anonymous — they are the operations a caller performs *in order to
obtain* a session, so they take no actor and no role check. OP-AUTH-03 and OP-AUTH-06 are the two
operations every authenticated role may call on its own account: OP-AUTH-03 resolves the session
cookie (`__Host-sid`, HttpOnly, `AUTH-RBAC.md` §2) and deletes the row behind it, and OP-AUTH-06
resolves the caller with `requireSessionActor(headers, { allowDuringCredentialChange: true })` — the
one guard option that keeps `/ganti-sandi` reachable while `must_change_credential` is set
(`AUTH-RBAC.md` §1 rule 4). A missing, expired or revoked session is `AUTH_REQUIRED`; no role check
is performed in the UI (NFR-SEC-002).

This file restates the frozen contracts of `API-SPEC.md` §3 and §4 as they were implemented in
`modules/identity/schema.ts` and `modules/identity/service.ts`, and as the C01-05 screens submit
them. It creates no new operation id. The implementation is `server-only`; the Zod schemas live in
`modules/identity/schema.ts` and are re-exported by `modules/identity/index.ts`, which a client
component may import for the shared limits.

The throttle of FR-AUTH-007 is persisted, not in memory: `login_attempts` records every failure
append-only, keyed by a SHA-256 digest of the normalised identifier, and `verifications` records the
reset requests. Both counts are therefore per identifier, survive a restart and work on serverless
instances (R-103). A UNIQUE constraint is not used — the frozen design retains every attempt row
(F-113).

Deviations from the frozen contract are repeated per endpoint and collected in §7.

## Endpoint: a student signs in

| Field | Value |
| :--- | :--- |
| **Method** | POST (server action) |
| **Path** | `action:auth.signInStudent` — from `API-SPEC.md` §4, frozen |
| **Roles** | anonymous |
| **Implementation** | `signInStudent(headers, input)` in `modules/identity/service.ts` |

### Request Schema

| Field | Type | Rule |
| :--- | :--- | :--- |
| `identifier` | string | required, 6–20 characters, letters and digits only, matched case-insensitively against `users.username_nisn` (`citext`) |
| `secret` | string | required, 6–32 digits (a PIN) |

Extra keys are stripped by the object schema; a missing or malformed field answers
`VALIDATION_FAILED` with the Indonesian sentence of `credentialFields`.

### Response Schema

| Field | Type | Meaning |
| :--- | :--- | :--- |
| `redirect` | string | the path the browser is sent to: `/siswa`, or `/ganti-sandi` when the account must replace its credential |
| `mustChangeCredential` | boolean | the same fact as the redirect, for the caller that wants to render it (F-123) |

The session cookie is set by the library in the same response; the session row carries the account
role and expires after `SESSION_STUDENT_DAYS`.

### Validation Rules

| Rule | Consequence |
| :--- | :--- |
| identifier shape (6–20 alphanumeric) | 422 `VALIDATION_FAILED`, `fields.identifier` |
| PIN shape (6–32 digits) | 422 `VALIDATION_FAILED`, `fields.secret` |
| account `status = 'inactive'` | 403 `FORBIDDEN`; the library session is dropped, so no cookie is returned |
| five failures for the identifier inside ten minutes | 429 `RATE_LIMITED`, `fields.retry_after_seconds`, for ten minutes |

### Error Cases

| Code | Condition | Message (Indonesian) | Fields | Logged |
| :--- | :--- | :--- | :--- | :--- |
| `VALIDATION_FAILED` | identifier or PIN of the wrong shape | catalogue sentence | `identifier`, `secret` | yes, with `request_id` |
| `AUTH_REQUIRED` | the identifier exists and the PIN is wrong, or the identifier exists not at all | the screen renders "Nama pengguna atau NISN dan PIN tidak cocok." instead of the session-shaped catalogue sentence (F-114) | — | yes |
| `FORBIDDEN` | the account is inactive | catalogue sentence | — | yes |
| `RATE_LIMITED` | lockout window active | catalogue sentence; the screen renders "Coba lagi dalam N menit." | `retry_after_seconds` | yes |
| `INTERNAL` | reachable break | catalogue sentence | — | yes, with the request identifier |

### Rate Limits

| Scope | Limit | Window | Response on breach |
| :--- | :--- | :--- | :--- |
| per identifier | 5 failed attempts | 10 min | 429 `RATE_LIMITED`; the identifier stays locked for 10 min (`limits.loginLockMinutes`) |

## Endpoint: staff sign in

| Field | Value |
| :--- | :--- |
| **Method** | POST (server action) |
| **Path** | `action:auth.signInStaff` — from `API-SPEC.md` §4, frozen |
| **Roles** | anonymous |
| **Implementation** | `signInStaff(headers, input)` in `modules/identity/service.ts` |

### Request Schema

| Field | Type | Rule |
| :--- | :--- | :--- |
| `email` | string | required, a valid address, at most 254 characters |
| `secret` | string | required, 8–128 characters |

### Response Schema

| Field | Type | Meaning |
| :--- | :--- | :--- |
| `redirect` | string | `/admin`, `/guru`, or `/ganti-sandi` when the flag is set |
| `mustChangeCredential` | boolean | as above (F-123) |

### Validation Rules

| Rule | Consequence |
| :--- | :--- |
| email shape | 422 `VALIDATION_FAILED`, `fields.email` ("Masukkan alamat email yang valid.") |
| secret bounds (8–128) | 422 `VALIDATION_FAILED`, `fields.secret` |
| role `student` with an email | 403 `FORBIDDEN`: this path signs in staff only, and the student path is OP-AUTH-01 |
| account `status = 'inactive'` | 403 `FORBIDDEN`, session dropped |

### Error Cases

Same table as OP-AUTH-01 with `fields.email` and the caption "Email atau kata sandi tidak cocok."
for `AUTH_REQUIRED`.

### Rate Limits

| Scope | Limit | Window | Response on breach |
| :--- | :--- | :--- | :--- |
| per email | 5 failed attempts | 10 min | 429 `RATE_LIMITED`; locked 10 min |

## Endpoint: sign out

| Field | Value |
| :--- | :--- |
| **Method** | POST (server action) |
| **Path** | `action:auth.signOut` — from `API-SPEC.md` §4, frozen |
| **Roles** | any authenticated; also safe when the cookie is already inert |
| **Implementation** | `signOut(headers)` in `modules/identity/service.ts`, called by `signOutAction` in `app/(public)/actions.ts` |

### Request Schema

None. The session cookie is the whole request.

### Response Schema

| Field | Type | Meaning |
| :--- | :--- | :--- |
| `redirect` | string | `SIGN_IN_PATH` (`/masuk`) |

### Validation Rules

| Rule | Consequence |
| :--- | :--- |
| no readable session | not an error: there is nothing to delete, and the answer is the same |

### Error Cases

| Code | Condition | Message (Indonesian) | Fields | Logged |
| :--- | :--- | :--- | :--- | :--- |
| `INTERNAL` | unreachable break while deleting the row | catalogue sentence | — | yes |

The operation is idempotent by design: `FR-AUTH-004` asks that the cookie stop authenticating, and a
second sign-out has nothing left to do.

### Rate Limits

None: the operation can only end the caller's own session.

## Endpoint: request a credential reset

| Field | Value |
| :--- | :--- |
| **Method** | POST (server action) |
| **Path** | `action:auth.requestReset` — from `API-SPEC.md` §4, frozen |
| **Roles** | anonymous |
| **Implementation** | `requestReset(input)` in `modules/identity/service.ts` |

### Request Schema

| Field | Type | Rule |
| :--- | :--- | :--- |
| `identifier` | string | required, 6–254 characters — a NISN, a username or an email |

### Response Schema

| Field | Type | Meaning |
| :--- | :--- | :--- |
| `accepted` | boolean | always `true` |

### Validation Rules

| Rule | Consequence |
| :--- | :--- |
| identifier length (6–254) | 422 `VALIDATION_FAILED`, `fields.identifier` |
| identifier matches no account | **not** an error and not a different answer: the row is still written, so the timing and the body are the same as for a known account |
| fourth request of the hour for one identifier | 429 `RATE_LIMITED`, `fields.retry_after_seconds` |

### Error Cases

| Code | Condition | Message (Indonesian) | Fields | Logged |
| :--- | :--- | :--- | :--- | :--- |
| `VALIDATION_FAILED` | identifier of the wrong length | catalogue sentence | `identifier` | yes |
| `RATE_LIMITED` | more than 3 requests per hour | catalogue sentence; the screen renders whole minutes | `retry_after_seconds` | yes |

### Rate Limits

| Scope | Limit | Window | Response on breach |
| :--- | :--- | :--- | :--- |
| per identifier | 3 requests | 1 hour | 429 `RATE_LIMITED` (`limits.resetMaxPerHour`) |

## Endpoint: confirm a credential reset

| Field | Value |
| :--- | :--- |
| **Method** | POST (server action) |
| **Path** | `action:auth.confirmReset` — from `API-SPEC.md` §4, frozen |
| **Roles** | anonymous: the token is the capability |
| **Implementation** | `confirmReset(input)` in `modules/identity/service.ts` |

### Request Schema

| Field | Type | Rule |
| :--- | :--- | :--- |
| `token` | string | required, at most 128 characters, opaque |
| `secret` | string | required, 6–128 characters, then the policy of the account's role |

### Response Schema

| Field | Type | Meaning |
| :--- | :--- | :--- |
| `redirect` | string | the sign-in path: the confirmation revokes every session of the account, so its owner signs in again |

### Validation Rules

| Rule | Consequence |
| :--- | :--- |
| secret bounds | 422 `VALIDATION_FAILED`, `fields.secret` |
| token expired (`limits.resetTokenMinutes` = 15), already claimed, or never issued | 422 `VALIDATION_FAILED`, `fields.token`; the page renders the refusal panel and hides the form |
| secret below the role policy | 422 `VALIDATION_FAILED`, `fields.secret`, with the policy sentence |

### Error Cases

| Code | Condition | Message (Indonesian) | Fields | Logged |
| :--- | :--- | :--- | :--- | :--- |
| `VALIDATION_FAILED` | unusable token, or a secret that misses the policy | catalogue sentence; the refusal panel reads "Tautan reset sudah tidak berlaku. Minta tautan baru." | `token`, `secret` | yes |
| `INTERNAL` | reachable break | catalogue sentence | — | yes |

The token is claimed exactly once, inside the transaction that writes the new hash, so two
confirmations of one link cannot both succeed (I-104). The plaintext token never reaches the
database: `verifications.token_hash` holds its digest.

### Rate Limits

None specified by `API-SPEC.md` §4 beyond the write default of §12, which needs a counter table M01
does not have (F-124).

## Endpoint: change the own credential

| Field | Value |
| :--- | :--- |
| **Method** | POST (server action) |
| **Path** | `action:auth.changeCredential` — from `API-SPEC.md` §4, frozen |
| **Roles** | student, teacher, admin — the caller's own account only |
| **Implementation** | `changeCredential(headers, input)` in `modules/identity/service.ts` |

### Request Schema

| Field | Type | Rule |
| :--- | :--- | :--- |
| `current` | string | required, 6–128 characters |
| `next` | string | required, 6–128 characters, then the policy of the caller's role |

The policy of the role (`secretPolicyOf`): a student's secret is a PIN of at least six digits
(`AUTH-RBAC.md` §1 rule 3); a teacher's and an administrator's needs at least eight characters.

### Response Schema

| Field | Type | Meaning |
| :--- | :--- | :--- |
| `ok` | boolean | always `true` on success |
| `role` | string | the role of the caller before the write — the redirect reads it, so the destination cannot be affected by the change itself (F-123) |

The screen redirects to `homePathForRole(role)`.

### Validation Rules

| Rule | Consequence |
| :--- | :--- |
| `current` wrong | 422 `VALIDATION_FAILED`, `fields.current` — not `AUTH_REQUIRED`, which would eject a signed-in caller (F-122) |
| `next` equals `current` | 422 `VALIDATION_FAILED`, `fields.next` |
| `next` below the role policy | 422 `VALIDATION_FAILED`, `fields.next` with the policy sentence |
| the account has no credential row | `VALIDATION_FAILED` on `current`: there is nothing to change |

### Error Cases

| Code | Condition | Message (Indonesian) | Fields | Logged |
| :--- | :--- | :--- | :--- | :--- |
| `VALIDATION_FAILED` | wrong `current`, equal pair, or policy breach | catalogue sentence; the field clause is rendered next to the input | `current`, `next` | yes |
| `AUTH_REQUIRED` | no readable session | catalogue sentence | — | yes |

The write clears `must_change_credential`, revokes every **other** session of the account and leaves
the caller's own session in place, so the browser that made the change is not signed out (I-106).

### Rate Limits

None specified beyond the §12 write default (F-124).

## 7. Deviations from the Frozen Contract

| Deviation | Reason |
| :--- | :--- |
| OP-AUTH-01/02 answer `AUTH_REQUIRED` for a wrong secret, and the screens caption it "… tidak cocok." instead of the catalogue session sentence | The catalogue sentence of `AUTH_REQUIRED` describes an expired session, and the code is shared with that case (`API-SPEC.md` §3). C01-02 recorded it as F-114 and left the caption to the screens, which is where it is written (`components/auth/error-notice.ts`) |
| `changeCredential` answers `VALIDATION_FAILED { current }` for a wrong current secret | The catalogue has no credential-mismatch code; `AUTH_REQUIRED` would eject a signed-in caller (F-122) |
| OP-AUTH-06's response carries `role` in addition to the frozen `ok` | The frozen response has no redirect, and the screen must know the destination; the role comes from the session, read before the write (F-123) |
| OP-AUTH-01/02's response carries `mustChangeCredential` in addition to the frozen `redirect` | The redirect already encodes the flag; the field is there for a caller that renders it rather than following it (F-123) |
| `requestReset` mints a token that no channel delivers | M01 approves no mail or SMS provider, so the row is written, digested and dropped (F-118) |
| The §12 per-minute write default is not enforced on OP-AUTH-05/06 | No counter table exists in M01 (F-124) |

---

Status: DRAFT
Owner: Research Student
Last Updated: 2026-12-16
