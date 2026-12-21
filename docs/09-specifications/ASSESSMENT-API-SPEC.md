# Assessment API Specification

Requirement IDs: FR-ASSESS-001, FR-ASSESS-002, FR-ASSESS-003, FR-ASSESS-004, FR-ASSESS-005, FR-ASSESS-006, FR-ASSESS-007, FR-ASSESS-008, FR-ASSESS-009, FR-ASSESS-010
Milestone: M05
Owner: Research Student

## Authentication and Session Assumptions

The caller is identified by the session cookie (`__Host-sid`, HttpOnly, `AUTH-RBAC.md` §2) and
the session is validated by `requireRole` **before** any module function touches the database
(`AUTH-RBAC.md` §3): `requireRole(headers, 'teacher')` for OP-ASSESS-01..07 and OP-ASSESS-10,
`requireRole(headers, 'student')` for OP-ASSESS-08/09. The read surface `reviewAttempt(actor, {
attemptId })` receives an already-guarded `Actor` and re-checks role and ownership inside the
module function. A missing, expired, revoked or inactive session is `AUTH_REQUIRED`; a wrong role
is `FORBIDDEN`. No role check is performed in the UI: the screens render what the server allowed
(NFR-SEC-002).

This file restates the frozen contracts of `API-SPEC.md` §7 and §11 as implemented in
`modules/assessment/schema.ts`, `modules/assessment/service.ts`, `modules/assessment/policy.ts`,
`modules/assessment/projection.ts`, `modules/assessment/scoring.ts`, `modules/assessment/bank.ts`
and `modules/assessment/distribution.ts`. It creates no new operation id. The module functions
live in `service.ts` (`server-only`), re-exported by `modules/assessment/index.ts`; pure schemas
and limits live in `schema.ts`; pure projections live in `projection.ts`; score arithmetic lives
only in `scoring.ts`; the pure bank filter/clone and distribution aggregator live in `bank.ts` and
`distribution.ts`.

Question-bank filters, reuse and per-item distribution (`FR-ASSESS-008`, `FR-ASSESS-010`) are
chapter C05-06. They add no frozen operation id and are implemented as actor-based module
operations documented below; their pages remain DEFERRED with the M00 scaffold.

`audit_logs` does not exist in this repository (F-126), so the audit clauses of OP-ASSESS-04/05/06/07/10
remain PARTIAL. The M10 `notifications` table does not exist; `publishAssessment` takes the
injected `notifyAssessmentPublished(tx, { assessmentId, classId })` contract and returns the
`notified` count it supplies. Rate limits below are the frozen contract of `API-SPEC.md` §12;
the assessment module does not itself enforce counters.

## Endpoint: save assessment metadata

| Field | Value |
| :--- | :--- |
| **Method** | POST (server action) |
| **Path** | `action:assessment.saveMeta` — from `API-SPEC.md` §7, frozen |
| **Role Permissions** | `teacher` **and** class ownership (`classes.teacher_id = $actor AND classes.archived_at IS NULL`); a foreign class is `FORBIDDEN` on create and `NOT_FOUND` on update |
| **Operation ID** | OP-ASSESS-01 |

### Request Schema

```ts
// modules/assessment/schema.ts — saveMetaSchema
interface SaveMeta {
  assessment_id?: string;              // uuid; omitted when creating
  class_id: string;                    // uuid of the owned class
  module_id?: string | null;           // optional learning module reference
  type: 'pretest' | 'quiz' | 'posttest';
  title: string;                       // trimmed, 1–120 characters
  instructions?: string | null;
  opens_at: Date | string;             // parsed to Date
  closes_at: Date | string;            // must be after opens_at
  time_limit_seconds?: number | null;  // 60–14400, or null for no limit
}
```

### Response Schema

```ts
interface SaveMetaResult {
  assessment_id: string;
}
```

### Validation Rules

| Field | Rule | Failure behaviour |
| :--- | :--- | :--- |
| `class_id` | uuid of an existing class | 422 `VALIDATION_FAILED` or 403 `FORBIDDEN` for a foreign class |
| `type` | one of `pretest`, `quiz`, `posttest` | 422 `VALIDATION_FAILED`, `fields.type` |
| `title` | trimmed 1–120 characters | 422 `VALIDATION_FAILED`, `fields.title` |
| `opens_at` / `closes_at` | valid timestamps, `closes_at > opens_at` | 422 `VALIDATION_FAILED`, `fields.closes_at` = "Waktu tutup harus setelah waktu buka." |
| `time_limit_seconds` | integer 60–14400 or null | 422 `VALIDATION_FAILED`, `fields.time_limit_seconds` |
| `type` on update | immutable once any attempt exists | 409 `CONFLICT`, `fields.type` = "Jenis asesmen tidak dapat diubah setelah ada peserta yang mencoba." |

### Error Cases

| Condition | Status | Body code | Logged |
| :--- | :--- | :--- | :--- |
| No usable session | 401 | `AUTH_REQUIRED` | yes |
| Caller is not a teacher | 403 | `FORBIDDEN` | yes |
| Foreign class on create | 403 | `FORBIDDEN` | yes |
| Foreign or missing assessment on update | 404 | `NOT_FOUND` | yes |
| Invalid field or inverted window | 422 | `VALIDATION_FAILED` | yes |
| Immutable type change | 409 | `CONFLICT` | yes |

### Rate Limits

| Scope | Limit | Window | Response on breach |
| :--- | :--- | :--- | :--- |
| per user (`API-SPEC.md` §7) | 60 | 1 hour | 429 `RATE_LIMITED` with `retry_after_seconds` |

## Endpoint: save one question with indicators

| Field | Value |
| :--- | :--- |
| **Method** | POST (server action) |
| **Path** | `action:assessment.saveQuestion` — frozen |
| **Role Permissions** | `teacher` and owning class of the assessment; assessment must be draft |
| **Operation ID** | OP-ASSESS-02 |

### Request Schema

```ts
// modules/assessment/schema.ts — saveQuestionSchema
interface SaveQuestion {
  question_id?: string;
  assessment_id: string;
  topic_tag: string;                   // one of APPROVED_TOPIC_TAGS
  cognitive_level: 'c1' | 'c2' | 'c3' | 'c4';
  stem_markdown: string;               // sanitized, trimmed, 1–2000 characters
  points: number;                      // 0.5–10, at most two decimals
  order_index: number;                 // integer >= 1, unique per assessment
  indicators: Array<{ indicator_code: string; indicator_text: string }>; // 1–3 unique codes
}
```

### Response Schema

```ts
interface SaveQuestionResult {
  question_id: string;
}
```

### Validation Rules

| Field | Rule | Failure behaviour |
| :--- | :--- | :--- |
| `topic_tag` | one of `APPROVED_TOPIC_TAGS` | 422 `VALIDATION_FAILED`, `fields.topic_tag` |
| `cognitive_level` | `c1`..`c4` | 422 `VALIDATION_FAILED`, `fields.cognitive_level` |
| `stem_markdown` | non-empty after sanitization, <= 2000 characters | 422 `VALIDATION_FAILED`, `fields.stem_markdown` |
| `points` | 0.5–10, at most two decimals | 422 `VALIDATION_FAILED`, `fields.points` |
| `order_index` | integer >= 1, unique in assessment | 422 `VALIDATION_FAILED` / 409 `CONFLICT`, `fields.order_index` |
| `indicators` | 1–3 entries, unique codes, bounded text | 422 `VALIDATION_FAILED`, `fields.indicators.*` |
| assessment state | must be draft | 409 `CONFLICT`, `fields.assessment_id` = "Asesmen yang bukan draf tidak dapat diubah." |

### Error Cases

| Condition | Status | Body code | Logged |
| :--- | :--- | :--- | :--- |
| No session / wrong role | 401 / 403 | `AUTH_REQUIRED` / `FORBIDDEN` | yes |
| Foreign, missing or archived assessment | 404 | `NOT_FOUND` | yes |
| Non-draft assessment | 409 | `CONFLICT` | yes |
| Duplicate order index | 409 | `CONFLICT` | yes |
| Invalid field | 422 | `VALIDATION_FAILED` | yes |

### Rate Limits

| Scope | Limit | Window | Response on breach |
| :--- | :--- | :--- | :--- |
| per user (`API-SPEC.md` §7) | 120 | 1 hour | 429 `RATE_LIMITED` |

## Endpoint: save four options with diagnosis rule

| Field | Value |
| :--- | :--- |
| **Method** | POST (server action) |
| **Path** | `action:assessment.saveOptions` — frozen |
| **Role Permissions** | `teacher` and owning class; assessment must be draft; replaces all four options atomically |
| **Operation ID** | OP-ASSESS-03 |

### Request Schema

```ts
interface SaveOptions {
  question_id: string;
  options: Array<{
    label: 'A' | 'B' | 'C' | 'D';
    text_markdown: string;             // sanitized, trimmed, non-empty
    is_correct: boolean;
    distractor_diagnosis?: string;     // required 10–200 chars for every wrong option
  }>;
}
```

### Response Schema

```ts
interface OkResult { ok: true; }
```

### Validation Rules

| Field | Rule | Failure behaviour |
| :--- | :--- | :--- |
| `options` | exactly four entries, labels A–D once each | 422 `VALIDATION_FAILED`, `fields.options` |
| `is_correct` | exactly one true | 422 `VALIDATION_FAILED`, `fields.options` |
| wrong-option diagnosis | 10–200 characters for every incorrect option | 422 `VALIDATION_FAILED`, `fields.options.N.distractor_diagnosis` |
| correct-option diagnosis | must be absent/empty | 422 `VALIDATION_FAILED`, `fields.options.N.distractor_diagnosis` |
| assessment state | must be draft; retained options cannot be replaced after answers exist | 409 `CONFLICT` |

### Error Cases

| Condition | Status | Body code | Logged |
| :--- | :--- | :--- | :--- |
| No session / wrong role | 401 / 403 | `AUTH_REQUIRED` / `FORBIDDEN` | yes |
| Foreign/missing question | 404 | `NOT_FOUND` | yes |
| Non-draft assessment or retained answers | 409 | `CONFLICT` | yes |
| Invalid options | 422 | `VALIDATION_FAILED` | yes |

### Rate Limits

| Scope | Limit | Window | Response on breach |
| :--- | :--- | :--- | :--- |
| per user (`API-SPEC.md` §12 default write) | 60 | 1 min | 429 `RATE_LIMITED` |

## Endpoint: delete a draft question

| Field | Value |
| :--- | :--- |
| **Method** | POST (server action) |
| **Path** | `action:assessment.deleteQuestion` — frozen |
| **Role Permissions** | `teacher` and owning class; assessment must be draft; retained answers refuse |
| **Operation ID** | OP-ASSESS-04 |

### Request Schema

```ts
interface DeleteQuestion { question_id: string; }
```

### Response Schema

```ts
interface OkResult { ok: true; }
```

### Validation Rules

| Field | Rule | Failure behaviour |
| :--- | :--- | :--- |
| `question_id` | uuid of a question in an owned draft assessment | 422 `VALIDATION_FAILED` / 404 `NOT_FOUND` |
| assessment state | draft only; question not retained by an attempt | 409 `CONFLICT`, `fields.question_id` |

### Error Cases

| Condition | Status | Body code | Logged |
| :--- | :--- | :--- | :--- |
| No session / wrong role | 401 / 403 | `AUTH_REQUIRED` / `FORBIDDEN` | yes |
| Foreign or missing question | 404 | `NOT_FOUND` | yes |
| Non-draft or retained question | 409 | `CONFLICT` | yes |
| Invalid id | 422 | `VALIDATION_FAILED` | yes |

### Rate Limits

| Scope | Limit | Window | Response on breach |
| :--- | :--- | :--- | :--- |
| per user (`API-SPEC.md` §12 default write) | 60 | 1 min | 429 `RATE_LIMITED` |

Audit: `question.delete` is required by `API-SPEC.md` §7; it remains PARTIAL until F-126 supplies
`audit_logs`.

## Endpoint: publish an assessment

| Field | Value |
| :--- | :--- |
| **Method** | POST (server action) |
| **Path** | `action:assessment.publishAssessment` — frozen |
| **Role Permissions** | `teacher` and owning class |
| **Operation ID** | OP-ASSESS-05 |

### Request Schema

```ts
interface PublishAssessment { assessment_id: string; }
```

### Response Schema

```ts
interface PublishAssessmentResult {
  published_at: Date;
  notified: number;
}
```

### Validation Rules

| Field | Rule | Failure behaviour |
| :--- | :--- | :--- |
| `assessment_id` | uuid of an owned draft assessment | 404 `NOT_FOUND` / 409 `CONFLICT` |
| questions | at least one question | 422 `VALIDATION_FAILED`, `fields.questions` |
| each question | exactly four options and exactly one correct option | 422 `VALIDATION_FAILED`, one field per failing question |
| `closes_at` | must be in the future | 422 `VALIDATION_FAILED`, `fields.closes_at` = "Waktu tutup asesmen harus di masa depan." |
| idempotency | already-published assessment returns stored `published_at` and `notified` without rewriting | 200 |

### Error Cases

| Condition | Status | Body code | Logged |
| :--- | :--- | :--- | :--- |
| No session / wrong role | 401 / 403 | `AUTH_REQUIRED` / `FORBIDDEN` | yes |
| Foreign/missing assessment | 404 | `NOT_FOUND` | yes |
| Closed or archived assessment | 409 | `CONFLICT` | yes |
| Publication rules or past close time | 422 | `VALIDATION_FAILED` | yes |
| Injected notifier throws | 500 | `INTERNAL` | yes |

### Rate Limits

| Scope | Limit | Window | Response on breach |
| :--- | :--- | :--- | :--- |
| per user (`API-SPEC.md` §7) | 5 | 1 hour | 429 `RATE_LIMITED` |

The publication transaction calls `notifyAssessmentPublished(tx, { assessmentId, classId })`; the
default writer throws because M10's notification table does not exist yet. Audit `assessment.publish`
is PARTIAL (F-126).

## Endpoint: close an assessment

| Field | Value |
| :--- | :--- |
| **Method** | POST (server action) |
| **Path** | `action:assessment.closeAssessment` — frozen |
| **Role Permissions** | `teacher` and owning class |
| **Operation ID** | OP-ASSESS-06 |

### Request Schema

```ts
interface CloseAssessment { assessment_id: string; }
```

### Response Schema

```ts
interface OkResult { ok: true; }
```

### Validation Rules

| Field | Rule | Failure behaviour |
| :--- | :--- | :--- |
| assessment state | draft answers `CONFLICT`; closed/archived is an idempotent no-op; in-progress attempts keep their own `expires_at` | 409 `CONFLICT` for draft |

### Error Cases

| Condition | Status | Body code | Logged |
| :--- | :--- | :--- | :--- |
| No session / wrong role | 401 / 403 | `AUTH_REQUIRED` / `FORBIDDEN` | yes |
| Foreign/missing assessment | 404 | `NOT_FOUND` | yes |
| Draft assessment | 409 | `CONFLICT`, `fields.assessment_id` = "Asesmen yang belum terbit tidak dapat ditutup." | yes |
| Invalid id | 422 | `VALIDATION_FAILED` | yes |

### Rate Limits

| Scope | Limit | Window | Response on breach |
| :--- | :--- | :--- | :--- |
| per user (`API-SPEC.md` §12 default write) | 60 | 1 min | 429 `RATE_LIMITED` |

Audit `assessment.close` is PARTIAL (F-126).

## Endpoint: grant a retake approval

| Field | Value |
| :--- | :--- |
| **Method** | POST (server action) |
| **Path** | `action:assessment.grantRetake` — frozen |
| **Role Permissions** | `teacher` and owning class; student must be enrolled and have an attempt |
| **Operation ID** | OP-ASSESS-07 |

### Request Schema

```ts
interface GrantRetake { assessment_id: string; student_id: string; }
```

### Response Schema

```ts
interface GrantRetakeResult { approval_id: string; }
```

### Validation Rules

| Field | Rule | Failure behaviour |
| :--- | :--- | :--- |
| enrollment | live enrollment of the student in the assessment's class | 404 `NOT_FOUND` |
| attempt | the student has an existing attempt for the assessment | 404 `NOT_FOUND` |
| pending approval | no pending `retake_approvals` row | 409 `CONFLICT`, `fields.student_id` = "Izin mengulang untuk siswa ini masih menunggu dipakai." |

### Error Cases

| Condition | Status | Body code | Logged |
| :--- | :--- | :--- | :--- |
| No session / wrong role | 401 / 403 | `AUTH_REQUIRED` / `FORBIDDEN` | yes |
| Foreign assessment or missing enrollment/attempt | 404 | `NOT_FOUND` | yes |
| Pending approval | 409 | `CONFLICT` | yes |
| Invalid id | 422 | `VALIDATION_FAILED` | yes |

### Rate Limits

| Scope | Limit | Window | Response on breach |
| :--- | :--- | :--- | :--- |
| per user (`API-SPEC.md` §12 default write) | 60 | 1 min | 429 `RATE_LIMITED` |

Audit `retake.grant` is PARTIAL (F-126).

## Endpoint: start an attempt

| Field | Value |
| :--- | :--- |
| **Method** | POST (server action) |
| **Path** | `action:assessment.startAttempt` — frozen |
| **Role Permissions** | `student`; live enrollment in the assessment's class and a published assessment inside its window |
| **Operation ID** | OP-ASSESS-08 |

### Request Schema

```ts
interface StartAttempt { assessment_id: string; }
```

### Response Schema

```ts
interface StartAttemptResult {
  attempt_id: string;
  assessment_id: string;
  expires_at: Date;
  items: Array<{
    id: string;
    order_index: number;
    stem_markdown: string;
    points: string;
    options: Array<{ id: string; label: string; text_markdown: string }>;
  }>;
  saved_answers: Array<{ question_id: string; selected_option_id: string | null }>;
  outcome: 'started' | 'existing';
}
```

No `is_correct` or `distractor_diagnosis` field is selected or returned (`API-SPEC.md` §7 note,
`A-10`).

### Validation Rules

| Field | Rule | Failure behaviour |
| :--- | :--- | :--- |
| `assessment_id` | uuid of a published assessment for an enrolled student | 404 `NOT_FOUND` for not enrolled/not published; 422 `VALIDATION_FAILED` for malformed id |
| window | `opens_at <= server now < closes_at` | `ASSESSMENT_CLOSED` outside the window |
| open attempt | one `in_progress` attempt per student and assessment; existing returns `outcome: 'existing'` | 200 with existing attempt; no new row |
| time | client-supplied time is ignored; expiry is `min(closes_at, started_at + time_limit_seconds)` | server clock only |

### Error Cases

| Condition | Status | Body code | Logged |
| :--- | :--- | :--- | :--- |
| No session / wrong role | 401 / 403 | `AUTH_REQUIRED` / `FORBIDDEN` | yes |
| Not enrolled, draft, or missing assessment | 404 | `NOT_FOUND` | yes |
| Outside window | 409 / domain code | `ASSESSMENT_CLOSED` | yes |
| Closed attempt with no retake approval | 409 | `CONFLICT`, `fields.assessment_id` | yes |

### Rate Limits

| Scope | Limit | Window | Response on breach |
| :--- | :--- | :--- | :--- |
| per user (`API-SPEC.md` §12 default write) | 60 | 1 min | 429 `RATE_LIMITED` |

## Endpoint: submit an attempt

| Field | Value |
| :--- | :--- |
| **Method** | POST (server action) |
| **Path** | `action:assessment.submitAttempt` — frozen |
| **Role Permissions** | `student` **and** `assessment_attempts.student_id = $actor` |
| **Operation ID** | OP-ASSESS-09 |

### Request Schema

```ts
interface SubmitAttempt {
  attempt_id: string;
  answers: Array<{
    question_id: string;
    selected_option_id?: string | null;
  }>;
  idempotency_key: string;             // trimmed 16–64 characters
}
```

Unknown fields such as `score`, `is_correct` or `points` are stripped by the strict Zod boundary;
stored scoring uses only the stored question and answer rows (I-508).

### Response Schema

```ts
interface SubmitAttemptResult {
  result: {
    score: string;                     // numeric(7,2) rendered as text
    max_score: string;
    percentage: string;
    correct_count: number;
    total_count: number;
    algorithm_version: string;
    computed_at: Date;
  };
}
```

### Validation Rules

| Field | Rule | Failure behaviour |
| :--- | :--- | :--- |
| `attempt_id` | uuid of the caller's attempt | 404 `NOT_FOUND` for foreign/missing; 422 for malformed |
| `answers` | unique `question_id`s belonging to this attempt's assessment; each selected option belongs to its question | 422 `VALIDATION_FAILED`, field path |
| `idempotency_key` | 16–64 characters | 422 `VALIDATION_FAILED`, `fields.idempotency_key` |
| attempt state | voided answers `CONFLICT`; expired with no saved answer answers `ASSESSMENT_CLOSED`; expired with saved answers is scored from stored rows | see errors |
| replay | same key returns stored result; different key returns `CONFLICT` carrying stored result | no second write |

### Error Cases

| Condition | Status | Body code | Logged |
| :--- | :--- | :--- | :--- |
| No session / wrong role | 401 / 403 | `AUTH_REQUIRED` / `FORBIDDEN` | yes |
| Foreign/missing attempt | 404 | `NOT_FOUND` | yes |
| Voided attempt or different idempotency key | 409 | `CONFLICT` | yes |
| Expired with no saved answer | domain code | `ASSESSMENT_CLOSED` | yes |
| Invalid answer shape or foreign question/option | 422 | `VALIDATION_FAILED` | yes |

### Rate Limits

| Scope | Limit | Window | Response on breach |
| :--- | :--- | :--- | :--- |
| per student (`API-SPEC.md` §12 "Attempt submissions") | 5 | 1 min | 429 `RATE_LIMITED` |

## Endpoint: void an attempt

| Field | Value |
| :--- | :--- |
| **Method** | POST (server action) |
| **Path** | `action:assessment.voidAttempt` — frozen |
| **Role Permissions** | `teacher` and owning class of the attempt |
| **Operation ID** | OP-ASSESS-10 |

### Request Schema

```ts
interface VoidAttempt {
  attempt_id: string;
  reason: string;                      // trimmed 10–300 characters
}
```

### Response Schema

```ts
interface OkResult { ok: true; }
```

### Validation Rules

| Field | Rule | Failure behaviour |
| :--- | :--- | :--- |
| `reason` | 10–300 characters | 422 `VALIDATION_FAILED`, `fields.reason` |
| attempt ownership | attempt's class owned by teacher and not archived | 404 `NOT_FOUND` |
| transition | terminal states cannot be voided; already-voided is idempotent | 409 `CONFLICT`, `fields.attempt_id` |
| result retention | stored `assessment_results` row is kept; only status changes to `voided` | no delete |

### Error Cases

| Condition | Status | Body code | Logged |
| :--- | :--- | :--- | :--- |
| No session / wrong role | 401 / 403 | `AUTH_REQUIRED` / `FORBIDDEN` | yes |
| Foreign or missing attempt | 404 | `NOT_FOUND` | yes |
| Invalid transition | 409 | `CONFLICT` | yes |
| Reason outside bounds | 422 | `VALIDATION_FAILED` | yes |

### Rate Limits

| Scope | Limit | Window | Response on breach |
| :--- | :--- | :--- | :--- |
| per user (`API-SPEC.md` §12 default write) | 60 | 1 min | 429 `RATE_LIMITED` |

Audit `attempt.void` is PARTIAL (F-126).

## Module Operations: Question Bank, Reuse and Distribution (C05-06)

These actor-based module functions add no frozen `OP-ASSESS-*` identifier (`API-SPEC.md` §7
unchanged) and are not page routes. Each re-checks `actor.role === 'teacher'` and the owning
class predicate server-side (`classes.teacher_id = $actor AND classes.archived_at IS NULL`); a
non-teacher actor is `FORBIDDEN`. The pure schemas are `bankFilterSchema`,
`reuseQuestionSchema` and `getItemDistributionSchema`.

### listQuestionBank(actor, filter?)

| Field | Value |
| :--- | :--- |
| **Role Permissions** | `teacher`; returns only questions whose assessment belongs to an owned, non-archived class (all assessment statuses) |
| **Input** | `filter?: { topic_tag?: APPROVED_TOPIC_TAGS; cognitive_level?: 'c1' \| 'c2' \| 'c3' \| 'c4' }` |
| **Query** | Exact equality predicates on `questions.topic_tag` and `questions.cognitive_level` (served by `questions_topic_idx`); deterministic order by topic, level, `order_index`, id |
| **Response** | `{ items: QuestionBankItem[] }` with explicit safe columns `id`, `assessment_id`, `class_id`, `topic_tag`, `cognitive_level`, `stem_markdown`, `points`, `order_index` |
| **Errors** | Non-teacher `FORBIDDEN`; invalid filter `VALIDATION_FAILED` with field clauses |

### reuseQuestion(actor, { sourceQuestionId, targetAssessmentId })

| Field | Value |
| :--- | :--- |
| **Role Permissions** | `teacher`; both source question and target assessment must belong to owned, non-archived classes; target assessment must be `draft` |
| **Input** | `{ sourceQuestionId: string; targetAssessmentId: string }` (both UUIDs) |
| **Behaviour** | One transaction locks the target assessment row (`FOR UPDATE`), copies stem, topic tag, cognitive level, points, indicators and all options into fresh question/indicator/option rows with new ids and `order_index = max(target order_index) + 1`; the source row is never updated or shared |
| **Response** | `{ question_id: string }` |
| **Errors** | Non-teacher `FORBIDDEN`; malformed ids `VALIDATION_FAILED`; foreign/missing source or target `NOT_FOUND`; non-draft target `CONFLICT` with `fields.target_assessment_id`; duplicate order race `CONFLICT` with `fields.order_index` |

### getItemDistribution(actor, { assessmentId })

| Field | Value |
| :--- | :--- |
| **Role Permissions** | `teacher` and owning, non-archived class of the assessment |
| **Input** | `{ assessmentId: string }` |
| **Denominator** | Only attempts with `status = 'submitted'`; `in_progress`, `expired` and `voided` attempts are excluded |
| **Response** | `{ assessment_id, submitted_attempts, items }`; each item has `{ question_id, order_index, stem_markdown, options, unanswered }`, options are ordered A–D and carry `{ option_id, label, text_markdown, count, share }`, `unanswered` carries `{ count, share }` |
| **Share rule** | `share = count / submitted_attempts` (0 for every bucket when `submitted_attempts = 0`); per item, option counts plus `unanswered.count` equal `submitted_attempts` and the shares sum to 1 |
| **Key safety** | No `is_correct` or `distractor_diagnosis` is selected or returned; the result is safe before closure |
| **Errors** | Non-teacher `FORBIDDEN`; malformed/foreign/missing assessment `NOT_FOUND` |

All three operations are module reads/writes with no `API-SPEC.md` §12 rate-limit bucket of their
own; the action/page layer, when built, applies the frozen bucket. No audit row is written
(`audit_logs` is absent, F-126).

## Server-Rendered Read Surfaces

The pages themselves are DEFERRED with the M00 scaffold; the module read `reviewAttempt(actor, {
attemptId })` implements the guards and projections below. It returns `attempt_id`,
`assessment_id`, `status`, `keys_revealed`, `items` and `result` (the stored result verbatim or
`null`).

| ID | Path | Roles | Guard and projection |
| :--- | :--- | :--- | :--- |
| RD-ASSESS-01 | `/siswa/asesmen/<id>` | student | Enrollment and assessment window; page DEFERRED; start/submit module guards cover the server path |
| RD-ASSESS-02 | `/siswa/asesmen/<id>/hasil` | student | Own attempt only (`assessment_attempts.student_id = $actor`); `projectReview` applies `keysRevealed` |
| RD-ASSESS-03 | `/guru/asesmen/<id>` | teacher | Class ownership (`classes.teacher_id = $actor AND archived_at IS NULL`); `projectTeacherResults` applies `isClosed` so keys appear only after closure |
| RD-ASSESS-04 | `/siswa/umpan-balik/<attemptId>` | student | Own attempt only; same `reviewAttempt`/`projectReview` projection as RD-ASSESS-02 |

`reviewAttempt` refusals: malformed/foreign/missing attempt is `NOT_FOUND`; a non-student,
non-teacher actor is `FORBIDDEN`. There is no read rate-limit bucket in `API-SPEC.md` §12.

## Error Envelope and Logging

Every refusal uses `AppError` and the catalogue message of `API-ERROR-HANDLING.md` §5; the field
clause travels in `fields` (flattened by `assessmentFields`). `FORBIDDEN` answers role, and
`NOT_FOUND` answers a row the caller's ownership predicate missed; the same entry point always
returns the same code for the same question (`AUTH-RBAC.md` §5). The module itself does not emit
request log lines; the action/route layer owns the envelope and `request_id` log. No answer key,
diagnosis or credential is logged.

---

Status: DRAFT
Owner: Research Student
Last Updated: 2026-12-21
