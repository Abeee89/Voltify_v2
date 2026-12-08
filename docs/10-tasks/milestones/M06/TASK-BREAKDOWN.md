# M06 — Task Breakdown

Milestone: M06 — AI Diagnostic Feedback
Purpose: the executable task list for M06, derived from `TASKS.md` §M06 (T06-001..T06-005) and the
chapters of `CHAPTER-MAP.md`. Each task is one bounded unit of work with its own exit evidence. The
roadmap §9 literal "T06-001..T06-008" is a stale count; the register is authoritative
(`IMPLEMENTATION-PLAN.md` decision 2).
Related: `IMPLEMENTATION-PLAN.md` §4, §5, §7, `CHAPTER-MAP.md`, `TEST-PLAN.md`, `DEPENDENCY-MAP.md`,
`docs/04-api/API-SPEC.md` §8, §11, §12, `docs/04-api/AUTH-RBAC.md` §4, §5, §9, §10,
`docs/03-data/DATA-DICTIONARY.md` §7, `docs/03-data/DATABASE-CONSTRAINTS.md` §2, §3, §4, §5, §8,
`docs/03-data/INDEXING-STRATEGY.md` §6, `docs/06-ai/AI-FEEDBACK-SPEC.md` §1–§7,
`docs/06-ai/AI-ASSESSMENT-SPEC.md` §2, §3, `docs/02-architecture/DATA-FLOW.md` §6.

## 1. Task Register

The chapter→task map is identical to `IMPLEMENTATION-PLAN.md` §3/§4 and `CHAPTER-MAP.md` §1/§4:
`C06-01` Evaluation orchestration and persistence ← T06-001, T06-004, T06-005 | `C06-02` Narrative composition and validation ← T06-002 | `C06-03` Remedial set lifecycle and micro-quiz serving ← T06-003.

|Task|Chapter|Register task (`TASKS.md` §M06)|Dependencies|Deliverable|
|:---|:---|:---|:---|:---|
|T06-001|C06-01|`evaluateAttempt` orchestration|`platform/db` client contract (M00/M01); identity actor (M01); the M04 `checkQuota`/`generateFeedback` and M05 result/item-outcome contracts, injected as `AiCorePort` and `AssessmentPort`; no intra-milestone predecessor|`platform/db/schema/ai-feedback.ts` + generated migration, `modules/ai-feedback/{ports,policy,service,index}.ts`|
|T06-002|C06-02|Narrative composition + four components|T06-001 types (the input record and payload shape); pure otherwise|`modules/ai-feedback/validators.ts` (nine checks), the derived-`weak_topics` rule in `policy.ts`|
|T06-003|C06-03|Remedial set proposal + approval + deep link|T06-001 (evaluation row, the write transaction, `notifyFeedbackReady`), T06-002 (the weakest derived topic)|`modules/ai-feedback/selection.ts`, the six route-facing functions in `service.ts`/`index.ts`|
|T06-004|C06-01|Regeneration (owner, max 3×)|T06-001 (the create-or-read path and the `revision` column), T06-005 (a fallback row must be regenerable)|the regeneration branch of `evaluateAttempt` and the cap in `policy.ts`|
|T06-005|C06-01, C06-02|Fallback (FR-AI-014) notice|T06-001 (the port bundle and the outcome), T06-002 (the payload shape the builder mirrors)|`modules/ai-feedback/fallback.ts`, `FALLBACK_NOTICE`, the outcome mapping|

## 2. Task Detail

**T06-001 — `evaluateAttempt` orchestration (FR-AI-004, FR-AI-006)**

|Field|Value|
|:---|:---|
|Dependencies|`platform/db` (M00/M01); the identity actor (M01); `AssessmentPort`/`AiCorePort`/`NotificationsPort` as injected contracts (M05/M04/M10, absent at plan time — `R-601`); the schema this task owns|
|Deliverables|`platform/db/schema/ai-feedback.ts` with `remedial_status`, `ai_evaluations`, `remedial_sets`, `remedial_items` and every check/unique/index; the generated migration; `models/ai-feedback/ports.ts`; `policy.ts` caps; `service.ts` `evaluateAttempt` + `getEvaluationForAttempt`; `index.ts` export|
|Acceptance evidence|U-601, U-602, U-612, I-601, I-602, I-603, I-604, I-607, I-615, I-616|
|Documentation touched|`AI-FEEDBACK-VIEW-SPEC.md` (Data Touched, Tests), `TEST-PLAN.md` §2 (suite row)|
|Risk rows|`R-601`, `R-603`, `R-610`|

**T06-002 — Narrative composition and the four mandatory components (FR-AI-005)**

|Field|Value|
|:---|:---|
|Dependencies|T06-001's input record and payload type; no database; the token budget of `PROMPT-ENGINEERING.md` §5 is the bound the length checks use|
|Deliverables|`validators.ts` with the nine checks of `IMPLEMENTATION-PLAN.md` §5 step 2 and their machine reasons; `deriveWeakTopics`/`weakestTopic`; the store-the-derived-list rule|
|Acceptance evidence|U-603, U-604, U-605, I-603|
|Documentation touched|`AI-FEEDBACK-VIEW-SPEC.md` (Acceptance Criteria, Error and Empty States); `AI-QUALITY-TEST.md` §2 asserted unchanged (`AI-01`..`AI-05` must already hold)|
|Risk rows|`R-609`, `R-604`|

**T06-003 — Remedial set proposal, approval, decision and micro-quiz (FR-AI-010)**

|Field|Value|
|:---|:---|
|Dependencies|T06-001 (the evaluation row and its transaction), T06-002 (the weakest topic), `LearningPort` for nothing in this task, `AuditPort` and `NotificationsPort` injected|
|Deliverables|`selection.ts` `selectRemedialItems`; `proposeRemedialSet` inside the write transaction; `approveRemedialSet`, `rejectRemedialSet`, `getRemedialQuiz`, `submitRemedialQuiz`; the `remedial` recommendation entry; the additive contract rows `RD-AI-02`, `OP-AI-05` and `remedial_sets.completed_at`|
|Acceptance evidence|U-606, U-607, I-608, I-609, I-610, I-613, I-614|
|Documentation touched|`AI-REMEDIAL-QUIZ-SPEC.md`; `DATA-DICTIONARY.md` §7; `DATABASE-CONSTRAINTS.md` §5; `API-SPEC.md` §8; `API-ENDPOINT-MAP.md` §1, §2, §3, §4; `AUTH-RBAC.md` §4, §5, §8, §9; `SITEMAP.md` §1, §3; `MODULE-MAP.md` §3; `SECURITY-CHECKLIST.md` §6 only if its surface table enumerates entry points|
|Risk rows|`R-607`, `R-608`, `R-610`|

**T06-004 — Regeneration, owning teacher only, at most three (FR-AI-004)**

|Field|Value|
|:---|:---|
|Dependencies|T06-001 (create-or-read + `revision`), T06-005 (a fallback row is regenerable), a live or stub `AiCorePort`|
|Deliverables|the `regenerate: true` branch of `evaluateAttempt` with the ownership predicate, the `revision <= 4` guard, the `RATE_LIMITED` refusal before any provider call, the narrative replacement and the `generated_without_ai` clear|
|Acceptance evidence|U-608, I-611, I-612|
|Documentation touched|`AI-FEEDBACK-VIEW-SPEC.md` (regeneration state); `API-SPEC.md` §8's `OP-AI-01` row asserted unchanged (three regenerations per attempt)|
|Risk rows|`R-601`, `R-606`|

**T06-005 — Deterministic fallback and the notice (FR-AI-014)**

|Field|Value|
|:---|:---|
|Dependencies|T06-001 (the port bundle and the returned outcome), T06-002 (the payload shape the builder mirrors), `LearningPort` for the recommendation targets|
|Deliverables|`fallback.ts` with `buildFallbackEvaluation` and `FALLBACK_NOTICE`; the `quota_blocked`/`provider_error`/`invalid_output` outcome mapping; the `fallbackBuilder` hand-off into `AiCorePort.generateFeedback`|
|Acceptance evidence|U-609, U-610, U-611, I-605, I-606|
|Documentation touched|`AI-FEEDBACK-VIEW-SPEC.md` (provisional notice state); `MODULE-MAP.md` §1, §2 (the `learning` edge); `AI-FEEDBACK-SPEC.md` §4 asserted byte-identical|
|Risk rows|`R-606`, `R-604`|

## 3. Task Summary

|Task|Chapter|Status|Tests|Criterion|
|:---|:---|:---|:---|:---|
|T06-001|C06-01|OPEN|U-601, U-602, U-612, I-601, I-602, I-603, I-604, I-607, I-615, I-616|AC-01, AC-04, AC-08|
|T06-002|C06-02|OPEN|U-603, U-604, U-605, I-603|AC-02, AC-07|
|T06-003|C06-03|OPEN|U-606, U-607, I-608, I-609, I-610, I-613, I-614|AC-03|
|T06-004|C06-01|OPEN|U-608, I-611, I-612|AC-06|
|T06-005|C06-01, C06-02|OPEN|U-609, U-610, U-611, I-605, I-606|AC-05|

No task id outside `T06-001..T06-005` exists in this milestone. `R-602` (stale roadmap literals) and
`R-605` (`admin.getAiUsage` unassigned) are milestone-level findings rather than task rows: neither
opens a task, and neither is invented into one (`RISKS-AND-BLOCKERS.md` §1).

## 4. Task Status

Every row stays OPEN until the milestone Definition of Done holds; a task is DONE only when its exit
evidence is captured in the milestone test report (`docs/13-reports/M06-TEST-REPORT.md`). Partial
work is reported `PARTIAL` with the failing assertion and the task it blocks (`TEST-STRATEGY.md`
§6). The Playwright obligations (`E-601`..`E-603`) and the two page guards are DEFERRED to the M00
scaffold and do not reopen a task whose module-level evidence is green.

---

Status: APPROVED (pending human decision on this proposal)
Owner: Research Student
Last Updated: 2026-12-08