# Classes API Specification

Requirement IDs: FR-CLASS-001, FR-CLASS-002, FR-CLASS-003, FR-CLASS-004, FR-CLASS-005, FR-CLASS-006, FR-CLASS-007, FR-AUTH-003
Milestone: M01
Owner: Research Student

## Authentication and Session Assumptions

Every entry point below is a server action (`API-SPEC.md` §1) invoked by a form or an island. The
caller is identified by the session cookie (`__Host-sid`, HttpOnly, `AUTH-RBAC.md` §2) and the
session is validated by `requireRole` **before** the module function touches the database
(`AUTH-RBAC.md` §3): `requireRole(headers, 'teacher')` for OP-CLASS-01/02/04/05/07/08,
`requireRole(headers, 'admin')` for OP-CLASS-03's administrative path and `requireRole(headers,
'student')` for OP-CLASS-06. A missing, expired, revoked or inactive session is `AUTH_REQUIRED`; a
wrong role is `FORBIDDEN`. No role check is performed in the UI: the screens of C01-05 render what
the server allowed, they never decide it (NFR-SEC-002).

This file restates the frozen contracts of `API-SPEC.md` §4 and §11 as they were implemented in
`modules/classes/schema.ts` and `modules/classes/service.ts`. It creates no new operation id. The
implementation is `modules/classes/service.ts` (`server-only`), re-exported by
`modules/classes/index.ts`; the Zod schemas live in `modules/classes/schema.ts`, which a client
component may import for the shared limits.

Two deviations from `API-SPEC.md` §4 are recorded as findings and repeated per endpoint: the
per-hour limits are **not** enforced (F-124, no counter table exists in M01) and OP-CLASS-01 accepts
an optional `teacher_id` for the administrator's path (F-125). OP-CLASS-03 cannot refuse an archive
while an assessment is open and writes no audit row (F-126).

The `Logged` column of every error table below states the contract of `API-ERROR-HANDLING.md` §6.
The M01 module functions do not log: the envelope and its `request_id` log line are emitted by the
action/route layer that calls them, which arrives with the screens in C01-05. Nothing in this module
logs a join code or a student identifier, and the ownership refusals of I-108 therefore share one
body without a distinguishing log of their own.

## Endpoint: the teacher creates a class

| Field | Value |
| :--- | :--- |
| **Method** | POST (server action) |
| **Path** | `action:classes.createClass` — from `API-SPEC.md` §4, frozen |
| **Role Permissions** | `teacher` (own class) — the owning teacher is always `$actor`; `admin` may name the owner with `teacher_id` (F-125) |
| **Operation ID** | OP-CLASS-01 |

### Request Schema

```ts
// modules/classes/schema.ts — createClassSchema
interface CreateClass {
  name: string;              // 1–40 characters after trim
  subject_id: string;        // uuid of an active `subjects` row
  academic_year_id: string;  // uuid of an `academic_years` row with is_active = true
  teacher_id?: string;       // uuid of a `users` row with role = 'teacher'
                             // required when the caller is an admin (F-125); a teacher may send
                             // only their own identifier and the value is rejected otherwise
```

### Response Schema

```ts
// { ok: true, data: ..., request_id }
interface CreateClassResult {
  class_id: string; // uuid of the new `classes` row; teacher_id = $actor unless an admin named one
}
```

### Validation Rules

| Field | Rule | Failure behaviour |
| :--- | :--- | :--- |
| `name` | `str`, trimmed, 1–40 characters | 422 `VALIDATION_FAILED`, `fields.name` = "Nama kelas wajib diisi." / "Nama kelas maksimal 40 karakter." |
| `subject_id` | `uuid` of an existing `is_active` subject | 422 `VALIDATION_FAILED`, `fields.subject_id` = "Mata pelajaran tidak ditemukan atau tidak aktif." / "Pilih mata pelajaran yang valid." |
| `academic_year_id` | `uuid` of an existing active year | 422 `VALIDATION_FAILED`, `fields.academic_year_id` = "Tahun ajaran tidak ditemukan." / "Tahun ajaran ini sudah tidak aktif." / "Pilih tahun ajaran yang valid." |
| `teacher_id` | optional `uuid` of a `role = 'teacher'` account; required for an admin caller, and for a teacher caller only the caller's own identifier | 422 `VALIDATION_FAILED`, `fields.teacher_id` = "Pilih guru pemilik kelas." / "Guru pemilik kelas tidak ditemukan." / "Hanya admin yang dapat menentukan guru pemilik kelas." |

### Error Cases

| Condition | Status | Body code | Logged |
| :--- | :--- | :--- | :--- |
| No usable session | 401 | `AUTH_REQUIRED` | yes |
| Caller is a student | 403 | `FORBIDDEN` | yes |
| Schema failure, unknown subject, inactive or unknown year, bad `teacher_id` | 422 | `VALIDATION_FAILED` | yes |
| Another class of the same teacher and year has the name (`classes_year_teacher_name_key`) | 409 | `CONFLICT`, `fields.name` | yes |

### Rate Limits

| Scope | Limit | Window | Response on breach |
| :--- | :--- | :--- | :--- |
| per user (`API-SPEC.md` §12 "Write actions, default") | 60 | 1 min | 429 `RATE_LIMITED` with `retry_after_seconds` |
| per user (`API-SPEC.md` §4 OP-CLASS-01) | 20 | 1 hour | 429 `RATE_LIMITED` |

Not enforced: M01 has no counter table for write actions (F-124); the values are the frozen contract.

## Endpoint: the owner renames a class

| Field | Value |
| :--- | :--- |
| **Method** | POST (server action) |
| **Path** | `action:classes.updateClass` — from `API-SPEC.md` §4, frozen |
| **Role Permissions** | `teacher` **and** `classes.teacher_id = $actor` **and** `archived_at IS NULL` (`AUTH-RBAC.md` §5) |
| **Operation ID** | OP-CLASS-02 |

### Request Schema

```ts
// modules/classes/schema.ts — updateClassSchema
interface UpdateClass {
  class_id: string; // uuid
  name: string;     // 1–40 characters after trim
}
```

### Response Schema

```ts
interface OkResult {
  ok: true;
}
```

### Validation Rules

| Field | Rule | Failure behaviour |
| :--- | :--- | :--- |
| `class_id` | `uuid` | 422 `VALIDATION_FAILED`, `fields.class_id` = "Kelas tidak dikenali." |
| `name` | `str`, trimmed, 1–40 characters | 422 `VALIDATION_FAILED`, `fields.name` |

### Error Cases

| Condition | Status | Body code | Logged |
| :--- | :--- | :--- | :--- |
| No usable session / wrong role | 401 / 403 | `AUTH_REQUIRED` / `FORBIDDEN` | yes |
| The class is foreign, archived or absent; a non-UUID identifier | 404 | `NOT_FOUND` — the identical body for all four | yes |
| Schema failure | 422 | `VALIDATION_FAILED` | yes |
| Another class of the owner and year carries the new name | 409 | `CONFLICT`, `fields.name` | yes |

### Rate Limits

| Scope | Limit | Window | Response on breach |
| :--- | :--- | :--- | :--- |
| per user | 60 | 1 hour | 429 `RATE_LIMITED` |

Not enforced (F-124).

## Endpoint: the owner or an admin archives a class

| Field | Value |
| :--- | :--- |
| **Method** | POST (server action) |
| **Path** | `action:classes.archiveClass` — from `API-SPEC.md` §4, frozen |
| **Role Permissions** | `teacher` **and** owner, or `admin` (no ownership predicate) |
| **Operation ID** | OP-CLASS-03 |

### Request Schema

```ts
// modules/classes/schema.ts — archiveClassSchema
interface ArchiveClass {
  class_id: string; // uuid
}
```

### Response Schema

```ts
interface OkResult {
  ok: true;
}
```

### Validation Rules

| Field | Rule | Failure behaviour |
| :--- | :--- | :--- |
| `class_id` | `uuid` | 422 `VALIDATION_FAILED`, `fields.class_id` = "Kelas tidak dikenali." |

### Error Cases

| Condition | Status | Body code | Logged |
| :--- | :--- | :--- | :--- |
| No usable session | 401 | `AUTH_REQUIRED` | yes |
| Caller is a student | 403 | `FORBIDDEN` | yes |
| The class is foreign (teacher path), already archived or absent | 404 | `NOT_FOUND` | yes |
| An assessment of the class is still open | — | — | **not implemented** (F-126): needs `assessments` (M05) |
| Schema failure | 422 | `VALIDATION_FAILED` | yes |

### Audit

`API-SPEC.md` §4 marks OP-CLASS-03 as audited. M01 has neither an audit table nor a log call in this
module, so the operation writes the `archived_at` column and nothing else, and the durable audit row
stays F-126. The state change itself is not hidden: `archived_at` is on the class record and the
class disappears from every owner read.

### Rate Limits

| Scope | Limit | Window | Response on breach |
| :--- | :--- | :--- | :--- |
| per user | 60 | 1 hour | 429 `RATE_LIMITED` |

Not enforced (F-124).

## Endpoint: the owner issues or rotates the join code

| Field | Value |
| :--- | :--- |
| **Method** | POST (server action) |
| **Path** | `action:classes.issueCode` — from `API-SPEC.md` §4, frozen |
| **Role Permissions** | `teacher` **and** `classes.teacher_id = $actor` **and** not archived |
| **Operation ID** | OP-CLASS-04 |

### Request Schema

```ts
// modules/classes/schema.ts — issueCodeSchema
interface IssueCode {
  class_id: string;  // uuid
  ttl_days?: number; // integer, 1–30, default 14; a form may send the digits as text
  rotate?: boolean;  // default false; true revokes the live code before inserting the new one
}
```

### Response Schema

```ts
interface IssueCodeResult {
  code: string;      // exactly six characters of ABCDEFGHJKMNPQRSTUVWXYZ23456789, upper case
  expires_at: Date;  // the row's expires_at, ISO 8601 on the wire
}
```

### Validation Rules

| Field | Rule | Failure behaviour |
| :--- | :--- | :--- |
| `class_id` | `uuid` | 422 `VALIDATION_FAILED`, `fields.class_id` = "Kelas tidak dikenali." |
| `ttl_days` | integer 1–30, default 14; `"7"` is accepted and coerced | 422 `VALIDATION_FAILED`, `fields.ttl_days` = "Masa berlaku kode 1–30 hari." |
| `rotate` | boolean, default false | 422 `VALIDATION_FAILED` |

### Error Cases

| Condition | Status | Body code | Logged |
| :--- | :--- | :--- | :--- |
| No usable session / wrong role | 401 / 403 | `AUTH_REQUIRED` / `FORBIDDEN` | yes |
| Foreign, archived or absent class | 404 | `NOT_FOUND` | yes |
| The class already has a live code and `rotate` is not set (`class_codes_one_live_per_class`) | 409 | `CONFLICT`, `fields.class_id` = "Kelas ini sudah memiliki kode aktif. Aktifkan ganti kode untuk menerbitkan yang baru." | yes |
| Schema failure | 422 | `VALIDATION_FAILED` | yes |
| Five consecutive mint collisions | 500 | `INTERNAL` | yes |

### Uniqueness and rotation

The code is drawn from a 31-character alphabet (no `I`, `L`, `O`, `0`, `1`) with a cryptographic
random source and retried up to five times inside a savepoint, so a collision on
`class_codes_code_key` never fails the caller's transaction. `rotate: true` revokes the live code
(`revoked_at`, the row is kept) and inserts the new one inside one transaction, which is FR-CLASS-006:
every enrollment row is untouched. An expired but unrevoked code still occupies the live slot, so a
plain issue in that state answers the conflict above (KI-7 of the C01-04 report).

### Rate Limits

| Scope | Limit | Window | Response on breach |
| :--- | :--- | :--- | :--- |
| per user | 10 | 1 hour | 429 `RATE_LIMITED` |

Not enforced (F-124).

## Endpoint: the owner revokes a code

| Field | Value |
| :--- | :--- |
| **Method** | POST (server action) |
| **Path** | `action:classes.revokeCode` — from `API-SPEC.md` §4, frozen |
| **Role Permissions** | `teacher` **and** the code belongs to a class the caller owns and has not archived |
| **Operation ID** | OP-CLASS-05 |

### Request Schema

```ts
// modules/classes/schema.ts — revokeCodeSchema
interface RevokeCode {
  code_id: string; // uuid
}
```

### Response Schema

```ts
interface OkResult {
  ok: true;
}
```

### Validation Rules

| Field | Rule | Failure behaviour |
| :--- | :--- | :--- |
| `code_id` | `uuid` | 422 `VALIDATION_FAILED`, `fields.code_id` = "Kode kelas tidak dikenali." |

### Error Cases

| Condition | Status | Body code | Logged |
| :--- | :--- | :--- | :--- |
| The code is foreign, already revoked, or its class is archived | 404 | `NOT_FOUND` | yes |
| Schema failure | 422 | `VALIDATION_FAILED` | yes |

The operation sets `revoked_at` and is not idempotent: the second call answers `NOT_FOUND`, which is
the frozen contract of OP-CLASS-05 and the reason the row is kept.

### Rate Limits

| Scope | Limit | Window | Response on breach |
| :--- | :--- | :--- | :--- |
| per user | 60 | 1 hour | 429 `RATE_LIMITED` |

Not enforced (F-124).

## Endpoint: a student joins with a code

| Field | Value |
| :--- | :--- |
| **Method** | POST (server action) |
| **Path** | `action:classes.joinClass` — from `API-SPEC.md` §4, frozen |
| **Role Permissions** | `student`; the operation writes only the caller's own enrollment row |
| **Operation ID** | OP-CLASS-06 |

### Request Schema

```ts
// modules/classes/schema.ts — joinClassSchema
interface JoinClass {
  code: string; // six alphanumerics, trimmed and upper-cased before the lookup
}
```

### Response Schema

```ts
interface JoinClassResult {
  class_id: string;
  class_name: string;
}
```

`API-SPEC.md` §4 freezes these two fields and the implementation adds nothing: the operation does not
read the class owner. FR-AUTH-003's acceptance and `USER-FLOW.md` UF-02 step 3 also promise the
teacher name on success, so the screen either resolves it through another read or the response
contract gains the field (F-132). The duplicate-enrollment refusal is the other sentence of this
endpoint: `API-SPEC.md` groups it under the same `CONFLICT`, while `USER-FLOW.md` UF-02 step 4
collapses it into the dead-code text (F-131).

### Validation Rules

| Field | Rule | Failure behaviour |
| :--- | :--- | :--- |
| `code` | `str`, trimmed, exactly six characters of `[A-Za-z0-9]`, normalised to upper case | 422 `VALIDATION_FAILED`, `fields.code` = "Kode kelas wajib diisi." / "Kode kelas terdiri dari 6 huruf atau angka." |

### Error Cases

| Condition | Status | Body code | Logged |
| :--- | :--- | :--- | :--- |
| No usable session | 401 | `AUTH_REQUIRED` | yes |
| The caller is not a student (a teacher or an admin session) | 403 | `FORBIDDEN` | yes |
| The code is unknown, expired, revoked, or belongs to an archived class (FR-CLASS-002) | 409 | `CONFLICT`, `fields.code` = "Kode kelas sudah tidak berlaku." | yes |
| The caller is already enrolled in that class (`class_enrollments_live_unique`) | 409 | `CONFLICT`, `fields.code` = "Anda sudah terdaftar di kelas ini." | yes |
| Schema failure | 422 | `VALIDATION_FAILED` | yes |

One query resolves the code and its class together (`class_codes.code = $1 AND revoked_at IS NULL
AND expires_at > now() AND classes.archived_at IS NULL`), so all four dead-code conditions produce
one indistinguishable answer. The duplicate answer comes from the partial unique index, never from a
read-then-write, so two concurrent joins cannot both insert. A student who was removed from the class
may join again.

### Rate Limits

| Scope | Limit | Window | Response on breach |
| :--- | :--- | :--- | :--- |
| per student (`API-SPEC.md` §12 "Join attempts") | 10 | 1 hour | 429 `RATE_LIMITED` with `retry_after_seconds` |

Not enforced (F-124); this is the row with the clearest security value, because the code is a
guessable capability.

## Endpoint: the owner adds a student

| Field | Value |
| :--- | :--- |
| **Method** | POST (server action) |
| **Path** | `action:classes.addStudent` — from `API-SPEC.md` §4, frozen |
| **Role Permissions** | `teacher` **and** `classes.teacher_id = $actor` **and** not archived |
| **Operation ID** | OP-CLASS-07 |

### Request Schema

```ts
// modules/classes/schema.ts — addStudentSchema
interface AddStudent {
  class_id: string;      // uuid
  username_nisn: string; // 6–20 alphanumerics, trimmed; matched case-insensitively (citext)
}
```

### Response Schema

```ts
interface AddStudentResult {
  enrollment_id: string; // uuid of the new `class_enrollments` row
}
```

### Validation Rules

| Field | Rule | Failure behaviour |
| :--- | :--- | :--- |
| `class_id` | `uuid` | 422 `VALIDATION_FAILED`, `fields.class_id` = "Kelas tidak dikenali." |
| `username_nisn` | `str`, trimmed, `^[A-Za-z0-9]{6,20}$` | 422 `VALIDATION_FAILED`, `fields.username_nisn` = "Gunakan 6–20 karakter huruf atau angka tanpa spasi." |

### Error Cases

| Condition | Status | Body code | Logged |
| :--- | :--- | :--- | :--- |
| Foreign, archived or absent class; no `role = 'student'` row carries the identifier | 404 | `NOT_FOUND` | yes |
| The student already has a live enrollment in the class | 409 | `CONFLICT`, `fields.username_nisn` = "Siswa ini sudah terdaftar di kelas." | yes |
| Schema failure | 422 | `VALIDATION_FAILED` | yes |

The lookup filters on `role = 'student'`, so a staff account — which carries no `username_nisn` —
can never match; a value with the shape of an email is refused by the rule above before the query.

### Rate Limits

| Scope | Limit | Window | Response on breach |
| :--- | :--- | :--- | :--- |
| per user | 60 | 1 hour | 429 `RATE_LIMITED` |

Not enforced (F-124).

## Endpoint: the owner removes a student

| Field | Value |
| :--- | :--- |
| **Method** | POST (server action) |
| **Path** | `action:classes.removeStudent` — from `API-SPEC.md` §4, frozen |
| **Role Permissions** | `teacher` **and** the enrollment belongs to a class the caller owns and has not archived |
| **Operation ID** | OP-CLASS-08 |

### Request Schema

```ts
// modules/classes/schema.ts — removeStudentSchema
interface RemoveStudent {
  enrollment_id: string; // uuid
}
```

### Response Schema

```ts
interface OkResult {
  ok: true;
}
```

### Validation Rules

| Field | Rule | Failure behaviour |
| :--- | :--- | :--- |
| `enrollment_id` | `uuid` | 422 `VALIDATION_FAILED`, `fields.enrollment_id` = "Data siswa di kelas tidak dikenali." |

### Error Cases

| Condition | Status | Body code | Logged |
| :--- | :--- | :--- | :--- |
| The enrollment is foreign, already removed, or its class is archived | 404 | `NOT_FOUND` | yes |
| Schema failure | 422 | `VALIDATION_FAILED` | yes |

The row keeps its `enrollment_id` and gains `removed_at` (FR-CLASS-003): attempts and AI evaluations
that reference it stay readable. The guarded update (`removed_at IS NULL`) makes a replay a
`NOT_FOUND` instead of a second write, and the partial unique index then allows the same student to be
added again as a new enrollment.

### Rate Limits

| Scope | Limit | Window | Response on breach |
| :--- | :--- | :--- | :--- |
| per user | 60 | 1 hour | 429 `RATE_LIMITED` |

Not enforced (F-124).

## Read Surface: the teacher's class list and one class

| Field | Value |
| :--- | :--- |
| **Method** | GET (server-rendered page) |
| **Path** | `/guru/kelas`, `/guru/kelas/<id>` — from `API-SPEC.md` §11, frozen |
| **Role Permissions** | `teacher`; the query is the ownership predicate itself, so an archived or foreign class cannot appear |
| **Operation ID** | RD-CLASS-01 |

### Response Schema

```ts
// modules/classes/service.ts
interface ClassSummary {
  class_id: string;
  name: string;
}

interface ClassList {
  items: ClassSummary[]; // ordered by name, ascending; archived classes excluded
}

interface RosterEntry {
  enrollment_id: string;
  student_id: string;
  name: string;
  username_nisn: string;
  enrolled_at: Date; // FR-CLASS-005: enrollment date; the last-activity column is absent (F-126)
}
```

The read surface is `listClassesForTeacher(headers)`, `getClassForTeacher(headers, classId)` and
`listRoster(headers, classId)`. `getClassForTeacher` answers `NOT_FOUND` for a non-UUID identifier, a
foreign class and an archived class alike — the same body as a class that never existed (I-108).
`listRoster` returns live enrollments only and `[]` for a class with none. `isEnrolled(studentId,
classId)` is the predicate M05 and M06 call; the student's own list is RD-CLASS-02.

## Read Surface: the student's classes

| Field | Value |
| :--- | :--- |
| **Method** | GET (server-rendered page) |
| **Path** | `/siswa` — from `API-SPEC.md` §11, frozen |
| **Role Permissions** | `student`; the caller's own live enrollments only |
| **Operation ID** | RD-CLASS-02 |

### Response Schema

The page reads the caller's live `class_enrollments` rows joined to `classes`; the module surface M01
ships is `isEnrolled(studentId, classId)` — the shared predicate named by `MODULE-MAP.md` §3 — and the
screen that lists them belongs to C01-05.

---

Status: DRAFT
Owner: Research Student
Last Updated: 2026-12-15
