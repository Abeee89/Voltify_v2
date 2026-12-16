# CP Mapping API Specification

Requirement IDs: FR-ADMIN-003
Milestone: M02
Owner: Research Student

## Authentication and Session Assumptions

The caller is the account behind the session cookie `__Host-sid` (`AUTH-RBAC.md` §2). Every call
below starts with `requireRole(headers, 'admin')` inside `modules/admin/service.ts`, before the
payload is parsed and before any query runs (`AUTH-RBAC.md` §3), and every check is enforced on the
server — the page guard only decides what renders, never what is allowed (NFR-SEC-002).

The one operation here is `OP-ADMIN-06` of `API-SPEC.md` §10; this file restates its frozen payload
and adds the page-load read `RD-ADMIN-01` performs, without creating a new operation id. The
transport is the Next.js server action `action:admin.upsertCpMapping`; the platform exposes no
`/api/v1` handler for it (`SITEMAP.md` §3 routes the admin surfaces through the `(admin)` shell).

## Endpoint: record a CP row

| Field | Value |
| :--- | :--- |
| **Method** | POST (server action) |
| **Path** | `action:admin.upsertCpMapping` — `API-SPEC.md` §10, frozen |
| **Role Permissions** | `admin` only; no ownership predicate exists, because the curriculum is the school's, not the caller's |
| **Operation ID** | OP-ADMIN-06 |

### Request Schema

```ts
// modules/admin/schema.ts — upsertCpMappingSchema
{
  id?: string;                 // uuid; absent = insert, present = replace that row
  subject_id: string;          // uuid, must exist (cp_mappings_subject_id_fkey)
  cp_code: string;             // trimmed, 1..40
  element: string;             // trimmed, 0..500; '' = the school has not supplied the reference
  statement: string;           // trimmed, 1..2000
  validation_status: 'provisional' | 'validated';
}
// superRefine: validation_status === 'validated' requires element !== '' after trimming
```

The form posts the same six fields; the absent `id` arrives as an empty hidden value and
`app/(admin)/admin/kurikulum/actions.ts` converts `''` to `undefined` before the service parses.

### Response Schema

```ts
export interface UpsertCpMappingResult { readonly id: string }
```

The page then redirects to `/admin/kurikulum`, where the row is listed with its status. No field of
the response carries a secret, a key or another actor's data.

### Validation Rules

| Field | Rule | Failure behaviour |
| :--- | :--- | :--- |
| `id` | UUID when present | 422 `VALIDATION_FAILED`, `fields.id` |
| `subject_id` | UUID; row must exist in `subjects` | 422 `VALIDATION_FAILED`, `fields.subject_id` |
| `cp_code` | trimmed, 1..40 | 422 `VALIDATION_FAILED`, `fields.cp_code` |
| `element` | trimmed, ≤500 | 422 `VALIDATION_FAILED`, `fields.element` |
| `statement` | trimmed, 1..2000 | 422 `VALIDATION_FAILED`, `fields.statement` |
| `validation_status` | one of `provisional`, `validated` | 422 `VALIDATION_FAILED`, `fields.validation_status` |
| `validation_status` + `element` | `validated` requires a non-empty `element` | 422 `VALIDATION_FAILED`, `fields.element` |
| `(subject_id, cp_code)` | unique — `cp_mappings_subject_code_key` | 409 `CONFLICT`, `fields.cp_code` |
| `id` | must match a row when present | 422 `VALIDATION_FAILED`, `fields.id` |

The row states are `provisional` and `validated` and nothing else (`DATABASE-DESIGN.md` §7); there is
no transition table beyond the reference rule, because a validated row may still be corrected.

### Error Cases

| Condition | Status | Body code | Logged |
| :--- | :--- | :--- | :--- |
| No session, expired or revoked session | 401 | `AUTH_REQUIRED` | yes |
| The caller's role is not `admin` | 403 | `FORBIDDEN` | yes |
| A payload field breaks its rule, including the validated-needs-element rule | 422 | `VALIDATION_FAILED` | yes |
| `id` names no row | 422 | `VALIDATION_FAILED` (`fields.id`) | yes |
| `subject_id` names no subject | 422 | `VALIDATION_FAILED` (`fields.subject_id`) | yes |
| The code is already used by that subject | 409 | `CONFLICT` (`fields.cp_code`) | yes |
| The database answers with an unexpected error | 500 | `INTERNAL` | yes |

The two-answer rule of `AUTH-RBAC.md` §5 does not apply here: there is no row the caller could own,
so a reference the caller named is answered as a field, never as `NOT_FOUND`.

### Rate Limits

| Scope | Limit | Window | Response on breach |
| :--- | :--- | :--- | :--- |
| none | — | — | `API-SPEC.md` §12 lists no limit for OP-ADMIN-06, and `platform/config/limits.ts` has no counter for it (F-124, F-141) |

## Read: the curriculum page

| Field | Value |
| :--- | :--- |
| **Method** | server render of `/admin/kurikulum` |
| **Role Permissions** | `admin` — `requirePageActor('admin')` in the page and `requireRole` in `listCpMappings` |
| **Operation ID** | none: `RD-ADMIN-01` is a page-load read of `API-SPEC.md` §11, not a JSON contract |

```ts
// modules/admin/service.ts — listCpMappings
interface CpMappingEntry {
  id: string; cp_code: string; element: string; statement: string;
  validation_status: 'provisional' | 'validated';
}
interface CpMappingSubject {
  subject_id: string; subject_code: string; subject_name: string; subject_phase: string;
  mappings: CpMappingEntry[];
}
// returns CpMappingSubject[], subjects ordered by code, each subject's rows ordered by cp_code,
// every subject present even when it has no rows.
```

The read selects `subjects.code`, `name` and `phase` but not `is_active`, so an inactive subject
looks exactly like an active one on the page (F-147).

## 5. Deviations from the Frozen Contract

| Contract clause (`API-SPEC.md` §10) | As built | Reason |
| :--- | :--- | :--- |
| "audited" | No `audit_logs` row is written | the table exists in no milestone (`DATABASE-DESIGN.md` §8, F-134); I-206's audit half is `NOT RUN` |
| rate limits | none | the frozen contract sets none for OP-ADMIN-06 (F-141 records the missing counter) |
| the read surface | `listCpMappings` is new and undocumented | `RD-ADMIN-01` is a page-load read (§11, rule 5: no JSON contract), and the page needs every subject to offer "Tambah CP" for an empty one |

---

Status: DRAFT
Owner: Research Student
Last Updated: 2026-12-16