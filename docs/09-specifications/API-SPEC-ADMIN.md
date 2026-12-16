# Account Lifecycle API Specification

Requirement IDs: FR-ADMIN-001, FR-ADMIN-002, FR-AUTH-006
Milestone: M01
Owner: Research Student

## Authentication and Session Assumptions

Every entry point below is a server action (`API-SPEC.md` §1) that opens with
`requireRole(headers, …)` before any query (`AUTH-RBAC.md` §3): `requireRole(headers, 'admin')` for
OP-ADMIN-01 and OP-ADMIN-02, `requireRole(headers, 'admin', 'teacher')` for OP-ADMIN-03. A missing,
expired, revoked or inactive session is `AUTH_REQUIRED`; a caller whose role is not in the list is
`FORBIDDEN`. No screen decides any of this: the M01 screens do not reach these operations at all —
`/admin/**` arrives with M02 (`RD-ADMIN-01`), and the operations are exercised by the integration
suite until then.

This file restates the frozen contracts of `API-SPEC.md` §10 as they were implemented in
`modules/admin/schema.ts` and `modules/admin/service.ts`. It creates no new operation id. The
implementation is `server-only`; `modules/admin/schema.ts` is zod-only — it deliberately does not
import the `modules/identity` barrel, whose `service.ts` pulls `platform/db/client.ts` and with it the
environment schema, so a form or a test may import the shared limits without a database.

Three deviations from `API-SPEC.md` §10 are recorded as findings and repeated per endpoint: the
"audited" note of all three operations has no table to write to (F-134), the per-hour limits of §12
have no counter table (F-124), and `FR-ADMIN-002`'s student-creation half has no operation at all
(F-133).

## Endpoint: create a staff account

| Field | Value |
| :--- | :--- |
| **Method** | POST (server action) |
| **Path** | `action:admin.createStaff` — from `API-SPEC.md` §10, frozen |
| **Roles** | admin |
| **Implementation** | `createStaff(headers, input)` in `modules/admin/service.ts` |

### Request Schema

| Field | Type | Rule |
| :--- | :--- | :--- |
| `name` | string | required, trimmed, 1–80 characters |
| `email` | string | required, trimmed, lower-cased, at most 254 characters, a valid address |
| `role` | enum | `teacher` or `admin` |
| `initial_secret` | string | required, 8–128 characters at the boundary; the role floor below decides |

Extra keys are stripped; the first issue per field wins, in the order the schema declares them.

### Response Schema

| Field | Type | Meaning |
| :--- | :--- | :--- |
| `user_id` | uuid | the identifier of the account just created |

### Validation Rules

| Rule | Consequence |
| :--- | :--- |
| name/email shapes | 422 `VALIDATION_FAILED` on `name`, `email` |
| `role` outside the enum | 422 `VALIDATION_FAILED`, `fields.role` ("Peran tidak dikenali.") |
| `initial_secret` shorter than 8 | 422 `VALIDATION_FAILED`, `fields.initial_secret` |
| `role = 'admin'` and `initial_secret` shorter than 12 | 422 `VALIDATION_FAILED`, `fields.initial_secret`: "Kata sandi administrator minimal 12 karakter." (`AUTH-RBAC.md` §1) |
| email already on another account | 409 `CONFLICT`, `fields.email`: "Email sudah dipakai akun lain." — decided by `users_email_key`, not by a prior read |

The account and its credential are one transaction: a `users` row with `status = 'active'` and
`must_change_credential = false`, plus an `accounts` row with `provider_id = 'credential'`,
`account_id = user_id` and an Argon2id hash. `must_change_credential` stays `false` because the
administrator already chose the secret and the contract marks only a *reset* as temporary; the flag
belongs to OP-ADMIN-03. The plaintext secret is never logged.

### Error Cases

| Code | Condition | Message (Indonesian) | Fields | Logged |
| :--- | :--- | :--- | :--- | :--- |
| `VALIDATION_FAILED` | a field of the wrong shape, or a secret below the role floor | catalogue sentence | `name`, `email`, `role`, `initial_secret` | yes |
| `CONFLICT` | duplicate email | catalogue sentence | `email` | yes |
| `FORBIDDEN` | the caller is not an administrator | catalogue sentence | — | yes |
| `AUTH_REQUIRED` | no readable session | catalogue sentence | — | yes |

### Rate Limits

| Scope | Limit | Window | Response on breach |
| :--- | :--- | :--- | :--- |
| per admin (`API-SPEC.md` §12 write default) | 60 | 1 min | 429 `RATE_LIMITED` |

Not enforced: M01 has no counter table for write actions (F-124); the value is the frozen contract.

## Endpoint: set an account's status

| Field | Value |
| :--- | :--- |
| **Method** | POST (server action) |
| **Path** | `action:admin.setUserStatus` — from `API-SPEC.md` §10, frozen |
| **Roles** | admin |
| **Implementation** | `setUserStatus(headers, input)` in `modules/admin/service.ts` |

### Request Schema

| Field | Type | Rule |
| :--- | :--- | :--- |
| `user_id` | uuid | required |
| `status` | enum | `active` or `inactive` |

### Response Schema

| Field | Type | Meaning |
| :--- | :--- | :--- |
| `ok` | boolean | always `true` |

### Validation Rules

| Rule | Consequence |
| :--- | :--- |
| `user_id` not a uuid | 422 `VALIDATION_FAILED`, `fields.user_id` ("Pengguna tidak dikenali.") |
| `status` outside the enum | 422 `VALIDATION_FAILED`, `fields.status` |
| `user_id` matches no row | 422 `VALIDATION_FAILED`, `fields.user_id`: the caller named a reference and `API-ERROR-HANDLING.md` §3 names the field |
| deactivating the last active administrator | 409 `CONFLICT`, `fields.status`: "Administrator terakhir tidak dapat dinonaktifkan." |
| the account already holds the requested state | no write, and the answer is `ok` |

Deactivation revokes every live session of the target inside the same transaction
(`sessions.revoked_at`), and reactivation touches nothing but `status` — no row of the account, its
classes or its enrollments is deleted at any point (`FR-ADMIN-001`). The last-admin rule counts the
`(role = 'admin', status = 'active')` rows `FOR UPDATE`, so two concurrent deactivations of the last
two administrators cannot both commit.

### Error Cases

| Code | Condition | Message (Indonesian) | Fields | Logged |
| :--- | :--- | :--- | :--- | :--- |
| `VALIDATION_FAILED` | unknown reference or bad enum | catalogue sentence | `user_id`, `status` | yes |
| `CONFLICT` | last-admin rule | catalogue sentence | `status` | yes |
| `FORBIDDEN` | the caller is not an administrator | catalogue sentence | — | yes |

### Rate Limits

As OP-ADMIN-01 (F-124).

## Endpoint: reset an account's credential

| Field | Value |
| :--- | :--- |
| **Method** | POST (server action) |
| **Path** | `action:admin.resetCredential` — from `API-SPEC.md` §10, frozen |
| **Roles** | admin; teacher for a student of their own class |
| **Implementation** | `resetCredential(headers, input)` in `modules/admin/service.ts` |

### Request Schema

| Field | Type | Rule |
| :--- | :--- | :--- |
| `user_id` | uuid | required |
| `new_secret` | string | required, 6–128 characters at the boundary; the policy of the target's role decides |

### Response Schema

| Field | Type | Meaning |
| :--- | :--- | :--- |
| `must_change` | boolean | always `true`: the target must choose its own secret at the next sign-in |

### Validation Rules

| Rule | Consequence |
| :--- | :--- |
| `user_id` not a uuid, or matching no row | 422 `VALIDATION_FAILED`, `fields.user_id` |
| caller is a teacher and the target is not a student | 403 `FORBIDDEN` |
| caller is a teacher and the student holds no live enrollment in a non-archived class of the caller | 403 `FORBIDDEN` |
| `new_secret` below the policy of the target's role | 422 `VALIDATION_FAILED`, `fields.new_secret` with the policy sentence |
| caller is a student | 403 `FORBIDDEN` from `requireRole` |

One transaction writes the three facts of `USER-FLOW.md` UF-13 step 3: the new Argon2id hash on the
credential row, `must_change_credential = true`, and `revoked_at` on every live session of the
target. `status` becomes `reset_required` **only** from `active`; an `inactive` account keeps its
state, because a reset is not a reactivation. The reset token path of OP-AUTH-04/05 is untouched: an
administrator installs a known secret instead of sending a link.

### Error Cases

| Code | Condition | Message (Indonesian) | Fields | Logged |
| :--- | :--- | :--- | :--- | :--- |
| `VALIDATION_FAILED` | unknown reference, or a secret below the policy | catalogue sentence | `user_id`, `new_secret` | yes |
| `FORBIDDEN` | a teacher outside their scope, or any student caller | catalogue sentence | — | yes |
| `AUTH_REQUIRED` | no readable session | catalogue sentence | — | yes |

### Rate Limits

As OP-ADMIN-01 (F-124).

## 5. Deviations from the Frozen Contract

| Deviation | Reason |
| :--- | :--- |
| All three operations write no audit row, although `API-SPEC.md` §10 marks each "audited" | The M01 schema has no `audit_logs` table (`DATABASE-DESIGN.md` §8 owns it, and the frozen migration set does not create it). Recorded as F-134; the operations are written so the row can be added inside their existing transactions |
| The per-hour limits of §12 are not enforced | No counter table exists in M01 (F-124) |
| `FR-ADMIN-002`'s "creates student accounts" has no operation | OP-ADMIN-01's role enum is `{teacher, admin}` and OP-CLASS-07 enrolls an existing student. Student accounts come from the seed tier in M01; recorded as F-133 |
| A teacher's reset scope is answered `FORBIDDEN`, not `NOT_FOUND` | `API-SPEC.md` §10 names `FORBIDDEN` for "outside scope", so the contract's own code is used rather than the class module's uninformative `NOT_FOUND` |
| `createStaff` leaves `must_change_credential` false | The contract marks only a reset as temporary; the administrator already chose the secret |

---

Status: DRAFT
Owner: Research Student
Last Updated: 2026-12-16