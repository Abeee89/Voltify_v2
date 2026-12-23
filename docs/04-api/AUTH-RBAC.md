# Authentication and RBAC

Stage: 4 — API and Security
Scope: who may call each operation of `API-SPEC.md`, how a session is transported and revoked,
where the guard sits in the request path, and which tests prove the boundary. The transport,
credential and authorization decisions are already accepted (ADR-0003, ADR-0004, ADR-0008); this
document restates them as contracts and does not re-decide them.
Related: `API-SPEC.md` (operation ids and paths), `API-ERROR-HANDLING.md` (the codes used here),
`DATABASE-CONSTRAINTS.md` §7 (the ownership predicates copied into §5).

## 1. Identity Model

| Role | Identifier | Secret policy | Session lifetime |
| :--- | :--- | :--- | :--- |
| `admin` | `users.email`, unique | Password of 12 characters or more, Argon2id hash in `accounts.password_hash` | 8 hours |
| `teacher` | `users.email`, unique | Password of 8 characters or more, Argon2id hash in `accounts.password_hash` | 7 days |
| `student` | `users.username_nisn`, unique, case-insensitive | PIN of 6 digits or more, or a password of 8 characters or more, Argon2id hash in `accounts.password_hash` | 30 days |

A student identifier is a username or an NISN because a Grade X student may hold no personal email
address; the short numeric secret is acceptable only because every failure is throttled (§7).
`API-SPEC.md` accepts a secret of 8–128 characters at the transport boundary for staff, so the
administrative minimum of 12 characters is a creation-time policy enforced by `action:admin.createStaff`
and not by the transport schema. Session lifetimes are configuration values (`TECH-STACK.md` §5),
not constants in code.

Five rules hold for every role:

1. Only the Argon2id hash is stored; the plaintext secret exists in the request and in the hash
   function and nowhere else. No column, log line, cache entry or export holds a secret.
2. Secrets never appear in logs, error bodies, audit `metadata`, telemetry or AI prompts. A secret
   echoed by a client is discarded before any log call.
3. A credential change or an administrative reset revokes every other session of the account
   (`action:auth.changeCredential`, `action:auth.confirmReset`, `action:admin.resetCredential`).
4. `users.must_change_credential = true` blocks every operation except `OP-AUTH-03` (sign out),
   `OP-AUTH-06` (change credential) and the change-credential page itself. The flag is cleared only
   by a successful credential change.
5. `users.role` is immutable after creation. A conversion from student to teacher, or between any
   other pair, is a new account, so no historical row changes the role it was written under.

## 2. Session Transport

| Property | Rule |
| :--- | :--- |
| Cookie name | `__Host-sid` |
| Attributes | `HttpOnly; Secure; SameSite=Lax; Path=/`, no `Domain` attribute, which is what the `__Host-` prefix requires |
| Token | Opaque 256-bit random value; only its SHA-256 digest is stored in `sessions.token_hash` |
| Validation | `sessions.expires_at > now() AND sessions.revoked_at IS NULL` and the owning `users.status = 'active'` |
| Lifetime | 30 days student, 7 days teacher, 8 hours admin (`SDD.md` §10) |
| Revocation | Sign out, credential change, reset confirmation, administrative reset and account deactivation set `sessions.revoked_at`; the cookie becomes inert on the next request |
| Middleware | Checks cookie presence only, to route a signed-out visitor to the sign-in page; it never authorizes (§3) |
| Rotation | None per request; the token is stable until it expires or is revoked, and the digest is compared in constant time |
| Reset token | `verifications`: opaque, SHA-256 digested, 15-minute expiry, single use, consumed by `used_at` |

## 3. Guard Placement

```text
request -> requireRole -> Zod parse -> module function(actor) -> database
```

A server action, a route handler and a page loader run the same pipeline. `requireRole` reads the
session once, resolves `{ userId, role, status }` and refuses an inactive account; the module
function receives that actor as its first argument and applies the ownership predicate of §5
inside its own query, so no layer downstream can widen the scope.

| Layer | Question it answers | Must never do |
| :--- | :--- | :--- |
| Middleware | Is a session cookie present? | Authorize an operation, read ownership, or be the only check on a route |
| `requireRole` guard | Is the session valid, and does the actor hold a role this entry point serves? | Trust a role sent by the client, or return data |
| Module function | May this actor act on this row? | Read the session, or reach a row through a query that omits the predicate |

## 4. Role Matrix

Legend: `yes` — the role may call the operation; `own` — the role may call it only inside the
ownership predicate named in `Condition`; `no` — the guard refuses the role; `anon` — reachable
without a session, and the operation authenticates the caller itself.

Every operation of `API-SPEC.md` §3–§11 appears once. Read surfaces carry their page guard in this
table, which is why they are listed beside the operations they serve.

| Operation | Admin | Teacher | Student | Condition |
| :--- | :--- | :--- | :--- | :--- |
| OP-AUTH-01 | no | no | anon | Serves the student identifier; wrong secret and unknown identifier return one generic failure |
| OP-AUTH-02 | anon | anon | no | Serves staff email sign-in; same throttle keyed by email |
| OP-AUTH-03 | yes | yes | yes | The caller's own session; never fails on an already-revoked session |
| OP-AUTH-04 | anon | anon | anon | Always answers `accepted: true` to avoid enumeration; 3 per hour per identifier |
| OP-AUTH-05 | anon | anon | anon | Single-use token; success revokes every session of the account |
| OP-AUTH-06 | yes | yes | yes | Own account only; the one write allowed while `must_change_credential` is set |
| OP-CLASS-01 | yes | yes | no | Teacher creates for the signed-in teacher; the admin path names the owning teacher |
| OP-CLASS-02 | no | own | no | Owner teacher; an archived or foreign class returns `NOT_FOUND` |
| OP-CLASS-03 | yes | own | no | Refused with `CONFLICT` while an assessment of that class is still open |
| OP-CLASS-04 | no | own | no | Owner teacher; a live code returns `CONFLICT` unless `rotate` is set |
| OP-CLASS-05 | no | own | no | Owner teacher; an already-revoked code returns `NOT_FOUND` |
| OP-CLASS-06 | no | no | yes | Student presenting a live code; duplicate or expired code returns `CONFLICT` |
| OP-CLASS-07 | no | own | no | Owner teacher adds to the caller's own class |
| OP-CLASS-08 | no | own | no | Owner teacher; sets `removed_at` and keeps attempts and results |
| OP-LEARN-01 | no | yes | no | Teacher author; the class context must belong to the caller |
| OP-LEARN-02 | no | yes | no | Teacher author of the target module |
| OP-LEARN-03 | no | yes | no | Teacher author; the identifier list must equal the module's section set |
| OP-LEARN-04 | no | yes | no | Teacher author of the target module |
| OP-LEARN-05 | no | yes | no | Teacher author; draft modules only |
| OP-LEARN-06 | no | yes | no | Teacher author; refuses an incomplete module with `VALIDATION_FAILED` |
| OP-LEARN-07 | yes | yes | no | Teacher author of the module, or an administrator |
| OP-SIM-01 | no | no | yes | Student; the catalog key and engine version must match the seeded catalog |
| RD-SIM-01 | no | no | yes | Student; simulation enabled and linked to an enrolled module |
| OP-ASSESS-01 | no | own | no | Owner of the target class |
| OP-ASSESS-02 | no | own | no | Owner of the class of the assessment; draft assessments only |
| OP-ASSESS-03 | no | own | no | Owner; exactly one correct option and a diagnosis on every wrong option |
| OP-ASSESS-04 | no | own | no | Owner; draft assessments only |
| OP-ASSESS-05 | no | own | no | Owner; idempotent, and every question must be complete |
| OP-ASSESS-06 | no | own | no | Owner; attempts already started keep their own expiry |
| OP-ASSESS-07 | no | own | no | Owner; the student must be enrolled in that class |
| OP-ASSESS-08 | no | no | yes | Enrolled student, inside the window, without an open attempt |
| OP-ASSESS-09 | no | no | own | The student's own attempt only; idempotency key 16–64 characters |
| OP-ASSESS-10 | no | own | no | Owner teacher; a reason of 10–300 characters is required and audited |
| OP-AI-01 | no | own | own | Teacher of the attempt's class, or the student holding the attempt |
| OP-AI-02 | no | own | no | Owner teacher of a student in the caller's class |
| OP-AI-03 | no | own | no | Owner teacher; the set must still be `proposed` |
| OP-AI-04 | no | no | yes | Enrolled student; context limited to the caller's modules (§9) |
| OP-ANALYTICS-01 | no | no | yes | Student records the caller's own events |
| OP-ANALYTICS-02 | no | own | no | Owner of the class named in the query string |
| OP-NOTIF-01 | yes | yes | yes | The caller's own notification row |
| OP-NOTIF-02 | yes | yes | yes | The caller's own notifications |
| OP-EXTRA-01 | no | no | yes | Student's own note; a module outside the enrollment returns `FORBIDDEN` |
| OP-EXTRA-02 | no | no | yes | Student's own flashcard |
| OP-EXTRA-03 | no | no | yes | Student's own flashcard |
| OP-ADMIN-01 | yes | no | no | Creates teacher and admin accounts only |
| OP-ADMIN-02 | yes | no | no | Cannot deactivate the last active administrator |
| OP-ADMIN-03 | yes | own | no | A teacher resets only a student of the caller's class; other roles are refused |
| OP-ADMIN-04 | yes | no | no | Activating one year deactivates the previous one |
| OP-ADMIN-05 | yes | no | no | Duplicate code returns `CONFLICT` |
| OP-ADMIN-06 | yes | no | no | A transition to `validated` requires the official reference |
| OP-ADMIN-07 | yes | no | no | Tokens limit must be at least requests limit times 200 |
| RD-AUTH-01 | anon | anon | anon | Redirects an authenticated session to its own home |
| RD-CLASS-01 | no | own | no | Owner of the class |
| RD-CLASS-02 | no | no | yes | The caller's own enrollment list |
| RD-LEARN-01 | no | no | yes | Enrolled class of the module, published status |
| RD-LEARN-02 | no | yes | no | Author or subject teacher; drafts visible only to authors |
| RD-ASSESS-01 | no | no | yes | Enrollment and assessment window |
| RD-ASSESS-02 | no | no | own | The student's own attempt only |
| RD-ASSESS-03 | no | own | no | Owner teacher; keys only after the assessment closes |
| RD-ASSESS-04 | no | no | own | The student's own attempt only |
| RD-AI-01 | no | own | no | Owner of the class |
| RD-AI-03 | no | no | own | The student's own conversation only (tutor panel) |
| RD-ADMIN-01 | yes | no | no | Role |
| RD-NOTIF-01 | yes | yes | yes | The caller's own notifications only |

## 5. Ownership Predicates

These are the predicates of `DATABASE-CONSTRAINTS.md` §7, unchanged. Each is implemented as a
named function in the owning module and applied inside the query it guards.

| Operation | Predicate |
| :--- | :--- |
| Teacher lists classes | `classes.teacher_id = $actor` and `archived_at IS NULL` |
| Teacher opens an assessment | `assessments.class_id = classes.id AND classes.teacher_id = $actor` |
| Teacher reviews an attempt | `assessment_attempts.class_id = classes.id AND classes.teacher_id = $actor` |
| Teacher exports | Same predicate as review plus the requested window |
| Student reads a module | `EXISTS (SELECT 1 FROM class_enrollments e WHERE e.student_id = $actor AND e.removed_at IS NULL AND e.class_id = $class)` |
| Student starts an attempt | Class of the assessment is enrolled for the student and the assessment is `published` inside its window |
| Student reads an evaluation | `ai_evaluations.student_id = $actor` |
| Admin reads usage | Role predicate only; no ownership, because the data is aggregated |
| Student reads the tutor panel | `chat_sessions.student_id = $actor` |
| Student or owning teacher reads weak topics | Student: `assessment_attempts.student_id = $actor`; teacher: owner of the class through `classes.getClassScope()` (foreign and unknown class both `FORBIDDEN`); admin refused |
| Any module function | Ownership is checked inside the function, never in the component (ADR-0008) |

Analytics reads the caller's live enrollments through `RD-CLASS-02` (`removed_at IS NULL`), so a removed enrollment counts as zero in class resolution. `getWeakTopics()` accepts a student only for their own `studentId`; a teacher must own `classId` via `classes.getClassScope()`; an admin is refused before validation.

Answer-key projection rule: the student query for options selects `id, label, text_markdown`;
`is_correct` and `distractor_diagnosis` are selected only by the scoring function and by the teacher
review path after its ownership and state checks.

Two failure answers, and the rule that separates them:

- `FORBIDDEN` answers the question "may this role use this entry point at all". A student calling a
  teacher action, a teacher exporting a foreign class, or an unauthenticated caller reaching a
  guarded page all receive it.
- `NOT_FOUND` answers a request for a row the caller's predicate did not match. It is used where the
  existence of the row is itself confidential (`OP-CLASS-02`, `OP-CLASS-05`, `OP-CLASS-07`,
  `OP-AI-01`, `OP-ASSESS-08`, `OP-NOTIF-01`, `OP-EXTRA-03`): the body is byte-identical to the body
  for an identifier that never existed, so a foreign attempt identifier cannot be probed.
- Both answers are uniform for a given entry point. ADR-0008 asks for one answer per question, and
  the difference above is a difference of question, not of actor: the same predicate miss on the
  same entry point always produces the same code.

## 6. Cross-Class Isolation

| Surface | Rule | Enforced by |
| :--- | :--- | :--- |
| Teacher roster, results and heatmap | Every query joins `classes` and requires `classes.teacher_id = $actor`; a foreign class identifier is refused before any row is read | Predicate of §5 inside the module function |
| Student module and assessment access | Access requires a live enrollment (`removed_at IS NULL`) in the class that owns the module or the assessment, evaluated on every request rather than at sign-in | Enrollment predicate plus the class of the row |
| Attempt history | `assessment_attempts.class_id` is written once at start and never updated, so a later enrollment change cannot move an attempt to another class | Column is immutable after insert |
| Class-scoped export | The export query is bounded by the class predicate of §5 and by the requested date window; the CSV contains rows of one class only | `exportAttemptsCsv` with the actor context |
| Administrative views | The administrator sees counts, quotas and system state, never student answer rows or chat text | Aggregating queries; no answer-column projection in the admin module |

## 7. Throttling and Lockout

1. Five failures for one identifier inside ten minutes lock that identifier for ten minutes. The
   count comes from persisted `login_attempts` rows (`attempted_at`, `succeeded`), not from an
   in-process counter, so a restart or a second instance cannot clear the lock.
2. A successful sign-in inside the window resets the counter for that identifier.
3. The identifier is case-folded and hashed with SHA-256 before it is stored, so the throttle table
   holds no plaintext identifier.
4. An unknown identifier and a wrong secret return the same code, the same Indonesian message and
   the same latency class; the response never reveals whether an account exists.
5. `RATE_LIMITED` carries `retry_after_seconds`. Password-reset requests are throttled separately
   at 3 per hour per identifier and always answer `accepted: true`.

## 8. CSRF and Origin

| Surface | Mechanism | Behaviour on failure |
| :--- | :--- | :--- |
| Server actions (all `action:` operations) | The action identifier plus an `Origin`/`Host` comparison and the `SameSite=Lax` cookie; a cross-site `POST` cannot carry the cookie and cannot replay an action id | `FORBIDDEN`; no write, no audit row |
| `POST /api/v1/tutor/stream` | `application/json` content type required, `Origin` must equal the deployment origin, session required; all three checked before the provider call | `BAD_REQUEST` for the content type, `FORBIDDEN` for the origin, `AUTH_REQUIRED` without a session |
| `GET /api/v1/exports/attempts` | Read-only: session plus class ownership; the response is a file and changes no state | `AUTH_REQUIRED` or `FORBIDDEN`; no audit row |
| Any future state-changing route handler | Must state its CSRF mechanism in this table before it is added; a handler that only reads may state "read-only" | Review of this table at gate G4 and at each milestone plan |

No operation accepts a state change over `GET`. The export handler is the only `GET` that reaches
the database, and it writes an audit row for the export itself, which is the record of the read, not
a change to assessment data.

## 9. AI-Specific Authorization

| Control | Rule | Enforced at |
| :--- | :--- | :--- |
| Tutor audience | `OP-AI-04` serves students only; a teacher or administrator session is refused before the stream opens | Route handler guard |
| Context scope | Assembly reads only modules the caller is enrolled in and only published, platform-authored content; a foreign `module_id` is refused and never reaches retrieval | Module function and the retrieval filter |
| Assessment guardrail | The guardrail query runs before prompt assembly: with an open attempt the template `tutor-guarded@1` is selected, otherwise `tutor-socratic@1`; the item text of an open assessment never enters the standard prompt | `askTutor` before the provider call |
| Evaluation visibility | An evaluation is readable by the student who owns the attempt and by the teacher who owns the attempt's class; anyone else receives `NOT_FOUND` | Evaluation predicate of §5 |
| Regeneration | `regenerate: true` is accepted from the owning teacher only, at most 3 times per attempt; a student request without that flag reads the stored revision | `requestEvaluation` |
| Quota before the call | `checkQuota` runs before the provider is contacted; a refusal returns `RATE_LIMITED` with `retry_after_seconds` and writes no provider call | `ai-core` quota check |
| Provider credentials | Read only in `platform/config` behind the `server-only` marker; no provider variable exists with a public prefix, and no key, model identifier or token count reaches a response body | Configuration layer |

## 10. Test Obligations

Each row is an integration or end-to-end test that a milestone must execute before closure. The
asserted code and the asserted absence are both part of the test.

| ID | Scenario | Expected outcome |
| :--- | :--- | :--- |
| A-01 | A student session calls a teacher-only action, for example `action:classes.archiveClass` | `FORBIDDEN`; the class row is unchanged and no audit row is written |
| A-02 | Teacher A calls `action:assessment.saveMeta` with the `class_id` of teacher B | `FORBIDDEN`; no assessment row exists afterwards |
| A-03 | Student B calls `action:ai.requestEvaluation` with an attempt of student C, and a teacher calls it with an attempt of another teacher's class | `NOT_FOUND`, byte-identical to the response for an identifier that never existed |
| A-04 | `GET /api/v1/exports/attempts` without a cookie, and a guarded page without a cookie | `AUTH_REQUIRED` for the handler; redirect to sign-in for the page |
| A-05 | Five failed sign-ins for one identifier inside ten minutes, then a sixth with the correct secret, then a success after the lock expires | Sixth attempt `RATE_LIMITED` with `retry_after_seconds`; success after the window; the `login_attempts` rows are retained and hold no plaintext identifier |
| A-06 | `action:auth.confirmReset` is submitted twice with the same token | First call succeeds and revokes every session of the account; second returns `VALIDATION_FAILED` |
| A-07 | Sign in on two devices, then call `action:auth.changeCredential` on one | The next request from the other device returns `AUTH_REQUIRED`; `sessions.revoked_at` is set on that row |
| A-08 | Reset a student credential, then call `action:assessment.startAttempt` with the temporary secret | `FORBIDDEN` until `action:auth.changeCredential` succeeds; the flag `must_change_credential` is false afterwards |
| A-09 | `POST /api/v1/tutor/stream` with a foreign `Origin`, and once with a `text/plain` body | Both refused before the provider call: `FORBIDDEN` and `BAD_REQUEST`; `ai_calls` gains no row |
| A-10 | Start an attempt and inspect the item payload and its serialized form | Neither `is_correct` nor `distractor_diagnosis` appears as a key or a value anywhere in the response |
| A-11 | Teacher A requests `GET /api/v1/exports/attempts` for teacher B's class | `FORBIDDEN`; no CSV body, no audit row, and the response does not confirm the class exists |
| A-12 | Deactivate the only active administrator | `CONFLICT`; the account remains `active` and its sessions remain valid |

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-05
