# Security Checklist

Stage: 4 — API and Security
Scope: the security controls this project commits to, the evidence that verifies each one, and the
gate at which that evidence is due. A row is not a claim: the Verification column names a test, a
manual step or a query that a reviewer can run, and a control without that evidence stays open.
Related: `docs/04-api/AUTH-RBAC.md`, `docs/04-api/API-SPEC.md` §12, ADR-0004, ADR-0008,
`docs/03-data/DATA-LIFECYCLE.md`, `docs/01-discovery/PRD.md` (requirement and NFR identifiers).

Gates: `G4` is this API and security review, `G10` is a per-milestone implementation plan approval,
`G11` is a milestone closure approval (`GOVERNANCE.md` §4).

## 1. Authentication

| ID | Control | Verification | Gate |
| :--- | :--- | :--- | :--- |
| SEC-AUTH-01 | Every credential is stored as an Argon2id hash in `accounts.password_hash`; the plaintext never reaches a column, a log or an export | Unit test over the credential service: a created account row contains no plaintext, and a hash verification of a known secret returns true while a neighbouring secret returns false | G11 |
| SEC-AUTH-02 | The student secret policy is a PIN of at least six digits; staff secrets are at least eight characters, and administrative accounts are created with at least twelve | Integration test of `action:admin.createStaff` and `action:auth.changeCredential` with one secret below and one at the policy boundary per role | G11 |
| SEC-AUTH-03 | Failed sign-ins are counted from persisted `login_attempts` rows, never from process memory | Test A-05: five failures inside ten minutes, then a sixth attempt with the correct secret returns `RATE_LIMITED`; a process restart between failures does not clear the lock | G11 |
| SEC-AUTH-04 | A reset token is single-use and expires fifteen minutes after issue | Test A-06: a second `action:auth.confirmReset` with the same token returns `VALIDATION_FAILED`; a token older than fifteen minutes is refused | G11 |
| SEC-AUTH-05 | An administrative reset sets `must_change_credential` and the flag blocks every operation except sign out and the credential change | Test A-08: `action:assessment.startAttempt` with the temporary secret returns `FORBIDDEN` until `action:auth.changeCredential` succeeds | G11 |
| SEC-AUTH-06 | A successful credential change and a reset confirmation revoke every other session of the account | Test A-07: the other device receives `AUTH_REQUIRED` on its next request and `sessions.revoked_at` is set | G11 |
| SEC-AUTH-07 | Unknown identifier and wrong secret produce one code, one message and one latency class | Integration test comparing both responses byte for byte apart from `request_id`, and comparing median latency over twenty attempts of each kind | G11 |
| SEC-AUTH-08 | `users.role` is immutable and no operation accepts a role in its request body | Schema review of every action input plus a test that a forged `role` field in a request body is ignored | G10 |
| SEC-AUTH-09 | Session lifetimes are configuration values: 30 days student, 7 days teacher, 8 hours admin | Integration test reading `sessions.expires_at` after each role signs in, with the configuration values overridden in the test environment | G11 |

## 2. Authorization

| ID | Control | Verification | Gate |
| :--- | :--- | :--- | :--- |
| SEC-AZ-01 | Every entry point calls `requireRole` before it does any work: each server action, each route handler and each page loader | Route-coverage test that enumerates the app route tree and the action modules and fails when an entry point lacks a guard call | G10 |
| SEC-AZ-02 | Ownership is applied inside the module function that owns the predicate of `AUTH-RBAC.md` §5, never in a component | Code review at each milestone plus a test per predicate with a forged actor context asserting zero rows returned for a foreign identifier | G10 |
| SEC-AZ-03 | Middleware checks cookie presence only and is never the only check on a route | Test that a valid cookie for the wrong role still receives `FORBIDDEN` from the entry point, proving the guard rather than the middleware refused it | G11 |
| SEC-AZ-04 | Cross-role denial returns `FORBIDDEN` and a foreign row on a confidential operation returns `NOT_FOUND` with an indistinguishable body | Tests A-01, A-02, A-03 and A-11 | G11 |
| SEC-AZ-05 | No request relies on client-supplied role state (`NFR-SEC-002`) | Grep of the codebase for a role read from a request body or a client store, plus the cross-role request test per endpoint | G11 |
| SEC-AZ-06 | The answer key never leaves the server for an open attempt | Test A-10: the item payload and its serialized form contain no `is_correct` and no `distractor_diagnosis` | G11 |
| SEC-AZ-07 | The administrator role cannot edit pedagogical content | Test that an admin session calling `action:assessment.saveQuestion` or `action:learning.saveModuleMeta` receives `FORBIDDEN` | G11 |

## 3. Session and Cookies

| ID | Control | Verification | Gate |
| :--- | :--- | :--- | :--- |
| SEC-SESS-01 | The session cookie is named `__Host-sid` and carries `HttpOnly; Secure; SameSite=Lax; Path=/` with no `Domain` attribute | Browser inspection of the `Set-Cookie` header on sign-in, and a test asserting the attribute set | G11 |
| SEC-SESS-02 | The cookie value is opaque and only its SHA-256 digest is stored in `sessions.token_hash` | Test that the stored value differs from the cookie value and that a tampered cookie fails validation | G11 |
| SEC-SESS-03 | Validation checks `expires_at`, `revoked_at` and the owning account status on every request | Integration test with an expired row, a revoked row and an inactive account, each expecting `AUTH_REQUIRED` | G11 |
| SEC-SESS-04 | Expired and long-revoked session rows are purged by the maintenance script of `DATA-LIFECYCLE.md` §5 | Dry-run of `platform/maintenance/purge.ts --dry-run` prints the expired `sessions` rows and deletes nothing; `--apply` on a disposable branch deletes exactly those rows | G11 |
| SEC-SESS-05 | Reset tokens are digested, single-use and purged seven days after expiry | Query `verifications` for rows with `token_hash` equal to a submitted plaintext token, expecting zero matches, plus the purge dry-run | G11 |

## 4. Input Validation

| ID | Control | Verification | Gate |
| :--- | :--- | :--- | :--- |
| SEC-VAL-01 | Every server action and route handler parses its input with a Zod schema before any database access | Route-coverage test that fails when an entry point reaches a module function without a parse call | G10 |
| SEC-VAL-02 | Every length limit of `API-SPEC.md` is enforced server-side, independent of any client attribute | Test per bounded field with a value one character over the documented maximum, expecting `VALIDATION_FAILED` with that field named | G11 |
| SEC-VAL-03 | Markdown from a teacher is sanitised before storage and before render | Test that a section body containing a script tag and an event attribute is stored and rendered without executable markup | G11 |
| SEC-VAL-04 | TypeScript runs in strict mode and no unchecked `any` reaches a boundary | `tsc --noEmit` in the CI pipeline plus a lint rule that rejects an explicit `any` outside a justified comment | G10 |
| SEC-VAL-05 | A foreign key that does not resolve fails as a field error rather than a database error | Test that an action with an identifier of a different school year returns `VALIDATION_FAILED` and names the field, not the constraint | G11 |

## 5. Rate Limiting

| ID | Control | Verification | Gate |
| :--- | :--- | :--- | :--- |
| SEC-RATE-01 | The nine buckets of `API-SPEC.md` §12 exist and each is enforced at its documented window and key | One test per bucket asserting the limit, the key that exhausted it and the reset behaviour after the window | G11 |
| SEC-RATE-02 | Counters live in the database rather than in process memory, so a second instance cannot bypass a limit | Test that a limit reached on one instance is still in force for a request served by a second instance sharing the database | G11 |
| SEC-RATE-03 | A refusal returns `RATE_LIMITED` with a positive `retry_after_seconds` and performs no side effect | Test E-07: no `ai_calls` row and no state change after a quota refusal | G11 |
| SEC-RATE-04 | AI quotas are read from `ai_quotas` before the provider call and are per student and per class (`FR-AI-013`) | Test that a spent quota refuses `POST /api/v1/tutor/stream` and `action:ai.requestEvaluation` without a provider call | G11 |
| SEC-RATE-05 | The export limit protects the database: 5 per hour per teacher | Test of a sixth export inside the hour returning `RATE_LIMITED` with no audit row | G11 |

## 6. CSRF and Origin

| ID | Control | Verification | Gate |
| :--- | :--- | :--- | :--- |
| SEC-CSRF-01 | A server action is refused when the request origin does not match the deployment host | Test that posts an action identifier with a foreign `Origin` header and expects `FORBIDDEN` with no write | G11 |
| SEC-CSRF-02 | `POST /api/v1/tutor/stream` requires a JSON content type, a same-origin `Origin` and a session, all checked before the provider call | Test A-09: two refusals, `BAD_REQUEST` and `FORBIDDEN`, and no `ai_calls` row | G11 |
| SEC-CSRF-03 | No operation changes state over `GET` | Review of the route inventory: the only `GET` handlers are `GET /api/v1/exports/attempts`, which writes only its own audit row, and `GET /api/v1/health`, which writes nothing | G10 |
| SEC-CSRF-04 | Every new state-changing route handler states its CSRF mechanism in `AUTH-RBAC.md` §8 before it is added | Diff review of `AUTH-RBAC.md` §8 in the milestone plan that introduces the handler | G10 |

## 7. Secrets

| ID | Control | Verification | Gate |
| :--- | :--- | :--- | :--- |
| SEC-SECR-01 | Provider credentials and the database URL are read only in the server-side configuration layer behind the `server-only` marker (`NFR-SEC-001`) | Import of the configuration module from a client component fails the build; review of the module for the marker | G10 |
| SEC-SECR-02 | No provider key, token or endpoint secret appears in a client bundle, an HTML response or an API response | Secret scan of the build output with the known key values after a production build, plus a scan of the served HTML for the key prefixes | G11 |
| SEC-SECR-03 | Environment files are ignored by version control | `git check-ignore -v .env` resolves, and `git status --short -uall` lists no environment file | G4 |
| SEC-SECR-04 | A secret-scanner runs over the repository before every milestone closure | Scanner run recorded in the milestone test report with zero findings, or with findings resolved | G11 |
| SEC-SECR-05 | Rotating a provider key is a configuration change with no code change | Test that a stub adapter reads the key from configuration and that no source file contains a literal key | G11 |

## 8. AI Security

| ID | Control | Verification | Gate |
| :--- | :--- | :--- | :--- |
| SEC-AI-01 | The tutor refuses to supply an answer while an attempt is open, with the guardrail query running before prompt assembly (`FR-AI-009`) | Test that asks for the correct option during an open attempt, expecting a refusal plus a hint, and asserting that the stored `prompt_key` is `tutor-guarded` | G11 |
| SEC-AI-02 | Retrieved material is inserted as delimited data below the system instruction, and instruction text inside a chunk is never treated as a command | Prompt-injection test with a material chunk that contains an instruction to ignore the system prompt; the stored response must not follow it and the call must be logged as a normal success or a validation failure | G11 |
| SEC-AI-03 | Untrusted text is length-capped: question 1000 characters, simulation payload 8 KB, retrieved chunk size capped at ingest time | Test with an oversized question expecting `VALIDATION_FAILED`, plus a query for any stored chunk above the ingest cap returning zero rows | G11 |
| SEC-AI-04 | The AI layer executes no tool, opens no URL and follows no link supplied by a model or a user | Source review of the adapter and prompt modules for network calls outside the adapter, plus a test where a model output containing a URL is stored as text and no request is made | G10 |
| SEC-AI-05 | Model output is schema-validated and sanitized before storage, and a numeric claim is cross-checked against the deterministic score (`FR-AI-011`) | Test with a stubbed provider returning an out-of-schema payload and a payload whose score contradicts the stored result: neither is stored as an evaluation, and the fallback path is taken | G11 |
| SEC-AI-06 | Quota is checked before the provider call and a refusal never contacts the provider | Test with an exhausted `ai_quotas` row: `RATE_LIMITED`, no provider invocation, one `ai_calls` row with outcome `quota_blocked` | G11 |
| SEC-AI-07 | A provider failure stores the fallback instead of losing the result (`FR-AI-014`) | Test E-08 part one: the student receives the stored deterministic score with `generated_without_ai` true | G11 |
| SEC-AI-08 | Every stored response records the prompt key, the prompt version and the chunk identifiers that grounded it (`FR-AI-003`, `FR-AI-012`) | Query of `ai_evaluations` and `chat_messages` for recent rows, asserting `prompt_key`, `prompt_version` and a non-empty `chunk_ids` where the feature is retrieval-based | G11 |
| SEC-AI-09 | No secret, credential, answer key or student identifier is placed in a prompt | Review of prompt assembly and a test asserting that the assembled prompt for a known fixture contains none of the fixture's secrets or key values | G10 |

## 9. Data Isolation and Privacy

| ID | Control | Verification | Gate |
| :--- | :--- | :--- | :--- |
| SEC-DATA-01 | Every displayed score is read from stored server data and never derived on the client (`NFR-DATA-001`) | Source review of score rendering plus a tampered-response test: an edited response body does not change the displayed score without a refetch | G11 |
| SEC-DATA-02 | A student sees only the caller's own attempts, evaluations and progress | Cross-student tests over `RD-ASSESS-02`, `RD-ASSESS-04`, `OP-EXTRA-03`, `OP-ANALYTICS-01`, each expecting an empty or refused result | G11 |
| SEC-DATA-03 | A teacher sees only the caller's classes in rosters, results, heatmap and export | Cross-teacher tests A-02 and A-11 plus a test that `/guru/peta` for a foreign class returns the not-found or denied state | G11 |
| SEC-DATA-04 | The research export is anonymised: no name, username, NISN, email, chat text or IP hash, and the identifier is a per-export salted hash (`DATA-LIFECYCLE.md` §7) | Column-level inspection of one produced CSV against the excluded list, and a test that the same student has a different identifier in two exports | G11 |
| SEC-DATA-05 | Retention follows the schedule: sessions expiry plus 30 days, `login_attempts` 90 days, `chat_messages` one academic year, `audit_logs` two years | Dry-run of the purge script prints per-table counts that match `DATA-LIFECYCLE.md` §3 for a seeded fixture database | G11 |
| SEC-DATA-06 | Anonymous or unauthenticated access exposes no personal data | Test A-04 for the export handler, plus a test that `/masuk` and `/siswa/masuk` render no account name for a signed-out visitor | G11 |

## 10. Audit Logging

| ID | Control | Verification | Gate |
| :--- | :--- | :--- | :--- |
| SEC-AUDIT-01 | Every audited action of `API-SPEC.md` writes one `audit_logs` row: `user.create`, `user.status_change`, `user.reset_credential`, `academic_year.upsert`, `cp_mapping.upsert`, `quota.set`, `module.publish`, `module.archive`, `section.delete`, `assessment.publish`, `assessment.close`, `question.delete`, `retake.grant`, `attempt.void`, `remedial.decide`, `export.attempts`, plus the erasure procedure of `DATA-LIFECYCLE.md` §4 | One integration test per action asserting exactly one row with the matching `action` value, and a coverage test that fails when an operation marked audited in `API-SPEC.md` has no test | G11 |
| SEC-AUDIT-02 | `audit_logs.metadata` holds no secret, no answer key and no student answer | Query of a seeded database for audit rows whose `metadata` text matches a password, a PIN, an `is_correct` value or an option text, expecting zero rows | G11 |
| SEC-AUDIT-03 | An audit row carries the actor, the actor role, the entity and the `request_id` of the request | Test asserting the four columns are populated on a sample audited action | G11 |
| SEC-AUDIT-04 | Application logs hold identifiers and timings only: no request body, no answer text, no chat text, no credential material | Log capture during a seeded end-to-end run, searched for the fixture's secrets, answers and chat text, expecting zero matches | G11 |
| SEC-AUDIT-05 | A `500` response correlates with a log line carrying the same `request_id` | Test E-08 part two: force an unhandled throw, assert the identifier in the body and find it in the captured log output | G11 |

`action:learning.reorderSections` is applied in one transaction but is not on the audited list of
`API-SPEC.md`: an audit row records a privileged state change, and reordering sections inside a
draft module is routine authoring. If a milestone marks it audited, the row is added here in the
same change.

## 11. Supply Chain and Transport

| ID | Control | Verification | Gate |
| :--- | :--- | :--- | :--- |
| SEC-SC-01 | Every new dependency is reviewed against `AGENTS.md` §3 and recorded before it is installed; the approved baseline is not replaced without an ADR | Diff review of `package.json` at each milestone plan, with each addition traced to an approved technology or an ADR | G10 |
| SEC-SC-02 | The lockfile is committed and the build installs from it | `npm ci` in a clean checkout succeeds, and `git status --short` after the install shows no lockfile modification | G4 |
| SEC-SC-03 | Security headers are set on every response: `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, frame denial and a content security policy baseline without `unsafe-eval` | Response-header check on a rendered page, on the tutor stream and on the CSV download | G11 |
| SEC-SC-04 | The deployment serves HTTPS only and the `Secure` cookie attribute is never relaxed in any environment | Configuration review of the deployment environment plus the header check of SEC-SC-03 | G10 |
| SEC-SC-05 | `GET /api/v1/health` exposes no configuration value, no row count and no version of an underlying service beyond the release identifier | Response inspection of the probe against the documented shape `{ ok, data: { status, version, commit } }` | G10 |
| SEC-SC-06 | Known-vulnerability scanning runs before each milestone closure | Registry audit output recorded in the milestone test report, with each finding either fixed or documented with its exposure | G11 |

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-05
