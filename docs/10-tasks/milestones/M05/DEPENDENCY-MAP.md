# M05 — Dependency Map

Milestone: M05 — Assessment
Purpose: what M05 consumes from prior milestones and from its own chapters, and what later
milestones consume from M05. Dependencies follow `MILESTONE-ROADMAP.md` §8 (depends on M02, M01,
`AUTH-RBAC.md` §5) and the ownership split of `MODULE-MAP.md` §1.
Related: `IMPLEMENTATION-PLAN.md`, `CHAPTER-MAP.md`, `TASK-BREAKDOWN.md`,
`docs/02-architecture/MODULE-MAP.md` §1, §5, `docs/03-data/DATA-DICTIONARY.md` §6,
`docs/03-data/DATABASE-CONSTRAINTS.md` §7, §8, `docs/02-architecture/DATA-FLOW.md` §5, §6,
`docs/04-api/AUTH-RBAC.md` §4, §5, §10, `docs/03-data/SEED-DATA-STRATEGY.md` §3, §4,
`docs/01-discovery/CURRICULUM-MAPPING.md` §1, §3.

## 1. Inbound (M05 consumes)

|Dependency|Source|Consumed by|Notes|
|:---|:---|:---|:---|
|Drizzle client + migration runner (`platform/db`)|M00/M01 (C00-01/C01-01)|C05-01 (schema + migration), every service function|**not built at plan time**: the eight assessment tables are schema-owned by M05 (`D7`) and their migration lands in M05; if `platform/db` exists by execution time the same contract is used unchanged|
|`platform/errors` (`AppError`, HTTP map) and `platform/config/limits.ts`|M00/M01 (C00-01/C01-01)|C05-01..06 (stable machine codes `VALIDATION_FAILED`, `CONFLICT`, `NOT_FOUND`, `FORBIDDEN`, `ASSESSMENT_CLOSED`, `RATE_LIMITED`), write-action buckets|the op rows of `API-SPEC.md` §7 name 60/hr meta, 120/hr questions, 5/hr publish; `API-SPEC.md` §12 gives the 5/min attempt-submission bucket and the 60/min default|
|Identity actor + `requireRole` (`{ userId, role, status }`) and the `must_change_credential` refusal|M01 (C01-02, `modules/identity`)|every module function (first argument) and I-511 (`A-08`)|M05 never reads the session; it applies the ownership predicate of `AUTH-RBAC.md` §5 inside its own query|
|`classes`, `class_enrollments` and the `isEnrolled` predicate|M01 (C01-03/C01-04, `modules/classes`)|C05-02 (notification recipients), C05-03 (`NOT_FOUND` when not enrolled, S-04), C05-05/06 (teacher class ownership)|**not built at plan time**: M05 declares the FK columns only; fixtures create the parent rows; `assessment_attempts.class_id` is an immutable snapshot (`AUTH-RBAC.md` §6)|
|`learning_modules.topic_tag` and the six CP/MOD areas|M02 (C02-01, `modules/learning`), `CURRICULUM-MAPPING.md` §1|C05-01 (topic-tag vocabulary), C05-06 (bank filter), C05-02 (`assessments.module_id`, nullable)|the concrete slug vocabulary is `SEED-DATA-STRATEGY.md` §3 (`D6`); a module whose tag differs from the item tags simply yields no FR-LEARN-007 link — M05 does not invent a second vocabulary|
|`notifications` writer `notifyAssessmentPublished(tx, { assessmentId, classId })`|M10 (planned; ADR-0009)|C05-02 publication transaction and I-503|**not built at plan time**: M05 calls the contract inside its transaction and never touches the `notifications` table (`MODULE-MAP.md` §5 — notifications owns its table and is "always a writer"); tests inject the implementation, including a throwing one for the rollback case (`R-505`)|
|`audit_logs` writer|M01 (C01-02 `platform/obs` + audit service)|C05-01..03 (`question.delete`, `assessment.publish`, `assessment.close`, `retake.grant`, `attempt.void`)|one row per audited action (`SEC-AUDIT-01`); metadata holds no key and no answer (`SEC-AUDIT-02`)|
|Approved curriculum rows for indicator text|`CURRICULUM-MAPPING.md` §3 (`IND-01..IND-12`, provisional)|C05-01 `question_indicators` rows|every indicator statement carries `REQUIRING SCHOOL VALIDATION` (`BLK-001`); M05 stores what the teacher supplies and asserts no official citation|

## 2. Intra-M05 (chapter → chapter)

|Dependency|Required by|Provides|
|:---|:---|:---|
|C05-01 → C05-02|C05-02|tables, validators and the authoring functions that make S-07 checkable|
|C05-01 → C05-03|C05-03|`assessment_attempts`, `student_answers`, `assessment_results`, `retake_approvals` and the `one_open` / pending uniques|
|C05-02 → C05-03|C05-03|a published assessment inside its window is the only startable state|
|C05-03 → C05-04|C05-04|the stored answer rows and the frozen item set the scoring function reads|
|C05-03 → C05-05|C05-05|attempt status and the closure-aware `keysRevealed` predicate|
|C05-04 → C05-05|C05-05|the stored `assessment_results` row the review surfaces read|
|C05-05 → C05-06|C05-06|the submitted non-voided attempt set the distribution counts|

C05-04 (scoring) and C05-01's validator half have no intra-milestone dependency beyond their
types: they are pure functions and may be built in any session, provided the integration
assertions wait for C05-03 (`CHAPTER-MAP.md` §3).

## 3. Outbound (later milestones consume)

|Dependency|Consumer|Notes|
|:---|:---|:---|
|`assessment_results` rows (score, `max_score`, percentage, counts, `algorithm_version`)|M06 (`evaluateAttempt`, FR-AI-004), M08 (progress, heatmap, CSV export), M09 (badges), M14 (demo attempts)|read-only consumers; the stored row is the single source of a score (`NFR-DATA-001`)|
|`question_options.distractor_diagnosis`|M06 (diagnostic narrative from the chosen wrong option, FR-AI-004/005), M08 (misconception heatmap)|diagnosis is structured metadata on the option, never free text composed at read time|
|`getAttemptState(actor, { assessmentId })`|M07 (tutor guardrail, FR-AI-009, `SDD.md` §9.5)|one source of truth for "is an attempt open", so the guardrail and the review gate cannot disagree|
|`student_answers` (item-level correctness)|M08 (`OP-ANALYTICS-02` CSV row per attempt), M14|item-level correctness is stored, never recomputed downstream|
|`questions.topic_tag` + `cognitive_level` question bank|M06 (remedial set 2–3 items sharing the weakest tag, FR-AI-010), M14 (content)|the bank query of C05-06 is the reuse path; M06 reads the same rows|
|`notifyAssessmentPublished` call site|M10 (FR-NOTIF-002 notification rows and read state)|M05 owns the call inside the publication transaction; M10 owns the table, the fan-out and the read surface|
|Assessment closure state|M06 (feedback after the attempt), M08 (results views)|closure is computed by one predicate (`isClosed`), never re-implemented|

## 4. Verification Gate

C05-01 cannot exit before U-506..U-508 and U-516 pass and the migration applies idempotently to
a disposable branch; C05-02 before I-503; C05-03 before U-509..U-511, I-504..I-507 and
I-509..I-511; C05-04 before U-501..U-505; C05-05 before U-512, U-513 and I-512 (plus T05-010's
I-508 and U-517); C05-06 before U-514, U-515, I-513, I-514. E-501..E-503 run only after the M00
scaffold exists and do not block G6 (`TEST-PLAN.md` §4).

---

Status: APPROVED (pending human decision on this proposal)
Owner: Research Student
Last Updated: 2026-12-08
