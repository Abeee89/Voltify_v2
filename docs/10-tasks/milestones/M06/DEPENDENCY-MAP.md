# M06 — Dependency Map

Milestone: M06 — AI Diagnostic Feedback
Purpose: what M06 consumes from prior milestones and from its own chapters, and what later
milestones consume from M06. Dependencies follow `MILESTONE-ROADMAP.md` §9 (depends on M05 and M04)
and the ownership split of `MODULE-MAP.md` §1.
Related: `IMPLEMENTATION-PLAN.md` §4, §5, `CHAPTER-MAP.md` §3, `TASK-BREAKDOWN.md`,
`docs/02-architecture/MODULE-MAP.md` §1, §2, §3, §4, `docs/03-data/DATA-DICTIONARY.md` §6, §7,
`docs/03-data/DATABASE-CONSTRAINTS.md` §3, §7, §8, `docs/02-architecture/DATA-FLOW.md` §6,
`docs/04-api/AUTH-RBAC.md` §4, §5, §9, §10, `docs/04-api/API-SPEC.md` §8, §12,
`docs/06-ai/AI-ARCHITECTURE.md` §3, §8, `docs/06-ai/AI-FEEDBACK-SPEC.md` §1, §5, §6,
`docs/02-architecture/adr/ADR-0009`.

## 1. Inbound (M06 consumes)

|Dependency|Source|Consumed by|Notes|
|:---|:---|:---|:---|
|Drizzle client + migration runner (`platform/db`)|M00/M01 (C00-01/C01-01)|`IMPLEMENTATION-PLAN.md` §5 step 1 (schema + migration), every service function|**not built at plan time**: the three ai-feedback tables are schema-owned by M06 (decision 4) and their migration lands here; if `platform/db` or the M04/M05 migrations exist by execution time the same contract is used and a **diff-only** follow-up migration is generated (`R-603`)|
|`platform/errors` (`AppError`, HTTP map) with the stable codes `VALIDATION_FAILED`, `CONFLICT`, `NOT_FOUND`, `RATE_LIMITED`|M00/M01 (C00-01, C01-02)|C06-01..C06-03 (every refusal of `API-SPEC.md` §8)|the codes are the machine values `API-ERROR-HANDLING.md` §9 maps; M06 never invents a code|
|`platform/config` keys `AI_FEEDBACK_MASTERY_THRESHOLD_PERCENT` (default `75`) and the quota values `AI_QUOTA_STUDENT_DAILY`/`AI_QUOTA_CLASS_DAILY`|M00/M01 (C00-01, C01-01); the quota names are the register rows of `ENVIRONMENT-VARIABLES.md` §1, read by `ai-core`|step 2 (`policy.ts` reads the threshold), step 3 (the `checkQuota` call; the quota values are never re-read or re-enforced by M06)|a non-numeric threshold is a startup error, never a silent default (`ENVIRONMENT-VARIABLES.md` §2 rule 1); `AI_FEEDBACK_MASTERY_THRESHOLD_PERCENT` is added to that register by the step-9 delta because §3 requires an identical name set across environments|
|Identity actor `{ userId, role, status }` and the `must_change_credential` refusal|M01 (C01-02, `modules/identity`)|every module function (first argument) and `U-612`, `I-614` (`A-03`, `A-08`)|M06 never reads the session; it applies the predicate of `AUTH-RBAC.md` §5, §9 inside its own query|
|`assessment_results` rows (score, `max_score`, percentage, counts, `algorithm_version`)|M05 (`modules/assessment`, `FR-ASSESS-006`)|step 3 (the input record of decision 7)|**not built at plan time**: declared as the `AssessmentPort.getResultForAttempt` member only; fixtures create the parent rows. The stored row is the single source of a displayed score (`SEC-DATA-01`)|
|`student_answers` × `questions` × `question_options` (per-item correctness and the chosen `distractor_diagnosis`)|M05 (`FR-ASSESS-002`, `FR-ASSESS-007`)|step 3 (`AssessmentPort.getItemOutcomes`), `U-603`, `U-604`|the diagnosis of a chosen wrong option is the only grounding a misconception row may cite (`AI-FEEDBACK-SPEC.md` §3)|
|`assessment_attempts` (status, `submitted_at`, `class_id`, `student_id`) and the closure predicate `isClosed`|M05 (`policy.ts`, `FR-ASSESS-005`)|step 3 (the `submitted`/`expired` gate), step 3(a) `NOT_FOUND`/`CONFLICT`|closure is computed by M05's predicate, never re-implemented; the attempt does not need to be closed for feedback (`OP-AI-01` accepts `submitted` or `expired`)|
|`questions` topic-tagged bank of the attempt's class (`topic_tag`, `order_index`)|M05 (`FR-ASSESS-008`)|step 6 (`AssessmentPort.listTopicBankQuestions`, `U-606`)|the bank rows are reused verbatim; a remedial item is never generated (`remedial_items.question_id` FK to `questions`)|
|`ai-core.checkQuota(actor, { studentId, classId, feature: 'feedback' })`|M04 (C04-05, `FR-AI-013`, `SEC-AI-06`)|step 3(d)|**not built at plan time**: injected as `AiCorePort`; the refusal arrives as an outcome, never as a thrown provider error|
|`ai-core.generateFeedback(actor, { promptKey: 'diagnostic-feedback', input, fallbackBuilder })`|M04 (C04-01..C04-05, `PROMPT-ENGINEERING.md` §3)|step 3(e), step 5|**not built at plan time**: injected as `AiCorePort`. M04 owns *when* to fall back, the prompt version and the `ai_calls` row; M06 owns *what* the fallback text is and passes the builder in (`R-606`)|
|`ai-core.recordCall` and the `ai_calls` append-only ledger|M04 (C04-05, `NFR-OBS-001`)|step 3(e), step 4|M06 never writes `ai_calls`; it reads back nothing from it. The regeneration history therefore survives in M04's table, not in a new M06 column|
|`learning.resolveTopicTargets(actor, { classId, topicTag })` and `learning.getModuleForStudent(actor, moduleId)`|M02 (C02-01) and, for the chunk carrier, M04 C04-03|step 5 (recommendation targets), `U-609`, `U-603` check 4|**not built at plan time**: injected as `LearningPort`. `learning_modules` has **no** `topic_tag` column (`DATA-DICTIONARY.md` §5), so a topic's module is resolved through `material_chunks.topic_tag`/`module_id` and the simulation card through `module_simulation_links` — the divergence asserted by `milestones/M05/DEPENDENCY-MAP.md` §1 is recorded as `R-604`|
|`notifications` writer `notifyFeedbackReady(tx, { studentId, attemptId })`|M10 (planned; `ADR-0009`, `FR-NOTIF-001`; `MILESTONE-ROADMAP.md` §1 lists M10 as depending on M06, so the call site is M06's and the table is M10's — the same split M05 uses for `notifyAssessmentPublished`)|step 3(g) (inside the write transaction) and step 7 (the approval notification of `OP-AI-02`)|**not built at plan time**: M06 calls the contract inside its transaction and never touches the `notifications` table (`MODULE-MAP.md` §4.5 — `notifications` is the writer of its own table and its read state); tests inject the implementation, including a throwing one for the rollback case (`R-610`)|
|`audit_logs` writer|M01 (C01-02 `platform/obs` + the audit service)|step 7 (`remedial.decide`), `I-610`|one row per decision (`SEC-AUDIT-01`); `metadata` holds the decision and an optional reason, never an option text, a key or a diagnosis (`SEC-AUDIT-02`)|

## 2. Intra-M06 (step → step)

|Dependency|Required by|Provides|
|:---|:---|:---|
|step 1 → step 3, 4, 6, 7, 8|every write path|the three tables, the enum, the uniques `ai_evaluations_attempt_key`/`remedial_sets_topic_key`/`remedial_items_key` and the checks of `DATABASE-CONSTRAINTS.md` §5|
|step 2 → step 3, 4, 6|the input record, the cap and the selection rule|`MASTERY_THRESHOLD_PERCENT`, `deriveWeakTopics`, `weakestTopic`, `REVISION_MAX`/`REGENERATION_MAX`, `REMEDIAL_ITEM_MIN`/`MAX`, the nine checks|
|step 3 → step 4|regeneration|the create-or-read branch, the `revision` column read/write and the transaction of decision 10|
|step 3 → step 5|step 5 replaces step 3's `fallbackBuilder` parameter with the real implementation|the parameter position and the outcome mapping; until step 5 lands, step 3's tests inject a stub builder so no test order is blocked|
|step 2 → step 4|the input record of a regenerate|the derived weak topics the new narrative must echo|
|step 5 → step 4|regeneration from a fallback row|a stored `generated_without_ai` row that a fresh call must be able to replace (`I-612`)|
|step 6 → step 7|decision half|the `proposed` `remedial_sets` row and its items, written inside the step-3 transaction|
|step 7 → step 8|serving half|the `approved` status the read requires before it returns items, and the `completed` transition `submitRemedialQuiz` writes|

step 2 (pure policy and validators) and step 5 (pure fallback builder) have no schema dependency and
may run in any session order after step 1; step 2 may run in parallel with step 1
(`CHAPTER-MAP.md` §3). No chapter is executable on its own with respect to the milestone gate: each
chapter's exit evidence is listed in §4.

## 3. Outbound (later milestones consume)

|Dependency|Consumer|Notes|
|:---|:---|:---|
|stored `ai_evaluations` rows (narrative, `weak_topics`, `recommendations`, `chunk_ids`, `revision`, `generated_without_ai`)|M08 history view (`FR-ANALYTICS-005`), M08 misconception heatmap cross-check, M13 admin usage page (`RD-ADMIN-01`, which reads `ai_calls` rather than this table)|read-only consumers; an evaluation is reproduced unchanged from the stored row, never re-generated on read (`FR-ANALYTICS-005`)|
|`remedial_sets` / `remedial_items` rows and the `remedial_status` lifecycle|M08 (remedial completion figures), M13 admin usage/quality review|the set is the only record that a remedy was offered, approved, rejected or completed|
|`getRemedialQuiz(actor, { setId })` and `submitRemedialQuiz(actor, { setId })`|M00 scaffold pages (`RD-AI-02`), the feedback page (`RD-ASSESS-04`) deep link|the module surface exists and is tested now; only the page is deferred (decision 17)|
|the `notifyFeedbackReady` call site inside the evaluation and approval transactions|M10 (its `notifications` rows and read state; `MILESTONE-ROADMAP.md` §1 lists M10 as depending on M06)|the call site is M06's, the table and the read surface are M10's — the same split M05 uses for `notifyAssessmentPublished` (`milestones/M05/DEPENDENCY-MAP.md` §3); M06 never writes the `notifications` table itself|
|`getEvaluationForAttempt(actor, { attemptId })`|the feedback page (`RD-ASSESS-04`), M08 history|a pure read that never generates (`I-615`)|
|the `evaluateAttempt` call site (`DF-05` trigger)|M05 submit path + the app layer|the automatic call after a submission commits is `PARTIAL` at closure (`owner: M00 scaffold + M05 submit path, 2026-12-08`); the module-level behaviour is covered by `I-603`/`I-604`|
|`recommendations` entries of `kind: 'remedial'`|the feedback page's deep link, M08 history|`target_id` is the `remedial_sets.id`; `remedial_offer` has no column of its own (decision 12)|
|the `Hasil sementara tanpa AI` constant (`FALLBACK_NOTICE`)|`components/feedback/*` (M00 scaffold)|exported once so the page cannot invent a second notice string (`U-610`)|

## 4. Verification Gate

|Chapter|Must pass before it exits|
|:---|:---|
|C06-01|`U-601`, `U-602`, `U-608`, `U-609`, `U-610`, `U-611`, `U-612`, `I-601`, `I-602`, `I-603`, `I-604`, `I-605`, `I-606`, `I-607`, `I-611`, `I-612`, `I-615`, `I-616`, and the migration applied twice on a disposable branch|
|C06-02|`U-603`, `U-604`, `U-605`, `I-603`|
|C06-03|`U-606`, `U-607`, `I-608`, `I-609`, `I-610`, `I-613`, `I-614`|

`G7` is raised only when every row above is green and `ACCEPTANCE-CRITERIA.md` §2 holds.
`E-601`..`E-603` and the two page guards run only after the M00 scaffold exists and **do not block
`G7`** (`TEST-PLAN.md` §4). The live-provider leg is `BLOCKED (BLK-003)` and likewise does not block
the gate: the stub provider plus the deterministic fallback is the acceptance floor
(`AI-ARCHITECTURE.md` §3).

---

Status: APPROVED (pending human decision on this proposal)
Owner: Research Student
Last Updated: 2026-12-08