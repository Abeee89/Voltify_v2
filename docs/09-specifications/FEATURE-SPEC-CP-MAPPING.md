# CP Mapping Feature Specification

Milestone: M02
Owner: Admin (the school's curriculum record is the administrator's to write; `AUTH-RBAC.md` §4 gives
OP-ADMIN-06 to role `admin` alone)
Requirement IDs: FR-ADMIN-003

## Purpose

A capaian pembelajaran (CP) row is the school's statement of what a student must be able to do in one
subject, taken from the approved CP/ATP document. The platform needs those rows before any learning
module can point at them (`learning_modules.cp_mapping_id`), so the administrator has to be able to
record them and, above all, to say which ones are confirmed by the school.

The observable outcome is the `/admin/kurikulum` page: every subject with its CP rows, each row
showing its status, and every unconfirmed row carrying the `REQUIRING SCHOOL VALIDATION` marker in
plain text. The feature serves `SUCCESS-METRICS.md`'s curriculum traceability metric — a learning
objective is reachable from a CP the school has validated, or the gap is visible.

## Actors

| Actor | Role in this feature | Access boundary |
| :--- | :--- | :--- |
| Admin | Records a CP row and changes its validation status, including the transition to `validated` | OP-ADMIN-06 — `requireRole(headers, 'admin')` before the parse and before any query; the page guard is `requirePageActor('admin')` |
| Teacher | **Not** an actor: a teacher reads the curriculum only through the module they own (M02 C02-05's surface) | a call is `FORBIDDEN`; `modules/admin` has no teacher branch for this operation |
| Student | **Not** an actor | as above |

## Requirement IDs

| ID | Requirement (short form, from PRD.md) | Priority (MUST / SHOULD / MAY) |
| :--- | :--- | :--- |
| FR-ADMIN-003 | Admin records CP per subject and marks a CP validated once the official reference is entered | MUST |

## User Flow

```mermaid
flowchart TD
    A[/admin/kurikulum — RD-ADMIN-01, role admin/] --> B[action:admin.upsertCpMapping — OP-ADMIN-06]
    B --> C{role admin?}
    C -->|no| D[FORBIDDEN — 403]
    C -->|yes| E{validated without element?}
    E -->|yes| F[VALIDATION_FAILED — 422, fields.element]
    E -->|no| G{id given and row missing?}
    G -->|yes| H[VALIDATION_FAILED — 422, fields.id]
    G -->|no| I{subject_id unknown?}
    I -->|yes| J[VALIDATION_FAILED — 422, fields.subject_id]
    I -->|no| K{subject_id + cp_code already taken?}
    K -->|yes| L[CONFLICT — 409, fields.cp_code]
    K -->|no| M[insert or update cp_mappings] --> N[redirect /admin/kurikulum; the row shows its new status]
```

## Acceptance Criteria

- An administrator saves a new CP row for a subject and the page lists it under that subject with its
  code, element, statement and status.
- A second row with the same `(subject_id, cp_code)` is refused with `CONFLICT` and the code field
  sentence; the same code under a different subject is accepted (`cp_mappings_subject_code_key`).
- A save with `validation_status = 'validated'` and an empty or whitespace-only `element` is refused
  with `VALIDATION_FAILED` and `fields.element`; the refusal happens in the schema, so no caller (the
  page, a seed, a future chapter) can bypass it.
- A provisional row with an empty `element` is accepted: the reference is what the school still owes
  (`BLK-001`), and the list says so with the `REQUIRING SCHOOL VALIDATION` marker.
- An `id` that matches no row is `VALIDATION_FAILED` with `fields.id`; an unknown `subject_id` is
  `VALIDATION_FAILED` with `fields.subject_id`.
- A caller who is not an administrator is refused before the payload is even parsed.
- The page lists every subject, including one with no CP rows, so an empty subject still offers its
  "Tambah CP" control.

## Error and Empty States

| Condition | User-visible behaviour (Indonesian) | Server behaviour (code + log) |
| :--- | :--- | :--- |
| Code empty or blank | banner `Periksa kembali data yang Anda isi.`; under the input `Kode CP wajib diisi.` | 422 `VALIDATION_FAILED`, `fields.cp_code` |
| Code longer than forty characters | the banner; `Kode CP maksimal 40 karakter.` | 422 `VALIDATION_FAILED`, `fields.cp_code` |
| Statement empty | the banner; `Rumusan CP wajib diisi.` | 422 `VALIDATION_FAILED`, `fields.statement` |
| Statement longer than two thousand characters | the banner; `Rumusan CP maksimal 2000 karakter.` | 422 `VALIDATION_FAILED`, `fields.statement` |
| Element longer than five hundred characters | the banner; `Elemen maksimal 500 karakter.` | 422 `VALIDATION_FAILED`, `fields.element` |
| Status `validated` with an empty element | the banner; `Rujukan resmi pada kolom elemen wajib diisi sebelum CP divalidasi.` | 422 `VALIDATION_FAILED`, `fields.element` |
| Status outside the enum | the banner; `Status validasi tidak dikenali.` | 422 `VALIDATION_FAILED`, `fields.validation_status` |
| Subject identifier malformed or unknown | the banner; `Mata pelajaran tidak dikenali.` | 422 `VALIDATION_FAILED`, `fields.subject_id` |
| Row identifier that matches nothing | the banner; `CP tidak dikenali.` | 422 `VALIDATION_FAILED`, `fields.id` |
| Duplicate `(subject_id, cp_code)` | `Data sudah ada atau sedang dalam keadaan yang tidak memungkinkan tindakan ini.`; `Kode CP sudah dipakai mata pelajaran ini.` | 409 `CONFLICT`, `fields.cp_code`; the unique index decides, never a prior read |
| A teacher or a student posts the form | `Anda tidak memiliki akses ke halaman atau tindakan ini.` | 403 `FORBIDDEN` |
| The session is missing, expired or revoked | `Sesi Anda telah berakhir. Silakan masuk kembali.` | 401 `AUTH_REQUIRED` |
| No subject exists at all | `Belum ada mata pelajaran` card, explaining that CP is recorded per subject | the page renders; `listCpMappings` returns `[]` |
| A subject has no CP rows | `Belum ada CP untuk mata pelajaran ini.` with its "Tambah CP" control | `mappings: []` for that subject |

## Data Touched

| Entity | Operation | Ownership rule enforced |
| :--- | :--- | :--- |
| `cp_mappings` | insert (`subject_id`, `cp_code`, `element`, `statement`, `validation_status`) | role `admin` only (OP-ADMIN-06) |
| `cp_mappings` | update (`cp_code`, `element`, `statement`, `validation_status`) by primary key | role `admin`; the row is addressed by `id`, and a missing row is `VALIDATION_FAILED { id }` |
| `cp_mappings` | read (the page's list and the edit lookup) | role `admin`; `listCpMappings` returns every subject with its rows ordered by `cp_code` |
| `subjects` | read (`code`, `name`, `phase`) | role `admin`; ordered by `subjects.code` |
| `audit_logs` | — | the frozen contract marks OP-ADMIN-06 "audited"; no milestone has created the table (F-134), so no row is written |

## Tests

| Level | Test | Requirement covered |
| :--- | :--- | :--- |
| Unit (Vitest) | `tests/unit/admin/cp-mapping-schema.test.ts` — U-201's administrative half: the payload rules, the `validated`-needs-`element` transition, the enum parity with the database | FR-ADMIN-003 |
| Integration | `tests/integration/cp-mapping.test.ts` — I-206: create, duplicate `CONFLICT`, the same code under another subject, the update by `id`, both `VALIDATION_FAILED` references, `FORBIDDEN` for a teacher, the grouped read, and the absence of `audit_logs` | FR-ADMIN-003 |
| E2E (Playwright) | not written: M02 has no e2e row for the curriculum page (`M02/TEST-PLAN.md` §2 runs I-rows against the branch); the page is verified by typecheck and by the integration-level read, because this environment has no `DATABASE_URL` | — |

## Dependencies

| Dependency | Type | Notes |
| :--- | :--- | :--- |
| `identity` module | module | `requireRole(headers, 'admin')`; the schema file stays zod-only, so a unit test never pulls `platform/db/client.ts` |
| `cp_mappings`, `subjects` | data | the unique index and the FK are the whole rule set: `C02-01` created them, and `cp_mappings_subject_id_fkey` is what turns an unknown subject into a field sentence |
| `BLK-001` | blocker | the official CP/ATP reference is what the school still has to supply; until it closes, provisional rows carry the marker instead of a fabricated reference |
| `learning_modules.cp_mapping_id` | data | C02-01's module entity points at a CP row, so a validated row is what a module can claim to follow |
| `RD-ADMIN-01` screens | UX | `/admin/kurikulum` is the first admin surface after the M01 shells; `/admin/data-master` (subjects) is C02-03's |

---

Status: DRAFT
Owner: Research Student
Last Updated: 2026-12-16