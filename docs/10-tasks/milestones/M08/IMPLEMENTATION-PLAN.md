# M08 — Analytics and Export Implementation Plan

Milestone: M08 — Analytics and Export (G9 at exit)
Stage: 9 — Implementation Planning (prompt `9_plan_implementation.md`)
Scope: the analytics reader of the platform — the `event_type` and `progress_status` enums, the
`learning_events` and `student_progress` tables with their checks, unique, foreign keys and five
frozen indexes, and one generated migration; the six `analytics` functions
(`recordEvent`, `getStudentProgress`, `getClassHeatmap`, `exportAttemptsCsv`, `getWeakTopics`,
`getEvaluationHistory`) and `admin.getAiUsage`; the seven injected ports of decision 7; the pure
policy and arithmetic helpers that make the unit level runnable today; and the documentation delta
of decision 17. Every `app/**` page, every `components/analytics/**` component
(`CMP-62`..`CMP-66`), the export route adapter and the three Playwright journeys are deferred to the
M00 scaffold with an owner and a date (decision 18, §2).
Related: `MILESTONE-ROADMAP.md` §1, §11, `TASKS.md` §M08, `PRD.md` §3.5
(FR-ANALYTICS-001..005), `PRD.md` §3.6 (FR-ADMIN-004), `USER-STORIES.md` US-ANALYTICS-001..004,
`SUCCESS-METRICS.md` §1, `SCOPE.md` §1, `MODULE-MAP.md` §1, §2, §3, §4, `PROJECT-STRUCTURE.md`,
`DATA-DICTIONARY.md` §6, §7, §8, `DATABASE-DESIGN.md` §2, §7, §8, §10, §11,
`DATABASE-CONSTRAINTS.md` §2, §3, §4, §5, §6, §8, `INDEXING-STRATEGY.md` §7,
`SEED-DATA-STRATEGY.md` §4, `API-SPEC.md` §9, §11, §12, `API-ERROR-HANDLING.md` §2,
`API-ENDPOINT-MAP.md` §1, §2, §6, §7, `AUTH-RBAC.md` §4, §5, §6, §10 (A-04, A-11), `SITEMAP.md`
§1, §2.1, §3, §4, `WIREFRAME-SPEC.md` §10, `COMPONENT-INVENTORY.md` CMP-62..CMP-66,
`TEST-PLAN.md` §2, `TEST-STRATEGY.md` §1..§7, `SECURITY-CHECKLIST.md` §4, §6, §9, §10
(SEC-DATA-03, SEC-DATA-04, SEC-RATE-05, SEC-AUDIT-01, SEC-AUDIT-02), `DATA-LIFECYCLE.md` §7,
`AI-COST-AND-RATE-LIMIT.md` §1, §2, §4, §7, `PERFORMANCE-PLAN.md` §1, `ENVIRONMENT-VARIABLES.md`
§1, `212-deployment/DATABASE-MIGRATION.md`, `GOVERNANCE.md` §4, §10, `docs/00-governance/BLOCKERS.md`,
and the approved plan sets of `docs/10-tasks/milestones/M05/`, `M06/`, `M07/` as the format
template.

**Decision for implementer:** twenty decisions. Every number, name and ordering below is fixed; a
fresh session builds M08 from this list without inventing a value.

1. **Exit gate `G9` (D1).** `MILESTONE-ROADMAP.md` §1 gives M08 the exit gate `G9`; §11's "Gate at
   exit: G5" is the stale copy-paste class already recorded for M02, M04, M05, M06 and M07 (`G5` is
   M04's consumed gate). `PROGRESS.md` §1 carries `G9` in M08's blocker column and agrees with the
   roadmap. Two numbering systems coexist and this document keeps them apart: `GOVERNANCE.md` §4
   numbers workflow stages (`G9` there is the stage-8 planning approval, CLOSED 2026-12-06, and
   `G11` is milestone-closure approval), while `MILESTONE-ROADMAP.md` §1 numbers milestone exit
   gates (`G9` is M08's). The entry gate of this plan set is its approval (`G10`,
   `GOVERNANCE.md` §4); the exit is `G9` in the milestone sequence, written `G9 (M08)` in
   `PROGRESS.md` §2 so the workflow `G9` row keeps its own meaning. `PROGRESS.md` §1 moves to DONE
   and §2 gains that row with `docs/13-reports/M08-TEST-REPORT.md` as the decision artifact.
2. **Task register: five rows plus one approved sixth (D2).** `TASKS.md` §M08 rows T08-001..T08-005
   are authoritative; `MILESTONE-ROADMAP.md` §11's "T08-001..T08-010" is a stale count and is
   quoted as stale, never adopted. `T08-006` — "Admin AI usage view (`admin.getAiUsage`,
   FR-ADMIN-004)" — is added to the register and to this plan set as an explicit approved delta,
   with its driver chain: roadmap §11 Scope names the administrative usage view;
   `AI-COST-AND-RATE-LIMIT.md` §4 specifies it; M02 assigns it to M04 (`M02/IMPLEMENTATION-PLAN.md`
   line 14), M04's plan assigns it to M06/M07, M06 refused it and recorded `R-605`; M13's five
   tasks are deployment and CI/CD only and M15's run is measurement only. No other task id is created.
3. **Five chapters (D3).** `C08-01` Event logging and progress projection ← T08-001, T08-002 |
   `C08-02` Heatmap ← T08-003 | `C08-03` CSV export ← T08-004 | `C08-04` History of evaluations ←
   T08-005 | `C08-05` Admin AI usage view ← T08-006. The first four names are roadmap §11's chapter
   names verbatim; `C08-05` is the recorded delta of decision 2. The chapter↔task mapping is one
   statement, byte-identical in §3 of this document, `CHAPTER-MAP.md` §1 and `TASK-BREAKDOWN.md` §1.
4. **Scope boundary (D4).** *In:* the two enums, two tables, three checks, one full unique, the five
   frozen indexes and one generated migration; the six `analytics` functions and
   `admin.getAiUsage`; the seven ports of decision 7 with their fake and throwing implementations;
   the pure helpers of decision 8; the unit tests that run today; the documentation delta of
   decision 17. *Out*, each with its owner and date in §2, `TEST-PLAN.md` §4 and `CHAPTER-MAP.md`
   §2: every `app/**` page and route adapter (`/siswa`, `/siswa/umpan-balik`, `/guru/peta`,
   `/guru/ekspor`, `/admin/ai`, `app/api/v1/exports/attempts/route.ts`), `components/analytics/**`
   (CMP-62..CMP-66), `E-801`..`E-803`, the `P-04` duration measurement, the shared persisted rate
   limiter, the `simulation_attempts` table, and every write into a foreign module's table.
5. **Two tables, two enums, five indexes, one migration — and one explicit exclusion (D5).**
   `event_type` = `module_open`, `section_view`, `module_complete`, `simulation_interaction`,
   `tutor_question`, `assessment_start`, `assessment_submit`, `flashcard_review`
   (`DATABASE-DESIGN.md` §7 line 144); `progress_status` = `not_started`, `in_progress`,
   `completed` (`DATABASE-DESIGN.md` §7 line 145). Columns exactly as `DATA-DICTIONARY.md` §8
   defines them. `learning_events`: `id bigserial` primary key; `student_id uuid not null` FK →
   `users.id` on delete **cascade**; `class_id uuid null` FK → `classes.id` on delete **set null**;
   `module_id uuid null` FK → `learning_modules.id` on delete **set null**; `simulation_key text
   null`; `event_type event_type not null`; `duration_seconds integer null`; `payload jsonb not
   null default '{}'`; `occurred_at timestamptz not null default now()`. `student_progress`:
   `id uuid` primary key default `gen_random_uuid()`; `student_id uuid not null` FK → `users.id` on
   delete **cascade**; `module_id uuid not null` FK → `learning_modules.id` on delete **cascade**;
   `status progress_status not null default 'not_started'`; `reading_seconds integer not null
   default 0`; `first_opened_at timestamptz null`; `completed_at timestamptz null`. The
   `simulation_attempts` table is **not** created, **not** migrated and **not** read by M08: four
   documents assign it to three different owners (`DATABASE-DESIGN.md` §2 line 39 → `simulation`,
   `DATA-DICTIONARY.md` §8 line 460/561 → Analytics, `ERD.md` line 48 → Analytics, `MODULE-MAP.md`
   §1 → nobody, `INDEXING-STRATEGY.md` §7 line 98 indexes a `created_at` column that
   `DATA-DICTIONARY.md` §8 does not define). Recorded as `R-803`; the human names an owner. M08
   never invents a writer for it.
6. **Constraints, indexes, migration (D6).** Checks: `duration_seconds IS NULL OR duration_seconds
   >= 0`; `reading_seconds >= 0`; `status <> 'completed' OR completed_at IS NOT NULL`
   (`DATABASE-CONSTRAINTS.md` §5). Unique `student_progress_key (student_id, module_id)` is a
   **full** unique (`DATABASE-CONSTRAINTS.md` §4), not the partial index M02's prose calls it; M08
   implements the frozen full unique and quotes M02's `R-205` wording as stale. The FK delete rules
   are exactly those of decision 5. The five frozen indexes are verbatim `INDEXING-STRATEGY.md` §7:
   `events_student_time_idx (student_id, occurred_at DESC)`, `events_class_type_idx (class_id,
   event_type, occurred_at DESC)`, `events_purge_idx (occurred_at)`,
   `progress_student_idx (student_id, status)`, `progress_module_idx (module_id, status)`. No index
   on `payload`; none is added beyond the five. One generated migration
   `platform/db/migrations/<NNNN>_analytics.sql` (plus `meta/`), applied **twice** to a disposable
   Neon branch, altering no foreign table. Contingency: if M02 has already created the two tables
   (`R-801`), the migration becomes **diff-only** — add exactly what is missing, rewrite nothing.
7. **Seven injected ports, never imports (D7).** `modules/analytics/ports.ts` declares exactly these
   seams; each has a recording fake for unit tests and a throwing variant for the refusal legs.
   1. `ClassesPort`: `getEnrollments(actor)` → `{ classId, className }[]` (the caller's live
      enrollments; binds to M01's `RD-CLASS-02` source function, read from
      `modules/classes/index.ts` at execution time); `getClassScope(actor, classId)` →
      `{ classId, className, teacherId }`, or throws `FORBIDDEN` uniformly for an unknown and for a
      foreign class (A-11); teacher owner or admin.
   2. `AssessmentPort`: `getClassAttemptFacts(actor, { classId, from?, to?, studentId?,
      assessmentType?, statuses?, closedOnly? })` → `{ attempts: AttemptFact[] }` where
      `AttemptFact = { attemptId, studentId, assessmentId, assessmentType, assessmentTitle,
      attemptNumber, status, startedAt, expiresAt, submittedAt, assessmentClosed, score, maxScore,
      percentage, correctCount, totalCount, items: ItemFact[] }` and `ItemFact = { questionId,
      orderIndex, topicTag, indicatorCodes: string[], indicatorTexts: string[], stemMarkdown,
      selectedLabel: string|null, isCorrect: boolean|null, distractorDiagnosis: string|null,
      optionLabels: string[] }`; plus `isClosed(assessment, now)` re-exported from
      `modules/assessment/index.ts` (the pure predicate of `M05/IMPLEMENTATION-PLAN.md` §5, tested
      by M05's `U-510`; a one-line re-export if absent — M08 never re-implements it, `R-810`).
   3. `LearningPort`: `listModulesForStudent(actor, classId)` → `{ moduleId, title, orderIndex,
      status }[]` (M02's published signature).
   4. `AiFeedbackPort`: `listEvaluationsForStudent(actor, { studentId, limit })` →
      `StoredEvaluation[]` (new contract) and the existing `getEvaluationForAttempt(actor,
      { attemptId })`.
   5. `AiTutorPort`: `getConsultationCounts(actor, { studentId, classId })` → `{ moduleId:
      string|null, questions: number }[]` (reads `chat_sessions.module_id` and `chat_messages`;
      `M07/DEPENDENCY-MAP.md` §1).
   6. `AiCorePort`: `getUsageSummary(actor, { from, to })` → `{ providers: ProviderUsage[],
      quotas: QuotaRow[] }` (new contract; `ai-core` owns `ai_calls` and `ai_quotas` and exports no
      reader today — `R-806`).
   7. `RateLimitPort`: `consume(actor, { bucket: 'event_ingestion' | 'export', limit,
      windowSeconds })` → `{ allowed: true } | { allowed: false, retryAfterSeconds: number }`, with
      `event_ingestion` 60/minute and `export` 5/hour (`API-SPEC.md` §9, §12;
      `EXPORT_LIMIT_PER_HOUR` in `ENVIRONMENT-VARIABLES.md` §1; `SECURITY-CHECKLIST.md`
      SEC-RATE-05). The shared persisted counter has no owner at plan time (`R-805`): M08 declares
      the seam, unit-tests the refusal arithmetic with a fake and reports the refusal integration
      test `BLOCKED` with owner M11.
   M08 never writes direct SQL against a foreign table (`MODULE-MAP.md` §4.1); its own two tables
   stay Drizzle queries inside `modules/analytics`. No M08 file imports another module's internal
   path (`MODULE-MAP.md` §4.2).
8. **Module surface and file layout (D8).** `modules/analytics/{index,service,schema,policy,ports,
   events,progress,heatmap,export}.ts` plus `modules/admin/usage.ts` exported through
   `modules/admin/index.ts`; schema in `platform/db/schema/analytics.ts`; migration under
   `platform/db/migrations/`. Public surface (`MODULE-MAP.md` §3 plus the additions of §9):
   `recordEvent(actor, input)`, `getStudentProgress(actor, {})`, `getClassHeatmap(actor,
   { classId, assessmentType?, from?, to? })`, `exportAttemptsCsv(actor, { classId, from, to,
   format })`, `getWeakTopics(actor, { studentId, classId })`, `getEvaluationHistory(actor,
   { limit? })`; on `admin`: `getAiUsage(actor, { from, to })`. Every function takes the actor
   context first and never reads the session (`MODULE-MAP.md` §3). Pure logic lives in `policy.ts`,
   `events.ts`, `progress.ts`, `heatmap.ts` and `export.ts` and is dependency-free, so the unit
   level runs under `node --test` today.
9. **Event ingestion contract (D9; `OP-ANALYTICS-01`, `action:analytics.recordEvent`,
   student).** Request exactly `{ event_type, module_id?, simulation_key?, duration_seconds?,
   payload }` (`API-SPEC.md` §9). `event_type` must be one of the eight values of decision 5, else
   `VALIDATION_FAILED` naming the field. `payload` is a JSON object with ≤ 8 top-level keys, scalar
   or array-of-scalar values only (no nested object), strings ≤ 256 characters, serialized size
   ≤ 2 KB. `duration_seconds` is an integer 0..86400 when present. `simulation_key` is required when
   `event_type = 'simulation_interaction'` and forbidden otherwise. `module_id` is required for
   `module_open`, `section_view`, `module_complete` and `tutor_question`. `class_id` is never sent
   by the client: it is derived as the caller's live enrollment in the module's subject when exactly
   one exists, otherwise `null` (the column is nullable by design). Response `{ ok: true }`;
   `RATE_LIMITED` with `retry_after_seconds` from `RateLimitPort`; every error uses the frozen
   envelope of `API-ERROR-HANDLING.md` §2. A refused event writes no row of either table.
10. **Projection rules, in the same transaction as the insert (D10).** `module_open` and
    `section_view`: upsert `student_progress` on `student_progress_key`, `reading_seconds =
    student_progress.reading_seconds + excluded.reading_seconds` (atomic, using the coalesced
    `duration_seconds`), `first_opened_at = coalesce(first_opened_at, now())`, `status =
    'in_progress'` when currently `not_started`. `module_complete`: `status = 'completed'`,
    `completed_at = coalesce(completed_at, now())` — idempotent, and it coexists with M02's
    completion write (`M02/IMPLEMENTATION-PLAN.md` T02-005) rather than replacing it (`R-801`).
    `simulation_interaction`, `tutor_question`, `assessment_start`, `assessment_submit` and
    `flashcard_review` are append-only inserts with no projection. `learning_events` is append-only:
    no update and no delete inside M08. The projection is a pure reducer in `progress.ts` (input:
    the current row plus the event; output: the next row), so `U-803` proves the arithmetic without
    a database.
11. **Progress view (D11; FR-ANALYTICS-001, `RD-CLASS-02` at `/siswa`).**
    `getStudentProgress(actor, {})` — student only, own rows only. Response:
    `{ modules: [{ moduleId, title, classId, className, status, readingSeconds, firstOpenedAt,
    completedAt, simulationInteractions, tutorQuestions }], attempts: [{ attemptId, assessmentId,
    assessmentTitle, assessmentType, attemptNumber, status, submittedAt, score, maxScore,
    percentage }], totals: { modulesCompleted, readingSeconds, simulationInteractions,
    attemptsSubmitted, averagePercentage } }`. Sources: the caller's own `student_progress` rows,
    `LearningPort.listModulesForStudent` per enrolled class, `AssessmentPort` for the attempts and
    `AiTutorPort.getConsultationCounts` for `tutorQuestions` (M07 writes no event row for a tutor
    turn). Every module the student can see appears with its completion state, every submitted
    attempt appears with score and date, and no other student's row can appear because every source
    call is actor-scoped.
12. **Misconception heatmap (D12; FR-ANALYTICS-002, `RD-AI-01` at `/guru/peta`).**
    `getClassHeatmap(actor, { classId, assessmentType?, from?, to? })` — teacher owner or admin.
    Attempt scope: `assessment_attempts` of the class with `status IN ('submitted','expired')`
    (in-progress and voided excluded), windowed on `coalesce(submitted_at, expires_at)` when `from`
    and `to` are given (both or neither, ≤ 366 days, `from < to`), and **only attempts whose
    assessment `isClosed(assessment, now)` is true** — an open assessment's keys never reach a
    teacher view (decision 7.2's re-export, never re-implemented, `R-810`). Rows are
    `questions.topic_tag` (the vocabulary M05 froze as `APPROVED_TOPIC_TAGS`; M08 re-declares
    nothing and takes row keys from the port facts). Columns are
    `question_indicators.indicator_code` (drivers: `WIREFRAME-SPEC.md` §10 "topic rows by
    misconception columns", `INDEXING-STRATEGY.md` §8's misconception aggregation by indicator,
    `DATABASE-DESIGN.md` §10 A3); no synthetic column exists. Cell = `wrongShare(topic, indicator) =
    wrongCount(topic, indicator) / answeredCount(topic)`, with `answeredCount` counting non-null
    `student_answers.selected_option_id`; an item carrying N indicators increments N cells, so
    cells may sum above the row share — stated here and in `TEST-PLAN.md` `U-805`, not hidden. The
    row header carries the FR-mandated share `wrongCount(topic) / answeredCount(topic)` plus
    `unansweredCount(topic)` and `attempts` per topic; the summary line is `{ attempts,
    averagePercentage, insufficientData, weakestTopic }`. Ordering: cells and rows by `wrongShare`
    descending then `tag` ascending; columns by class-wide `wrongCount` descending then
    `indicatorCode` ascending; linked items by `assessmentType` (`pretest`, `quiz`, `posttest`),
    then `assessmentId` ascending, then `orderIndex` ascending. The response carries `items:
    [{ questionId, orderIndex, topicTag, indicatorCodes, indicatorTexts, stemMarkdown, answeredCount,
    wrongCount, options: [{ label, selectedCount, distractorDiagnosis }] }]` so every cell links to
    the items that produced it without a second read. `distractorDiagnosis` appears only on this
    teacher/admin surface and never in a student payload (`DATA-DICTIONARY.md` §6).
13. **CSV export (D13; FR-ANALYTICS-004, `OP-ANALYTICS-02`, `GET /api/v1/exports/attempts`).**
    Query exactly `class_id`, `from`, `to`, `format`. Roles: teacher owner **and** admin for any
    class (FR-ANALYTICS-004 names "Teacher, Admin"; `AUTH-RBAC.md` §4's admin `no` for
    `OP-ANALYTICS-02` contradicts the PRD and is corrected by the delta of decision 17). Requires
    `ClassesPort.getClassScope` (decision 7.1) with one uniform `FORBIDDEN` for an unknown and for a
    foreign class, and with no CSV body and no audit row on refusal (A-11, SEC-DATA-03).
    Validation: `format` absent or `csv`, else `VALIDATION_FAILED`; `from < to`; range ≤ 366 days;
    dates are UTC days, both ends inclusive (`from` 00:00:00.000Z through `to` 23:59:59.999Z). Rows:
    `assessment_attempts` of the class with `status IN ('submitted','expired')` and
    `assessmentClosed = true`, windowed on `coalesce(submitted_at, expires_at)`; in-progress and
    voided attempts are excluded and the exclusion is stated here and in `TEST-PLAN.md` `I-807`.
    Header, in this order, ASCII: `student_ref,class_name,assessment_id,assessment_type,
    assessment_title,attempt_number,status,submitted_at,score,max_score,percentage,correct_count,
    total_count,item_results`. `status` is the stored `attempt_status`; `submitted_at` is ISO-8601
    UTC and empty when the attempt expired unsubmitted; `score`, `max_score` and `percentage` are
    the stored values rendered with two decimals; `item_results` is a compact JSON array ordered by
    `order_index`, `[{"n":1,"label":"A","correct":true},{"n":2,"label":null,"correct":false}]`,
    where `label: null` means unanswered. Encoding: UTF-8 **with BOM**, CRLF line endings,
    `Content-Type: text/csv; charset=utf-8`, `Content-Disposition: attachment;
    filename="attempts-<from>-<to>.csv"`. Row order: `assessmentType` rank (`pretest`, `quiz`,
    `posttest`), then `assessmentId`, then `attempt_number`, then `student_ref`. Anonymisation
    (SEC-DATA-04, `DATA-LIFECYCLE.md` §7): `student_ref` = the first 8 bytes of
    `sha256(salt || student_id)` in lowercase hex (16 characters); `salt` = 32 cryptographically
    random bytes generated once per export call; the salt is never returned, never stored and no
    mapping is written, so `DATA-LIFECYCLE.md` §7's outside-the-repository mapping is deliberately
    not implemented as application behaviour and is recorded as `R-807`. No name, username, NISN,
    email, chat text, IP hash, `student_id`, `class_id` value beyond the class name, or feedback
    narrative ever reaches the file. Audit: exactly one `export.attempts` row per successful export
    with metadata `{ class_id, from, to, attempt_count }`, written through the same audit helper
    `modules/assessment/service.ts` uses for `assessment.publish`; no row on refusal (A-11,
    SEC-AUDIT-01). The handler logs start and end so `P-04` (≤ 30 s for ≤ 40 students,
    `PERFORMANCE-PLAN.md` §1) can be measured later; the measurement itself is deferred
    (decision 18). The module function returns `{ filename, contentType, body }`; the route adapter
    that sets the headers is deferred to the M00 scaffold.
14. **Evaluation history (D14; FR-ANALYTICS-005, new read surface `RD-ANALYTICS-01` at
    `/siswa/umpan-balik`).** `getEvaluationHistory(actor, { limit? })` — student only, own rows
    only, `limit` clamped to 1..50 with default 20, newest first by `ai_evaluations.created_at`
    descending then `id` descending. Each row: `{ evaluationId, attemptId, assessmentId,
    assessmentTitle, assessmentType, createdAt, revision, generatedWithoutAi, weakTopics:
    string[], hasRemedial }` (`weak_topics` is an array of strings, `DATA-DICTIONARY.md` §7;
    `hasRemedial` = a `remedial_sets` row exists for the evaluation). Reopening an evaluation is the
    existing `RD-ASSESS-04` page (`/siswa/umpan-balik/[attemptId]`) and reproduces the stored row
    unchanged — M08 adds no detail function and no new detail surface. The identifier is
    `RD-ANALYTICS-01` so it collides with neither M06's `RD-AI-02` nor M07's `RD-AI-03`;
    `/guru/ekspor` keeps **no** read identifier (`SITEMAP.md` §4: "This document does not invent
    identifiers for them").
15. **Weak topics (D15; M08 owns the class-scoped threshold, M07 decision 15's obligation).**
    `getWeakTopics(actor, { studentId, classId })` returns `{ tag, masteryPercent }[]` — computed
    over the class's `assessment_attempts` with `status IN ('submitted','expired')` for that
    student: per `questions.topic_tag`, `masteryPercent = round(correct / answered * 100)` where
    `answered` counts non-null selections and `correct` counts `is_correct = true`; a tag is weak
    when `masteryPercent < 75` **and** `answered >= 3`; output ascending by `masteryPercent` then
    `tag`, `[]` when nothing qualifies. The 75 boundary matches M06's attempt-scoped
    `deriveWeakTopics` (`M06/IMPLEMENTATION-PLAN.md` §5) but the scope differs — class lifetime
    rather than one attempt — and the documents say so. Authorization: the student themselves or
    the owning teacher of `classId`; `no` for admin. No HTTP surface: this is the module function
    M07's context assembly injects (`M07/IMPLEMENTATION-PLAN.md` §5 step 2, the `ProgressPort`
    row), so `AUTH-RBAC.md` gains no operation row; the predicate is stated here and tested by
    `U-811` and `I-812`.
16. **Admin AI usage view (D16; FR-ADMIN-004, `RD-ADMIN-01` at `/admin/ai`, T08-006 / C08-05).**
    `admin.getAiUsage(actor, { from, to })` — admin only, read-only, `from < to`, range ≤ 366 days,
    UTC days inclusive. Result: `{ providers: [{ provider, requests, inputTokens, outputTokens,
    failures, quotaBlocked }], flagged: [{ scope, scopeId, periodStart, requestsUsed, tokensUsed,
    requestsLimit, tokensLimit, reasons: ('requests_exceeded'|'tokens_exceeded'|
    'token_rule_violation')[] }], totals: { requests, inputTokens, outputTokens, failures } }`.
    `providers` is ordered by `requests` descending then `provider` ascending and counts every
    `ai_calls` row in the window (`failures` = `outcome IN ('provider_error','invalid_output')`,
    `quotaBlocked` = `outcome = 'quota_blocked'`). `flagged` derives from `ai_quotas` rows whose
    window overlaps the range: `requests_exceeded` when `requests_used >= requests_limit`,
    `tokens_exceeded` when `tokens_used >= tokens_limit`, `token_rule_violation` when `tokens_used <
    requests_used * 200` (`AI-COST-AND-RATE-LIMIT.md` §2, §4, §7). Aggregates only: no question
    text, no chat content, no individual narrative, never a currency figure. The `provider` label is
    a configuration value (`BLK-003` open; `stub` is a legitimate value) and the view reports it
    because FR-ADMIN-004 requires per-provider reporting; `AI-COST-AND-RATE-LIMIT.md` §7's "no
    provider name in a payload" is read as scoped to non-admin payloads and the divergence is
    recorded as `R-808`. The view reads `ai_calls` and `ai_quotas` through `AiCorePort
    .getUsageSummary` (decision 7.6); M08 reads neither table directly and writes neither.
17. **Documentation delta, executed during M08's implementation and not at plan time (D17).**
    Exactly these rows: `DATA-DICTIONARY.md` §8 (the eight `event_type` literals and the two
    `learning_events`/`student_progress` notes restated where readers look for them) — §6's stale
    "six curriculum topics" prose is left to M05's already-recorded correction and is not
    re-corrected; `DATABASE-CONSTRAINTS.md` §2 (the pointer that sends readers to
    `DATA-DICTIONARY.md` for the eight `event_type` values, which live only in `DATABASE-DESIGN.md`
    §7 line 144 — `R-812`) and §4 (`student_progress_key` restated as the full unique it is);
    `API-SPEC.md` §9 (`OP-ANALYTICS-02` roles become "teacher (owner), admin (any)"; one sentence
    recording the anonymised `student_ref`) and §11 (the `RD-ANALYTICS-01` row);
    `API-ENDPOINT-MAP.md` §1, §2, §6 (the `RD-ANALYTICS-01` row; the read-surface count and the
    "… indexed entries" sentence recomputed **from the file at execution time**, never from this
    plan); `AUTH-RBAC.md` §4, §5 (the `OP-ANALYTICS-02` admin cell and the teacher-owner-or-admin
    predicate, the `RD-ANALYTICS-01` row, the `RD-CLASS-02` reading condition, the `getWeakTopics`
    predicate statement); `MODULE-MAP.md` §1, §2, §3, §4 (the `analytics` dependency row gains
    `classes`, the graph gains `analytics --> classes`, §3 gains `getWeakTopics()` and
    `getEvaluationHistory()` on `analytics`, `getAiUsage()` keeps its row and gains its reader seam,
    and the new `classes.getClassScope()`, `assessment.getClassAttemptFacts()`,
    `assessment.isClosed()`, `ai-feedback.listEvaluationsForStudent()`,
    `ai-tutor.getConsultationCounts()` and `ai-core.getUsageSummary()` contract additions are
    recorded); `SITEMAP.md` §1, §2.1, §3 (the `/siswa/umpan-balik` row with `RD-ANALYTICS-01`, the
    nav item whose destination is `/siswa/umpan-balik`, the `/siswa` note that it reads progress,
    `/guru/peta` and `/admin/ai` unchanged except read-source wording); `DATA-LIFECYCLE.md` §7 (the
    Handling row records that no salt and no mapping are stored by the application — `R-807`); two
    new specification instances from `FEATURE-SPEC-TEMPLATE.md`
    (`docs/09-specifications/ANALYTICS-DASHBOARD-SPEC.md` for the progress view and the evaluation
    history, `docs/09-specifications/ANALYTICS-EXPORT-SPEC.md` for the heatmap, the CSV export and
    the admin usage view); `TASKS.md` §M08 status, `PROGRESS.md` §1/§2 and `IMPLEMENTATION-LOG.md`
    at closure.
18. **Deferrals, each with an owner and a date (D18).** Owner M00 (C00-01 scaffold, executed before
    M08's chapters run): `package.json` plus Vitest and Playwright wiring; every `app/**` surface
    (`/siswa` progress section, `/siswa/umpan-balik`, `/guru/peta`, `/guru/ekspor`, `/admin/ai`);
    `components/analytics/**` (CMP-62..CMP-66); the route adapter
    `app/api/v1/exports/attempts/route.ts` (the header and attachment writer); the action adapter
    for `action:analytics.recordEvent`; `E-801`..`E-803`. Owner M11: the persisted shared rate
    limiter and the `P-04` duration measurement. Owner M15: the `SM-01`, `SM-02`, `SM-04`, `SM-05`
    and `SM-06` metric readouts. Every deferred row is listed in `TEST-PLAN.md` §4 and
    `CHAPTER-MAP.md` §2 and none blocks `G9`.
19. **Test levels, ids and their status today (D19).** Bands `U-801..U-814` (unit, `node --test`,
    runnable today), `I-801..I-815` (integration, Vitest plus a disposable Neon branch: `NOT RUN` —
    no `package.json`, no Drizzle client, no connection string; `I-810` additionally `BLOCKED` on
    `R-805`), `E-801..E-803` (Playwright: `DEFERRED`, owner M00). Risk ids `R-801..R-814`; criteria
    `AC-01..AC-15`; the milestone report is `docs/13-reports/M08-TEST-REPORT.md` and
    `docs/13-reports/` is created with it. The result vocabulary is exactly `PASS`, `FAIL`,
    `PARTIAL`, `BLOCKED`, `NOT RUN`, `DEFERRED` (`TEST-STRATEGY.md` §6, `GOVERNANCE.md` §10) and no
    level that cannot execute is ever reported as passed.
20. **Findings carried into `RISKS-AND-BLOCKERS.md` (D20).** `R-801` M02 writes M08's two tables
    directly; `R-802` double completion from two tabs; `R-803` `simulation_attempts` orphaned with
    an index on a non-existent column; `R-804` FR-ADMIN-004 unowned until `T08-006`; `R-805` no
    shared persisted rate limiter; `R-806` no `ai_calls`/`ai_quotas` reader in the `ai-core`
    contract; `R-807` export anonymisation versus a kept mapping; `R-808`
    `AI-COST-AND-RATE-LIMIT.md` §7 versus §4 provider labels; `R-809` missing M03 plan set and
    missing scaffold; `R-810` `isClosed` not exported and open-assessment key leakage; `R-811`
    SM-05 has no data source; `R-812` `event_type` literals documented in one file and pointed at in
    another; `R-813` four event types have no producer page; `R-814` `P-04` unverifiable until the
    route and Neon exist. Each row states risk, likelihood/impact, effect on `G9`, the mitigation
    already applied in this plan set and the owner.

## 1. Objective and Gate

Deliver M08: the `analytics` module — the append-only `learning_events` stream, the idempotent
`student_progress` projection, the student progress view, the class misconception heatmap, the
anonymised CSV export, the evaluation history, `getWeakTopics` as M07's published contract, and the
administrative AI usage view. Every leg of `FR-ANALYTICS-001`..`FR-ANALYTICS-005` and
`FR-ADMIN-004` has a test named in §7; the milestone is a reader of `assessment`, `learning`,
`ai-feedback` and `ai-tutor` (`MODULE-MAP.md` §1) and writes nothing into a foreign table
(`MODULE-MAP.md` §4.4).

**Exit gate: `G9 (M08)`** (decision 1; `MILESTONE-ROADMAP.md` §1). **Entry gate: `G10`** — this plan
set must be approved before the first chapter starts (`GOVERNANCE.md` §4). Roadmap §11's "Gate at
exit: G5" and "T08-001..T08-010" are stale and are not adopted; `PROGRESS.md` §2's `G9` row is the
workflow stage-8 gate and keeps its own meaning (decision 1).

## 2. Scope

| In scope | Out of scope |
|:---|:---|
|`event_type`, `progress_status`, `learning_events`, `student_progress`, the three checks, the full unique `student_progress_key`, the FK delete rules, the five frozen indexes and one generated migration (decisions 5, 6)|`simulation_attempts` — created, migrated and read by nobody in M08 (`R-803`); any write into a foreign module's table (`MODULE-MAP.md` §4.4)|
|`recordEvent`, `getStudentProgress`, `getClassHeatmap`, `exportAttemptsCsv`, `getWeakTopics`, `getEvaluationHistory` and `admin.getAiUsage` (decision 8)|the `app/api/v1/exports/attempts/route.ts` adapter, the `action:analytics.recordEvent` adapter and every `app/**` page (M00 C00-01, decision 18)|
|The seven ports of decision 7 with their recording fakes and throwing variants|the shared persisted rate limiter (`RateLimitPort` is a declared seam only — `R-805`, owner M11)|
|The pure helpers of `policy.ts`, `events.ts`, `progress.ts`, `heatmap.ts`, `export.ts` and `usage.ts` plus the unit suite `U-801`..`U-814` that runs today|`components/analytics/**` (CMP-62..CMP-66), `E-801`..`E-803` (owner M00), the `P-04` measurement (owner M11)|
|RBAC and ownership inside every module function (`AUTH-RBAC.md` §4, §5; A-11) and the `export.attempts` audit row|`requireRole`, the session and the identity actor (M01); M08 receives the actor|
|The documentation delta of decision 17 and the two specification instances|`SM-01`/`SM-02`/`SM-04`/`SM-05`/`SM-06` readouts (owner M15); `SM-05`'s missing data source (`R-811`)|

## 3. Chapters

| Chapter | Name | Tasks | Exit |
|:---|:---|:---|:---|
|C08-01|Event logging and progress projection|T08-001, T08-002|both enums and both tables with the three checks, the full unique, the FK delete rules and the five indexes in place; the migration applied twice; ingestion validation, class resolution, the projection reducer, `getStudentProgress` and `getWeakTopics` implemented; `U-801`..`U-804`, `U-811`, `I-801`..`I-804`, `I-812`, `I-814`, `I-815` green and `I-810` reported `BLOCKED`|
|C08-02|Heatmap|T08-003|the cell, row and column arithmetic of decision 12 in a pure `heatmap.ts`; the attempt scope (statuses, closure, window) applied through the port; the summary line with `insufficientData`; the deterministic ordering and the item drill-down payload; `U-805`, `U-806`, `U-813`, `I-805`, `I-806` green|
|C08-03|CSV export|T08-004|the decision-13 validation, row scope, serialiser (header, escaping, CRLF, BOM, two decimals, `item_results`), the per-export anonymiser, the single `export.attempts` audit row and the refusal legs; `U-807`, `U-808`, `U-809`, `U-814`, `I-807`, `I-808`, `I-809` green|
|C08-04|History of evaluations|T08-005|the clamped, newest-first history list of decision 14 with `weakTopics` and `hasRemedial`; `RD-ANALYTICS-01` documented in `API-SPEC.md` §11 and `SITEMAP.md`; `U-810`, `I-811` green|
|C08-05|Admin AI usage view (`T08-006`, approved delta)|T08-006|per-provider totals, the `failures`/`quotaBlocked` classification, the three quota flags, the ordering and the ≤ 366-day range validation of decision 16; the `provider`-label divergence recorded (`R-808`); `U-812`, `I-813` green|

The chapter↔task mapping is one statement, identical in `CHAPTER-MAP.md` §1, `TASK-BREAKDOWN.md`
§1 and this section:

`C08-01` Event logging and progress projection ← T08-001, T08-002 | `C08-02` Heatmap ← T08-003 |
`C08-03` CSV export ← T08-004 | `C08-04` History of evaluations ← T08-005 | `C08-05` Admin AI usage
view ← T08-006.

Boundaries, entry conditions and files: `CHAPTER-MAP.md`. `C08-01`..`C08-04` are roadmap §11's
chapters; `C08-05` is the approved delta of decision 2 and no chapter is merged or renumbered.

## 4. Tasks and Order

| Step | Chapter / task | Deliverable | Exit evidence |
|:---|:---|:---|:---|
|1|C08-01 / T08-001 (schema half)|`platform/db/schema/analytics.ts` with both enums, both tables, the three checks, the full unique, the FK rules and the five indexes (§5 step 1), plus the generated migration|`I-801`|
|2|C08-01 / T08-001 (ports half)|`modules/analytics/ports.ts` — the seven seams of decision 7 with their payload types, fake and throwing implementations|`U-802`|
|3|C08-01 / T08-001 (ingestion half)|`modules/analytics/{schema,events,service}.ts` — the decision-9 validators, the single-live-enrollment class resolution, `recordEvent` (validate → rate-limit seam → resolve class → insert and project in one transaction)|`U-801`, `U-802`, `I-802`, `I-815`, `I-810` (`BLOCKED`)|
|4|C08-01 / T08-002 (projection half)|`modules/analytics/progress.ts` — the pure reducer of decision 10 and the upsert inside `recordEvent`'s transaction|`U-803`, `I-803`|
|5|C08-01 / T08-002 (read half)|`getStudentProgress` (decision 11) and `getWeakTopics` (decision 15) in `service.ts` and the `index.ts` export|`U-804`, `U-811`, `I-804`, `I-812`, `I-814`|
|6|C08-02 / T08-003|`modules/analytics/heatmap.ts` and `getClassHeatmap` with the `getClassScope` predicate|`U-805`, `U-806`, `U-813`, `I-805`, `I-806`|
|7|C08-03 / T08-004|`modules/analytics/export.ts` and `exportAttemptsCsv` with the audit row and the refusal legs|`U-807`, `U-808`, `U-809`, `U-814`, `I-807`, `I-808`, `I-809`|
|8|C08-04 / T08-005|`getEvaluationHistory` and the `RD-ANALYTICS-01` rows of the delta|`U-810`, `I-811`|
|9|C08-05 / T08-006|`modules/admin/{usage,index}.ts` and `admin.getAiUsage`|`U-812`, `I-813`|
|10|docs half (spans all)|the two specification instances and every document row of decision 17|file audit of §9|
|11|closure preparation|the whole §7 suite, `docs/13-reports/M08-TEST-REPORT.md`, the `TASKS.md`/`PROGRESS.md`/`IMPLEMENTATION-LOG.md` rows and `G9 (M08)`|`AC-01`..`AC-15`|

Steps 1 and 2 are the only two prerequisites: step 3 needs both, steps 4 and 5 follow step 3 in
order, and steps 6, 7, 8 and 9 need nothing beyond steps 1 and 2, so they may run in any session
order or in parallel. No session implements two chapters (`9_plan_implementation.md` token
efficiency). The task → requirement → test → criterion map is fixed and identical to
`TASK-BREAKDOWN.md` §3 and `TEST-PLAN.md` §5:

| Task | Chapter | Requirement | Tests | Criterion |
|:---|:---|:---|:---|:---|
|T08-001|C08-01|FR-ANALYTICS-003|U-801, U-802, I-801, I-802, I-810, I-815|AC-01, AC-02|
|T08-002|C08-01|FR-ANALYTICS-001|U-803, U-804, U-811, I-803, I-804, I-812, I-814|AC-02, AC-03, AC-04, AC-05, AC-13|
|T08-003|C08-02|FR-ANALYTICS-002|U-805, U-806, U-813, I-805, I-806|AC-06, AC-07, AC-08, AC-15|
|T08-004|C08-03|FR-ANALYTICS-004|U-807, U-808, U-809, U-814, I-807, I-808, I-809|AC-09, AC-10, AC-11|
|T08-005|C08-04|FR-ANALYTICS-005|U-810, I-811, E-801|AC-12|
|T08-006|C08-05|FR-ADMIN-004|U-812, I-813|AC-14|

Every one of the fourteen `U-` ids and the fifteen `I-` ids appears in exactly one row above.
`E-801` is recorded `DEFERRED` on T08-005 (one journey covers the progress view and the reopened
evaluation); `E-802` and `E-803` belong to chapters C08-02 and C08-03 (`CHAPTER-MAP.md` §4) and to
`AC-07` / `AC-09`, because a Playwright journey needs the page M00 has not scaffolded. All three are
`DEFERRED` and never gate `G9`.

## 5. Implementation Order

1. **Schema, enums and migration (step 1; C08-01 / T08-001 schema half).**
   `platform/db/schema/analytics.ts` declares the enum `event_type`
   (`module_open`, `section_view`, `module_complete`, `simulation_interaction`, `tutor_question`,
   `assessment_start`, `assessment_submit`, `flashcard_review`; append-only,
   `DATABASE-CONSTRAINTS.md` §2) and the enum `progress_status` (`not_started`, `in_progress`,
   `completed`; monotone within a module), then the two tables of decision 5 as
   `DATA-DICTIONARY.md` §8 defines them. Checks: `duration_seconds is null or duration_seconds >= 0`;
   `reading_seconds >= 0`; `status <> 'completed' or completed_at is not null`. Unique
   `student_progress_key (student_id, module_id)` — full, not partial. The five indexes of
   decision 6 verbatim and no sixth. Parent tables (`users`, `classes`, `learning_modules`) are
   foreign-key targets only: no M08 file runs SQL against a foreign table and no other module is
   imported except through its `index.ts` (`MODULE-MAP.md` §4.1, §4.2). Then generate the migration
   and apply it **twice** to a disposable Neon branch (`DATABASE-MIGRATION.md`): the second run is a
   no-op and no foreign table is altered. If M02 has already created either table (`R-801`), the
   migration is diff-only and never rewrites what exists.
2. **Ports (step 2; C08-01 / T08-001 ports half).** `modules/analytics/ports.ts` declares exactly
   the seven seams of decision 7 with the payload types `AttemptFact`, `ItemFact`, `ProviderUsage`
   and `QuotaRow`, a recording fake per port and a throwing variant per port. If
   `modules/classes` (M01), `modules/learning` (M02), `modules/assessment` (M05),
   `modules/ai-feedback` (M06), `modules/ai-tutor` (M07) or `modules/ai-core` (M04) exist at
   execution time, each port is implemented as a thin adapter over their exported functions and
   every signature delta is recorded in the milestone test report (`R-806`).
3. **Event ingestion (step 3; C08-01 / T08-001 ingestion half).** `modules/analytics/schema.ts` holds
   the Zod validators of decision 9 (`event_type` membership, the `simulation_key` and `module_id`
   conditional requirements, the `payload` bound: ≤ 8 top-level keys, scalars or arrays of scalars,
   strings ≤ 256 characters, canonical size ≤ 2 KB, `duration_seconds` 0..86400).
   `modules/analytics/events.ts` resolves `class_id` by the single-live-enrollment rule and builds
   the row. `service.recordEvent(actor, input, deps)` runs the decision-9 pipeline in order —
   validate → `RateLimitPort.consume({ bucket: 'event_ingestion', limit: 60, windowSeconds: 60 })` →
   resolve class → insert the event and project in one transaction — and a refusal at any point
   writes no row of either table. `modules/analytics/policy.ts` holds the pure predicates the
   validators and the service share.
4. **Projection (step 4; C08-01 / T08-002 projection half).** `modules/analytics/progress.ts`
   exports the pure reducer of decision 10 — `(currentRow | null, event) → nextRow` — and the upsert
   that applies it inside `recordEvent`'s transaction with the atomic
   `reading_seconds = student_progress.reading_seconds + excluded.reading_seconds` and the
   `coalesce` rules of decision 10. The reducer is dependency-free, so `U-803` proves the
   arithmetic, the ordering of status transitions and the idempotent completion without a database.
5. **Progress view and weak topics (step 5; C08-01 / T08-002 read half).**
   `getStudentProgress(actor, {}, deps)` composes the decision-11 response from the caller's own
   `student_progress` rows, `LearningPort.listModulesForStudent` per enrolled class,
   `AssessmentPort` for the attempts and `AiTutorPort.getConsultationCounts`; every source call is
   actor-scoped. `getWeakTopics(actor, { studentId, classId }, deps)` implements decision 15 over the
   class's `submitted`/`expired` attempts of that student, with `answered >= 3` and
   `masteryPercent < 75`, ascending by percentage then tag, `[]` when nothing qualifies; the
   predicate is the student themselves or the owning teacher, never an admin.
6. **Heatmap (step 6; C08-02 / T08-003).** `modules/analytics/heatmap.ts` is pure: it takes the
   `AttemptFact[]` of the scope and returns the grid of decision 12 — cells keyed
   `(topic, indicator)` with `wrongCount/answeredCount`, row shares and `unansweredCount`, the
   column order by class-wide `wrongCount` then `indicatorCode`, the row order by share then tag,
   the item order by assessment type, assessment id and `orderIndex`, the summary line with
   `insufficientData = attempts < 5`, and the `items` drill-down with per-option counts and the
   distractor diagnosis. `getClassHeatmap(actor, input, deps)` resolves the class through
   `ClassesPort.getClassScope` (teacher owner or admin, one uniform `FORBIDDEN`), then requests the
   attempt facts with `statuses: ['submitted','expired']` and `closedOnly: true`, so an attempt of an
   open assessment never reaches a cell. The window is `from`/`to` on
   `coalesce(submittedAt, expiresAt)`, both or neither, `from < to`, ≤ 366 days.
7. **CSV export (step 7; C08-03 / T08-004).** `modules/analytics/export.ts` is pure: the
   decision-13 validation (`format` absent or `csv`, `from < to`, ≤ 366 days), the row ordering, the
   14-column header, the RFC-4180 quoting, CRLF line endings, the BOM, the two-decimal rendering,
   the compact `item_results` JSON ordered by `orderIndex` with `label: null` for an unanswered
   item, and the per-export anonymiser (`student_ref` = the first 8 bytes of
   `sha256(salt || student_id)` in lowercase hex, with 32 random salt bytes generated once per call).
   `exportAttemptsCsv(actor, input, deps)` resolves the class through `ClassesPort.getClassScope`
   (teacher owner or admin; unknown and foreign classes return the same `FORBIDDEN` with no body and
   no audit row), consumes `RateLimitPort` with `bucket: 'export'`, limit 5 and a 3600-second window
   from `EXPORT_LIMIT_PER_HOUR`, requests the attempt facts with `statuses:
   ['submitted','expired']` and `closedOnly: true`, serialises, writes exactly one `export.attempts`
   audit row with `{ class_id, from, to, attempt_count }` and logs the start and the end of the
   handler for `P-04`. The function returns `{ filename, contentType, body }`; the adapter that sets
   the HTTP headers is deferred (decision 18).
8. **Evaluation history (step 8; C08-04 / T08-005).** `getEvaluationHistory(actor, { limit? }, deps)`
   reads `AiFeedbackPort.listEvaluationsForStudent` with the clamped limit (1..50, default 20),
   orders as decision 14 fixes it and maps each stored evaluation to the history row, including
   `weakTopics` as an array of strings and `hasRemedial`. Ownership is the caller's own rows; no
   other student's evaluation can appear. M08 adds no detail read: reopening uses M06's stored row
   through the existing `RD-ASSESS-04` page.
9. **Admin AI usage view (step 9; C08-05 / T08-006).** `modules/admin/usage.ts` is pure: the
   per-provider aggregation and ordering of decision 16, the `failures` and `quotaBlocked`
   classification, the three quota flags with their boundary rules, the totals, the ≤ 366-day range
   validation and the admin-only predicate. `admin.getAiUsage(actor, input, deps)` reads
   `AiCorePort.getUsageSummary(actor, { from, to })` and maps it; no currency figure, no question
   text and no narrative is ever computed or returned.
10. **Documentation half (step 10; spans all chapters).** The two specification instances of
    decision 17 and every document row of §9. No chapter is complete until its rows are written.
11. **Closure preparation (step 11).** The full §7 suite, `docs/13-reports/M08-TEST-REPORT.md`
    (which creates `docs/13-reports/`), the `TASKS.md` §M08 status, `PROGRESS.md` §1/§2,
    `IMPLEMENTATION-LOG.md` and `G9 (M08)`.

The ordered constraints are the two above: step 3 requires steps 1 and 2; steps 4 and 5 require
step 3; steps 6, 7, 8 and 9 require steps 1 and 2 only and are independent of one another.

## 6. Files Expected

| File | Chapter | Purpose |
|:---|:---|:---|
|`platform/db/schema/analytics.ts`|C08-01|the two enums, the two tables, the three checks, the full unique, the FK delete rules and the five indexes|
|`platform/db/migrations/<NNNN>_analytics.sql` + `meta/`|C08-01|the generated migration, applied twice idempotently|
|`modules/analytics/schema.ts`|C08-01|the Zod validators of decision 9|
|`modules/analytics/ports.ts`|C08-01|the seven port types with the fake and throwing implementations of `TEST-PLAN.md` §2|
|`modules/analytics/events.ts`|C08-01|class resolution and event row construction|
|`modules/analytics/progress.ts`|C08-01|the pure projection reducer of decision 10 and the upsert|
|`modules/analytics/policy.ts`|C08-01|the shared pure predicates (event requirements, range validation, ownership helpers)|
|`modules/analytics/heatmap.ts`|C08-02|the pure heatmap aggregation of decision 12|
|`modules/analytics/export.ts`|C08-03|the pure validation, serialiser and anonymiser of decision 13|
|`modules/analytics/service.ts`|C08-01..C08-04|`recordEvent`, `getStudentProgress`, `getWeakTopics`, `getClassHeatmap`, `exportAttemptsCsv`, `getEvaluationHistory` — each `(actor, input, deps)`|
|`modules/analytics/index.ts`|C08-01..C08-04|the exported module surface of decision 8|
|`modules/admin/usage.ts`|C08-05|the pure usage aggregation, flags and range validation of decision 16|
|`modules/admin/index.ts`|C08-05|the `getAiUsage` export beside the existing admin contract|
|`tests/unit/analytics/{events,projection,progress,weaktopics}.test.ts`|C08-01|`U-801`..`U-804`, `U-811`|
|`tests/unit/analytics/heatmap.test.ts`|C08-02|`U-805`, `U-806`, `U-813`|
|`tests/unit/analytics/export.test.ts`|C08-03|`U-807`..`U-809`, `U-814`|
|`tests/unit/analytics/history.test.ts`|C08-04|`U-810`|
|`tests/unit/analytics/usage.test.ts`|C08-05|`U-812`|
|`tests/integration/analytics/{schema,projection}.test.ts`|C08-01|`I-801`..`I-804`, `I-810`, `I-812`, `I-814`, `I-815`|
|`tests/integration/analytics/heatmap.test.ts`|C08-02|`I-805`, `I-806`|
|`tests/integration/analytics/export.test.ts`|C08-03|`I-807`..`I-809`|
|`tests/integration/analytics/history.test.ts`|C08-04|`I-811`|
|`tests/integration/analytics/usage.test.ts`|C08-05|`I-813`|
|`tests/e2e/analytics.spec.ts`|all|`E-801`..`E-803`, `DEFERRED` to the M00 scaffold (decision 18)|
|`docs/09-specifications/ANALYTICS-DASHBOARD-SPEC.md`|C08-01, C08-04|the progress view and the evaluation history specification instance|
|`docs/09-specifications/ANALYTICS-EXPORT-SPEC.md`|C08-02, C08-03, C08-05|the heatmap, the CSV export and the admin usage view specification instance|

## 7. Required Tests

Unit (`node --test`, no network, no database, files under `tests/unit/analytics/`; the full
acceptance text lives in `TEST-PLAN.md` §5):

|ID|Asserts|Requirement|
|:---|:---|:---|
|U-801|event validation: the eight types accepted; an unknown type refused `VALIDATION_FAILED`; `simulation_key` required for `simulation_interaction` and refused for the other seven; `duration_seconds` −1 and 86401 refused, 0 and 86400 accepted; a payload over 2 KB, nine top-level keys, a nested object and a non-scalar array member each refused|FR-ANALYTICS-003, `SEC-VAL-01`, `SEC-VAL-02`|
|U-802|class resolution: exactly one live enrollment in the module's subject → that `classId`; zero → `null`; two → `null`, never a guess|decision 9|
|U-803|projection reducer: two `section_view` events accumulate `reading_seconds`; `first_opened_at` set once; `not_started` → `in_progress`; `module_complete` sets `completed` with `completed_at`; a second `module_complete` leaves `completed_at` unchanged; a later `module_open` does not downgrade a completed row|decision 10|
|U-804|progress assembly: modules, attempts and totals from the fakes; a fact row belonging to another student, injected through a hostile fake, never appears in the response|FR-ANALYTICS-001|
|U-805|heatmap arithmetic: cell = `wrongCount/answeredCount` per (topic, indicator); row share = `wrongCount(topic)/answeredCount(topic)`; an item with two indicators increments two cells; unanswered items counted separately and excluded from `answeredCount`; row, column and item ordering as decision 12 fixes them|FR-ANALYTICS-002|
|U-806|`insufficientData`: four attempts → `true`; five → `false`; an empty class → `true` with empty rows and a zeroed summary|`WIREFRAME-SPEC.md` §10|
|U-807|export validation: `format=json` refused; `from` equal to or after `to` refused; a 367-day range refused; a 366-day range accepted; a missing `class_id`, `from` or `to` refused|FR-ANALYTICS-004|
|U-808|CSV serialiser: the exact 14-column header; CRLF after every row including the last; a leading BOM; correct quoting for a title containing a comma, a double quote and a newline; two-decimal score cells; `item_results` ordered with `label: null` for an unanswered item; one row per attempt; the frozen row order|FR-ANALYTICS-004|
|U-809|anonymiser: `student_ref` is 16 lowercase hex characters; one student keeps one identifier inside one export and gets a different one in a second export; a fixture carrying a name, username, NISN, email, chat text and an IP hash yields an output containing none of those strings|SEC-DATA-04, `DATA-LIFECYCLE.md` §7|
|U-810|history mapping: newest first with `id` descending as the tie-break; `limit` absent → 20, 0 → 1, 51 → 50; `weakTopics` passed through as an array of strings; `hasRemedial` true and false|FR-ANALYTICS-005|
|U-811|weak topics: 74 % with three answered included; 75 % excluded; 74 % with two answered excluded; ascending by percentage then tag; empty when nothing qualifies|decision 15, M07's obligation|
|U-812|usage aggregation: per-provider totals ordered by `requests` descending then `provider` ascending; `failures` counts `provider_error` and `invalid_output`; `quotaBlocked` counts `quota_blocked`; the three flags each produced by their boundary case; no field is a price; a 367-day range refused|FR-ADMIN-004, `AI-COST-AND-RATE-LIMIT.md` §2, §4|
|U-813|closure gating: an attempt whose `assessmentClosed` is false is excluded from the cells and the rows while an otherwise identical closed attempt is included|`DATA-DICTIONARY.md` §6, RD-ASSESS-03|
|U-814|window scope: an attempt outside the window excluded; an attempt with a null `submittedAt` using `expiresAt` for the window test and rendering an empty `submitted_at` cell|FR-ANALYTICS-004|

Integration (Vitest plus a disposable Neon branch, port fakes, fixed clock; `NOT RUN` at plan
time):

|ID|Asserts|Requirement|
|:---|:---|:---|
|I-801|schema audit: both enums, both tables, the three checks, the full unique, the FK delete rules and the five indexes exist; the migration applies twice idempotently; no foreign table is altered|decisions 5, 6|
|I-802|transaction atomicity: a forced projection failure leaves neither the `learning_events` row nor the `student_progress` change|`DATABASE-DESIGN.md` §10|
|I-803|projection against stored rows: reading seconds, `first_opened_at`, status transitions and idempotent completion on a real branch|FR-ANALYTICS-001, FR-ANALYTICS-003|
|I-804|progress isolation: another student's modules and attempts never appear for a student actor|FR-ANALYTICS-001, `SEC-DATA-02`|
|I-805|heatmap totals equal the stored `submitted` + `expired` attempt counts of the class and window|roadmap §11 acceptance|
|I-806|closure gating end to end: an open assessment's attempt contributes to no cell and no export row|RD-ASSESS-03|
|I-807|export row scope: `in_progress` and `voided` attempts excluded; the window applied on `coalesce(submitted_at, expires_at)`; one row per attempt for a 12-attempt fixture|FR-ANALYTICS-004|
|I-808|ownership: a foreign class returns `FORBIDDEN` with no body and no audit row; the owning teacher and an admin both succeed; an unknown class id returns the same `FORBIDDEN`|A-11, SEC-DATA-03|
|I-809|audit: exactly one `export.attempts` row per successful export with `{ class_id, from, to, attempt_count }`; zero rows after a refused export|SEC-AUDIT-01, SEC-RATE-05|
|I-810|rate limits (`BLOCKED`, owner M11): the 61st event in a minute returns `RATE_LIMITED` with `retry_after_seconds`; the 6th export in an hour returns `RATE_LIMITED` with no audit row|SEC-RATE-05, `R-805`|
|I-811|evaluation history isolation and ordering against stored `ai_evaluations` rows|FR-ANALYTICS-005|
|I-812|weak topics against stored `student_answers` rows for the class, including the three-answered floor|decision 15|
|I-813|usage aggregation against stored `ai_calls` and `ai_quotas` rows, including the quota flags|FR-ADMIN-004|
|I-814|demo-seed read: the seed's 12 attempts, 8 evaluations and ≈300 events produce non-empty progress, heatmap and history results; `student_progress` and `simulation_attempts` are not seeded|`SEED-DATA-STRATEGY.md` §4|
|I-815|FK delete rules: deleting a student cascades both of the student's tables; deleting a class nulls `learning_events.class_id`; deleting a module cascades `student_progress` and nulls `learning_events.module_id`|`DATABASE-CONSTRAINTS.md` §3|

E2E (Playwright, `DEFERRED` — §2 and `TEST-PLAN.md` §4):

|ID|Asserts|Requirement|
|:---|:---|:---|
|E-801|student: the dashboard shows accumulated reading time, simulation interactions and every submitted attempt with score and date; a past evaluation reopens unchanged|FR-ANALYTICS-001, FR-ANALYTICS-005|
|E-802|teacher: `/guru/peta` renders the topic-by-indicator grid for one class and a clicked cell lists the items that produced it|FR-ANALYTICS-002|
|E-803|teacher: `/guru/ekspor` downloads a CSV that opens with the fixed header and one row per attempt|FR-ANALYTICS-004|

The unit suite runs now (`node --test tests/unit/analytics/`); the integration suite needs Vitest and
a disposable Neon branch, both absent at plan time, so `I-801`..`I-815` are `NOT RUN` with their
future command (`TEST-PLAN.md` §4) and `I-810` is additionally `BLOCKED`; the e2e suite is
`DEFERRED` to the M00 scaffold. No test is reported as passed at plan time: `docs/13-reports/` does
not exist yet, so `M08-TEST-REPORT.md` is created at closure (step 11).

## 8. Definition of Done

1. The five chapters of §3 are complete in order, each on its own verification of §4.
2. The whole §7 suite is green with the ports faked: `U-801`..`U-814`, `I-801`..`I-815` with `I-810`
   reported `BLOCKED` with owner M11.
3. The migration applies to a fresh disposable branch and re-applies idempotently, altering no
   foreign table (`I-801`).
4. `AC-01`..`AC-15` of `ACCEPTANCE-CRITERIA.md` §1 each hold with their evidence test.
5. `learning_events` stays append-only; `student_progress` holds one row per (student, module) with
   an idempotent completion that coexists with M02's write (`U-803`, `I-803`, `I-815`).
6. Every source call of every read function is actor-scoped: no foreign student, class or attempt
   reaches a response or a CSV (`U-804`, `I-804`, `I-808`, `I-811`, `I-812`).
7. No answer key and no distractor diagnosis of a non-closed assessment reaches the heatmap, the
   export or any student payload (`U-813`, `I-806`).
8. The export is a UTF-8-with-BOM, CRLF, 14-column CSV with one row per in-scope attempt, anonymised
   by a per-export salted hash, and it writes exactly one `export.attempts` audit row on success and
   none on refusal (`U-808`, `U-809`, `I-807`, `I-808`, `I-809`).
9. The seven ports are declared, faked and injected; no M08 file runs SQL against a foreign table
   and no M08 file imports another module's internal path (`MODULE-MAP.md` §4.1, §4.2).
10. The two specification instances of decision 17 exist and cite frozen identifiers only; the §9
    delta is applied in full and every document listed as unchanged is unchanged byte for byte.
11. `docs/13-reports/M08-TEST-REPORT.md` exists with one row per test id and the evidence of
    `TEST-PLAN.md` §3; `PROGRESS.md` §1/§2 and `IMPLEMENTATION-LOG.md` are updated; `G9 (M08)` is
    signed by the human owner.

## 9. Documentation Updates

The rows of decision 17, each with its driver. Every row is executed during M08's implementation,
never at plan time.

| Document | Change | Driver |
|:---|:---|:---|
|`DATA-DICTIONARY.md` §8|the eight `event_type` literals and the two `learning_events`/`student_progress` notes restated where readers look for them (`DATABASE-CONSTRAINTS.md` §2 points here and the values live only in `DATABASE-DESIGN.md` §7)|`R-812`|
|`DATABASE-CONSTRAINTS.md` §2|the pointer that sends readers to `DATA-DICTIONARY.md` for the eight `event_type` values|`R-812`|
|`DATABASE-CONSTRAINTS.md` §4|`student_progress_key` restated as the full unique it is, replacing M02's "partial" wording|decision 6, `R-802`|
|`API-SPEC.md` §9|`OP-ANALYTICS-02` roles become "teacher (owner), admin (any)"; one sentence recording the anonymised `student_ref`|decision 13|
|`API-SPEC.md` §11|the `RD-ANALYTICS-01` row (student, `/siswa/umpan-balik`, own evaluations only)|decision 14|
|`API-ENDPOINT-MAP.md` §1, §6|the `RD-ANALYTICS-01` row in §6's read-surface index; §1's count `13` becomes `14` and the "sixty-three indexed entries" sentence becomes sixty-four, recomputed **from the file at execution time**. No operation row is added: `admin.getAiUsage` is a module function behind `RD-ADMIN-01`, not a new operation|decisions 13, 14|
|`AUTH-RBAC.md` §4, §5|the `OP-ANALYTICS-02` admin cell `no` → `yes` with its condition cell widened to "owner teacher, or any admin"; the `RD-ANALYTICS-01` row (`no`/`no`/`own`); §5's "Teacher exports" row gains the admin variant and one sentence states the predicate of the two module functions without an HTTP id (`getWeakTopics`, `getEvaluationHistory`)|decisions 13, 14, 15|
|`MODULE-MAP.md` §1, §2, §3, §4|the `analytics` dependency row gains `classes`; the graph gains `analytics --> classes`; §3 gains `getWeakTopics()` and `getEvaluationHistory()` on `analytics` and `getAiUsage()` keeps its row; the contract additions `classes.getClassScope()`, `assessment.getClassAttemptFacts()`, `assessment.isClosed()`, `ai-feedback.listEvaluationsForStudent()`, `ai-tutor.getConsultationCounts()` and `ai-core.getUsageSummary()`|decision 7|
|`SITEMAP.md` §1, §2.1, §3|the `/siswa/umpan-balik` row with `RD-ANALYTICS-01`; the nav item whose destination becomes `/siswa/umpan-balik`; the `/siswa` note that it reads progress; `/guru/peta` and `/admin/ai` unchanged except read-source wording|decision 14|
|`DATA-LIFECYCLE.md` §7|the Handling row records that the application stores no salt and no mapping|decision 13, `R-807`|
|`docs/09-specifications/ANALYTICS-DASHBOARD-SPEC.md` (new)|`FEATURE-SPEC-TEMPLATE.md` instance: the progress view and the evaluation history|roadmap §11|
|`docs/09-specifications/ANALYTICS-EXPORT-SPEC.md` (new)|`FEATURE-SPEC-TEMPLATE.md` instance: the heatmap, the CSV export and the admin usage view|roadmap §11|
|`TASKS.md` §M08, `PROGRESS.md` §1/§2, `IMPLEMENTATION-LOG.md`|task status, the milestone row, the `G9 (M08)` row, the chronological entry|closure|

Unchanged and asserted byte-identical: `PRD.md`, `USER-STORIES.md`, `SUCCESS-METRICS.md`,
`SCOPE.md`, `SECURITY-CHECKLIST.md` (SEC-DATA-03, SEC-DATA-04, SEC-RATE-05, SEC-AUDIT-01 and
SEC-AUDIT-02 already cover M08 — never renumbered), `ENVIRONMENT-VARIABLES.md` (no new key;
`EXPORT_LIMIT_PER_HOUR` exists), `INDEXING-STRATEGY.md` §7 (all five indexes already listed),
`WIREFRAME-SPEC.md` §10, `COMPONENT-INVENTORY.md` (CMP-62..CMP-66 already exist),
`DATABASE-DESIGN.md`, `ERD.md`, `TEST-PLAN.md` §2 (the M08 suite row already reads "aggregation
correctness + CSV shape + ownership").

## 10. Gate and Approval

**`G9 (M08)`** (milestone exit, `MILESTONE-ROADMAP.md` §1; roadmap §11's "Gate at exit: G5" is
stale — decision 1). The human signs it when §8 holds: the §7 suite green with the ports faked and
`I-810` recorded `BLOCKED` with owner M11, the migration applied twice and idempotent, the
projection idempotent and coexisting with M02's completion write, every read actor-scoped and no key
of an open assessment disclosed, the CSV shape and the anonymisation verified, exactly one audit row
per successful export and none on refusal, the seven ports faked and injected with no direct SQL
against a foreign table, the two specification instances written, the §9 delta limited to the
approved rows, and `docs/13-reports/M08-TEST-REPORT.md` present. `PROGRESS.md` §1 `M08` then moves
to DONE and §2 gains the `G9 (M08)` row with that report as the decision artifact; the workflow
`G9` row of `PROGRESS.md` §2 is a different gate and is not touched.

No chapter starts before this plan set is approved (`G10`, `GOVERNANCE.md` §4). The deferrals that
do not block `G9` are `E-801`..`E-803`, the export route adapter, the `action:analytics.recordEvent`
adapter, every `app/**` surface, `components/analytics/**` (CMP-62..CMP-66), the `P-04` measurement
and the `SM-01`/`SM-02`/`SM-04`/`SM-05`/`SM-06` readouts — each with an owner and a date in §2 and
`TEST-PLAN.md` §4. `I-801`..`I-815` must run before `G9` is signed except `I-810`, which is
`BLOCKED` on a rate limiter owned by M11.

---

Status: APPROVED (pending human decision on this proposal)
Owner: Research Student
Last Updated: 2026-12-08