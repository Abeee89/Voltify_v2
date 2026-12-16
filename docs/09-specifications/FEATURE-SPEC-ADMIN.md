# Account Lifecycle Feature Specification

Milestone: M01
Owner: Administrator (the teacher's only reach into this feature is the credential reset of a
student in their own class)
Requirement IDs: FR-ADMIN-001, FR-ADMIN-002, FR-AUTH-006

## Purpose

An account is created by somebody other than its owner, and the platform must be able to take that
account back: a teacher who leaves, a student whose PIN leaked, an administrator who is the last one
standing. This feature is that lifecycle — create a teacher or administrator with a first credential,
deactivate and reactivate an account, and replace a credential with a temporary one whose owner must
choose their own at the next sign-in. The observable outcome is a `users` row whose `status` decides
whether a correct secret can exchange for a session at all, plus the `sessions` rows a deactivation
revokes. Nothing here deletes: `FR-ADMIN-001` requires that a teacher's classes, modules and
questions survive a deactivation and come back with it.

The admin surfaces that would host these operations (`/admin/**`, creating student accounts,
academic years and subjects) belong to M02 (`RD-ADMIN-01`); this chapter implements the operations,
their seeds and their tests.

## Actors

| Actor | Role in this feature | Access boundary |
| :--- | :--- | :--- |
| Admin | Creates a teacher or administrator, deactivates and reactivates any account, resets any credential | OP-ADMIN-01/02/03 — `requireRole(headers, 'admin')` before any query |
| Teacher | Resets the credential of a student enrolled in a class they own | OP-ADMIN-03 — the actor must be `teacher`, the target `student`, and a live enrollment in a non-archived class of the caller must exist; anything else is `FORBIDDEN` |
| Student, Teacher | **Not** actors: a caller outside the rules above is refused, and no screen of M01 reaches these operations | OP-ADMIN-01/02 are admin-only |

## Requirement IDs

| ID | Requirement (short form, from PRD.md) | Priority (MUST / SHOULD / MAY) |
| :--- | :--- | :--- |
| FR-ADMIN-001 | Admin creates, deactivates and reactivates teacher accounts | MUST |
| FR-ADMIN-002 | Admin creates student accounts, deactivates them and issues a PIN reset | MUST |
| FR-AUTH-006 | Admin or Teacher can reset a student credential and force a change at next login | SHOULD |

`FR-ADMIN-002`'s creation half has no operation in `API-SPEC.md` §10: OP-ADMIN-01 accepts
`role: enum{teacher,admin}` only, and OP-CLASS-07 enrolls an **existing** student by identifier.
Student accounts are therefore created by the seed tier in M01, and the gap is recorded as F-133.

## User Flow

```mermaid
flowchart TD
    A[Admin: /admin, M02] --> B[action:admin.createStaff]
    B --> C{email free, secret meets the role floor?}
    C -->|no| D[CONFLICT email / VALIDATION_FAILED initial_secret]
    C -->|yes| E[users row active + credential row, one transaction]
    E --> F[action:admin.setUserStatus]
    F --> G{deactivating the last active admin?}
    G -->|yes| H[CONFLICT status]
    G -->|no| I[status written, every live session revoked]
    I --> J[sign-in refused with FORBIDDEN while inactive]
    I --> K[reactivate: status active, nothing else moves]
    E --> L[action:admin.resetCredential]
    L --> M{actor admin, or teacher of the target's class?}
    M -->|no| N[FORBIDDEN]
    M -->|yes| O[new hash, must_change_credential, sessions revoked]
    O --> P[target signs in once and lands on /ganti-sandi]
```

## Acceptance Criteria

- FR-ADMIN-001: creating a teacher writes one `users` row (`status = 'active'`) and one credential row
  inside one transaction, and the answer carries the new `user_id`; a duplicate email is
  `CONFLICT { email }`.
- FR-ADMIN-001: an administrator's first credential needs twelve characters and a teacher's eight;
  the transport schema admits eight for both, so the floor is applied by the operation and answered
  as `VALIDATION_FAILED { initial_secret }`.
- FR-ADMIN-001: a deactivated account can no longer authenticate — a correct secret on an inactive
  account is `FORBIDDEN` and leaves no session row — and every live session of the account is
  revoked by the deactivation itself.
- FR-ADMIN-001: reactivation restores the account with nothing deleted: the row, its classes, its
  enrollments and its sign-in are as they were.
- FR-ADMIN-001: the last active administrator cannot be deactivated (`CONFLICT { status }`), and two
  concurrent deactivations of the last two cannot both succeed (the count is read `FOR UPDATE`).
- FR-ADMIN-002 (reset half): a reset installs the new hash, sets `must_change_credential` and revokes
  every session of the target, so the temporary credential authenticates once.
- FR-AUTH-006: after the reset the target reaches no member surface until it has changed its own
  credential; the flag is cleared by that change (`OP-AUTH-06`).
- FR-AUTH-006: a teacher may reset only a student who holds a live enrollment in a non-archived class
  the teacher owns; a colleague's student and any staff account are `FORBIDDEN`.
- Setting the state an account already has is a no-op that answers `ok`, so a double submission is
  not an error the user cannot act on.
- A `user_id` that matches no row is `VALIDATION_FAILED { user_id }`, never `NOT_FOUND`: the caller
  named a reference, and `API-ERROR-HANDLING.md` §3 names the field.

## Error and Empty States

| Condition | User-visible behaviour (Indonesian) | Server behaviour (code + log) |
| :--- | :--- | :--- |
| Name empty or longer than eighty characters | `message`: "Periksa kembali data yang Anda isi."; next to the input: the field sentence of `adminFields` | 422 `VALIDATION_FAILED`, `fields.name` |
| Email empty, malformed or longer than 254 | as above | 422 `VALIDATION_FAILED`, `fields.email` |
| Email already on another account | `message`: the `CONFLICT` sentence; "Email sudah dipakai akun lain." | 409 `CONFLICT`, `fields.email`; the unique index `users_email_key` decides, not a prior read |
| Role outside `teacher`/`admin` | the catalogue sentence | 422 `VALIDATION_FAILED`, `fields.role` |
| Secret below the floor of the role | "Kata sandi minimal 8 karakter." (teacher) / "Kata sandi administrator minimal 12 karakter." (admin) | 422 `VALIDATION_FAILED`, `fields.initial_secret` |
| `user_id` matches no account | "Periksa kembali data yang Anda isi."; "Pengguna tidak dikenali." | 422 `VALIDATION_FAILED`, `fields.user_id` |
| Deactivating the last active administrator | the `CONFLICT` sentence; "Administrator terakhir tidak dapat dinonaktifkan." | 409 `CONFLICT`, `fields.status` |
| A teacher resets a colleague's student or a staff account | "Anda tidak memiliki akses ke halaman atau tindakan ini." | 403 `FORBIDDEN`, no `fields` |
| New secret below the policy of the target's role | the catalogue sentence; the policy clause | 422 `VALIDATION_FAILED`, `fields.new_secret` |
| The caller is a student | the `FORBIDDEN` sentence | 403 `FORBIDDEN` — `requireRole` runs before any query |
| The session is missing, expired or revoked | "Sesi Anda telah berakhir. Silakan masuk kembali." | 401 `AUTH_REQUIRED` |

The `message` of every refusal is the catalogue sentence of `API-ERROR-HANDLING.md` §5 for its code;
the clause that names the specific problem travels in `fields` and is rendered next to the input.

## Data Touched

| Entity | Operation | Ownership rule enforced |
| :--- | :--- | :--- |
| `users` | insert (`name`, `email`, `role`, `status = 'active'`) | role `admin` only (OP-ADMIN-01) |
| `users` | read (`role`, `status`), update (`status`, `must_change_credential`) | role `admin`; the last-admin rule reads the active admin set `FOR UPDATE` |
| `accounts` | insert (`password_hash`, `password_updated_at`) | the credential row of the account just created, in the same transaction |
| `accounts` | update (`password_hash`) | role `admin` for any target; role `teacher` for a student with a live enrollment in the caller's class |
| `sessions` | update (`revoked_at`) | written by the deactivation and by the credential reset of the target |
| `class_enrollments`, `classes` | read (teacher scope of OP-ADMIN-03) | `class_enrollments.student_id = target`, `classes.teacher_id = $actor`, both rows live |
| `audit_logs` | — | the frozen contract marks OP-ADMIN-01..03 "audited"; M01 has no audit table (F-134) |

## Tests

| Level | Test | Requirement covered |
| :--- | :--- | :--- |
| Unit (Vitest) | `tests/unit/admin/admin-schema.test.ts` — OP-ADMIN-01..03 payloads, the role floors of `adminSecretFloorProblem`, `adminFields` ordering | FR-ADMIN-001, FR-ADMIN-002 |
| Integration | `tests/integration/admin-lifecycle.test.ts` — I-107 (`A-12`): create, deactivate with session revocation, reactivate, the last-admin rule, both reset scopes, `forbidden`/`validation` refusals | FR-ADMIN-001, FR-ADMIN-002, FR-AUTH-006 |
| Unit | the seed tiers are not unit-tested: `platform/db/seed/*` runs against the branch and is verified by its idempotent re-runs (chapter report) | T01-011 |

## Dependencies

| Dependency | Type | Notes |
| :--- | :--- | :--- |
| `identity` module | module | `secretPolicyOf`, `hashCredential`, `requireRole`; the module's schemas stay zod-only so no barrel import pulls `platform/db/client.ts` into a schema test |
| `classes`, `class_enrollments` | data | the teacher scope of OP-ADMIN-03 reads the enrollment through its own join |
| `users.status = 'reset_required'` | data | `users_reset_flag_consistency` ties the state to `must_change_credential` |
| `SEED_ADMIN_NAME`, `SEED_ADMIN_EMAIL`, `SEED_ADMIN_SECRET` | config | the first administrator comes from the environment (`SEED-DATA-STRATEGY.md` §3), never from a literal; the frozen variable register does not list them (F-135) |
| `RD-ADMIN-01` screens | UX | `/admin/**` surfaces are M02; M01 renders the member shells only so a sign-in has a destination |

---

Status: DRAFT
Owner: Research Student
Last Updated: 2026-12-16
