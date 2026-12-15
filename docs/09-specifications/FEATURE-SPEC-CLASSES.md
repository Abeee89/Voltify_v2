# Class Management Feature Specification

Milestone: M01
Owner: Teacher (class owner); the student join path is student-facing
Requirement IDs: FR-CLASS-001, FR-CLASS-002, FR-CLASS-003, FR-CLASS-004, FR-CLASS-005, FR-CLASS-006, FR-CLASS-007, FR-AUTH-003

## Purpose

A teacher needs a class to exist server-side before any material, assessment or AI feedback can be
scoped to it. This feature lets a teacher create a class inside an active academic year, hand its
students a short join code instead of collecting accounts by hand, keep the roster truthful when a
student leaves, and invalidate a leaked code at any moment. The observable outcome is an enrollment
row per student per class, created either by the teacher or by the student typing the code, with the
code's lifetime under the teacher's control. It moves the class-setup and roster metrics of
`SUCCESS-METRICS.md` (a class is set up in one sitting; a student is enrolled in under a minute).

## Actors

| Actor | Role in this feature | Access boundary |
| :--- | :--- | :--- |
| Teacher | Creates and renames a class, issues, rotates and revokes the join code, adds and removes students, reads the roster | `AUTH-RBAC.md` §4 OP-CLASS-01/02/04/05/07/08 — role `teacher` **and** `classes.teacher_id = $actor`; an archived or foreign class is `NOT_FOUND` |
| Student | Joins a class with the code the teacher gave | `AUTH-RBAC.md` §4 OP-CLASS-06 — role `student`; the student's own enrollment row is the only row the operation creates |
| Admin | Archives a class that must be closed | `AUTH-RBAC.md` §4 OP-CLASS-03 — role `admin`, no ownership predicate; the create path additionally names the owning teacher (F-125) |

## Requirement IDs

| ID | Requirement (short form, from PRD.md) | Priority (MUST / SHOULD / MAY) |
| :--- | :--- | :--- |
| FR-CLASS-001 | Teacher generates a globally unique class join code | MUST |
| FR-CLASS-002 | Teacher sets a class code expiry date and an active flag | MUST |
| FR-CLASS-003 | Teacher manages the class roster: view, remove and re-add students | MUST |
| FR-CLASS-004 | One teacher may own several classes and one student may hold several enrollments | MUST |
| FR-CLASS-005 | Teacher sees per-student enrollment date, and the last activity in the class | SHOULD |
| FR-CLASS-006 | Teacher rotates a class code without losing enrollments | SHOULD |
| FR-CLASS-007 | Admin assigns a class to an academic year and class master record | MAY |
| FR-AUTH-003 | Student registers into a class with a teacher-generated class code | MUST |

## User Flow

```mermaid
flowchart TD
    A[Teacher: /guru/kelas] --> B[action:classes.createClass]
    B --> C{subject and active year exist?}
    C -->|no| E[VALIDATION_FAILED on the field]
    C -->|yes| D[class row owned by the caller]
    D --> F[action:classes.issueCode]
    F --> G{live code exists?}
    G -->|yes and no rotate| E2[CONFLICT: class already has an active code]
    G -->|no or rotate| H[six-character code, expires in ttl_days]
    H --> I[Teacher reads the code aloud]
    I --> J[Student: action:classes.joinClass]
    J --> K{code live and class not archived?}
    K -->|no| E3[CONFLICT: Kode kelas sudah tidak berlaku]
    K -->|yes| L{live enrollment exists?}
    L -->|yes| E4[CONFLICT: already enrolled]
    L -->|no| M[one enrollment row]
    M --> N[Teacher: listRoster shows the student]
    N --> O[action:classes.removeStudent]
    O --> P[removed_at set, row kept, attempts kept]
```

## Acceptance Criteria

- FR-CLASS-001: issuing a code inserts a value that exists in no other row of `class_codes`, and the
  owning teacher's response carries that value; a collision is retried, never returned as a duplicate.
- FR-CLASS-001: the code is six characters from `ABCDEFGHJKMNPQRSTUVWXYZ23456789` and is stored in
  upper case.
- FR-CLASS-002: the code carries `expires_at` (default fourteen days, configurable 1–30) and is
  rejected at join once the timestamp has passed, with the message "Kode kelas sudah tidak berlaku".
- FR-CLASS-002: `revokeCode` clears the code's active flag (`revoked_at`) and the same call repeated
  answers `NOT_FOUND`; the row is kept as history.
- FR-CLASS-003: `removeStudent` sets `removed_at` and leaves the student's attempts and AI
  evaluations intact, because the enrollment row still exists and still carries the same id.
- FR-CLASS-003: removing a student releases the live-enrollment slot, so the same student can be added
  again and receives a new `enrollment_id`.
- FR-CLASS-003: the roster shows exactly the live enrollments of the class and answers `[]` when the
  class has none.
- FR-CLASS-004: one teacher account creates at least two classes and one student account holds at
  least two simultaneous live enrollments.
- FR-CLASS-005: every roster entry carries `enrolled_at` and is ordered deterministically; the
  last-activity column is absent until `learning_events` exists (F-126, PARTIAL).
- FR-CLASS-006: rotating issues a new code, revokes the previous one in the same transaction and
  changes no enrollment row.
- FR-CLASS-007: `createClass` stores the academic year the caller named and refuses a year that is not
  active or not found; re-assignment to another year in the same term is refused
  (`classes_year_teacher_name_key` covers the year, so a moved class collides on its own name — the
  full master-record assignment belongs to the admin module).
- FR-AUTH-003: joining a valid code creates exactly one enrollment row and returns the class name; a
  second join of the same class is refused with `CONFLICT`.
- Every owner operation on a foreign or archived class answers `NOT_FOUND` with a body identical to
  the same call on a class that never existed (I-108).

## Error and Empty States

| Condition | User-visible behaviour (Indonesian) | Server behaviour (code + log) |
| :--- | :--- | :--- |
| Name empty or longer than forty characters | `message`: "Periksa kembali data yang Anda isi."; next to the input: "Nama kelas wajib diisi." / "Nama kelas maksimal 40 karakter." | 422 `VALIDATION_FAILED`, `fields.name` |
| Another class of the same teacher and year carries the name | `message`: "Data sudah ada atau sedang dalam keadaan yang tidak memungkinkan tindakan ini."; next to the input: "Nama kelas sudah dipakai pada tahun ajaran ini." | 409 `CONFLICT`, `fields.name` |
| Academic year missing or inactive | `message`: "Periksa kembali data yang Anda isi."; next to the input: "Pilih tahun ajaran yang valid." / "Tahun ajaran tidak ditemukan." / "Tahun ajaran ini sudah tidak aktif." | 422 `VALIDATION_FAILED`, `fields.academic_year_id` |
| Subject missing or inactive | `message`: "Periksa kembali data yang Anda isi."; next to the input: "Mata pelajaran tidak ditemukan atau tidak aktif." | 422 `VALIDATION_FAILED`, `fields.subject_id` |
| The class is foreign or archived | "Data yang Anda cari tidak ditemukan atau bukan milik Anda." | 404 `NOT_FOUND`, no `fields` — byte-identical to a class that never existed |
| The caller is a student on a teacher operation | "Anda tidak memiliki akses ke halaman atau tindakan ini." | 403 `FORBIDDEN`, no `fields` |
| The session is missing, expired or revoked | "Sesi Anda telah berakhir. Silakan masuk kembali." | 401 `AUTH_REQUIRED` |
| A live code exists and `rotate` is not set | `message`: "Data sudah ada atau sedang dalam keadaan yang tidak memungkinkan tindakan ini."; "Kelas ini sudah memiliki kode aktif. Aktifkan ganti kode untuk menerbitkan yang baru." | 409 `CONFLICT`, `fields.class_id` |
| Code expired, revoked, unknown, or of an archived class | `message`: the `CONFLICT` sentence; "Kode kelas sudah tidak berlaku." | 409 `CONFLICT`, `fields.code` |
| The student is already enrolled in that class | `message`: the `CONFLICT` sentence; "Anda sudah terdaftar di kelas ini." | 409 `CONFLICT`, `fields.code` |
| The identifier is already on the roster (teacher path) | `message`: the `CONFLICT` sentence; "Siswa ini sudah terdaftar di kelas." | 409 `CONFLICT`, `fields.username_nisn` |
| The student identifier matches no student, or the enrollment was already removed | "Data yang Anda cari tidak ditemukan atau bukan milik Anda." | 404 `NOT_FOUND`, no `fields` |
| The roster of a class with no live enrollment | Empty list, not an error | 200 `{ items: [] }` |

The `message` of every refusal is the catalogue sentence of `API-ERROR-HANDLING.md` §5 for its code;
the clause that names the specific problem travels in `fields` and is rendered next to the input.

## Data Touched

| Entity | Operation | Ownership rule enforced |
| :--- | :--- | :--- |
| `classes` | insert | the caller is the teacher (`teacher_id = $actor`), or an admin naming a teacher row (F-125) |
| `classes` | read / update (`name`, `archived_at`) | `teacher_id = $actor AND archived_at IS NULL`, or role `admin` for the archive |
| `class_codes` | insert / update (`revoked_at`) | the code belongs to a class the caller owns; `class_codes_one_live_per_class` bounds the live code to one |
| `class_codes` | read (join) | none — the code itself is the capability; the class must not be archived |
| `class_enrollments` | insert / update (`removed_at`) | the teacher owns the class, or the student is the joining caller; `class_enrollments_live_unique` bounds live rows to one per student and class |
| `class_enrollments` | read (roster, `isEnrolled`) | the class is owned by the caller, or the predicate answers for a named student and class (M05/M06 callers) |
| `academic_years`, `subjects` | read | active rows only, by primary key |
| `users` | read (`username_nisn`, `role`) | the roster identifier lookup filters on `role = 'student'` |

## Tests

| Level | Test | Requirement covered |
| :--- | :--- | :--- |
| Unit (Vitest) | `tests/unit/classes/class-schema.test.ts` — payloads, TTL range, code normalisation, `classFields`, `mintClassCode` | FR-CLASS-001, FR-CLASS-002, FR-CLASS-003, FR-CLASS-006 |
| Integration | `tests/integration/classes-enrollment.test.ts` — OP-CLASS-01..08, I-108, I-109 against the disposable Neon branch | FR-CLASS-001..FR-CLASS-007, FR-AUTH-003 |
| E2E (Playwright) | the `/gabung` journey `E-103` — screen and sign-in belong to C01-05 | FR-AUTH-003 (deferred with the screen) |

## Dependencies

| Dependency | Type | Notes |
| :--- | :--- | :--- |
| `FR-AUTH-005` `requireRole` / `FR-AUTH-001` sessions | requirement | every operation opens with the guard; a class operation is unreachable without a live session |
| `identity` module | module (`MODULE-MAP.md` §1) | the guard, and the roster identifier lookup reads `users` through the class module's own query |
| `academic_years`, `subjects`, `classes`, `class_codes`, `class_enrollments` | data (`DATABASE-DESIGN.md`) | an active year and a subject must exist; the join code is globally unique |
| `FR-CLASS-005` last activity | requirement | needs `learning_events` (M08); the roster read is PARTIAL until then (F-126) |
| `FR-CLASS-007` master record | requirement | the class-master assignment is `admin` module scope (OP-ADMIN-02); M01 stores the year at create time |
| `MODULE-MAP.md` §3 `isEnrolled` | module contract | M05 and M06 call it instead of re-deriving the enrollment predicate |
| API-SPEC-CLASSES | specification | the request, response and error contract of every operation above |

---

Status: DRAFT
Owner: Research Student
Last Updated: 2026-12-15
