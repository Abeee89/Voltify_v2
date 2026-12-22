# API Specification

Stage: 4 — API and Security
Transport: server actions for UI commands, route handlers for streaming and file responses
(ADR-0003). This document is the contract: identifiers, paths, roles, schemas, validation,
errors and limits. Implementation belongs to the milestone that owns each surface.
Related: `AUTH-RBAC.md` (who may call what), `API-ERROR-HANDLING.md` (error catalogue),
`API-VERSIONING.md` (change policy), `API-ENDPOINT-MAP.md` (index and request lifecycle).

## 1. Transport Model

| Kind | Identifier | Wire form | Documented as |
| :--- | :--- | :--- | :--- |
| Server action | `OP-<GROUP>-NN` | POST to the Next.js action endpoint, invoked by a form or an island | `action:<group>.<name>` |
| Route handler | `OP-<GROUP>-NN` | `POST` or `GET` on `/api/v1/...` | `/api/v1/...` |
| Server-rendered read | `RD-<GROUP>-NN` | `GET` on a page path | page path |

A server action is not a public API. It carries the same guarantees as one: schema-validated
input, a server-side role guard, an ownership predicate, a typed result and a rate limit. The
logical name is stable; the internal action URL is not part of the contract.

## 2. Conventions

| Convention | Rule |
| :--- | :--- |
| Content type | `application/json` for handlers; `multipart/form-data` or the action serialisation for actions |
| Success envelope | `{ "ok": true, "data": <payload>, "request_id": "<uuid>" }` |
| Error envelope | `{ "ok": false, "error": { "code": "<CODE>", "message": "<Indonesian>", "fields": { "<field>": "<Indonesian>" } }, "request_id": "<uuid>" }` |
| Identifiers | UUID strings; a client never supplies a new identifier |
| Timestamps | ISO 8601 with offset; server clock is authoritative |
| Collections | `{ "items": [...], "next_cursor": "<opaque>" }` with a page size of 20 unless stated |
| Partial success | Not allowed: an operation either commits or changes nothing |
| Idempotency | Submission, evaluation and publication operations are idempotent by natural key; repeats return the stored result |
| Language | `message` and `fields` are Indonesian; `code` is a stable English token |
| Logging | Every request carries `request_id`, echoed in the response and in the log line |

Field types in the tables below: `uuid`, `str`, `int`, `num`, `bool`, `ts`, `date`, `enum{...}`,
`str[]`, `obj`. A `str` carries a server-side maximum length stated in the validation column.

## 3. Authentication Operations

| ID | Method | Path | Roles | Request | Response | Validation | Errors / rate limit |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| OP-AUTH-01 | POST | `action:auth.signInStudent` | anonymous | `identifier: str`, `secret: str` | `redirect: str` | identifier 6–20 alphanumeric, secret 6–32 digits | `AUTH_REQUIRED` on wrong secret; `FORBIDDEN` when inactive; `RATE_LIMITED` after 5 failures per identifier in 10 min |
| OP-AUTH-02 | POST | `action:auth.signInStaff` | anonymous | `email: str`, `secret: str` | `redirect: str` | email ≤ 254, secret 8–128 | Same throttle, keyed by email |
| OP-AUTH-03 | POST | `action:auth.signOut` | any authenticated | — | `redirect: str` | none | Deletes the session row; never fails on an already-revoked session |
| OP-AUTH-04 | POST | `action:auth.requestReset` | anonymous | `identifier: str` | `accepted: bool` | identifier 6–254 | Always returns `accepted: true` to avoid enumeration; `RATE_LIMITED` after 3 per hour |
| OP-AUTH-05 | POST | `action:auth.confirmReset` | anonymous | `token: str`, `secret: str` | `redirect: str` | token opaque ≤ 128, secret 6–128 | `VALIDATION_FAILED` on expired or used token; revokes all sessions of the account |
| OP-AUTH-06 | POST | `action:auth.changeCredential` | student, teacher, admin | `current: str`, `next: str` | `ok: bool` | next ≥ 6 digits for students, ≥ 8 chars for staff | `VALIDATION_FAILED` when `next` equals `current`; clears `must_change_credential` |

## 4. Class Management Operations

| ID | Method | Path | Roles | Request | Response | Validation | Errors / rate limit |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| OP-CLASS-01 | POST | `action:classes.createClass` | teacher | `name: str`, `subject_id: uuid`, `academic_year_id: uuid` | `class_id: uuid` | name 1–40; both ids must exist and the year must be active | `CONFLICT` on duplicate name in the year for the teacher; 20 per hour |
| OP-CLASS-02 | POST | `action:classes.updateClass` | teacher (owner) | `class_id: uuid`, `name: str` | `ok: bool` | name 1–40 | `NOT_FOUND` when archived or foreign; 60 per hour |
| OP-CLASS-03 | POST | `action:classes.archiveClass` | teacher (owner), admin | `class_id: uuid` | `ok: bool` | none | `CONFLICT` when an assessment is still open; audited |
| OP-CLASS-04 | POST | `action:classes.issueCode` | teacher (owner) | `class_id: uuid`, `ttl_days: int` | `code: str`, `expires_at: ts` | ttl 1–30, default 14 | `CONFLICT` when a live code exists, unless `rotate: bool` is set; 10 per hour |
| OP-CLASS-05 | POST | `action:classes.revokeCode` | teacher (owner) | `code_id: uuid` | `ok: bool` | none | `NOT_FOUND` when already revoked |
| OP-CLASS-06 | POST | `action:classes.joinClass` | student | `code: str` | `class_id: uuid`, `class_name: str` | code 6 uppercase alphanumeric, normalised to upper case | `CONFLICT` for expired, revoked or duplicate enrollment; 10 per hour per student |
| OP-CLASS-07 | POST | `action:classes.addStudent` | teacher (owner) | `class_id: uuid`, `username_nisn: str` | `enrollment_id: uuid` | identifier 6–20 | `NOT_FOUND` when the student does not exist; `CONFLICT` when already enrolled |
| OP-CLASS-08 | POST | `action:classes.removeStudent` | teacher (owner) | `enrollment_id: uuid` | `ok: bool` | none | Sets `removed_at`; attempts and results are retained |

## 5. Learning Operations

| ID | Method | Path | Roles | Request | Response | Validation | Errors / rate limit |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| OP-LEARN-01 | POST | `action:learning.saveModuleMeta` | teacher | `module_id: uuid?`, `subject_id: uuid`, `title: str`, `summary: str?`, `cp_mapping_id: uuid?`, `order_index: int` | `module_id: uuid` | title 1–120, summary ≤ 500, order 1–99 | `CONFLICT` on duplicate order; `FORBIDDEN` if the teacher does not own the class context; 60 per hour |
| OP-LEARN-02 | POST | `action:learning.saveSection` | teacher | `section_id: uuid?`, `module_id: uuid`, `order_index: int`, `heading: str`, `content_markdown: str`, `content_type: enum{text,formula,example,procedure,diagram}` | `section_id: uuid` | heading 1–120, body ≤ 20000, Markdown sanitised server-side | `CONFLICT` on duplicate order; 120 per hour |
| OP-LEARN-03 | POST | `action:learning.reorderSections` | teacher | `module_id: uuid`, `order: uuid[]` | `ok: bool` | order contains exactly the module's section ids | `VALIDATION_FAILED` when the set differs; applied in one transaction |
| OP-LEARN-04 | POST | `action:learning.saveObjective` | teacher | `objective_id: uuid?`, `module_id: uuid`, `code: str`, `statement: str`, `cognitive_level: enum{c1,c2,c3,c4}`, `order_index: int` | `objective_id: uuid` | code 1–12 matching `TP-\d{2}`, statement 1–300 | `CONFLICT` on duplicate code |
| OP-LEARN-05 | POST | `action:learning.deleteSection` | teacher | `section_id: uuid` | `ok: bool` | section belongs to a draft module | `CONFLICT` when the module is published; audited |
| OP-LEARN-06 | POST | `action:learning.publishModule` | teacher | `module_id: uuid` | `published_at: ts`, `chunk_count: int` | at least one objective and one section; all sections have content | `VALIDATION_FAILED` when incomplete; `AI_UNAVAILABLE` with `status: published_without_chunks` when embedding fails; 5 per hour |
| OP-LEARN-07 | POST | `action:learning.archiveModule` | teacher, admin | `module_id: uuid` | `ok: bool` | none | Deletes chunks in the same transaction; audited |

## 6. Simulation Operations

The engine is client-side and stateless (ADR-0007); the server stores interaction snapshots only
when they are needed for analytics or for a tutor question.

| ID | Method | Path | Roles | Request | Response | Validation | Errors / rate limit |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| OP-SIM-01 | POST | `action:simulation.recordAttempt` | student | `simulation_key: str`, `module_id: uuid?`, `params: obj`, `result: obj`, `engine_version: str` | `attempt_id: uuid` | key must exist in the catalog; `params` and `result` ≤ 8 KB each; version must match the catalog | `VALIDATION_FAILED` for an unknown key; 60 per minute per student, client-side debounced |
| RD-SIM-01 | GET | `/siswa/simulasi/<simId>` | student | — | page view model with engine version and clamped defaults | simulation enabled and linked to an enrolled module | 404 when disabled or not enrolled |

## 7. Assessment and Question Bank Operations

| ID | Method | Path | Roles | Request | Response | Validation | Errors / rate limit |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| OP-ASSESS-01 | POST | `action:assessment.saveMeta` | teacher (owner of class) | `assessment_id: uuid?`, `class_id: uuid`, `module_id: uuid?`, `type: enum{pretest,quiz,posttest}`, `title: str`, `instructions: str?`, `opens_at: ts`, `closes_at: ts`, `time_limit_seconds: int?` | `assessment_id: uuid` | title 1–120, `closes_at` after `opens_at`, limit 60–14400 | `VALIDATION_FAILED` for an inverted window; `FORBIDDEN` for a foreign class; 60 per hour |
| OP-ASSESS-02 | POST | `action:assessment.saveQuestion` | teacher (owner) | `question_id: uuid?`, `assessment_id: uuid`, `topic_tag: str`, `cognitive_level: enum{c1,c2,c3,c4}`, `stem_markdown: str`, `points: num`, `order_index: int`, `indicators: obj[]` | `question_id: uuid` | stem 1–2000, points 0.5–10, topic in the six approved topics, indicators 1–3 | `CONFLICT` when the assessment is not a draft; `VALIDATION_FAILED` for an unknown topic; 120 per hour |
| OP-ASSESS-03 | POST | `action:assessment.saveOptions` | teacher (owner) | `question_id: uuid`, `options: obj[]` of `{ label: enum{A,B,C,D}, text_markdown: str, is_correct: bool, distractor_diagnosis: str? }` | `ok: bool` | exactly four labels once each, exactly one correct, diagnosis required and 10–200 chars for every incorrect option | `VALIDATION_FAILED` with per-field messages; replaces all four options atomically |
| OP-ASSESS-04 | POST | `action:assessment.deleteQuestion` | teacher (owner) | `question_id: uuid` | `ok: bool` | assessment still a draft | `CONFLICT` once published; audited |
| OP-ASSESS-05 | POST | `action:assessment.publishAssessment` | teacher (owner) | `assessment_id: uuid` | `published_at: ts`, `notified: int` | at least one question, four options per question, one correct per question, close time in the future | `VALIDATION_FAILED` listing each failing question; idempotent; 5 per hour |
| OP-ASSESS-06 | POST | `action:assessment.closeAssessment` | teacher (owner) | `assessment_id: uuid` | `ok: bool` | none | In-progress attempts keep their own expiry; audited |
| OP-ASSESS-07 | POST | `action:assessment.grantRetake` | teacher (owner) | `assessment_id: uuid`, `student_id: uuid` | `approval_id: uuid` | student enrolled, attempt exists, no pending approval | `CONFLICT` when an approval is pending; audited |
| OP-ASSESS-08 | POST | `action:assessment.startAttempt` | student | `assessment_id: uuid` | `attempt_id: uuid`, `expires_at: ts`, `items: obj[]`, `saved_answers: obj[]` | assessment published, inside its window, student enrolled, no open attempt | `ASSESSMENT_CLOSED` outside the window; `CONFLICT` when one is open (returns the open attempt); `NOT_FOUND` when not enrolled |
| OP-ASSESS-09 | POST | `action:assessment.submitAttempt` | student (owner) | `attempt_id: uuid`, `answers: obj[]` of `{ question_id: uuid, selected_option_id: uuid? }`, `idempotency_key: str` | `result: obj` | answers reference items of this attempt's assessment; key 16–64 chars | `CONFLICT` on a second submission with a different key (returns the stored result); `ASSESSMENT_CLOSED` when the attempt expired before any answer was saved; 5 per minute |
| OP-ASSESS-10 | POST | `action:assessment.voidAttempt` | teacher (owner) | `attempt_id: uuid`, `reason: str` | `ok: bool` | reason 10–300 | Requires an audit entry; result retained with `status: voided` |

Open-attempt projections never include `is_correct` or `distractor_diagnosis`; the item payload is
`{ id, label, text_markdown }` only (`DATABASE-DESIGN.md` §5).

## 8. AI Operations

| ID | Method | Path | Roles | Request | Response | Validation | Errors / rate limit |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| OP-AI-01 | POST | `action:ai.requestEvaluation` | teacher (owner), student (own attempt) | `attempt_id: uuid`, `regenerate: bool` | `evaluation: obj`, `generated_without_ai: bool` | attempt submitted or expired; regeneration allowed only to the owning teacher | `NOT_FOUND` for a foreign attempt; `RATE_LIMITED` at the AI quota; 3 regenerations per attempt |
| OP-AI-02 | POST | `action:ai.approveRemedialSet` | teacher (owner) | `set_id: uuid` | `ok: bool` | set is `proposed` and belongs to a student of the teacher's class | `CONFLICT` when already decided; notifies the student |
| OP-AI-03 | POST | `action:ai.rejectRemedialSet` | teacher (owner) | `set_id: uuid`, `reason: str?` | `ok: bool` | set is `proposed` | `CONFLICT` when already decided; audited |
| OP-AI-04 | POST | `/api/v1/tutor/stream` | student | `{ question: str, module_id?: uuid, simulation?: { key: str, params: obj, result: obj }, client_message_id: str }` | `text/event-stream` of `{ delta: str }` frames, then `{ done: true, message_id: int, chunk_ids: uuid[] }` | question 1–1000 chars, `client_message_id` 16–64 chars, simulation payload ≤ 8 KB | `FORBIDDEN` outside own enrollment; `RATE_LIMITED` at 20 per hour per student and at the class quota; `AI_UNAVAILABLE` closes the stream with a fallback frame |

`OP-AI-04` is the only streamed endpoint. It rejects a non-JSON content type, a cross-origin
`Origin`, and a missing session before any provider call. The guardrail query runs before prompt
assembly, so an open assessment never enters the standard prompt (`DATA-FLOW.md` §7).
A repeated `client_message_id` on the same session replays the stored assistant turn as the stored
terminal frame with no provider call, so a retried question is idempotent (decision 13).

## 9. Analytics, Engagement and Notification Operations

| ID | Method | Path | Roles | Request | Response | Validation | Errors / rate limit |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| OP-ANALYTICS-01 | POST | `action:analytics.recordEvent` | student | `event_type: enum`, `module_id: uuid?`, `simulation_key: str?`, `duration_seconds: int?`, `payload: obj` | `ok: bool` | event type in the eight approved values; payload ≤ 2 KB; duration 0–86400 | `VALIDATION_FAILED` for an unknown type; 60 per minute, batched client-side |
| OP-ANALYTICS-02 | GET | `/api/v1/exports/attempts?class_id=&from=&to=&format=csv` | teacher (owner) | — | `text/csv` attachment | range ≤ 366 days, `from` before `to`, class owned by the teacher | `FORBIDDEN` for a foreign class; `VALIDATION_FAILED` for an invalid range; 5 per hour; writes an audit entry |
| OP-NOTIF-01 | POST | `action:notifications.markRead` | any authenticated | `notification_id: int` | `ok: bool` | notification belongs to the caller | `NOT_FOUND` otherwise |
| OP-NOTIF-02 | POST | `action:notifications.markAllRead` | any authenticated | — | `marked: int` | none | 10 per hour |
| OP-EXTRA-01 | POST | `action:engagement.saveNote` | student | `note_id: uuid?`, `module_id: uuid?`, `content: str` | `note_id: uuid` | content 1–5000, sanitised | `FORBIDDEN` for a module outside the enrollment |
| OP-EXTRA-02 | POST | `action:engagement.createFlashcard` | student | `flashcard_id: uuid?`, `module_id: uuid?`, `front: str`, `back: str` | `flashcard_id: uuid` | front 1–300, back 1–1000 | 60 per hour |
| OP-EXTRA-03 | POST | `action:engagement.reviewFlashcard` | student | `flashcard_id: uuid`, `result: enum{known,unknown}` | `next_review_at: ts` | card belongs to the caller | `NOT_FOUND` otherwise |

## 10. Administrative Operations

| ID | Method | Path | Roles | Request | Response | Validation | Errors / rate limit |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| OP-ADMIN-01 | POST | `action:admin.createStaff` | admin | `name: str`, `email: str`, `role: enum{teacher,admin}`, `initial_secret: str` | `user_id: uuid` | name 1–80, email valid, secret ≥ 8 | `CONFLICT` on duplicate email; audited |
| OP-ADMIN-02 | POST | `action:admin.setUserStatus` | admin | `user_id: uuid`, `status: enum{active,inactive}` | `ok: bool` | cannot deactivate the last active admin | `CONFLICT` on the last-admin rule; revokes sessions on deactivate; audited |
| OP-ADMIN-03 | POST | `action:admin.resetCredential` | admin, teacher (own class) | `user_id: uuid`, `new_secret: str` | `must_change: bool` | teacher may reset only a student in their class; secret policy per role | `FORBIDDEN` outside scope; sets `must_change_credential`; audited |
| OP-ADMIN-04 | POST | `action:admin.upsertAcademicYear` | admin | `id: uuid?`, `name: str`, `starts_on: date`, `ends_on: date`, `is_active: bool` | `id: uuid`, `previous_active: uuid?` | `ends_on` after `starts_on`; activating one year deactivates the previous | `CONFLICT` on duplicate name; audited |
| OP-ADMIN-05 | POST | `action:admin.upsertSubject` | admin | `id: uuid?`, `code: str`, `name: str`, `phase: str` | `id: uuid` | code 2–10 uppercase | `CONFLICT` on duplicate code |
| OP-ADMIN-06 | POST | `action:admin.upsertCpMapping` | admin | `id: uuid?`, `subject_id: uuid`, `cp_code: str`, `element: str`, `statement: str`, `validation_status: enum{provisional,validated}` | `id: uuid` | statement 1–2000; a transition to `validated` requires a non-empty official reference entered in `element` | `CONFLICT` on duplicate code; audited |
| OP-ADMIN-07 | POST | `action:admin.setQuotaLimits` | admin | `scope: enum{student,class}`, `scope_id: uuid`, `requests_limit: int`, `tokens_limit: int` | `ok: bool` | limits ≥ 0; tokens ≥ requests × 200 | `VALIDATION_FAILED` otherwise; audited |

## 11. Server-Rendered Read Surface

Reads are page loads. They are listed because their guards are part of the security contract, not
because they expose a JSON payload.

| ID | Path | Roles | Guard |
| :--- | :--- | :--- | :--- |
| RD-AUTH-01 | `/masuk`, `/siswa/masuk` | anonymous | Redirects an authenticated session to its home |
| RD-CLASS-01 | `/guru/kelas`, `/guru/kelas/<id>` | teacher | Ownership of the class |
| RD-CLASS-02 | `/siswa` | student | Enrollment list of the caller only |
| RD-LEARN-01 | `/siswa/modul/<id>` | student | Enrolled class of the module, published status |
| RD-LEARN-02 | `/guru/modul`, `/guru/modul/<id>` | teacher | Module author or subject teacher; drafts visible only to authors |
| RD-ASSESS-01 | `/siswa/asesmen/<id>` | student | Enrollment and assessment window |
| RD-ASSESS-02 | `/siswa/asesmen/<id>/hasil` | student | Own attempt only |
| RD-ASSESS-03 | `/guru/asesmen/<id>` | teacher | Class ownership; keys only after the assessment closes |
| RD-ASSESS-04 | `/siswa/umpan-balik/<attemptId>` | student | Own attempt only |
| RD-AI-01 | `/guru/peta` | teacher | Class ownership |
| RD-AI-03 | Student layouts (tutor panel) | student | Own conversation only |
| RD-ADMIN-01 | `/admin/pengguna`, `/admin/data-master`, `/admin/kurikulum`, `/admin/ai` | admin | Role |
| RD-NOTIF-01 | Student and teacher layouts | authenticated | Own notifications only |

## 12. Rate Limit Summary

| Bucket | Window | Limit | Key |
| :--- | :--- | :--- | :--- |
| Sign-in failures | 10 min | 5 | identifier hash, then 20 per IP hash |
| Reset requests | 1 hour | 3 | identifier hash |
| Join attempts | 1 hour | 10 | student id |
| Attempt submissions | 1 min | 5 | student id |
| Tutor requests | 1 hour | 20 and the class quota | student id |
| Evaluation regenerations | per attempt | 3 | attempt id |
| Exports | 1 hour | 5 | teacher id |
| Write actions, default | 1 min | 60 | user id |
| Event ingestion | 1 min | 60 | student id |

Limits are enforced server-side from persisted counters or the quota table, never from a client
claim. A limit response includes `retry_after_seconds`.

## 13. Payload Examples

```json
{
  "ok": true,
  "data": {
    "attempt_id": "4d1c1f7e-6c2a-4b8e-9a51-2f0f5f0a9c11",
    "expires_at": "2026-12-05T09:45:00+07:00",
    "items": [
      { "id": "b1f2c3d4-0000-4000-8000-000000000001", "label": "A", "text_markdown": "12 volt" }
    ],
    "saved_answers": []
  },
  "request_id": "0f6a2b1c-3d4e-4f50-8a9b-0c1d2e3f4a5b"
}
```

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

```json
{
  "ok": false,
  "error": {
    "code": "VALIDATION_FAILED",
    "message": "Periksa kembali jawaban Anda.",
    "fields": {
      "options": "Setiap pilihan salah wajib memiliki diagnosis pengecoh.",
      "is_correct": "Tepat satu pilihan harus benar."
    }
  },
  "request_id": "7c8d9e0f-1a2b-4c3d-9e4f-5a6b7c8d9e0f"
}
```

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-05