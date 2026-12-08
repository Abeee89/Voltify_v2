# M06 — Risks and Blockers

Milestone: M06 — AI Diagnostic Feedback
Purpose: the milestone risks with their mitigations, the project blockers that touch M06, and the
escalation path. Risk ids are `R-601`..`R-610` and are unique to this milestone; no id outside that
band exists.
Related: `IMPLEMENTATION-PLAN.md` §5, §9, §10, `CHAPTER-MAP.md` §3, `TEST-PLAN.md` §3, §4,
`ACCEPTANCE-CRITERIA.md` §3, `docs/00-governance/BLOCKERS.md`,
`docs/10-tasks/PROGRESS.md` §4, `docs/06-ai/AI-FEEDBACK-SPEC.md` §4, §6, §7,
`docs/06-ai/AI-ARCHITECTURE.md` §3, `docs/06-ai/AI-ASSESSMENT-SPEC.md` §3,
`docs/02-architecture/MODULE-MAP.md` §2, §4, `docs/03-data/INDEXING-STRATEGY.md` §6,
`docs/11-quality/AI-QUALITY-TEST.md` §1, §6.

## 1. Milestone Risks

|ID|Risk|Likelihood|Impact|Mitigation|
|:---|:---|:---|:---|:---|
|R-601|`modules/assessment` (M05) and `modules/ai-core` (M04) do not exist when C06-01 starts, so the seams they must provide have no implementation|High (verified: `modules/` holds only `simulation/`; no `app/`, no `package.json`, no Drizzle client)|Medium — the milestone would stall if the module imported them directly|The five ports of decision 5 are declared in `modules/ai-feedback/ports.ts` and the integration fixture creates the parent rows (`DEPENDENCY-MAP.md` §1); if the real modules exist at execution time the ports become thin adapters over their exported functions and every contract delta is recorded in the M06 test report and `IMPLEMENTATION-LOG.md` (`CHAPTER-MAP.md` §3)|
|R-602|Stale literals in upstream documents get copied into the M06 set: `MILESTONE-ROADMAP.md` §9 still says "Gate at exit: G4" and "T06-001..T06-008", and `AI-QUALITY-TEST.md` §6 names the concept `schema_rejected`|Medium (both literals verified present)|Low for the round trip, high for an implementer who reads only the roadmap|The gate is stated as `G7` in `IMPLEMENTATION-PLAN.md` §1/§10, `CHAPTER-MAP.md` §4, `TEST-PLAN.md` §1, `ACCEPTANCE-CRITERIA.md` §2 and `RISKS-AND-BLOCKERS.md` §3, and the task register `TASKS.md` §M06 (five tasks) is authoritative over the roadmap's count (`decision 2`); the stored enum value is `invalid_output` and `schema_rejected` is named only as the concept, explicitly in `IMPLEMENTATION-PLAN.md` §5 step 2 and `TEST-PLAN.md` §5|
|R-603|A later milestone or the M00 scaffold also creates `ai_evaluations`, `remedial_sets` or `remedial_items`, producing two migrations that disagree|Medium|High — a conflicting migration on a shared branch blocks every later chapter|M06 owns exactly these three tables plus the `remedial_status` enum (`decision 4`) and no other table is touched; any other milestone's change lands as a **diff-only** follow-up migration against M06's baseline; the repeated-migration check (`I-601` applies the migration to a fresh branch and re-applies) and `I-616` (with a parent schema present the follow-up alters no foreign table) prove the boundary|
|R-604|`learning_modules` has no `topic_tag` column, so "the module for this weak topic" cannot be resolved from the module table alone|High (verified absent in `DATA-DICTIONARY.md` §5)|Medium — the recommendation target could silently resolve to `null` for every topic|The resolution path is via `material_chunks.topic_tag` → `module_id`, with the simulation card via `module_simulation_links`; the finding is already recorded in `milestones/M05/DEPENDENCY-MAP.md` §1 and is carried into the M06 `DEPENDENCY-MAP.md` §1 row for `LearningPort`; `U-603` check 4 fails an unresolved `target_id` rather than dropping the recommendation, and `U-609` asserts the module-only case when no simulation link exists|
|R-605|`admin.getAiUsage` is mentioned in a spec but carries no task id in any milestone, so the admin AI-usage surface is unowned|Medium|Low for M06 (`FR-ADMIN-004` is not an M06 requirement)|Recorded as an explicit finding (`decision 18a`, `TASK-BREAKDOWN.md` §3): M06 does not open a task, does not invent an id and does not implement it; the stored `ai_evaluations`/`ai_calls` rows keep the future surface possible|
|R-606|The fallback is implemented twice under different rules: M04 decides *when* to fall back, M06 owns *what* the text is — a duplicate assembly would diverge and mislabel output|Medium|High — an inconsistent or invented narrative would violate `FR-AI-014` and `AI-04`|One implementation: the pure `buildFallbackEvaluation(input)` is passed **into** `generateFeedback` as `fallbackBuilder`, and M06 stores exactly what it returns (`decision 9`); M04 owns the trigger and the `ai_calls` row; `I-605` asserts the stored text equals the builder's output byte for byte for every trigger, and `U-611` keeps the three triggers distinguishable|
|R-607|An answer key leaks to a student through a feedback or micro-quiz payload (`is_correct`, `distractor_diagnosis`)|Medium|High — `SEC-AZ-06`, `A-10` and `SEC-DATA-01` are `MUST` requirements|`getRemedialQuiz` is key-free by construction: the column list contains no correctness or diagnosis field and the projection is asserted item by item in `I-613`; a not-yet-approved set returns no items at all; `U-612` and `I-614` keep foreign reads `NOT_FOUND`; the two pages that consume the projection are deferred, so the projection is the only surface to audit (`decision 17`)|
|R-608|A rejected remedial set is re-proposed or re-decided, producing two rows for one `(evaluation, topic)` pair or a second decision on a decided set|Medium|Medium — breaks the forward-only lifecycle of `FR-AI-010`|`remedial_sets_topic_key` on `(evaluation_id, topic_tag)` plus `decision 12`'s rule that an existing pair is never auto-proposed, including a rejected one; the transition set has `proposed` as its only source; a repeat decision returns `CONFLICT` and writes nothing; proven by `U-607` and `I-609`|
|R-609|The mastery threshold drifts between the policy constant, the prompt and the page (e.g. 75 in one place and 80 in another)|Medium|Medium — weak topics and the remedial offer would disagree with the displayed judgement|One exported constant `MASTERY_THRESHOLD_PERCENT = 75`, read from one validated config key, and no other definition anywhere (`decision 6`, `IMPLEMENTATION-PLAN.md` decision 18b); `U-602` asserts both the single definition and the startup error on a non-numeric value; the prompt copy states the number, it does not own it (`R-602`)|
|R-610|The notification leg fails after the evaluation insert, leaving a stored evaluation the student was never told about, or the reverse|Medium|Medium — `FR-NOTIF-001` is a `SHOULD` and a silent partial write is worse than a refusal|All three writes — evaluation, proposal, notification — happen in one transaction (`decision 10`) with no provider or network call inside it; a throwing `NotificationsPort` rolls everything back with an error and no partial state; proven by `I-607` (and the approval leg by `I-608`); `notifications` is the writer of its own table and its read state (`MODULE-MAP.md` §4.5), so M06 never reports a notification as delivered itself|

## 2. Project Blockers

|Blocker|Affects M06?|Detail|
|:---|:---|:---|
|`BLK-003` no live LLM provider credential/target|Yes — the live-provider leg only|The stub provider plus the deterministic fallback is the acceptance floor; the live leg is recorded `BLOCKED` and does not block `G7` (`ACCEPTANCE-CRITERIA.md` §3)|
|`BLK-001` Neon database provisioning|No|A disposable Neon branch is the integration target and no seeded production data is needed; the branch is dropped after the run (`TEST-PLAN.md` §2)|
|`BLK-002` no ingestion/RAG pipeline|No for the feedback pipeline; yes for retrieval-quality claims|`SEC-AI-08` is satisfied by the port contract and the recorded `chunk_ids`; the real retrieval leg is exercised only once M04's pipeline exists (`AI-FEEDBACK-SPEC.md` §5)|

No new blocker id is introduced by M06. `docs/00-governance/BLOCKERS.md` remains the single register.

## 3. Escalation

1. A blocker that stops a chapter is recorded per `AGENTS.md` §8 with the affected task id, the
   impact and the options — in that order — and the chapter stops there (`CHAPTER-MAP.md` §3).
2. `R-601` and `R-604` resolve by executing the documented option; `R-603` resolves by the
   diff-only migration rule. Neither needs a human decision before work continues.
3. Any change that would alter a frozen contract (`OP-AI-01..05`, `RD-ASSESS-04`, `RD-AI-02`, the
   schema rows of `DATA-DICTIONARY.md` §7) is escalated before the code is written: the M06 set
   fixes what must not move, and `AC-09` verifies the delta is limited to the approved rows.
4. `G7` is raised by the human owner only, after the §1 criteria and the Definition of Done hold;
   until then `PROGRESS.md` §1 `M06` stays `IN PROGRESS` and no chapter is reported complete.

---

Status: APPROVED (pending human decision on this proposal)
Owner: Research Student
Last Updated: 2026-12-08