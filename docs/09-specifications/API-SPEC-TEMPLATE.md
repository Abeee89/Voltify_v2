# <Resource> API Specification

Requirement IDs: <FR-DOMAIN-NNN list from PRD.md §3>
Milestone: <MILESTONE_ID>
Owner: Research Student

## Authentication and Session Assumptions

<How the caller is identified (session cookie `__Host-sid`, AUTH-RBAC.md §2), where the session
is validated (`requireRole` guard before any module call, AUTH-RBAC.md §3), and the statement
that every role check below is enforced on the server — never by the UI (NFR-SEC-002).

Every endpoint here re-uses an operation id from API-SPEC.md §3–§11 — this file never creates a
new operation id. The suffix `_NN` refers to the operation it implements.>

## Endpoint: <verb phrase>

| Field | Value |
| :--- | :--- |
| **Method** | <GET / POST / PATCH / DELETE> |
| **Path** | </api/v1/... — path from API-SPEC.md, frozen> |
| **Role Permissions** | <admin / teacher / student, with the ownership predicate of AUTH-RBAC.md §5> |
| **Operation ID** | <OP-…> |

### Request Schema

```ts
// Zod schema restatement, strict, no optional field without a stated default
// (schema lives in modules/<domain>/schema.ts)
```

### Response Schema

```ts
// Success payload, typed; no secret, key or answer-key field may appear (also see
// AUTH-RBAC.md §9 and PRD.md NFR-SEC-001)
```

### Validation Rules

| Field | Rule | Failure behaviour |
| :--- | :--- | :--- |
| <field> | <type, range, enum, format> | <400 with field path — code from API-ERROR-HANDLING.md> |

### Error Cases

| Condition | Status | Body code | Logged |
| :--- | :--- | :--- | :--- |
| <condition> | <401 / 403 / 404 / 409 / 422 / 429 / 500> | <stable machine code> | <yes / no> |

Note the uniform two-answer rule (AUTH-RBAC.md §5): `FORBIDDEN` answers role, `NOT_FOUND`
answers a row the caller's predicate missed; the same entry point always returns the same code
for the same question.

### Rate Limits

| Scope | Limit | Window | Response on breach |
| :--- | :--- | :--- | :--- |
| <per user / per IP / per class — values from API-SPEC.md §12, configurable in platform/config/limits.ts> | <count> | <duration> | <429 RATE_LIMITED with retry_after_seconds> |

---

Status: DRAFT
Owner: Research Student
Last Updated: <YYYY-MM-DD>