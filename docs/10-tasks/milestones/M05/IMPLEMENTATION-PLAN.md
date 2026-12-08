# M05 — Assessment Implementation Plan

Milestone: M05 — Assessment (G6 at exit)
Stage: 9 — Implementation Planning (prompt `9_plan_implementation.md`)
Scope: teacher-authored multiple-choice assessment with a diagnosed distractor per wrong
option, publication to one class, server-tracked attempts with one active attempt per student,
deterministic server scoring, review windows and per-item distribution
(`MILESTONE-ROADMAP.md` §8). Builds `modules/assessment`
(`authorItem`, `publishAssessment`, `startAttempt`, `submitAttempt`, `scoreAttempt`,
`reviewAttempt`, `grantRetake`; `MODULE-MAP.md` §5), the assessment-owned schema and
migration, and the three specification instances of §9.
Related: `MILESTONE-ROADMAP.md` §8, `TASKS.md` §M05 (T05-001..T05-010), `PRD.md` §3.5,
`API-SPEC.md` §7 (OP-ASSESS-01..10), §11 (RD-ASSESS-01..04), §12, `AUTH-RBAC.md` §4, §5, §6,
§10, `MODULE-MAP.md` §1, §5, `DATA-DICTIONARY.md` §6, `DATABASE-CONSTRAINTS.md` §2, §4, §5,
§7, §8, `DATABASE-DESIGN.md` §5, §7, §10, §11, `INDEXING-STRATEGY.md` §5, `DATA-FLOW.md` §5,
`SDD.md` §9, §11, `AI-ASSESSMENT-SPEC.md` §1, §5, §6, `PROJECT-STRUCTURE.md` §1, §2, §5,
`TEST-STRATEGY.md` §3, §5, `TEST-PLAN.md` §2, `CURRICULUM-MAPPING.md` §1, §3,
`SEED-DATA-STRATEGY.md` §3, §4.

**Decision for implementer:**

1. **Exit gate `G6`.** `MILESTONE-ROADMAP.md` §1 says `G6`; §8 says "Gate at exit: G4", which
   is M03's consumed gate (`PROGRESS.md` §2, signed off 2026-12-07). Follow §1; the §8 literal
   is a typo (same resolution class as M02's `FR-ADMIN-003` and M04's §1 `G5` vs §7 "G3").
2. **Ten tasks, `T05-001..T05-010`.** `TASKS.md` §M05 is the working register; the roadmap §8
   literal "T05-001..T05-016" is a stale count. Chapter→task mapping is complete in §4 and
   `CHAPTER-MAP.md` §1/§4.
3. **Independently executable (D3).** No `package.json`, `node_modules`, `platform/`, `app/`,
   `modules/{identity,classes,learning}` exists; M00/M01/M02 are NOT STARTED and M04 is not
   built. M05 therefore owns the Drizzle schema and generated migration of its eight tables;
   FK targets (`users`, `classes`, `learning_modules`) are declared and never imported, and
   integration fixtures create the parent rows. The publication transaction's notification
   write is the `notifications` module contract `notifyAssessmentPublished(tx, …)` (M10),
   injected in tests. If a parent milestone has run by execution time, generate a diff-only
   follow-up migration instead of creating the table.
4. **One additive column, proposed for approval (`R-508`).** `OP-ASSESS-09`'s same-key /
   different-key distinction has no storage in `DATA-DICTIONARY.md` §6. M05 adds
   `assessment_attempts.submit_idempotency_key text?` (check: null or 16–64 chars) and updates
   the two data documents in §9. Refusal fallback: every repeat submission returns the stored
   result with `CONFLICT`, recorded `PARTIAL` on FR-ASSESS-009 and AC-06.
5. **Runner and validation core.** Unit suites are `node:test` + `node:assert/strict`
   `.test.ts` files run by `node --test` (M03's executed convention; no dependency install
   exists). Boundary validation is pure dependency-free code in `modules/assessment/schema.ts`
   with a `{ ok: true, value } | { ok: false, errors }` contract that the M00 scaffold's Zod
   wrapper delegates to (M04 C04-04 precedent).
6. **Topic-tag vocabulary.** The seven slugs of `SEED-DATA-STRATEGY.md` §3, frozen as
   `APPROVED_TOPIC_TAGS` (`D6`); `DATA-DICTIONARY.md` §6's "six curriculum topics" prose is
   corrected in §9.
7. **Ownership.** `assessment` owns eight tables (`D7`); `MODULE-MAP.md` §1's six-table cell is
   corrected in §9.

## 1. Objective

Deliver M05: the `assessment` module — item authoring with a mandatory distractor diagnosis,
one of three immutable assessment types, publication and scheduling to exactly one class,
single-active server-tracked attempts with server-clock expiry, one deterministic scoring
function over stored answer rows, review gating by closure, retake approval, a teacher question
bank and a per-item correctness distribution. Every item of FR-ASSESS-001..010 has a passing
test; no score, percentage or correctness value is derived on the client
(`NFR-DATA-001`), and no answer key crosses the boundary for an open attempt
(`NFR-SEC-002`, `SDD.md` §9.1, `A-10`).

## 2. Scope in and Out

|In scope|Out of scope|
|:---|:---|
|`modules/assessment/{schema,policy,scoring,service,index}.ts` and the module-boundary types|any AI call, prompt, evaluation or remedial set (`ai-feedback`, M06)|
|Eight assessment-owned tables, four enums, their checks, partial/unique indexes and one generated migration (`D7`, `INDEXING-STRATEGY.md` §5)|the `notifications` table, its migration and its read surface (M10); M05 only calls `notifyAssessmentPublished(tx, …)`|
|OP-ASSESS-01..10 service functions with ownership predicates and audit rows|`app/**` pages for RD-ASSESS-01..04, `components/assessment/*`, the timer island and Playwright journeys — DEFERRED to the M00 scaffold (`R-507`)|
|RBAC/ownership enforcement inside each module function (`AUTH-RBAC.md` §5, §6), `must_change_credential` refusal (`A-08`)|`requireRole` itself and the session/identity implementation (M01); M05 receives the actor|
|Pure validators for every documented bound of §7|rate-limit counters themselves (`platform/config/limits.ts`, M00/M01); M05 declares the buckets it consumes|
|Unit, integration and tamper suites (`TEST-STRATEGY.md` §3, §5)|demo seed rows for assessments/attempts (`SEED-DATA-STRATEGY.md` §4, M14); M05 uses test fixtures|
|Three specification instances (§9)|`PROJECT-STATUS.md` gate rows other than M05's own cell|

## 3. Chapters

C05-01 Assessment schema, item authoring and diagnosis validation (FR-ASSESS-001..003) ·
C05-02 Publication and scheduling to one class (FR-ASSESS-004) · C05-03 Attempt lifecycle:
start, expiry, submit, void, retake (FR-ASSESS-005, 009) · C05-04 Deterministic server scoring
(FR-ASSESS-006) · C05-05 Review before and after closure with answer-key projection
(FR-ASSESS-007, NFR-SEC-002) · C05-06 Question bank filters/reuse and per-item distribution
(FR-ASSESS-008, 010). Boundaries, entry/exit conditions and files: `CHAPTER-MAP.md`.

## 4. Tasks

|Task|Chapter|Requirement|Deliverable|
|:---|:---|:---|:---|
|T05-001|C05-01|FR-ASSESS-001–003|eight tables + four enums + checks/uniques/indexes + generated migration applied to a disposable branch|
|T05-002|C05-01|FR-ASSESS-001, 002|`saveMeta`/`saveQuestion`/`saveOptions`/`deleteQuestion` with draft gate and diagnosis rule|
|T05-003|C05-02|FR-ASSESS-004|`publishAssessment` (S-07 validation, `published_at`, notification contract, idempotent) + `closeAssessment`|
|T05-004|C05-03|FR-ASSESS-005|`startAttempt`, `getAttemptState`, `voidAttempt`; single-active + server-clock expiry|
|T05-005|C05-03|FR-ASSESS-009|`submitAttempt` idempotency + `grantRetake` and approval consumption (S-10)|
|T05-006|C05-04|FR-ASSESS-006|`scoreAttempt` — one function over stored rows, integer-hundredths arithmetic|
|T05-007|C05-05|FR-ASSESS-007, NFR-SEC-002|`reviewAttempt` pre/post closure + key projection at the query layer|
|T05-008|C05-06|FR-ASSESS-008|question-bank filter (topic × cognitive level) + `reuseQuestion` clone|
|T05-009|C05-06|FR-ASSESS-010|`getItemDistribution` per-item counts and shares|
|T05-010|spans C05-03..C05-05|NFR-DATA-001|tamper suite: response payload never becomes a score; stored value wins|

## 5. Implementation Order

1. **Schema and enums (C05-01, T05-001).** `platform/db/schema/assessment-items.ts`
   (`assessment_type`, `assessment_status`, `cognitive_level` and the four item tables) and
   `platform/db/schema/assessment-attempts.ts` (`attempt_status`, the four lifecycle tables),
   exactly as `DATA-DICTIONARY.md` §6 and `DATABASE-CONSTRAINTS.md` §2, §3, §4, §5 specify —
   including `question_options_one_correct` (partial unique on `is_correct`), the
   `(assessment_id, order_index)` and `(question_id, label)` uniques, the
   `assessment_attempts_one_open` partial unique on `status = 'in_progress'`,
   `assessment_results_attempt_key`, `retake_approvals_pending_key`, and the
   `submit_idempotency_key` check of decision 4 — then generate and apply the migration to a
   disposable Neon branch (`DATABASE-MIGRATION.md`). Enums are Postgres enum types, never
   app-level constants.
2. **Validators (C05-01, T05-002).** `modules/assessment/schema.ts`: `parseSaveMeta`,
   `parseSaveQuestion`, `parseSaveOptions`, `parseSubmitAttempt`, `parseGrantRetake`,
   `parseVoidAttempt`, `parseBankFilter`, plus `APPROVED_TOPIC_TAGS` and
   `ALGORITHM_VERSION = 'scoring@1.0.0'`. Bounds are exactly those of §7; each failure names the
   field `path` and a message suitable for a field-level error (`VALIDATION_FAILED`).
3. **Authoring service (C05-01, T05-002).** `saveMeta`/`saveQuestion`/`saveOptions`/
   `deleteQuestion`: teacher must own `assessments.class_id` (`AUTH-RBAC.md` §5), a non-draft
   assessment refuses item writes with `CONFLICT`, `saveOptions` replaces all four options in one
   transaction, `deleteQuestion` renumbers nothing (order lives in `order_index`) and is
   audited (`SEC-AUDIT-01`: `question.delete`). The type is immutable after the first attempt
   (FR-ASSESS-003): `saveMeta` on an assessment with any attempt refuses a type change with
   `CONFLICT`.
4. **Publication and closure (C05-02, T05-003).** One transaction: validate S-07 (≥1 question,
   exactly four options per question, exactly one correct per question), require
   `closes_at > now()`, set `status = 'published'`, `published_at = now()`, call
   `notifyAssessmentPublished(tx, { assessmentId, classId })` and return `notified` as its row
   count; a second call on a published assessment is a no-op returning the stored
   `published_at` and `notified = 0` (`FR-ASSESS-004`, idempotent per OP-ASSESS-05);
   `VALIDATION_FAILED` lists every failing `question_id`. `closeAssessment` sets
   `status = 'closed'` and never touches an in-progress attempt's `expires_at` (OP-ASSESS-06),
   audited (`assessment.close`). Both are audited (`assessment.publish`).
5. **Attempt lifecycle (C05-03, T05-004, T05-005).** `modules/assessment/policy.ts` holds the
   pure predicates: `computeExpiresAt(startedAt, assessment, now)` =
   `min(assessment.closes_at, startedAt + time_limit_seconds)` and `assessment.closes_at` when
   `time_limit_seconds IS NULL`; `isWithinWindow(assessment, now)`; `isClosed(assessment, now)`
   = `status IN ('closed','archived') OR now >= closes_at`; `keysRevealed(assessment, attempt,
   now)` = `isClosed(...) AND attempt.status <> 'in_progress'`; and the attempt state machine
   (`in_progress → submitted | expired | voided`, terminal states immutable). `startAttempt`
   (student actor): not enrolled or assessment not `published` → `NOT_FOUND` (existence is
   confidential, `AUTH-RBAC.md` §5); published but outside the window → `ASSESSMENT_CLOSED`;
   first flip the caller's own `in_progress` attempts with `expires_at <= now()` to `expired`;
   an existing `in_progress` attempt (after that flip) is returned with `outcome: 'existing'` and
   no new row; otherwise insert with `class_id` snapshotted from the assessment (S-09) behind
   the `assessment_attempts_one_open` index, `attempt_number = previous + 1` only when a pending
   `retake_approvals` row exists and is consumed in the same transaction by setting
   `used_by_attempt_id` (S-10, `SELECT … FOR UPDATE` on the approval); with prior attempts and no
   approval → `CONFLICT`. Response: `attempt_id`, `expires_at`, `items` in `order_index` order
   through the projection of step 7, `saved_answers` read from `student_answers` (empty for a
   new attempt). The client never supplies a time (`R-501`). `getAttemptState(actor, {
   assessmentId })` returns `{ attempt_id, assessment_id, status, expires_at }` for the caller's
   latest attempt — the M07 guardrail's single source of truth (`SDD.md` §9.5).
   `submitAttempt` (step 6) and `voidAttempt` (teacher-owned, reason 10–300, audited
   `attempt.void`, result retained with `status = 'voided'`) complete the chapter.

6. **Submission and scoring (C05-03 + C05-04, T05-005, T05-006).** `submitAttempt` locks the
   attempt row (`SELECT … FOR UPDATE`, `DATA-FLOW.md` §5) inside one transaction and branches:
   `status = 'submitted'` → return the stored `assessment_results` row, no write; same presented
   key as the stored `submit_idempotency_key` → replay of that same result; a different key →
   `CONFLICT` carrying the stored result; `now() >= expires_at` with no stored `student_answers`
   → mark `status = 'expired'` and return `ASSESSMENT_CLOSED`; `now() >= expires_at` with stored
   answers → score those rows (the documented "expired after answers were saved" branch); else
   validate `answers` (each `question_id` belongs to this attempt's assessment — S-01 — no
   duplicates, each `selected_option_id` one of that question's options), insert one
   `student_answers` row per item with `is_correct = (selected_option_id = the question's correct
   option id)` and `NULL` when nothing was selected (S-03, check §5), set
   `submit_idempotency_key`, call `scoreAttempt` on the stored rows, insert one
   `assessment_results` row (`assessment_results_attempt_key`), set `status = 'submitted'` and
   `submitted_at`, and return the result. Scoring is the only arithmetic:
   `score = Σ questions.points over correct answers` (with the default `points = 1` this equals
   FR-ASSESS-006's "count of correct answers"), `max_score = Σ questions.points` at scoring time
   (S-02), `correct_count` / `total_count`, `percentage = round(score_hundredths * 10000 /
   max_score_hundredths) / 100`, `algorithm_version = ALGORITHM_VERSION`,
   `computed_at = now()`. All arithmetic is over integer hundredths of a point — floats are never
   added — so a recomputation from the same stored rows is bit-identical (`FR-ASSESS-009`
   idempotency, `NFR-DATA-001`). `grantRetake` (teacher-owned, student enrolled, an attempt
   exists, no pending approval else `CONFLICT`, audited `retake.grant`) inserts the approval row
   behind `retake_approvals_pending_key`.
7. **Review and projections (C05-05, T05-007).** One projection function per surface, each a
   column list — no `SELECT *`, no post-filtering: `projectAttemptItems` returns
   `{ id, label, text_markdown }` per option and `{ id, order_index, stem_markdown, points,
   options }` per item with `is_correct` and `distractor_diagnosis` absent from the SQL
   projection (`API-SPEC.md` §7 note, `SDD.md` §9.1, `AI-ASSESSMENT-SPEC.md` §6 — asserted at
   the query layer, `A-10`); `projectReview` returns the caller's own selections with `options`
   but no key while `keysRevealed` is false, and after closure adds `correct_option_id` plus the
   `distractor_diagnosis` of the option the student chose (only for wrong selections) —
   `FR-ASSESS-007`; `projectTeacherResults` applies the same closure rule for the owning teacher
   (`RD-ASSESS-03` "keys only after the assessment closes"). `reviewAttempt` enforces ownership:
   student = own attempt only (`RD-ASSESS-02`), teacher = own class only.
8. **Bank, reuse and distribution (C05-06, T05-008, T05-009).** `listQuestionBank(actor,
   filter)` filters the teacher's own questions by `topic_tag` and `cognitive_level`
   (`questions_topic_idx`); `reuseQuestion(actor, { sourceQuestionId, targetAssessmentId })`
   copies the stem, topic, level, points, indicators and four options into a draft assessment of
   another of the teacher's classes and returns the new `question_id` — the source row is never
   shared (no duplicate item, FR-ASSESS-008). `getItemDistribution(actor, { assessmentId })`
   groups submitted (not voided) attempts by option and returns, per item, the count and share of
   every option plus an explicit `unanswered` bucket, so the shares sum to the submitted-attempt
   count (`FR-ASSESS-010`, `attempts_heatmap_idx`).
9. **Tamper and acceptance suites (T05-010).** `U-517` proves the read path passes stored values
   through without arithmetic; `I-508` proves a forged payload field cannot change a stored
   score and that a mutated response object cannot change what a fresh read returns
   (`NFR-DATA-001`, `SEC-DATA-01`); `I-511` covers the ownership predicates and `A-08`;
   `I-512` the closure gate and `A-10`.
10. **Documentation and closure (all chapters).** Write the three §9 specification instances,
    apply the four documentation corrections, update `TASKS.md` §M05 rows and `PROGRESS.md` §1
    (§2 for the gate), then the milestone test report in `docs/13-reports/`.

## 6. Files Expected

|File|Chapter|Purpose|
|:---|:---|:---|
|`platform/db/schema/assessment-items.ts`|C05-01|`assessment_type`, `assessment_status`, `cognitive_level` + `assessments`, `questions`, `question_options`, `question_indicators`|
|`platform/db/schema/assessment-attempts.ts`|C05-01|`attempt_status` + `assessment_attempts`, `student_answers`, `assessment_results`, `retake_approvals`|
|`platform/db/migrations/<NNNN>_assessment.sql` (+ `meta/`)|C05-01|generated migration: tables, enums, checks, uniques, partial indexes|
|`modules/assessment/schema.ts`|C05-01|pure validators, `APPROVED_TOPIC_TAGS`, `ALGORITHM_VERSION`|
|`modules/assessment/policy.ts`|C05-03|window, closure, key-reveal and state-machine predicates|
|`modules/assessment/scoring.ts`|C05-04|`scoreAttempt` over stored rows, integer hundredths|
|`modules/assessment/service.ts`|C05-01..06|the ten OP-ASSESS functions with ownership predicates and audit rows|
|`modules/assessment/index.ts`|all|public surface of `MODULE-MAP.md` §5 + `closeAssessment`, `voidAttempt`, `deleteQuestion`, `listQuestionBank`, `reuseQuestion`, `getItemDistribution`, `saveMeta`|
|`tests/unit/scoring/score.test.ts`, `tests/unit/assessment/{schema,policy,projection,bank,distribution}.test.ts`|C05-01..06|U-501..U-517|
|`tests/integration/assessment/*.test.ts`|C05-01..06|I-501..I-515 against a disposable Neon branch|
|`tests/e2e/assess.spec.ts`|C05-05|E-501..E-503 (DEFERRED, `R-507`)|
|`docs/09-specifications/ASSESSMENT-ATTEMPT-SPEC.md`|C05-03|FEATURE-SPEC instance (attempt)|
|`docs/09-specifications/ASSESSMENT-REVIEW-SPEC.md`|C05-05|FEATURE-SPEC instance (review)|
|`docs/09-specifications/ASSESSMENT-API-SPEC.md`|C05-02|API-SPEC instance for OP-ASSESS-01..10|

## 7. Required Tests

Unit (`node --test`, no network, no database): **U-501** exact score and counts with default
points; **U-502** weighted points and 2-decimal rounding over integer hundredths; **U-503**
recomputation idempotence (same rows → identical result object); **U-504** unanswered items earn
zero, stay in `total_count`, leave `correct_count`; empty answer set → `score = 0`,
`percentage = 0.00`; `max_score > 0`; **U-505** `algorithm_version` present and per-item detail
shape; **U-506** `saveMeta` bounds (title 1–120, inverted window, limit 60–14400 or null, type
enum); **U-507** `saveQuestion` bounds (stem 1–2000, points 0.5–10, `order_index > 0`,
`cognitive_level` `c1..c4`, topic in `APPROVED_TOPIC_TAGS`, indicators 1–3 with code 1–64 and
text 1–500); **U-508** `saveOptions` exactly labels A–D once each, exactly one correct, a 10–200
character diagnosis on every incorrect option and none on the correct one; **U-509**
`submitAttempt` payload (key 16–64, foreign `question_id`, duplicate `question_id`, option not
belonging to its question); **U-510** `computeExpiresAt`, `isClosed`, `keysRevealed` truth
tables; **U-511** attempt state-machine transitions; **U-512** no `is_correct` or
`distractor_diagnosis` key or value in a serialized open-attempt projection (`A-10` shape);
**U-513** review projection truth table before and after closure; **U-514** bank filter returns
exactly the matching items; **U-515** distribution counts, shares and the sum invariant;
**U-516** `reuseQuestion` clone shares no row with its source; **U-517** read path passthrough
(no arithmetic outside `scoring.ts`).
Integration (disposable Neon branch, fixed clock, seeded fixture class): **I-501** draft gate and
atomic option replacement; **I-502** constraint enforcement (one correct option, unique order,
unique label, inverted window, diagnosis rule); **I-503** publication validation, notification
contract count, idempotence; **I-504** start insert with computed `expires_at`, snapshot class,
key-free items, `NOT_FOUND`/`ASSESSMENT_CLOSED` branches; **I-505** single active attempt under
concurrent starts; **I-506** server-clock expiry flips the attempt and retake is then required;
**I-507** submit transaction, one result row, replay and `CONFLICT` branches; **I-508** tamper
(forged payload field, mutated response object); **I-509** retake approval, consumption, S-10
attempt numbering; **I-510** void with reason bounds, audit row, retained result, excluded from
the distribution; **I-511** ownership predicates, foreign key isolation, `A-08` refusal;
**I-512** closure gating and `A-10` string scan; **I-513** distribution sums to the submitted
attempt count; **I-514** bank scoping and cross-class reuse; **I-515** one audit row per audited
action (`assessment.publish`, `assessment.close`, `question.delete`, `retake.grant`,
`attempt.void`). E2E (Playwright, DEFERRED to the M00 scaffold): **E-501** author → publish →
attempt → submit → review (score equals the stored value, keys hidden before closure);
**E-502** teacher results and distribution view; **E-503** key reveal after closure.

## 8. Definition of Done

(1) Every FR-ASSESS-001..010 criterion has a passing test named in §7. (2) Zero client-side
score, percentage or correctness derivation (`NFR-DATA-001`, `SEC-DATA-01`) and no answer key in
an open-attempt payload (`NFR-SEC-002`, `A-10`). (3) `A-08` passes. (4) The migration applies to
a fresh branch and re-applies idempotently. (5) The three §9 specification instances exist and
the four documentation corrections are applied. (6) `TASKS.md` §M05 rows reach DONE, the
milestone test report exists in `docs/13-reports/`, and `PROGRESS.md` §1/§2 records the result
using only `PASS`/`FAIL`/`PARTIAL`/`BLOCKED`/`NOT RUN`/`DEFERRED` (`GOVERNANCE.md` §10).
(7) E-501..E-503 are recorded DEFERRED with owner and date, never claimed as passed.

## 9. Documentation Updates

New: `ASSESSMENT-ATTEMPT-SPEC.md` and `ASSESSMENT-REVIEW-SPEC.md` from
`FEATURE-SPEC-TEMPLATE.md`, `ASSESSMENT-API-SPEC.md` from `API-SPEC-TEMPLATE.md` (roadmap §8
"required documentation"); each reuses the frozen OP-ASSESS/RD-ASSESS ids and never defines a
new one. Corrections: `DATA-DICTIONARY.md` §6 — `assessment_attempts.submit_idempotency_key`
row and the `topic_tag` descriptions of §6; `DATABASE-CONSTRAINTS.md` §5 — the
`submit_idempotency_key` check row; `MODULE-MAP.md` §1 — the `assessment` owned-table cell
(eight tables). Progress: `TASKS.md` §M05, `PROGRESS.md` §1 (M05 row) and §2 (G6),
`docs/13-reports/M05-TEST-REPORT.md`. No ADR is required: no approved technology is replaced and
no architectural decision changes.

## 10. Gate

**G6** (milestone exit, `MILESTONE-ROADMAP.md` §1; the §8 "G4" literal is a typo — decision 1).
Raise when §8's Definition of Done holds: the unit and integration suites of §7 pass, the
migration is applied and idempotent, `A-08` and `A-10` pass, the tamper suite shows the stored
value wins, the §9 documents exist. Then `PROGRESS.md` §1 `M05` → DONE and §2 gains `G6` CLOSED
with the test report as the decision artifact. E-501..E-503 stay DEFERRED with the M00 scaffold
as their owner; they do not block G6 (`TEST-PLAN.md` §4).

---

Status: APPROVED (pending human decision on this proposal)
Owner: Research Student
Last Updated: 2026-12-08
