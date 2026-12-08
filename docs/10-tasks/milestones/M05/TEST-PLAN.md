# M05 — Test Plan

Milestone: M05 — Assessment
Purpose: the test run for M05. It follows `docs/11-quality/TEST-PLAN.md` §2 (milestone suite:
scoring idempotency + attempt lifecycle + tamper test), `TEST-STRATEGY.md` §3 (unit areas
`tests/unit/scoring/`, `tests/unit/schemas/`), §5 (the "Assess" journey) and §6 (result
vocabulary), and uses the U-/I-/E- prefix band of M05.
Related: `IMPLEMENTATION-PLAN.md` §7, `TASK-BREAKDOWN.md`, `docs/11-quality/TEST-PLAN.md`,
`docs/11-quality/TEST-STRATEGY.md`, `docs/04-api/AUTH-RBAC.md` §10 (A-08, A-10),
`docs/11-quality/SECURITY-CHECKLIST.md` (SEC-AZ-06, SEC-DATA-01..03, SEC-VAL-02,
SEC-AUDIT-01), `docs/03-data/DATABASE-CONSTRAINTS.md` §4, §5, §8,
`docs/06-ai/AI-ASSESSMENT-SPEC.md` §6, `docs/12-deployment/DATABASE-MIGRATION.md`.

## 1. Suite

Unit — `node --test`, no network, no database, files under `tests/unit/scoring/` and
`tests/unit/assessment/` (the executed M03 convention; the same assertions run under Vitest once
the M00 scaffold installs it):

|ID|Asserts|Requirement|
|:---|:---|:---|
|U-501|exact score, `correct_count`, `total_count` with the default `points = 1`; `max_score` from the item set|FR-ASSESS-006|
|U-502|weighted points 0.5–10 summed in integer hundredths; percentage rounded to two decimals at a half boundary|FR-ASSESS-006|
|U-503|recomputation over the same stored rows returns an identical result object (idempotence)|FR-ASSESS-009, NFR-DATA-001|
|U-504|unanswered items earn zero, stay in `total_count`, leave `correct_count`; empty answer set → `0.00`/`0.00` percentage; `max_score > 0`|FR-ASSESS-006|
|U-505|`algorithm_version` present; per-item detail shape (`question_id`, `selected_option_id`, `correct`, `earned_points`)|FR-ASSESS-006|
|U-506|`parseSaveMeta` bounds: title 1–120, `closes_at` after `opens_at`, limit 60–14400 or null, type enum|FR-ASSESS-003, SEC-VAL-02|
|U-507|`parseSaveQuestion` bounds: stem 1–2000, points 0.5–10, `order_index > 0`, `cognitive_level` `c1..c4`, topic ∈ `APPROVED_TOPIC_TAGS`, 1–3 indicators (code 1–64, text 1–500)|FR-ASSESS-001, SEC-VAL-02|
|U-508|`parseSaveOptions`: labels A–D once each, exactly one correct, 10–200 character diagnosis on every incorrect option and none on the correct one|FR-ASSESS-002|
|U-509|`parseSubmitAttempt`: key 16–64, foreign `question_id` refused, duplicate `question_id` refused, option not belonging to its question refused|FR-ASSESS-009, S-01|
|U-510|`computeExpiresAt` (min of close time and start + limit; null limit → close time), `isWithinWindow`, `isClosed`, `keysRevealed` truth tables|FR-ASSESS-005, FR-ASSESS-007|
|U-511|attempt state machine: `in_progress → submitted\|expired\|voided`, terminal states immutable|FR-ASSESS-005|
|U-512|serialized open-attempt projection contains no `is_correct` and no `distractor_diagnosis` key or value|NFR-SEC-002, A-10|
|U-513|review projection truth table: pre-closure own selections only; post-closure correct option plus the diagnosis of the selected wrong option only|FR-ASSESS-007|
|U-514|bank filter by one topic tag and one cognitive level returns exactly the matching items|FR-ASSESS-008|
|U-515|distribution counts and shares; per-item buckets (including unanswered) sum to the submitted-attempt count|FR-ASSESS-010|
|U-516|`reuseQuestion` clone shares no row with its source and preserves stem/topic/level/points/indicators|FR-ASSESS-008|
|U-517|read path passes stored values through without arithmetic; score arithmetic exists only in `scoring.ts`|NFR-DATA-001|

Integration — Vitest + disposable Neon branch (`TEST-STRATEGY.md` §1), files under
`tests/integration/assessment/`, fixed clock, seeded fixture class:

|ID|Asserts|Requirement|
|:---|:---|:---|
|I-501|draft gate (`CONFLICT` on a published assessment) and atomic four-option replacement|FR-ASSESS-001, 003|
|I-502|each documented constraint rejects its violation: one correct option, unique `(question_id, label)`, unique `(assessment_id, order_index)`, inverted window, diagnosis rule, `submit_idempotency_key` length|DATABASE-CONSTRAINTS §4, §5|
|I-503|publication validation lists each failing question; success writes `published_at` and one notification per actively enrolled student in the same transaction (rolled back when the injected notification contract throws); repeat call is a no-op|FR-ASSESS-004|
|I-504|start inserts with computed `expires_at`, snapshots `class_id`, returns items in `order_index` order with no key fields; `NOT_FOUND` when not enrolled or unpublished; `ASSESSMENT_CLOSED` outside the window|FR-ASSESS-005|
|I-505|single active attempt: a second start returns the existing attempt with no insert; two concurrent starts produce one row (`assessment_attempts_one_open`)|FR-ASSESS-005|
|I-506|a past-`expires_at` attempt flips to `expired`; a start then requires an approval; a forged client time has no effect|FR-ASSESS-005, NFR-DATA-001|
|I-507|submit writes answers, result and status in one transaction; exactly one `assessment_results` row; replay returns it; different key → `CONFLICT` + stored result; expiry without saved answers → `ASSESSMENT_CLOSED`|FR-ASSESS-006, 009|
|I-508|tamper: a payload carrying `score`/`is_correct`/`points` is refused or ignored; the stored result equals the recomputation from stored rows; a mutated response object cannot change a fresh read|NFR-DATA-001, SEC-DATA-01|
|I-509|`grantRetake` requires enrollment, an existing attempt and no pending approval; duplicate grant `CONFLICT`; `attempt_number` increments only with a consumed approval (S-10)|FR-ASSESS-009|
|I-510|`voidAttempt` reason 10–300, ownership enforced, one audit row, result retained with `status = 'voided'`, excluded from the distribution denominator|FR-ASSESS-005, SEC-AUDIT-01|
|I-511|ownership predicates return zero rows for a forged actor context (foreign teacher, foreign student); `must_change_credential` actor refused before any read or write|AUTH-RBAC §5, §6, A-08, SEC-AZ-02|
|I-512|review gating: no key while the assessment is open; keys after closure; no key for a student whose own attempt is still `in_progress`; `A-10` string scan over the serialized payload|FR-ASSESS-007, A-10, SEC-AZ-06|
|I-513|distribution over a fixture with 8 submitted, 2 in-progress and 2 expired attempts: shares sum to 8 per item|FR-ASSESS-010|
|I-514|bank query is scoped to the calling teacher; reuse into another class's draft assessment creates a new row|FR-ASSESS-008, SEC-DATA-03|
|I-515|exactly one `audit_logs` row per audited action (`assessment.publish`, `assessment.close`, `question.delete`, `retake.grant`, `attempt.void`)|SEC-AUDIT-01|

E2E — Playwright on staging, `tests/e2e/assess.spec.ts`, seeded fixture class
(`TEST-STRATEGY.md` §5 "Assess" journey); DEFERRED, see §4:

|ID|Asserts|Requirement|
|:---|:---|:---|
|E-501|author → publish → attempt → submit → review: the displayed score equals the stored value and no key is visible before closure|FR-ASSESS-004..007|
|E-502|teacher results view shows the per-item distribution and reveals keys only after closure|FR-ASSESS-010, RD-ASSESS-03|
|E-503|student review after closure reveals keys and the selected distractor's diagnosis|FR-ASSESS-007|

## 2. Fixtures and Isolation

- A fixture class with one owning teacher, one foreign teacher, one enrolled student and one
  non-enrolled student; the parent rows (`users`, `classes`, `class_enrollments`,
  `learning_modules`, `subjects`) are inserted by the fixture because M01/M02 have not run
  (`IMPLEMENTATION-PLAN.md` decision 3, `DEPENDENCY-MAP.md` §1). M05 module code never writes
  those tables.
- One assessment per type (`pretest`, `quiz`, `posttest`) with four options per item and exactly
  one correct option; item points cover 1, 2 and 0.5 to exercise the hundredths arithmetic.
- Attempts: a submitted set with stored results (the distribution denominator), one
  `in_progress`, one past `expires_at`, one `voided`.
- **Fixed clock**: every policy function takes `now` as a parameter and the integration fixture
  pins it; no test sleeps. `time_limit_seconds` is 60 (the documented minimum) so a limit case
  needs no wait.
- The notification writer is injected as the M10 contract
  `notifyAssessmentPublished(tx, { assessmentId, classId }) => Promise<number>`; the rollback
  case injects a throwing implementation.
- Each integration run uses a disposable Neon branch; the migration is applied from scratch,
  then re-applied to prove idempotence (`DATABASE-MIGRATION.md`, `TEST-STRATEGY.md` §4).

## 3. Reporting

Outcomes use exactly `PASS`, `FAIL`, `PARTIAL`, `BLOCKED`, `NOT RUN`, `DEFERRED`
(`GOVERNANCE.md` §10). Evidence: the command and its captured output for every PASS; the
failing assertion and the blocked task id for every FAIL; the blocker id and the missing input
for every BLOCKED; the owner, date and future milestone for every DEFERRED. The artifact is
`docs/13-reports/M05-TEST-REPORT.md`, referenced by `PROGRESS.md` §2 as the G6 decision
artifact. A failing `MUST` requirement (FR-ASSESS-001..007) blocks closure; a failing `SHOULD`
(FR-ASSESS-008..010) is recorded with its owner and date.

## 4. Non-Runs

|Test|Status|Reason|Owner and date|Runs in|
|:---|:---|:---|:---|:---|
|E-501, E-502, E-503|DEFERRED|no Next.js scaffold (`app/`, `components/`, `package.json` absent; M00 C00-01 pending), so no page and no Playwright runner exists|Research Student, 2026-12-08|the M00 scaffold follow-up; the module-level projections are covered by U-512/U-513/I-512 meanwhile|
|RD-ASSESS-01..04 page guards|DEFERRED|same scaffold gap; the guard predicates they compose are covered by I-511/I-512|Research Student, 2026-12-08|M00 scaffold follow-up|
|I-501..I-515|NOT RUN at plan time|no `package.json`, no Drizzle client, no Neon connection string in the repository|Research Student, 2026-12-08|once M00 C00-01 and the M05 migration exist; the run command is `npx vitest run tests/integration/assessment`|
|U-501..U-517|runnable now|`node --test tests/unit/assessment/*.test.ts tests/unit/scoring/*.test.ts`|Research Student, 2026-12-08|the M05 implementation session|

---

Status: APPROVED (pending human decision on this proposal)
Owner: Research Student
Last Updated: 2026-12-08
