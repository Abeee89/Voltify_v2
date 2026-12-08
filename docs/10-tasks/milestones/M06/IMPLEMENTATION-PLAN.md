# M06 — AI Diagnostic Feedback Implementation Plan

Milestone: M06 — AI Diagnostic Feedback (G7 at exit)
Stage: 9 — Implementation Planning (prompt `9_plan_implementation.md`)
Scope: the narrative evaluation a student receives after a scored attempt — assembled from the
deterministic score plus the distractor diagnosis of every chosen wrong option — with the
remedial-set proposal, the owning teacher's approval, the micro-quiz that the approval unlocks,
the three-regeneration cap and the deterministic fallback (`MILESTONE-ROADMAP.md` §9). Builds
`modules/ai-feedback` (`evaluateAttempt`, `getEvaluationForAttempt`, `proposeRemedialSet`,
`approveRemedialSet`; `MODULE-MAP.md` §3), the ai-feedback-owned schema and migration, and the
two specification instances of §9.
Related: `MILESTONE-ROADMAP.md` §1, §9, `TASKS.md` §M06 (T06-001..T06-005), `PRD.md` §3.6
(`FR-AI-004`, `FR-AI-005`, `FR-AI-006`, `FR-AI-010`, `FR-AI-011`, `FR-AI-013`, `FR-AI-014`,
`FR-NOTIF-001`), `AI-FEEDBACK-SPEC.md` §1, §2, §3, §4, §5, §6, §7, `AI-ASSESSMENT-SPEC.md`
§1, §2, §3, §5, §6, `AI-ARCHITECTURE.md` §3, §7, §8, `PROMPT-ENGINEERING.md` §3,
`KNOWLEDGE-BASE-STRATEGY.md` §4, `SDD.md` §8.2, §8.5, `MODULE-MAP.md` §1, §2, §3, §4,
`DATA-DICTIONARY.md` §5, §6, §7, `DATABASE-CONSTRAINTS.md` §2, §3, §4, §5, §7, §8,
`DATABASE-DESIGN.md` §10, `INDEXING-STRATEGY.md` §6, `API-SPEC.md` §8, §11, §12,
`API-ENDPOINT-MAP.md` §1, §2, §3, §4, §5, `AUTH-RBAC.md` §4, §5, §8, §9, §10,
`DATA-FLOW.md` §6, `USER-FLOW.md` UF-06, `WIREFRAME-SPEC.md` §7, `SITEMAP.md` §1, §3,
`TEST-PLAN.md` §2, §5, `TEST-STRATEGY.md` §3, §4, §5, §6, `AI-QUALITY-TEST.md` §2, §3, §6,
`SECURITY-CHECKLIST.md` §5, §8, §9, §10, `GOVERNANCE.md` §4, §10.

**Decision for implementer:** eighteen decisions. Every number, name and ordering below is fixed;
a fresh session builds M06 from this list without inventing a value.

1. **Exit gate `G7` (D1).** `MILESTONE-ROADMAP.md` §1 says `G7`; §9 says "Gate at exit: G4",
   which is M03's consumed gate. Follow §1; the §9 literal is the same stale copy-paste class
   already resolved for M02, M04 and M05. This plan's approval is the `G10` artifact named by
   `GOVERNANCE.md` §4 for `docs/10-tasks/milestones/M06/`.
2. **Five tasks, `T06-001..T06-005` (D2).** `TASKS.md` §M06 is the working register; roadmap §9's
   "T06-001..T06-008" is a stale count. T06-001 `evaluateAttempt` orchestration (FR-AI-004,
   FR-AI-006); T06-002 narrative composition with the four mandatory components (FR-AI-005);
   T06-003 remedial set proposal, approval and deep link (FR-AI-010); T06-004 regeneration, owner
   only, at most three times (FR-AI-004); T06-005 fallback notice (FR-AI-014). No new task id is
   created. All five rows stay `OPEN` until the milestone Definition of Done holds.
3. **Three chapters, no new chapter (D3).** `C06-01` Evaluation orchestration and persistence
   ← T06-001, T06-004, T06-005; `C06-02` Narrative composition and validation ← T06-002;
   `C06-03` Remedial set lifecycle and micro-quiz serving ← T06-003.
4. **Independent executability (D4).** M06 owns the Drizzle schema and the generated migration for
   the `remedial_status` enum and its three tables (`DATA-DICTIONARY.md` §7 as amended by
   decision 14; `DATABASE-CONSTRAINTS.md` §2, §3, §4, §5; `INDEXING-STRATEGY.md` §6). The
   `assessment_attempts`, `users` and `questions` references are declared as columns only, never
   imported; integration fixtures create the parent rows. If `platform/db` or the M04/M05
   migrations exist at execution time, the same contract is used and a diff-only follow-up
   migration is generated and recorded (`R-603`) — never a table-owning file edited.
5. **Ports, injected never imported (D5).** `modules/ai-feedback/ports.ts` declares five seams —
   `AssessmentPort`, `AiCorePort`, `LearningPort`, `NotificationsPort`, `AuditPort` (exact members
   in §5 step 3). Every service function is `(actor, input, deps)` where `deps` is the port
   bundle; tests inject fakes, including a throwing implementation for the rollback cases. If
   `modules/assessment`, `modules/ai-core` or `modules/learning` exist at execution time, each
   port is implemented as an adapter over their exported functions and every signature delta is
   recorded in the milestone test report. M06 never reads a foreign table (`MODULE-MAP.md` §4.1).
6. **One mastery threshold (D6).** `MASTERY_THRESHOLD_PERCENT = 75` is exported once from
   `modules/ai-feedback/policy.ts` and read from the validated `platform/config` key
   `AI_FEEDBACK_MASTERY_THRESHOLD_PERCENT` (default `75`; a non-numeric value is a startup error).
   Weak topics are attempt-scoped: for each `topic_tag` present in the attempt's item set,
   `correct / total × 100 < 75` marks the topic weak; the weakest topic is the lowest share, ties
   broken by the first `order_index`; the derived list may be empty. M07's `student_progress`
   weak topics are a different computation and are not reused.
7. **Evaluation input record (D7).** Built from `AssessmentPort`: `attemptId`, `studentId`,
   `classId`, `assessmentId`, `assessmentTitle`, `submittedAt`, the stored `assessment_results`
   figures (`score`, `maxScore`, `percentage`, `correctCount`, `totalCount`), the per-item
   outcomes of decision 5 and the derived weak topics of decision 6. The attempt must be
   `submitted` or `expired`; any other state is `CONFLICT`. No LLM output is ever the source of a
   stored number (`SDD.md` §8.2, `SEC-DATA-01`).
8. **Narrative validation in a fixed order (D8).** Nine checks, each returning
   `{ ok: true }` or `{ ok: false, reason }`, in the order given in §5 step 4. A rejection maps to
   `ai_outcome = 'invalid_output'` and the fallback of decision 9; `schema_rejected` is the
   concept name of `AI-QUALITY-TEST.md` §6, the stored value is the enum member.
9. **Fallback content is M06's, fallback timing is M04's (D9).**
   `modules/ai-feedback/fallback.ts` exports `buildFallbackEvaluation(input)` and the UI constant
   `Hasil sementara tanpa AI`. M06 passes the builder into `AiCorePort.generateFeedback` as
   `fallbackBuilder`, so no second builder exists and a divergence is caught by `I-605`. The row
   is stored, never discarded (the `SM-02` numerator base), with `generated_without_ai = true`.
   The three triggers (quota refusal, provider error after one retry, validation rejection) stay
   distinguishable in the returned `outcome`.
10. **Persistence, transaction and traceability (D10).** One evaluation row per attempt
    (`ai_evaluations_attempt_key`), create-or-read semantics; `revision` starts at 1 and is the
    only regeneration counter (no extra column). The write transaction is exactly three legs:
    insert or revise the `ai_evaluations` row, insert the `remedial_sets`/`remedial_items`
    proposal, call `notifyFeedbackReady(tx, { studentId, attemptId })`. A failure of any leg rolls
    the whole thing back, so no evaluation row survives without its notification and vice versa.
    No provider call happens inside that transaction (`DATABASE-DESIGN.md` §10). Traceability
    columns come from the port (`prompt_key`, `prompt_version`, `model`, non-empty `chunk_ids` for
    retrieval-based calls — `SEC-AI-08`); no prompt body, answer text or diagnosis string is
    copied into `ai_calls` (M04's writer) and no answer key enters `audit_logs.metadata`
    (`SEC-AUDIT-02`).
11. **Regeneration (D11).** Owned by the owning teacher only; cap three regenerations, encoded as
    `revision <= 4` (initial 1 → 2, 3, 4; a fourth `regenerate` is `RATE_LIMITED` and `revision`
    never exceeds 4). A foreign actor's regenerate is `NOT_FOUND`, byte-identical to a
    never-existing attempt (`AUTH-RBAC.md` §10 `A-03`). A regenerate always attempts a fresh
    provider call, including from a fallback row; success replaces the narrative and clears
    `generated_without_ai`; the previous revisions' call history and chunk ids remain in
    `ai_calls`.
12. **The remedial proposal is deterministic, never generated (D12).** Candidates, ordering,
    cap 3, top-up, the "fewer than two → no set" rule and the never-re-propose rule are fixed in
    §5 step 6. The set is exposed to the page through the stored narrative's `recommendations`
    entry `{ kind: 'remedial', target_id: setId, reason }`; `remedial_offer` has no column.
13. **Remedial lifecycle, decision record and audit (D13).** Forward-only transitions
    `proposed → approved → completed` and `proposed → rejected`. `approved`, `completed` and
    `rejected` are decisions, so each records the deciding teacher and the decision time in
    `approved_by`/`approved_at` (the column pair is the decision record for any non-`proposed`
    state, per the `remedial_sets` check of `DATABASE-CONSTRAINTS.md` §5). A second decision on a
    decided set is `CONFLICT`; a foreign actor's decision is `NOT_FOUND`. Approval notifies the
    student (`OP-AI-02`, `FR-AI-010`) inside its transaction and writes exactly one
    `remedial.decide` audit row with `{ decision: 'approved' }`; rejection writes exactly one with
    `{ decision: 'rejected', reason? }` (`SEC-AUDIT-01`). No free-text reason ever enters
    `remedial_sets` — no such column exists.
14. **Micro-quiz serving, option A (D14).** The module functions are built now and the interactive
    page is deferred with the scaffold (decision 17). `getRemedialQuiz(actor, { setId })` returns
    the set's status plus key-free items and empties the item list while the set is not
    `approved`; `submitRemedialQuiz(actor, { setId })` moves `approved → completed` and sets
    `completed_at`. Two additive contract rows are part of this deliverable, not a follow-up:
    route `RD-AI-02` `/siswa/latihan-remedial/[setId]` (student, own set) and operation
    `OP-AI-05 action:ai.submitRemedialQuiz` (student, own approved set, default 60/min bucket,
    CSRF mechanism stated exactly as `OP-AI-01..03`), plus the column
    `remedial_sets.completed_at timestamptz` (nullable, check
    `status <> 'completed' OR completed_at IS NOT NULL`). If the human refuses the column,
    completion sets `status` only; no requirement depends on the timestamp.
15. **Recommendation targets resolve through `learning`, option a (D15).** `ai-feedback` gains a
    read dependency on `learning` through its public entry point (`MODULE-MAP.md` §4.1), recorded
    as a documented dependency correction of `MODULE-MAP.md` §1/§2/§3 in this milestone — no ADR,
    because no approved technology changes and no module boundary is crossed.
    `learning_modules` has **no** `topic_tag` column, so the module target of a topic is resolved
    through `material_chunks.topic_tag`/`module_id` (the module topic carrier of
    `KNOWLEDGE-BASE-STRATEGY.md` §4) inside `LearningPort.resolveTopicTargets`, and the simulation
    card needs `module_simulation_links`, which only `learning` may read. When no link exists the
    module card stands alone — `FR-AI-005` requires at least one module or simulation
    recommendation. The divergence in `milestones/M05/DEPENDENCY-MAP.md` §1 is recorded as a
    finding (`R-604`), not silently relied on.
16. **Read surfaces and ownership (D16).** `evaluateAttempt(actor, { attemptId, regenerate? })` is
    the `OP-AI-01` create-or-read-or-regenerate entry; `getEvaluationForAttempt(actor,
    { attemptId })` is a pure read that returns `null` and never generates. Visibility is the
    `AUTH-RBAC.md` §5/§9 predicate — the owning student, or the teacher whose class the attempt
    belongs to; everything else is `NOT_FOUND` with a shape byte-identical to a never-existing
    identifier (`A-03`). The displayed score always comes from the stored `assessment_results` row
    (`SEC-DATA-01`).
17. **Deferred, with owner and date (D17).** Deferred to the M00 scaffold: the feedback page
    `/siswa/umpan-balik/[attemptId]` (`RD-ASSESS-04`), the micro-quiz page
    `/siswa/latihan-remedial/[setId]` (`RD-AI-02`), and the three Playwright journeys
    `E-601..E-603`. Deferred to the app-layer submit action (M05 submit path + scaffold): the
    automatic `evaluateAttempt` call after a submission commits, which is the `DF-05` trigger; the
    module-level behaviour is fully verified by `I-603`/`I-604` calling the same function, and the
    automatic leg is recorded `PARTIAL (owner: M00 scaffold + M05 submit path, 2026-12-08)`.
18. **Recorded findings, not new scope (D18).** (a) `admin.getAiUsage` and the admin AI-usage page
    (`FR-ADMIN-004`) have no task row in `TASKS.md` although M04's plan calls them "M06/M07
    territory": M06 does not build them and records the finding for the human (`R-605`) — no task
    id is invented, because task ids are created by prompt 7. (b) `FR-AI-006`'s second leg
    ("deleting an attempt is refused while an evaluation references it") is clarified by the
    literal contract: the FK is `ai_evaluations.attempt_id → assessment_attempts.id on delete
    cascade` (`DATABASE-CONSTRAINTS.md` §3, `ERD.md`) and no attempt-deletion operation exists
    (`API-SPEC.md` §7 lists `attempt.void` only), so M06 asserts the non-null unique `attempt_id`
    and records the leg as operation-level (`ACCEPTANCE-CRITERIA.md` §3). (c) `docs/13-reports/`
    does not exist yet; the M06 test report is created there at closure (prompt 14), never claimed
    early.

## 1. Objective and Gate

Deliver M06: the `ai-feedback` module — a stored, traceable, owner-only narrative evaluation of a
submitted or expired attempt, assembled from the deterministic score, the per-item correctness and
the distractor diagnosis of every chosen wrong option, with the four mandatory components of
`FR-AI-005`, a deterministic remedial-set proposal the owning teacher approves or rejects, a
key-free micro-quiz behind that approval, a three-regeneration cap for the owning teacher and a
stored deterministic fallback whenever generation fails (`MILESTONE-ROADMAP.md` §9). Every item of
FR-AI-004, FR-AI-005, FR-AI-006, FR-AI-010 and FR-AI-014 has a passing test named in §7; no
displayed score or count is derived from narrative text (`NFR-DATA-001`, `SEC-DATA-01`), and no
answer key or distractor diagnosis crosses the boundary to a student (`SEC-AZ-06`, `A-10`).

**Exit gate: `G7`** (decision 1; `MILESTONE-ROADMAP.md` §1). **Entry gate: `G10`** — this plan set
must be approved before the first chapter starts (`GOVERNANCE.md` §4).

## 2. Scope

| In scope | Out of scope |
|:---|:---|
|`modules/ai-feedback/{ports,policy,validators,fallback,selection,service,index}.ts` and the module-boundary types|every provider adapter, prompt template content, retrieval implementation and quota ledger (`ai-core`, M04; `BLK-003`)|
|Three ai-feedback-owned tables, one enum, their checks/uniques/indexes and one generated migration (decision 4)|`assessment_attempts`, `assessment_results`, `student_answers`, `questions`, `users`, `classes` — declared as FK targets only (M05/M01 own them)|
|`evaluateAttempt`, `getEvaluationForAttempt`, `approveRemedialSet`, `rejectRemedialSet`, `getRemedialQuiz`, `submitRemedialQuiz` + the transaction-scoped `proposeRemedialSet`|`app/**` pages for `RD-ASSESS-04` and `RD-AI-02`, `components/feedback/*` and the Playwright journeys — DEFERRED to the M00 scaffold (decision 17)|
|`buildFallbackEvaluation`, the `Hasil sementara tanpa AI` constant and the outcome mapping of decision 9|the `ai_calls` writer and the `ai_outcome` decision (`ai-core`, M04); M06 passes the builder and reads the outcome|
|RBAC/ownership enforcement inside every module function (`AUTH-RBAC.md` §5, §9)|`requireRole` itself, the session and the identity actor (M01); M06 receives the actor|
|The five ports of decision 5 with their input/result types, plus fake and throwing implementations in `tests/`|the real adapters over M04/M05 modules, if those exist at execution time (an execution-time option, `R-601`)|
|Unit, integration and contract suites (`TEST-PLAN.md` §5)|the three e2e journeys (`E-601..E-603`, `DEFERRED`)|
|Two specification instances (§9) and the contract updates of §9|`admin.getAiUsage` and the admin AI-usage page (`FR-ADMIN-004`, decision 18a)|

## 3. Chapters

| Chapter | Name | Tasks | Exit |
|:---|:---|:---|:---|
|C06-01|Evaluation orchestration and persistence|T06-001, T06-004, T06-005|one stored evaluation per attempt with traceability columns, the create-or-read rule, the three-leg transaction, the `revision <= 4` cap and a stored deterministic fallback for each of the three triggers|
|C06-02|Narrative composition and validation|T06-002|the nine checks of decision 8 in fixed order, the derived `weak_topics`, the numeric cross-check and the four-component contract of `FR-AI-005`|
|C06-03|Remedial set lifecycle and micro-quiz serving|T06-003|the deterministic 2–3 item proposal, the forward-only decision set with its audit and notification legs, and the key-free micro-quiz read plus completion|

Boundaries, entry conditions and files: `CHAPTER-MAP.md`. The three chapters are the roadmap §9
chapters; no chapter is added and none is merged.

## 4. Tasks and Order

| Step | Chapter / task | Deliverable | Exit evidence |
|:---|:---|:---|:---|
|1|C06-01 / T06-001 (schema half)|`platform/db/schema/ai-feedback.ts` (`remedial_status` + three tables + constraints + indexes, §7 of the data dictionary as amended by decision 14) and the generated migration|`I-601`, `I-602`, `I-616`|
|2|C06-02 / T06-002 (validator half)|`modules/ai-feedback/{policy,validators}.ts` — pure: the threshold of decision 6, the weak-topic derivation, the nine checks of decision 8|`U-601`, `U-602`, `U-603`, `U-604`, `U-605`|
|3|C06-01 / T06-001 (orchestration half)|`modules/ai-feedback/{ports,service,index}.ts` — the input record of decision 7, the create-or-read rule and transaction of decision 10, the ownership of decision 16|`U-612`, `I-603`, `I-604`, `I-615`|
|4|C06-01 / T06-004|the regeneration path and the cap of decision 11|`U-608`, `I-611`, `I-612`|
|5|C06-01 / T06-005|`modules/ai-feedback/fallback.ts`, the notice constant and the outcome mapping of decision 9|`U-609`, `U-610`, `U-611`, `I-605`, `I-606`|
|6|C06-03 / T06-003 (proposal half)|the selection rule of decision 12, `proposeRemedialSet` inside the transaction, the `remedial` recommendation entry|`U-606`, `I-607`|
|7|C06-03 / T06-003 (decision half)|`approveRemedialSet`/`rejectRemedialSet`, the lifecycle predicates, the audit and notification legs of decision 13|`U-607`, `I-608`, `I-609`, `I-610`|
|8|C06-03 / T06-003 (serving half)|`getRemedialQuiz`/`submitRemedialQuiz` of decision 14|`I-613`, `I-614`|
|9|docs half (spans all)|the two `docs/09-specifications/` instances and every contract-doc update of §9|file audit|
|10|closure preparation|full §7 suite run, the milestone test report, the `TASKS.md`/`PROGRESS.md`/`IMPLEMENTATION-LOG.md` rows and `G7`|`AC-10`, `AC-11`, `AC-12`|

Step 2 and steps 4–5 may run in any session order after step 1, and step 2 may run in parallel with
step 1. No session implements two chapters (`9_plan_implementation.md` token efficiency). The
chapter→task→requirement→test→criterion mapping is fixed:

| Task | Chapter | Requirement | Tests | Criterion |
|:---|:---|:---|:---|:---|
|T06-001|C06-01|FR-AI-004, FR-AI-006|U-601, U-602, U-612, I-601, I-602, I-603, I-604, I-607, I-615, I-616|AC-01, AC-04, AC-08|
|T06-002|C06-02|FR-AI-005|U-603, U-604, U-605, I-603|AC-02, AC-07|
|T06-003|C06-03|FR-AI-010|U-606, U-607, I-608, I-609, I-610, I-613, I-614|AC-03|
|T06-004|C06-01|FR-AI-004|U-608, I-611, I-612|AC-06|
|T06-005|C06-01, C06-02|FR-AI-014|U-609, U-610, U-611, I-605, I-606|AC-05|

## 5. Implementation Order

1. **Schema and enum (step 1; C06-01 / T06-001 schema half).**
   `platform/db/schema/ai-feedback.ts` declares the Postgres enum `remedial_status`
   (`proposed`, `approved`, `rejected`, `completed`; `DATABASE-CONSTRAINTS.md` §2) and the three
   tables of `DATA-DICTIONARY.md` §7: `ai_evaluations` (`attempt_id` FK → `assessment_attempts`
   `on delete cascade`, `student_id` FK → `users` restrict, unique `ai_evaluations_attempt_key`,
   check `revision >= 1`, `chunk_ids uuid[]` default `'{}'`), `remedial_sets` (`evaluation_id` FK
   cascade, `student_id` restrict, `approved_by` set null, `status remedial_status` default
   `'proposed'`, unique `remedial_sets_topic_key` on `(evaluation_id, topic_tag)`, check
   `status = 'proposed' OR (approved_by IS NOT NULL AND approved_at IS NOT NULL)`, plus
   `completed_at timestamptz` nullable with check
   `status <> 'completed' OR completed_at IS NOT NULL` — decision 14) and `remedial_items`
   (`set_id` FK cascade, `question_id` FK → `questions` restrict, unique `remedial_items_key` on
   `(set_id, question_id)`). Indexes are exactly the three of `INDEXING-STRATEGY.md` §6:
   `evaluations_student_idx (student_id, created_at DESC)`, `evaluations_fallback_idx
   (generated_without_ai) where generated_without_ai`, `remedial_sets_student_idx
   (student_id, status)`. The parent tables are FK targets only: M06 files never run SQL against a
   foreign table and import another module only through its `index.ts` (`MODULE-MAP.md` §4.1,
   §4.2). Then generate the migration and apply it **twice** to a
   disposable Neon branch (`DATABASE-MIGRATION.md`): the second run is a no-op.
2. **Policy, weak topics and validators (step 2; C06-02 / T06-002 validator half).**
   `modules/ai-feedback/policy.ts` holds the pure, dependency-free decisions:
   `MASTERY_THRESHOLD_PERCENT = 75` (the one definition, read from the validated
   `AI_FEEDBACK_MASTERY_THRESHOLD_PERCENT`; non-numeric is a startup error),
   `deriveWeakTopics(items)` (per `topic_tag` share `correct / total × 100 < 75`; empty list when
   no topic is below), `weakestTopic(items)` (lowest share, ties broken by the first
   `order_index`; `null` when the list is empty), `REVISION_MAX = 4`, `REGENERATION_MAX = 3`,
   `REMEDIAL_ITEM_MIN = 2`, `REMEDIAL_ITEM_MAX = 3`, and the lifecycle predicates of step 7.
   `modules/ai-feedback/validators.ts` holds `validateEvaluationPayload(input, candidate)`, which
   runs these **nine checks in this fixed order**, each returning `{ ok: true }` or
   `{ ok: false, reason }` with a deterministic machine reason:

   |#|Check|Reject reason|
   |:---|:---|:---|
   |1|schema conformance: `summary`, `misconception_map[]`, `weak_topics[]`, `recommendations[]`, `remedial_offer` present with the documented types; unknown members are dropped, not rejected|`schema_invalid`|
   |2|`summary` ≤ 300 tokens and at most four sentences|`summary_too_long`|
   |3|every `misconception_map` row ≤ 80 tokens, exactly one row per chosen wrong option, and the row's `misconception` text contains that option's `distractor_diagnosis` verbatim|`misconception_ungrounded`|
   |4|`recommendations` ≤ 5 rows, every `kind` in `module` \| `simulation` \| `remedial`, every `target_id` resolving to a module/simulation the student may read or to this evaluation's own proposal|`recommendation_unresolved`|
   |5|numeric cross-check: every number in `summary` or in an `evidence` field is one of the input figures of decision 7 (`SDD.md` §8.2)|`number_untraceable`|
   |6|the model's `weak_topics` equals the derived list of decision 6 exactly, otherwise the payload is rejected and the derived list is stored|`weak_topics_mismatch`|
   |7|`remedial_offer.topic_tag` equals the weakest derived topic and `item_count` ∈ 2..3|`remedial_offer_invalid`|
   |8|markup: only approved inline elements survive sanitisation; no raw HTML, no image, no external link|`markup_rejected`|
   |9|language: Indonesian text (`PROMPT-ENGINEERING.md` §3)|`language_rejected`|

   A rejection maps to `ai_outcome = 'invalid_output'` and the fallback of step 5. Lengths are
   counted by the tokenizer the `ai-core` validator uses, imported as a type-only contract; the
   unit suite counts words × 1.3 as its deterministic stand-in and the delta is recorded with the
   step-3 adapter notes (`R-601`).
3. **Ports, service and the write transaction (step 3; C06-01 / T06-001 orchestration half).**
   `modules/ai-feedback/ports.ts` declares exactly these five seams:

   |Port|Members|
   |:---|:---|
   |`AssessmentPort`|`getAttemptForFeedback(actor, { attemptId })` → attempt identity or `null` when it does not exist **or** is not permitted; `getResultForAttempt(attemptId)`; `getItemOutcomes(attemptId)` → per item `{ questionId, orderIndex, topicTag, isCorrect, selectedOptionLabel?, diagnosis? }`; `listTopicBankQuestions({ classId, topicTag })`|
   |`AiCorePort`|`checkQuota(actor, { studentId, classId, feature: 'feedback' })`; `generateFeedback(actor, { promptKey: 'diagnostic-feedback', input, fallbackBuilder })` → `{ payload, generatedWithoutAi, promptKey, promptVersion, model, chunkIds, retrievedModules, outcome }`|
   |`LearningPort`|`resolveTopicTargets(actor, { classId, topicTag })` → `{ moduleId, simulationId? }` or `null`; `getModuleForStudent(actor, moduleId)`|
   |`NotificationsPort`|`notifyFeedbackReady(tx, { studentId, attemptId })` — the `notifications` writer of ADR-0009|
   |`AuditPort`|`record(tx, { actorUserId, action: 'remedial.decide', entity: 'remedial_set', entityId, metadata: { decision, reason? } })`|

   `modules/ai-feedback/service.ts` implements `evaluateAttempt(actor, { attemptId, regenerate? },
   deps)` — the `OP-AI-01` entry — and `getEvaluationForAttempt(actor, { attemptId }, deps)`, the
   pure read that returns `null` and never generates. `evaluateAttempt` runs, in this order:
   (a) resolve the attempt through the port; `null` → `NOT_FOUND` (the `A-03` shape); status
   `in_progress`, `voided` or absent → `CONFLICT`/`NOT_FOUND` per `API-SPEC.md` §8; `submitted` or
   `expired` proceed. (b) read the stored `assessment_results` row and the item outcomes and build
   the input record of decision 7. (c) read any existing `ai_evaluations` row: with
   `regenerate` unset the stored row is returned and **no** provider call happens (idempotency,
   `I-604`). (d) `checkQuota(…, feature: 'feedback')`; a refusal stores the fallback with outcome
   `quota_blocked` and makes no provider call. (e) `generateFeedback(…, fallbackBuilder:
   buildFallbackEvaluation)`; M04 decides *when* to fall back and writes the `ai_calls` row. (f)
   validate the payload with the nine checks; a rejection stores the fallback with outcome
   `invalid_output`. (g) one transaction — the only write path — with exactly three legs: insert
   `ai_evaluations` (or update it in place on regeneration, `revision` incremented),
   `proposeRemedialSet(tx, …)` of step 6, and `deps.notifications.notifyFeedbackReady(tx, {
   studentId, attemptId })`. A throw in any leg rolls all three back (`I-607`). **No provider or
   network call happens inside the transaction** (`DATABASE-DESIGN.md` §10). The row carries
   `prompt_key`, `prompt_version`, `model` and a non-empty `chunk_ids` for a retrieval-based call
   (`SEC-AI-08`); `generated_without_ai` is `true` only for a stored fallback. `index.ts` exports
   the six route-facing functions and the transaction-scoped `proposeRemedialSet`.
4. **Regeneration (step 4; C06-01 / T06-004).** `evaluateAttempt` with `regenerate: true` accepts
   the owning teacher only: a student actor or a teacher of another class is `NOT_FOUND`
   byte-identical to a never-existing attempt. The cap is read before any provider call: with
   `revision = 4` (three regenerations already spent) the call returns `RATE_LIMITED` with
   `retry_after_seconds`, writes nothing and contacts no provider (`U-608`, `I-611`). Otherwise
   the same pipeline runs; a success overwrites `summary`, `misconception_map`, `weak_topics`,
   `recommendations`, `chunk_ids`, `prompt_key`, `prompt_version`, `model`, sets
   `generated_without_ai = false`, sets `revision + 1` and `updated_at = now()`; a failure keeps
   the shape of step 5 with the incremented revision (`I-612`). Earlier revisions' `ai_calls` rows
   are never touched — M04's append-only ledger is the call history.
5. **Fallback (step 5; C06-01 / T06-005).** `modules/ai-feedback/fallback.ts` exports
   `buildFallbackEvaluation(input)` and `FALLBACK_NOTICE = 'Hasil sementara tanpa AI'`, the single
   UI constant (`WIREFRAME-SPEC.md` §7). The builder is pure and byte-reproducible: `summary` is
   template text assembled from the stored score (`score`, `maxScore`, `correctCount`,
   `totalCount`), one `misconception_map` row per wrong item naming that option's
   `distractor_diagnosis` verbatim and marked as the item's recorded diagnosis, `weak_topics` =
   the derived list, `recommendations` = the module resolved by
   `LearningPort.resolveTopicTargets` for the weakest topic and then its linked simulation when
   one exists (module only when it does not), `remedial_offer` = the same deterministic proposal
   as the AI path. `generated_without_ai = true`; the text claims no model authorship. The three
   triggers stay distinguishable in the returned `outcome` — `quota_blocked`, `provider_error`,
   `invalid_output` — while all three store the same deterministic content (`U-609`..`U-611`).
6. **Deterministic remedial selection and proposal (step 6; C06-03 / T06-003 proposal half).**
   `modules/ai-feedback/selection.ts` exports
   `selectRemedialItems(candidates, answeredCorrectIds, answeredWrongIds)`, a pure function over
   the rows of `AssessmentPort.listTopicBankQuestions({ classId, topicTag })`. Candidates are the
   questions whose `topic_tag` equals the **weakest** derived topic of decision 6, belonging to an
   assessment of the attempt's class (`assessments.class_id = attempt.classId`), excluding the
   items the student answered correctly in this attempt, ordered by `questions.id` ascending. The
   rule: take up to 3; if fewer than 2 remain, top up from the topic's correctly answered items in
   the same `questions.id` order; if still fewer than 2, return `null` — no set is proposed, the
   offer is omitted, `weak_topics` is retained, and the case is recorded `PARTIAL` for `FR-AI-010`
   in `ACCEPTANCE-CRITERIA.md` §3. `proposeRemedialSet(tx, { evaluationId, studentId, classId,
   topicTag, items, deps })` inserts one `remedial_sets` row (`status = 'proposed'`) and its
   `remedial_items` rows with `order_index` 1..n in the same transaction as step 3(g). A set that
   already exists for `(evaluation_id, topic_tag)` — including a `rejected` one — is never
   automatically re-proposed (`remedial_sets_topic_key`; `AI-ASSESSMENT-SPEC.md` §3). The stored
   narrative's `recommendations` carries exactly one `{ kind: 'remedial', target_id: setId,
   reason }` entry, which is the deep link the feedback page renders (`remedial_offer` has no
   column of its own).
7. **Lifecycle, decision, audit and notification (step 7; C06-03 / T06-003 decision half).**
   `policy.ts` holds the pure predicates — `canDecide(status)` is `status = 'proposed'`,
   `canComplete(status)` is `status = 'approved'`, and nothing else. The transition set is exactly
   `proposed → approved`, `proposed → rejected`, `approved → completed`; `completed` and `rejected`
   are terminal. `approveRemedialSet(actor, { setId }, deps)`: the actor must be the owning teacher
   of the set's student's class (`AUTH-RBAC.md` §5, §9), otherwise `NOT_FOUND`; a set that is not
   `proposed` is `CONFLICT`. In one transaction it sets `status = 'approved'`,
   `approved_by = actor.userId`, `approved_at = now()`, calls the student notification of
   `OP-AI-02` (`FR-AI-010`) and writes exactly one audit row through `AuditPort.record(tx, { …,
   action: 'remedial.decide', metadata: { decision: 'approved' } })`. `rejectRemedialSet(actor,
   { setId, reason? }, deps)` applies the same predicates, sets `status = 'rejected'` with
   `approved_by`/`approved_at` as the decision record, keeps the reason **out** of
   `remedial_sets` (no such column) and writes exactly one `remedial.decide` audit row with
   `metadata = { decision: 'rejected', reason? }` (`SEC-AUDIT-01`, `SEC-AUDIT-02`: no option text,
   no answer key, no diagnosis string). A second decision on a decided set is `CONFLICT` and writes
   nothing.
8. **Micro-quiz serving (step 8; C06-03 / T06-003 serving half).**
   `getRemedialQuiz(actor, { setId }, deps)` returns
   `{ set: { setId, topicTag, status, approvedAt, completedAt }, items: [{ questionId,
   stemMarkdown, options: [{ label, textMarkdown }] }] }`. The projection is **key-free always**:
   `is_correct` and `distractor_diagnosis` are absent from the column list, and `items` is empty
   while the set is not `approved`. Visibility: the set's own student only; a foreign student or
   teacher is `NOT_FOUND` byte-identical to a never-existing set. `submitRemedialQuiz(actor,
   { setId }, deps)` accepts the set's own student on an `approved` set, moves it to `completed`,
   sets `completed_at = now()` and returns `{ ok: true, completedAt }`; it scores nothing, stores
   no answer and never touches `student_answers` — practice completion only (per-item correctness
   stays reachable through the assessment review surface of `ASSESSMENT-REVIEW-SPEC` once the
   assessment closes).
9. **Documentation half (step 9; spans all chapters).** Write
   `docs/09-specifications/AI-FEEDBACK-VIEW-SPEC.md` and
   `docs/09-specifications/AI-REMEDIAL-QUIZ-SPEC.md` from `FEATURE-SPEC-TEMPLATE.md`, reusing the
   frozen `FR-`, `OP-`, `RD-` and table ids and defining no new one except the two additive rows of
   decision 14. Then apply the contract updates of §9 in one pass, so the documents and the code
   never disagree: `DATA-DICTIONARY.md` §7 (`completed_at`), `DATABASE-CONSTRAINTS.md` §5 (the
   completion check), `API-SPEC.md` §8 (`OP-AI-05`), `API-ENDPOINT-MAP.md` §1/§2/§3/§4 (`OP-AI-05`,
   `RD-AI-02`, the 50→51 operation and 13→14 read-surface counts), `AUTH-RBAC.md` §4/§5/§8/§9,
   `SITEMAP.md` §1/§3, `MODULE-MAP.md` §1/§2/§3 (the `learning` edge and the two quiz functions),
   `TEST-PLAN.md` §2 and `SECURITY-CHECKLIST.md` §6 only if its surface table enumerates entry
   points.
10. **Closure preparation (step 10).** Run the whole §7 suite, write
    `docs/13-reports/M06-TEST-REPORT.md` with one row per test id and the evidence of `TEST-PLAN.md`
    §3, append the `TASKS.md` §M06 status column, the `PROGRESS.md` §1 M06 row and §2 `G7` row and
    one `IMPLEMENTATION-LOG.md` entry, then raise `G7` for the human (`AC-10`..`AC-12`). The three
    e2e journeys and the two page guards stay `DEFERRED` with owner and date (`TEST-PLAN.md` §4).

## 6. Files Expected

Module and test files:

| File | Step | Purpose |
|:---|:---|:---|
|`platform/db/schema/ai-feedback.ts` + `platform/db/migrations/<NNNN>_ai-feedback.sql` (+ `meta/`)|1|`remedial_status` enum, `ai_evaluations`, `remedial_sets` (with `completed_at`), `remedial_items`, every check/unique/index of `INDEXING-STRATEGY.md` §6|
|`modules/ai-feedback/ports.ts`|3|the five seams of decision 5 and their input/result types|
|`modules/ai-feedback/policy.ts`|2|`MASTERY_THRESHOLD_PERCENT`, `deriveWeakTopics`, `weakestTopic`, the revision/item caps and the lifecycle predicates|
|`modules/ai-feedback/validators.ts`|2|the nine checks of decision 8 (schema + cross-checks), each returning a machine reason|
|`modules/ai-feedback/fallback.ts`|5|`buildFallbackEvaluation` and `FALLBACK_NOTICE` (decision 9)|
|`modules/ai-feedback/selection.ts`|6|`selectRemedialItems` (decision 12)|
|`modules/ai-feedback/service.ts`|3–8|the six route-facing functions and the transaction-scoped `proposeRemedialSet`|
|`modules/ai-feedback/index.ts`|3–8|the exported contract of `MODULE-MAP.md` §3 plus `rejectRemedialSet`, `getRemedialQuiz`, `submitRemedialQuiz`|
|`tests/unit/feedback/{policy,validators,fallback,lifecycle}.test.ts`|2–8|`U-601`..`U-612`|
|`tests/integration/feedback/{schema,evaluation,remedial,regeneration}.test.ts` + `fixtures.ts`|1–8|`I-601`..`I-616` on a disposable Neon branch|

Documentation files:

| File | Step | Purpose |
|:---|:---|:---|
|`docs/09-specifications/AI-FEEDBACK-VIEW-SPEC.md`|9|FEATURE-SPEC instance (feedback view)|
|`docs/09-specifications/AI-REMEDIAL-QUIZ-SPEC.md`|9|FEATURE-SPEC instance (remedial micro-quiz)|
|`docs/03-data/DATA-DICTIONARY.md`, `docs/03-data/DATABASE-CONSTRAINTS.md`|9|the `completed_at` column and the completion check|
|`docs/04-api/API-SPEC.md`, `docs/04-api/API-ENDPOINT-MAP.md`, `docs/04-api/AUTH-RBAC.md`|9|`OP-AI-05`, `RD-AI-02` and their guards|
|`docs/05-ux/SITEMAP.md`, `docs/02-architecture/MODULE-MAP.md`|9|the third feedback-adjacent surface; the `learning` edge and the quiz functions|
|`docs/11-quality/TEST-PLAN.md`, `docs/11-quality/SECURITY-CHECKLIST.md`|9|the M06 suite row; `OP-AI-05` in the CSRF surface table if one exists|
|`docs/10-tasks/{TASKS.md,PROGRESS.md,IMPLEMENTATION-LOG.md}`|10|register rows, milestone and `G7` records, chronological entry|

No `tests/e2e/feedback.spec.ts` is created (decision 17); the deferral is a `TEST-PLAN.md` §4 row.

## 7. Required Tests

Unit (`node --test`, no network, no database, files under `tests/unit/feedback/`):

|ID|Asserts|Requirement|
|:---|:---|:---|
|U-601|weak-topic derivation: per-topic share below 75 %, empty list when every topic passes, tie-break by first `order_index`, a topic answered only wrong is weak|FR-AI-004, FR-AI-005|
|U-602|the mastery threshold is one exported constant read from one config key; default 75; a non-numeric value is a startup error|FR-AI-004, `R-609`|
|U-603|the nine checks of decision 8 in fixed order, each returning `{ ok: false, reason }`: missing component, long summary, ungrounded `target_id`, non-traceable misconception row, `weak_topics` echo mismatch, wrong `remedial_offer` topic, `item_count` outside 2..3, non-Indonesian text, external markup|FR-AI-005, FR-AI-010, `SEC-AI-05`|
|U-604|numeric honesty: a number in `summary`/`evidence` absent from the input record is rejected; every input figure is accepted|FR-AI-004, `AI-03`|
|U-605|the stored `weak_topics` is always the derived list, never the model's wording|FR-AI-005|
|U-606|the selection rule of decision 12: class- and topic-scoped candidates, correctly answered items excluded, `questions.id` order, cap 3, top-up rule, `null` below two candidates|FR-AI-010|
|U-607|lifecycle predicates: only `proposed → approved`, `proposed → rejected`, `approved → completed`; a decided set yields `CONFLICT`; a foreign actor yields `NOT_FOUND`; `completed` and `rejected` are terminal|FR-AI-010|
|U-608|regeneration cap arithmetic: revisions 2, 3, 4 allowed, the fourth regenerate is `RATE_LIMITED`, no AI call is attempted on refusal, a non-owner is `NOT_FOUND`|FR-AI-004|
|U-609|`buildFallbackEvaluation` determinism: same input twice produces byte-identical output; one misconception row per wrong answer naming the diagnosis verbatim; `generated_without_ai` true; recommendation = module of the weakest topic then its linked simulation|FR-AI-014|
|U-610|fallback text is Indonesian, contains no AI claim, and `Hasil sementara tanpa AI` is exported once|FR-AI-014, `WIREFRAME-SPEC.md` §7|
|U-611|the three fallback triggers stay distinguishable (`quota_blocked`, `provider_error`, `invalid_output`) in the returned outcome while all three produce a stored fallback|FR-AI-014, `AI-ARCHITECTURE.md` §3|
|U-612|visibility policy: own attempt or owning teacher allowed; another student or another teacher `NOT_FOUND`, error shape byte-identical to a never-existing attempt id|FR-AI-006, `A-03`|

Integration (Vitest + a disposable Neon branch, fixed clock, seeded fixture class, files under
`tests/integration/feedback/`):

|ID|Asserts|Requirement|
|:---|:---|:---|
|I-601|schema audit: `remedial_status` values, uniques `ai_evaluations_attempt_key`/`remedial_sets_topic_key`/`remedial_items_key`, check `revision >= 1`, the `completed_at` check of decision 14, the decision-implies-decider check, the three indexes of `INDEXING-STRATEGY.md` §6, the FK delete rules of `DATABASE-CONSTRAINTS.md` §3; the migration applies twice idempotently|FR-AI-006|
|I-602|a direct insert whose `ai_evaluations.student_id` differs from the attempt's student fails (`DATABASE-CONSTRAINTS.md` §8 `S-05`)|FR-AI-006, S-05|
|I-603|`evaluateAttempt` happy path with the stub ai-core port: one stored evaluation, `generated_without_ai = false`, `revision = 1`, traceability columns populated (`SEC-AI-08`), result figures identical to the stored `assessment_results` row|FR-AI-004, `AI-01`, `SEC-DATA-01`|
|I-604|idempotency: a second request returns the stored row, still one row, no second provider call (`AI-FEEDBACK-SPEC.md` §7)|FR-AI-006|
|I-605|invalid payload and score contradiction: never stored as AI output; the stored text equals `buildFallbackEvaluation` output byte for byte; the call outcome is `invalid_output` (`AI-02`, `AI-03`)|FR-AI-011, FR-AI-014, `R-606`|
|I-606|provider failure → fallback row + `provider_error`; quota exhausted → fallback row + `quota_blocked` with no provider call (`SEC-AI-06`, `SEC-AI-07`, `SEC-RATE-04`)|FR-AI-013, FR-AI-014|
|I-607|the transaction of decision 10: evaluation + proposal + `notifyFeedbackReady` commit together; a throwing notification rolls back and leaves no evaluation row and no proposal|FR-NOTIF-001, `DATABASE-DESIGN.md` §10|
|I-608|approval: `proposed → approved` sets `approved_by`/`approved_at`, notifies the student, is refused for a set whose student is outside the teacher's class (`NOT_FOUND`), and is `CONFLICT` on a decided set|FR-AI-010|
|I-609|rejection: `proposed → rejected` records the deciding teacher, keeps the reason out of `remedial_sets`, and a rejected `(evaluation, topic)` is never auto-re-proposed|FR-AI-010, `SEC-AUDIT-02`|
|I-610|exactly one `remedial.decide` audit row per decision with `metadata` holding the decision and an optional reason and **no** option text, answer key or diagnosis|`SEC-AUDIT-01`|
|I-611|regeneration: revisions 2..4 with the earlier call history retained; a fourth attempt is `RATE_LIMITED` and `revision` never exceeds 4; a foreign regenerate writes nothing|FR-AI-004, `A-03`|
|I-612|regeneration from a fallback row attempts a fresh provider call; success replaces the narrative and clears `generated_without_ai`; failure re-stores a fallback with the incremented revision|FR-AI-014|
|I-613|serving of decision 14: while `proposed` the payload carries the status and no items; after `approved` exactly the set's items in `order_index`, key-free (no `is_correct`, no diagnosis); `submitRemedialQuiz` sets `completed` with `completed_at` and the same items stay referenced|FR-AI-010, `SEC-DATA-01`|
|I-614|a foreign student's read of an evaluation, a set or the quiz is `NOT_FOUND`, byte-identical to a never-existing id|FR-AI-006, `A-03`, `SEC-DATA-02`|
|I-615|`getEvaluationForAttempt` returns `null` and generates nothing for a submitted attempt without a row; the displayed score is the stored result, never narrative text|FR-AI-004, `SEC-DATA-01`|
|I-616|the migration delta rule of decision 4: with a parent schema present, the follow-up migration applies cleanly and alters no foreign table|`R-603`|

E2E (Playwright on staging, `tests/e2e/feedback.spec.ts` — `DEFERRED`, decision 17):

|ID|Asserts|Requirement|
|:---|:---|:---|
|E-601|feedback journey of `TEST-STRATEGY.md` §5: submit with wrong answers → open the evaluation; the narrative is stored and the remedial link is present|FR-AI-004, FR-AI-005, FR-AI-010|
|E-602|the fallback notice on the page plus the owning teacher's `Coba lagi`: `Hasil sementara tanpa AI` is shown and retry regenerates|FR-AI-014|
|E-603|approval → student micro-quiz → `completed`: the offer becomes a link after approval and completion is recorded|FR-AI-010|

The unit suite runs now with `node --test`; the integration suite needs Vitest and a disposable Neon
branch, both absent at plan time, so `I-601`..`I-616` are recorded `NOT RUN` with the future
command (`TEST-PLAN.md` §4).

## 8. Definition of Done

1. The three chapters of §3 are complete in order, each on its own verification of §4.
2. The whole §7 suite is green on the stub provider and the fake ports: `U-601`..`U-612`,
   `I-601`..`I-616`.
3. The migration applies to a fresh disposable branch and re-applies idempotently (`I-601`).
4. Exactly one `ai_evaluations` row per attempt, `revision >= 1`, and `revision` never exceeds 4
   (`I-604`, `I-611`).
5. Every fallback trigger stores a deterministic fallback marked `generated_without_ai = true` and
   never presents it as AI output (`I-605`, `I-606`).
6. The remedial lifecycle is proven forward-only with its audit and notification legs
   (`I-607`..`I-610`).
7. Ownership denial is byte-identical to a never-existing identifier for a foreign student, a
   foreign teacher and the quiz (`I-614`).
8. The two FEATURE-SPEC instances of §9 exist and cite frozen ids only.
9. The contract updates listed in `AC-09` are applied, and no other approved document changed
   byte-wise.
10. `docs/13-reports/M06-TEST-REPORT.md` exists with one row per test id and the evidence of
    `TEST-PLAN.md` §3.
11. `G7` is signed by the human owner.

## 9. Documentation Updates

| Document | Change | Driver |
|:---|:---|:---|
|`DATA-DICTIONARY.md` §7|add `remedial_sets.completed_at timestamptz yes — Set when the student finishes the approved micro-quiz`|decision 14|
|`DATABASE-CONSTRAINTS.md` §5|add the `remedial_sets` completion check `status <> 'completed' OR completed_at IS NOT NULL`|decision 14|
|`API-SPEC.md` §8|add the `OP-AI-05 action:ai.submitRemedialQuiz` row (student, own approved set, `set_id` → `{ ok, completed_at }`, `NOT_FOUND`/`CONFLICT`)|decision 14|
|`API-ENDPOINT-MAP.md` §1, §2, §3, §4, §6|add `OP-AI-05` and `RD-AI-02 /siswa/latihan-remedial/<setId>` (student, own approved set); update the AI operation count 4 → 5, the read-surface count 13 → 14, the "fifty operations … sixty-three indexed entries" sentence and the AI-feedback prompt-family row|decision 14|
|`AUTH-RBAC.md` §4, §5, §8, §9|role-matrix rows for `OP-AI-05` and `RD-AI-02`, the predicate `remedial_sets.student_id = $actor AND status = 'approved'`, the CSRF mechanism stated exactly as for `OP-AI-01..03`|decision 14|
|`SITEMAP.md` §1, §3, §6|add the micro-quiz route row and its page-to-operation mapping; the note that today names `/hasil` and `/umpan-balik` as the two views of one attempt gains the third surface|decision 14|
|`MODULE-MAP.md` §1, §2, §3|the `ai-feedback` dependency cell and graph edge gain `learning`; §3 gains `resolveTopicTargets` on `learning` and `rejectRemedialSet`, `getRemedialQuiz`, `submitRemedialQuiz` on `ai-feedback`|decisions 5, 14, 15|
|`TEST-PLAN.md` §2|the M06 suite row gains the remedial lifecycle and micro-quiz serving beside "evaluation persistence + narrative structure + fallback"|scope|
|`SECURITY-CHECKLIST.md` §6|only if the CSRF surface table enumerates entry points: add `OP-AI-05`; an existing check is never renumbered|decision 14|
|`ENVIRONMENT-VARIABLES.md` §1|add `AI_FEEDBACK_MASTERY_THRESHOLD_PERCENT` (config, `75`/`75`/`75`, read by the `ai-feedback` policy) because §3 requires an identical name set across environments and §2 rule 1 validates every variable at startup|decision 6|
|`TASKS.md` §M06, `PROGRESS.md` §1/§2, `IMPLEMENTATION-LOG.md`|task status, milestone row, `G7` row, chronological entry|closure|

Unchanged and asserted byte-identical by `AC-09`: `AI-FEEDBACK-SPEC.md` (decision 15 keeps §4's
fallback row intact), `AI-ASSESSMENT-SPEC.md`, `DATABASE-DESIGN.md`, `INDEXING-STRATEGY.md`,
`ERD.md`, `AI-ARCHITECTURE.md`, `PROMPT-ENGINEERING.md`, `KNOWLEDGE-BASE-STRATEGY.md`, `SDD.md`,
`DATA-FLOW.md`, `USER-FLOW.md`, `WIREFRAME-SPEC.md`, `COMPONENT-INVENTORY.md`.

## 10. Gate and Approval

**`G7`** (milestone exit, `MILESTONE-ROADMAP.md` §1; the §9 "G4" literal is stale — decision 1).
The human signs `G7` when §8 holds: the §7 suite green on the stub and the fake ports, the
migration applied and idempotent, one row per attempt with the revision cap respected, the fallback
stored and marked, the lifecycle forward-only with its audit and notification legs, ownership
denial byte-identical, the two specification instances written, the `AC-09` contract delta limited
to the approved rows, and the test report present. `PROGRESS.md` §1 `M06` then moves to DONE and §2
gains the `G7` row with `docs/13-reports/M06-TEST-REPORT.md` as the decision artifact.

No chapter starts before this plan set is approved (`G10`, `GOVERNANCE.md` §4). `E-601`..`E-603`
and the two page guards stay `DEFERRED` with owner and date (`TEST-PLAN.md` §4) and do not block
`G7`.

---

Status: APPROVED (pending human decision on this proposal)
Owner: Research Student
Last Updated: 2026-12-08