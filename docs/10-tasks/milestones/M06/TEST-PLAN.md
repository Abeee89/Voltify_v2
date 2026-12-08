# M06 — Test Plan

Milestone: M06 — AI Diagnostic Feedback
Purpose: the test run for M06. It follows `docs/11-quality/TEST-PLAN.md` §2 (the milestone suite
"evaluation persistence + narrative structure + fallback", plus the remedial lifecycle and the
micro-quiz serving added by decision 14), `TEST-STRATEGY.md` §3 (unit areas), §4 (integration
obligations), §5 (the "Feedback" journey) and §6 (result vocabulary), and it uses the U-6xx /
I-6xx / E-6xx band. A green §5 is the evidence for `G7`; `E-601`..`E-603` are recorded `DEFERRED`
and do not block it.
Related: `IMPLEMENTATION-PLAN.md` §7, `CHAPTER-MAP.md` §4, `TASK-BREAKDOWN.md` §3,
`docs/11-quality/TEST-PLAN.md` §2, §3, §4, §5, `docs/11-quality/TEST-STRATEGY.md` §3, §4, §5, §6,
`docs/11-quality/AI-QUALITY-TEST.md` §2, §3, §6, `docs/11-quality/SECURITY-CHECKLIST.md` §5, §8,
§9, §10, `docs/04-api/AUTH-RBAC.md` §10 (`A-03`, `A-10`),
`docs/03-data/DATABASE-CONSTRAINTS.md` §2, §3, §4, §5, §8,
`docs/06-ai/AI-FEEDBACK-SPEC.md` §7, `docs/06-ai/AI-ASSESSMENT-SPEC.md` §6,
`docs/12-deployment/DATABASE-MIGRATION.md`.

## 1. Scope and Levels

|Level|Scope|Runner|Status at plan time|
|:---|:---|:---|:---|
|Unit (`U-601`..`U-612`)|the pure functions of `IMPLEMENTATION-PLAN.md` §5 steps 2, 5, 6 and 7: the threshold and weak-topic derivation, the nine validation checks, the selection rule, the lifecycle predicates, the regeneration arithmetic, the fallback builder and the visibility policy|`node --test` with type stripping, files under `tests/unit/feedback/`; the same assertions run under Vitest once the M00 scaffold installs it|runnable now|
|Integration (`I-601`..`I-616`)|the six route-facing functions and the transaction-scoped `proposeRemedialSet` against a disposable Neon branch, with the five ports injected as fakes — including a throwing `NotificationsPort` for the rollback case and a stub `AiCorePort` for `AI-01`..`AI-05`|Vitest + `drizzle-kit migrate` on a disposable branch, files under `tests/integration/feedback/`|`NOT RUN` — no `package.json`, no Drizzle client, no Neon connection string|
|E2E (`E-601`..`E-603`)|the Playwright journeys of `TEST-STRATEGY.md` §5 on staging: submit → read the evaluation; the fallback notice and `Coba lagi`; approval → micro-quiz → `completed`|`npx playwright test tests/e2e/feedback.spec.ts`|`DEFERRED` — no Next.js scaffold (`decision 17`)|

The unit level is the only one that executes today. The integration level is the acceptance
evidence for persistence, traceability and ownership and must run before `G7` can be signed; the
e2e level moves with the M00 scaffold. A level that cannot run is reported with its own status —
never as passed.

## 2. Fixtures and Isolation

Every integration run builds the same fixture on a disposable Neon branch and drops it afterwards
(`TEST-PLAN.md` §3, `TEST-STRATEGY.md` §4). The rows are deterministic (fixed uuids, fixed clock)
and idempotent (a re-insert on the same branch changes nothing).

|Group|Rows the fixture creates|Why M06 cannot create them|
|:---|:---|:---|
|Identity|one teacher `users` row owning the class, one foreign teacher, one student enrolled in the class, one foreign student|`users` is M01's table|
|Classes|`classes` (owned by the first teacher) + two `class_enrollments` (the enrolled student, `removed_at` null)|`classes`, `class_enrollments` are M01's tables|
|Learning|one `learning_modules` row (`published`), its `module_sections`, its `material_chunks` (with the weakest `topic_tag`), one `simulations` row and the `module_simulation_links` row joining them, plus one module with **no** simulation link for the module-only recommendation case|`learning` M02/M04 own these tables; M06 reads them only through `LearningPort`|
|Assessment|one `assessments` row for the class, four `questions` sharing the weakest `topic_tag` (two answered wrong, one answered right, one unattempted), their `question_options` with a 10–200 character `distractor_diagnosis` on every wrong option, one `assessment_attempts` row `submitted`, its `student_answers` and one `assessment_results` row|`assessment` M05 owns these tables; M06 reads them only through `AssessmentPort`|
|Notifications and audit|no rows; the two ports are in-memory fakes that record calls|M10/M01 own the tables; M06 calls the contracts|

- **Fixed clock**: the fixture pins `now`, so `approved_at`, `completed_at`, `created_at` and
  `updated_at` are asserted exactly; no test sleeps.
- **Throwing variant**: one `NotificationsPort` implementation throws on `notifyFeedbackReady`, and
  one `AuditPort` implementation throws on `record`, so `I-607` and the approval transaction can
  both prove all-or-nothing.
- **Stub `AiCorePort`**: returns `AI-01`'s valid payload by default and is switched per test to the
  `AI-02`, `AI-03`, `quota_blocked` and `provider_error` fixtures. `generatedWithoutAi` and
  `outcome` are always populated by the stub exactly as `IMPLEMENTATION-PLAN.md` §5 step 3 declares.
- **No test writes to a shared branch**; the migration is applied from scratch, then re-applied to
  prove idempotence (`I-601`).

## 3. Result Vocabulary and Evidence

Outcomes use exactly `PASS`, `FAIL`, `PARTIAL`, `BLOCKED`, `NOT RUN`, `DEFERRED`
(`GOVERNANCE.md` §10). Evidence per claim follows `TEST-STRATEGY.md` §6:

|Claim|Evidence required|
|:---|:---|
|PASS|the command and its captured output in `docs/13-reports/M06-TEST-REPORT.md`|
|FAIL|the reproducer, the failing assertion and the task id it blocks|
|PARTIAL|the covered leg, the uncovered leg, and the owner and date of the remainder (used for `FR-AI-010`'s < 2-candidate case and `FR-AI-004`'s automatic post-submit trigger)|
|BLOCKED|the blocker id (`BLK-00x`) and the exact missing input|
|NOT RUN|the reason and the future command (`§4`)|
|DEFERRED|the owner, the date and the milestone that will run it|

The artifact is `docs/13-reports/M06-TEST-REPORT.md`, created at closure and referenced by
`PROGRESS.md` §2 as the `G7` decision artifact. The directory does not exist at plan time, so no
report is claimed now (`IMPLEMENTATION-PLAN.md` decision 18c). A failing `MUST` requirement
(`FR-AI-004`, `FR-AI-005`, `FR-AI-006`, `FR-AI-010`, `FR-AI-011`, `FR-AI-014`) blocks closure;
the `SHOULD` rows (`FR-AI-013`, `FR-NOTIF-001`) are recorded with owner and date.

## 4. Deferred and Non-Runs

|Test|Status|Reason|Owner and date|Runs in|
|:---|:---|:---|:---|:---|
|`E-601`, `E-602`, `E-603`|DEFERRED|no Next.js scaffold (`app/`, `components/`, `package.json` absent; M00 C00-01 pending), so neither the feedback page nor the micro-quiz page exists and no Playwright runner is configured|Research Student, 2026-12-08|the M00 scaffold follow-up; the future command is `npx playwright test tests/e2e/feedback.spec.ts`|
|`RD-ASSESS-04` and `RD-AI-02` page guards|DEFERRED|same scaffold gap; the guard predicates they compose are covered by `U-612` and `I-614` meanwhile|Research Student, 2026-12-08|M00 scaffold follow-up|
|the automatic `evaluateAttempt` call after a submission commits (`DF-05` trigger)|PARTIAL|the app-layer submit action does not exist; the same module function is exercised directly by `I-603`/`I-604`|Research Student, 2026-12-08|M05 submit path + M00 scaffold|
|`I-601`..`I-616`|NOT RUN at plan time|no `package.json`, no Drizzle client, no Neon connection string in the repository|Research Student, 2026-12-08|once M00 C00-01 and the M06 migration exist; the future command is `npx vitest run tests/integration/feedback`|
|`U-601`..`U-612`|runnable now|`node --test tests/unit/feedback/*.test.ts`|Research Student, 2026-12-08|the M06 implementation session|

## 5. Required Test Catalogue

Unit (`node --test`, no network, no database):

|ID|Level|Test|Acceptance / trace|
|:---|:---|:---|:---|
|U-601|unit|weak-topic derivation: per-topic share below 75 %, empty list when every topic passes, tie-break by first `order_index`, a topic answered only wrong is weak|FR-AI-004, FR-AI-005|
|U-602|unit|the mastery threshold is one exported constant read from one config key; default 75; a non-numeric value is a startup error|FR-AI-004, `R-609`|
|U-603|unit|the nine checks of decision 8 in fixed order, each returning a machine reason: missing component, long summary, ungrounded `target_id`, non-traceable misconception row, `weak_topics` echo mismatch, wrong `remedial_offer` topic, `item_count` outside 2..3, non-Indonesian text, external markup|FR-AI-005, FR-AI-010, `SEC-AI-05`|
|U-604|unit|numeric honesty: a number in `summary`/`evidence` absent from the input record is rejected; every input figure is accepted|FR-AI-004, `AI-03`|
|U-605|unit|the stored `weak_topics` is always the derived list, never the model's wording|FR-AI-005|
|U-606|unit|the selection rule of decision 12: class- and topic-scoped candidates, correctly answered items excluded, `questions.id` order, cap 3, top-up rule, `null` below two candidates|FR-AI-010|
|U-607|unit|lifecycle predicates: only `proposed → approved`, `proposed → rejected`, `approved → completed`; a decided set yields `CONFLICT`; a foreign actor yields `NOT_FOUND`; `completed` and `rejected` are terminal|FR-AI-010|
|U-608|unit|regeneration cap arithmetic: revisions 2, 3, 4 allowed, the fourth regenerate is `RATE_LIMITED`, no AI call is attempted on refusal, a non-owner is `NOT_FOUND`|FR-AI-004|
|U-609|unit|`buildFallbackEvaluation` determinism: same input twice produces byte-identical output; one misconception row per wrong answer naming the diagnosis verbatim; `generated_without_ai` true; recommendation = module of the weakest topic then its linked simulation|FR-AI-014|
|U-610|unit|fallback text is Indonesian, contains no AI claim, and `Hasil sementara tanpa AI` is exported once|FR-AI-014, `WIREFRAME-SPEC.md` §7|
|U-611|unit|the three fallback triggers stay distinguishable (`quota_blocked`, `provider_error`, `invalid_output`) while all three produce a stored fallback|FR-AI-014, `AI-ARCHITECTURE.md` §3|
|U-612|unit|visibility policy of decision 16: own attempt or owning teacher allowed; another student or another teacher `NOT_FOUND`, error shape byte-identical to a never-existing attempt id|FR-AI-006, `A-03`|

Integration (Vitest + a disposable Neon branch, port fakes, fixed clock):

|ID|Level|Test|Acceptance / trace|
|:---|:---|:---|:---|
|I-601|integration|schema audit: `remedial_status` values, uniques `ai_evaluations_attempt_key`/`remedial_sets_topic_key`/`remedial_items_key`, check `revision >= 1`, the `completed_at` check, the decision-implies-decider check, the three indexes of `INDEXING-STRATEGY.md` §6, the FK delete rules of `DATABASE-CONSTRAINTS.md` §3; the migration applies twice idempotently|FR-AI-006|
|I-602|integration|a direct insert whose `ai_evaluations.student_id` differs from the attempt's student fails (`S-05`)|FR-AI-006, S-05|
|I-603|integration|`evaluateAttempt` happy path with the stub port: one stored evaluation, `generated_without_ai = false`, `revision = 1`, traceability columns populated, result figures identical to the stored `assessment_results` row|FR-AI-004, `AI-01`, `SEC-DATA-01`|
|I-604|integration|idempotency: a second request returns the stored row, still one row, no second provider call|FR-AI-006|
|I-605|integration|invalid payload and score contradiction: never stored as AI output; the stored text equals `buildFallbackEvaluation` output byte for byte; the outcome is `invalid_output`|FR-AI-011, FR-AI-014, `R-606`|
|I-606|integration|provider failure → fallback row + `provider_error`; quota exhausted → fallback row + `quota_blocked` with no provider call|FR-AI-013, FR-AI-014|
|I-607|integration|the three-leg transaction: evaluation + proposal + `notifyFeedbackReady` commit together; a throwing notification rolls back and leaves no evaluation row and no proposal|FR-NOTIF-001|
|I-608|integration|approval: `proposed → approved` sets `approved_by`/`approved_at`, notifies the student, is refused for a set outside the teacher's class (`NOT_FOUND`), and is `CONFLICT` on a decided set|FR-AI-010|
|I-609|integration|rejection: `proposed → rejected` records the deciding teacher, keeps the reason out of `remedial_sets`, and a rejected `(evaluation, topic)` is never auto-re-proposed|FR-AI-010, `SEC-AUDIT-02`|
|I-610|integration|exactly one `remedial.decide` audit row per decision with `metadata` holding the decision and an optional reason and **no** option text, key or diagnosis|`SEC-AUDIT-01`|
|I-611|integration|regeneration: revisions 2..4 with the earlier call history retained; a fourth attempt is `RATE_LIMITED` and `revision` never exceeds 4; a foreign regenerate writes nothing|FR-AI-004, `A-03`|
|I-612|integration|regeneration from a fallback row attempts a fresh provider call; success replaces the narrative and clears `generated_without_ai`; failure re-stores a fallback with the incremented revision|FR-AI-014|
|I-613|integration|serving: while `proposed` the payload carries the status and no items; after `approved` exactly the set's items in `order_index`, key-free; `submitRemedialQuiz` sets `completed` with `completed_at` and the same items stay referenced|FR-AI-010, `SEC-DATA-01`|
|I-614|integration|a foreign student's read of an evaluation, a set or the quiz is `NOT_FOUND`, byte-identical to a never-existing id|FR-AI-006, `A-03`, `SEC-DATA-02`|
|I-615|integration|`getEvaluationForAttempt` returns `null` and generates nothing for a submitted attempt without a row; the displayed score is the stored result|FR-AI-004, `SEC-DATA-01`|
|I-616|integration|the migration delta rule: with a parent schema present, the follow-up migration applies cleanly and alters no foreign table|`R-603`|

E2E (Playwright, `DEFERRED` — §4):

|ID|Level|Test|Acceptance / trace|
|:---|:---|:---|:---|
|E-601|e2e|feedback journey of `TEST-STRATEGY.md` §5: submit with wrong answers → open the evaluation; the narrative is stored and the remedial link is present|FR-AI-004, FR-AI-005, FR-AI-010|
|E-602|e2e|the fallback notice on the page plus the owning teacher's `Coba lagi`: `Hasil sementara tanpa AI` is shown and retry regenerates|FR-AI-014|
|E-603|e2e|approval → student micro-quiz → `completed`: the offer becomes a link after approval and completion is recorded|FR-AI-010|

Task trace — identical to `IMPLEMENTATION-PLAN.md` §4/§7, `TASK-BREAKDOWN.md` §3 and
`ACCEPTANCE-CRITERIA.md` §1:

|Task|Chapter|Requirement|Tests|Criterion|
|:---|:---|:---|:---|:---|
|T06-001|C06-01|FR-AI-004, FR-AI-006|U-601, U-602, U-612, I-601, I-602, I-603, I-604, I-607, I-615, I-616|AC-01, AC-04, AC-08|
|T06-002|C06-02|FR-AI-005|U-603, U-604, U-605, I-603|AC-02, AC-07|
|T06-003|C06-03|FR-AI-010|U-606, U-607, I-608, I-609, I-610, I-613, I-614|AC-03|
|T06-004|C06-01|FR-AI-004|U-608, I-611, I-612|AC-06|
|T06-005|C06-01, C06-02|FR-AI-014|U-609, U-610, U-611, I-605, I-606|AC-05|

---

Status: APPROVED (pending human decision on this proposal)
Owner: Research Student
Last Updated: 2026-12-08