# API Error Handling

Stage: 4 — API and Security
Scope: the error envelope, the ten stable codes of version 1, the mapping from each failure source
to a code, the Indonesian user-facing message per code, field-level validation messages, disclosure
and logging rules, retry guidance, and the tests that prove each family.
Related: `API-SPEC.md` §2 (the envelopes), `API-VERSIONING.md` §2 (a new code is a breaking change),
`AUTH-RBAC.md` (the codes used by the guards).

## 1. Error Envelope

Every handler and every server action returns one of two shapes. The success envelope:

```json
{
  "ok": true,
  "data": { "attempt_id": "4d1c1f7e-6c2a-4b8e-9a51-2f0f5f0a9c11" },
  "request_id": "0f6a2b1c-3d4e-4f50-8a9b-0c1d2e3f4a5b"
}
```

The failure envelope:

```json
{
  "ok": false,
  "error": {
    "code": "ASSESSMENT_CLOSED",
    "message": "Asesmen sudah ditutup.",
    "fields": {}
  },
  "request_id": "0f6a2b1c-3d4e-4f50-8a9b-0c1d2e3f4a5b"
}
```

A server action returns the same failure object as its value rather than as an HTTP body, because
a Next.js action response is not an API response; the shape, the codes and the messages are
identical, so the client error mapping is shared. `fields` is always present and may be empty;
`code` and `message` are always present on failure. The transport status for a handler is the status
of the code in §2.

## 2. Error Catalogue

Ten codes are defined for version 1 and frozen. Adding, renaming or removing one is a breaking
change (`API-VERSIONING.md` §2).

| Code | Status | Meaning | When raised | Client behaviour |
| :--- | :--- | :--- | :--- | :--- |
| `BAD_REQUEST` | 400 | The request could not be parsed | Malformed JSON, wrong content type, a missing required parameter, an unparsable date or UUID | Show a generic failure; never retried unchanged |
| `AUTH_REQUIRED` | 401 | No usable session | Missing, expired or revoked cookie; an account that is no longer active | Redirect to sign-in, preserving the intended path |
| `FORBIDDEN` | 403 | The role may not use this entry point, or the ownership predicate refused the request | Role mismatch; a foreign class, module or set on a route whose existence is not confidential; a cross-origin stream request | Show the Indonesian access-denied state; no retry |
| `NOT_FOUND` | 404 | The row does not exist for this actor | An identifier that is absent, archived, revoked or owned by somebody else on an operation that must not confirm existence | Show the not-found state; no retry |
| `CONFLICT` | 409 | The request contradicts stored state | Duplicate unique value; a second submission with a different key; an already-decided remedial set; deactivating the last active administrator; a class with an open assessment | Re-read the current state and let the user choose again |
| `ASSESSMENT_CLOSED` | 409 | The assessment or attempt window is over | Start or submit outside the window; an attempt whose expiry passed before any answer was saved | Show the closed notice and the stored result when one exists |
| `VALIDATION_FAILED` | 422 | A field failed its schema rule | Zod failure on any action or handler; an expired or already-used reset token; a foreign key that does not resolve | Render `fields` next to the offending inputs |
| `RATE_LIMITED` | 429 | A throttle or an AI quota refused the request | Sign-in throttle, reset requests, join attempts, submissions, tutor requests, exports, quota table | Wait `retry_after_seconds` before repeating the same request |
| `AI_UNAVAILABLE` | 503 | The provider failed after the configured retry | Provider timeout, provider 5xx, or output that failed schema validation after retry | Show the deterministic result already stored, marked as generated without AI; no automatic retry |
| `INTERNAL` | 500 | An unclassified failure | Any throw that is not an `AppError`; a database failure that no mapping covers | Show the generic failure with the `request_id`; no automatic retry |

## 3. Source Mapping

| Failure source | Code | Notes |
| :--- | :--- | :--- |
| Zod parse at an action or handler boundary | `VALIDATION_FAILED` | `fields` carries one entry per failing request field |
| Malformed JSON body, wrong content type, missing query parameter | `BAD_REQUEST` | Raised before the schema runs |
| Missing, expired or revoked session; inactive account | `AUTH_REQUIRED` | Produced by `requireRole`, never by the page component |
| Role mismatch on an entry point | `FORBIDDEN` | The role may never use the entry point (`AUTH-RBAC.md` §5) |
| Ownership predicate miss | `FORBIDDEN` on a route that only checks the role; `NOT_FOUND` where the existence of the row is confidential | The choice per operation is the one of `AUTH-RBAC.md` §4 |
| Unique constraint violation | `CONFLICT` | Mapped from the Postgres error code; the offending value is not echoed |
| Foreign key that does not resolve | `VALIDATION_FAILED` | The referenced row is named by field, not by a table name |
| Attempt or assessment outside its window | `ASSESSMENT_CLOSED` | Decided by the server clock |
| AI quota exhausted, throttle limit reached | `RATE_LIMITED` | Carries `retry_after_seconds` |
| Provider timeout, provider error, invalid model output after the retry | `AI_UNAVAILABLE` | The fallback row is stored, so the response still carries the deterministic score |
| Anything else | `INTERNAL` | Logged with `request_id`; the body carries no detail |

## 4. Message Catalogue

One Indonesian sentence per code. The message is shown verbatim; the code is never shown to a
student, teacher or administrator.

| Code | Message |
| :--- | :--- |
| `BAD_REQUEST` | Permintaan tidak dapat diproses. Muat ulang halaman lalu coba lagi. |
| `AUTH_REQUIRED` | Sesi Anda telah berakhir. Silakan masuk kembali. |
| `FORBIDDEN` | Anda tidak memiliki akses ke halaman atau tindakan ini. |
| `NOT_FOUND` | Data yang Anda cari tidak ditemukan atau bukan milik Anda. |
| `CONFLICT` | Data sudah ada atau sedang dalam keadaan yang tidak memungkinkan tindakan ini. |
| `ASSESSMENT_CLOSED` | Asesmen sudah ditutup. |
| `VALIDATION_FAILED` | Periksa kembali data yang Anda isi. |
| `RATE_LIMITED` | Terlalu banyak permintaan. Coba lagi nanti. |
| `AI_UNAVAILABLE` | Layanan AI sedang tidak tersedia. Umpan balik sementara ditampilkan. |
| `INTERNAL` | Terjadi kesalahan pada sistem. Sertakan kode permintaan saat melapor. |

`RATE_LIMITED` is the only message that always accompanies a machine field, and that field is
`retry_after_seconds` in the response body, not inside the message text.

## 5. Field-Level Validation

- Every key of `fields` is the request field name exactly as the caller sent it (`options`,
  `is_correct`, `closes_at`), so a client can bind the message to an input without a lookup table.
- Every value is a complete Indonesian sentence that ends with a period and says what to change. No
  value is a bare token, a code, or an English fragment.
- No key or value leaks a schema detail: `z.string()`, `invalid_type`, a regular expression, a Zod
  path, a column name or a constraint name must never appear.
- A failure that concerns the request as a whole rather than a single field still returns
  `VALIDATION_FAILED` with the closest field as the key, or an empty `fields` object when no field
  is responsible. The code plus `message` then carry the whole explanation.
- At most one message per field. First failure wins, evaluated in the field order of the schema, so
  the same input always produces the same message.

## 6. Disclosure Rules

A response body never contains:

- a stack trace, a file path, a line number or a framework name;
- SQL text, a table name, a column name or a constraint name;
- a provider name, model identifier, prompt key, token count or latency;
- whether an account, a class, an attempt or an evaluation exists, when the caller's predicate did
  not match it;
- another person's identifiers, names, NISN, email address or answers;
- any secret, session token, hash or reset token.

An `INTERNAL` response contains only three things: the code, the generic Indonesian message of §4
and the `request_id`. Diagnostics for that request live in the log line correlated by that
identifier, which only an operator can read.

## 7. Logging and Correlation

| Field | Rule |
| :--- | :--- |
| `request_id` | Generated per request, returned in the envelope and written into every log line and audit row of that request |
| Log line | Single-line JSON with `requestId`, `route`, `userId`, `role`, `outcome` and `durationMs` (`SDD.md` §11) |
| Error record | Adds the stable code, the route, the actor identifier, the latency and, for AI failures, the provider outcome |
| Never logged | Request bodies, answer text, chat text, secrets, session tokens, reset tokens, full IP addresses |
| Audit correlation | An audited action writes `audit_logs.request_id` from the same value, so an operator joins a failure report to the action that caused it |
| AI failures | One `ai_calls` row with provider, model, prompt version, input and output token counts, latency and outcome, which is the `NFR-OBS-001` field set |

## 8. Retry and Fallback Guidance

| Code | Client guidance |
| :--- | :--- |
| `RATE_LIMITED` | Wait `retry_after_seconds`, then repeat the same request once; a second refusal is shown to the user without further retries |
| `AI_UNAVAILABLE` | No automatic client retry: the deterministic score is already stored and the fallback narrative is displayed; a teacher may regenerate later |
| `CONFLICT` | Never automatic: the current state is re-read and the user decides |
| `INTERNAL` | No automatic retry; the user is asked to report the `request_id` |
| `BAD_REQUEST` | Never retried; the request must change |
| `VALIDATION_FAILED` | Never retried unchanged; the user corrects the named fields |
| `AUTH_REQUIRED` | Re-authenticate once, then repeat the intended request |
| `FORBIDDEN`, `NOT_FOUND`, `ASSESSMENT_CLOSED` | Never retried; the state is final for this actor until the underlying state changes |

## 9. Error Flow

```mermaid
flowchart TD
    A[Request: action, handler or page] --> B{Envelope needed?}
    B -->|guarded entry point| C[requireRole]
    C -->|no session| E1[AUTH_REQUIRED]
    C -->|role refused| E2[FORBIDDEN]
    C -->|ok| D[Zod parse]
    D -->|failure| E3[VALIDATION_FAILED with fields]
    D -->|ok| F[Module function with actor]
    F -->|predicate miss| E4[FORBIDDEN or NOT_FOUND]
    F -->|database throws| G[AppError thrown]
    F -->|ok| H[Success envelope]
    G --> I[Error mapper]
    E1 --> I
    E2 --> I
    E3 --> I
    E4 --> I
    I -->|known code| J[Failure envelope with code, message, fields]
    I -->|unknown throw| K[Log with request_id]
    K --> L[INTERNAL envelope, no detail]
```

The mapper is the only place that turns a failure into an envelope, so a new code is added in one
file and an unmapped throw becomes `INTERNAL` rather than a leaked message.

## 10. Test Obligations

| ID | Trigger | Asserted code | Additional assertion |
| :--- | :--- | :--- | :--- |
| E-01 | `action:assessment.saveMeta` with `closes_at` before `opens_at` | `VALIDATION_FAILED` | `fields` names the offending field with an Indonesian sentence; no schema token appears |
| E-02 | `POST /api/v1/tutor/stream` with a truncated JSON body | `BAD_REQUEST` | No provider call, no `ai_calls` row, and the body mentions no parser or framework name |
| E-03 | `GET /api/v1/exports/attempts` with an expired cookie | `AUTH_REQUIRED` | The body carries no class name and no student identifier |
| E-04 | A student session calls a teacher-only action | `FORBIDDEN` | No row is written and no audit row appears |
| E-05 | `action:ai.requestEvaluation` with a foreign attempt identifier | `NOT_FOUND` | The response is byte-identical to the response for an identifier that never existed |
| E-06 | `action:classes.issueCode` twice without `rotate` | `CONFLICT` | The first code stays live and the message does not echo the code value |
| E-07 | `POST /api/v1/tutor/stream` after the hourly quota is spent | `RATE_LIMITED` | `retry_after_seconds` is present and positive, and no provider call is made |
| E-08 | A forced provider failure during evaluation, and a forced unhandled throw | `AI_UNAVAILABLE` and `INTERNAL` | The first returns the stored deterministic score with `generated_without_ai`; the second returns only the code, the generic message and the `request_id`, and a log line with that identifier exists |

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-05
