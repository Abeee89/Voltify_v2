# M06 — Chapter Map

Milestone: M06 — AI Diagnostic Feedback
Purpose: the chapter boundaries of M06, each independently executable, each with a clear entry and
exit. Chapters follow `MILESTONE-ROADMAP.md` §9 and the task register `TASKS.md` §M06
(T06-001..T06-005); the milestone closes at `G7`.
Related: `IMPLEMENTATION-PLAN.md` §3, §4, `TASK-BREAKDOWN.md`, `TEST-PLAN.md`,
`DEPENDENCY-MAP.md`, `docs/06-ai/AI-FEEDBACK-SPEC.md` §1, §2, §3, §4, §5, §6, §7,
`docs/06-ai/AI-ASSESSMENT-SPEC.md` §2, §3, `docs/02-architecture/MODULE-MAP.md` §1, §3, §4,
`docs/03-data/DATA-DICTIONARY.md` §7, `docs/03-data/DATABASE-CONSTRAINTS.md` §2, §3, §4, §5, §8,
`docs/03-data/INDEXING-STRATEGY.md` §6, `docs/04-api/API-SPEC.md` §8, §11,
`docs/02-architecture/DATA-FLOW.md` §6, `docs/02-architecture/SDD.md` §8.2.

## 1. Chapter Table

|Chapter|Name|Entry (must already exist)|Exit (done when)|Files touched|
|:---|:---|:---|:---|:---|
|C06-01|Evaluation orchestration and persistence|`platform/db` Drizzle client contract (`M00`/`M01`); identity actor contract (`M01`); the five port types of `IMPLEMENTATION-PLAN.md` §5 step 3 declared in this chapter — no other intra-milestone dependency|`remedial_status` + three tables + checks/uniques/indexes and the generated migration applied twice to a disposable branch; the input record of decision 7, the create-or-read rule, the three-leg transaction and the ownership predicate of decision 16; `revision <= 4` with a `RATE_LIMITED` fourth regenerate; a stored deterministic fallback for each of the three triggers; U-601, U-602, U-608, U-609, U-610, U-611, U-612, I-601, I-602, I-603, I-604, I-605, I-606, I-607, I-611, I-612, I-615, I-616 green|`platform/db/schema/ai-feedback.ts` + migration, `modules/ai-feedback/{ports,policy,fallback,service,index}.ts`, `tests/`|
|C06-02|Narrative composition and validation|C06-01 types only (the input record and the payload contract); the nine checks are pure and need no database|`validateEvaluationPayload` runs the nine checks of decision 8 in fixed order, each returning a machine reason; the derived `weak_topics` is stored in preference to the model's echo; the numeric cross-check rejects an invented figure; the four components of `FR-AI-005` are asserted on a stored row; U-603, U-604, U-605, I-603 green|`modules/ai-feedback/{policy,validators}.ts`, `modules/ai-feedback/service.ts`, `tests/unit/feedback/`, `tests/integration/feedback/`|
|C06-03|Remedial set lifecycle and micro-quiz serving|C06-01 (the evaluation row the set hangs off, the transaction, `notifyFeedbackReady`), C06-02 (the weakest derived topic the set is built on)|`selectRemedialItems` + `proposeRemedialSet` inside the transaction; `approveRemedialSet`/`rejectRemedialSet` under the forward-only predicate with one audit row and the student notification; `getRemedialQuiz` key-free always and empty while not approved; `submitRemedialQuiz` sets `completed_at`; U-606, U-607, I-608, I-609, I-610, I-613, I-614 green|`modules/ai-feedback/{selection,service,index}.ts`, `tests/`|

## 2. Chapter Boundaries

|Chapter|Includes|Excludes|
|:---|:---|:---|
|C06-01|the three ai-feedback tables, the `remedial_status` enum, every check/unique/index of `DATABASE-CONSTRAINTS.md` §2–§5 and `INDEXING-STRATEGY.md` §6 (plus the two rows of decision 14), the generated migration, the five port declarations, the evaluation input record, the create-or-read rule, the three-leg write transaction, traceability columns, the regeneration cap, the fallback builder and the `FALLBACK_NOTICE` constant|every provider adapter, prompt template, retrieval call and quota ledger (`ai-core`, M04); the `ai_calls` writer and its outcome decision (M04); the `notifications` table, its migration and its read surface (M10); a second mastery constant (decision 6 fixes one)|
|C06-02|the nine validation checks, the reason codes, the derived-`weak_topics` precedence rule, the numeric cross-check, the language and markup rules, the four-component contract|the input record itself (C06-01 builds it); prompt text and template versions (M04 owns `diagnostic-feedback@1`); page rendering of the four regions (`RD-ASSESS-04`, deferred)|
|C06-03|the class- and topic-scoped selection rule, the top-up rule and the no-set case, the proposal inside the transaction, the forward-only decision set, `approved_by`/`approved_at` as the decision record, the one `remedial.decide` audit row per decision, the student notification on approval, the key-free micro-quiz read and the completion write|generated remedial items (impossible by design: `remedial_items.question_id` reuses `questions` rows); remedial scoring and answer persistence (M06 scores nothing); the micro-quiz page `RD-AI-02` and the feedback page `RD-ASSESS-04` (deferred, decision 17); re-proposal of a rejected `(evaluation, topic)` pair (forbidden); `admin.getAiUsage` and the admin AI-usage page (`FR-ADMIN-004`, decision 18a — no M06 task row exists)|

## 3. Executability Notes

- Order C06-01 → C06-02 → C06-03 for the integration assertions, but C06-02's validators are pure
  functions over the payload type of C06-01 and may be built in a session of their own, in parallel
  with C06-01 step 1 (`IMPLEMENTATION-PLAN.md` §4).
- C06-01 ends with the migration applied **twice** to a disposable branch
  (`DATABASE-MIGRATION.md`); the three tables are created by M06 because no parent milestone has run
  at plan time (`IMPLEMENTATION-PLAN.md` decision 4).
- M06 is independently executable: `assessment_attempts`, `assessment_results`, `student_answers`,
  `questions`, `question_options`, `users` and `classes` are FK targets declared in the schema and
  never imported by module code; tests create the parent rows as fixtures (`DEPENDENCY-MAP.md` §1).
  The `notifications` and `audit_logs` writers are injected as the M10/M01 contracts.
- If `platform/db`, `modules/assessment`, `modules/ai-core` or `modules/learning` exist at execution
  time, the ports become thin adapters over their exported functions, the same schema contract is
  used, and a **diff-only** follow-up migration is generated instead of a table-owning one
  (`R-601`, `R-603`); re-planning is not required.
- Unit suites run today with `node --test` (`node` v24 type stripping, the M03/M05 convention) — no
  package manager, no network, no database. Integration suites need the toolchain of M00 C00-01 and
  a disposable Neon branch; until both exist they are recorded `NOT RUN` with the command that will
  run them (`TEST-PLAN.md` §4).
- Page-level surfaces (`app/(student)/siswa/umpan-balik/[attemptId]`, `RD-ASSESS-04`;
  `app/(student)/siswa/latihan-remedial/[setId]`, `RD-AI-02`; `components/feedback/*`) and the three
  Playwright journeys are DEFERRED to the M00 scaffold, exactly as M05 deferred
  RD-ASSESS-01..04 (`R-607`, decision 17). Their module-level behaviour is implemented and tested
  here.
- A chapter that hits a blocking ambiguity stops and records it per `AGENTS.md` §8 before the human
  decides (`RISKS-AND-BLOCKERS.md` §3).

## 4. Traceability

Every row of this table closes against `G7`; no chapter row is complete on its own. The chapter list
and the task map are identical in `IMPLEMENTATION-PLAN.md` §3/§4 and `TASK-BREAKDOWN.md` §1.

|Chapter|Roadmap §9 section|Tasks|Acceptance criterion|Requirement verified|
|:---|:---|:---|:---|:---|
|C06-01|§9 Chapters, C06-01|T06-001, T06-004, T06-005|AC-01, AC-04, AC-05, AC-06, AC-08|FR-AI-004, FR-AI-006, FR-AI-014|
|C06-02|§9 Chapters, C06-02|T06-002|AC-02, AC-07|FR-AI-005|
|C06-03|§9 Chapters, C06-03|T06-003|AC-03|FR-AI-010|

---

Status: APPROVED (pending human decision on this proposal)
Owner: Research Student
Last Updated: 2026-12-08