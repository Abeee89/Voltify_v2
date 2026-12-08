# M05 — Risks and Blockers

Milestone: M05 — Assessment
Purpose: the risks that could stop or degrade M05 and the status of the project blockers as they
apply to this milestone.
Related: `docs/00-governance/BLOCKERS.md`, `docs/10-tasks/MILESTONE-ROADMAP.md` §8 (risks),
`docs/02-architecture/SDD.md` §9, `docs/06-ai/AI-ASSESSMENT-SPEC.md` §5, §6,
`docs/03-data/DATABASE-CONSTRAINTS.md` §7, §8, `docs/04-api/AUTH-RBAC.md` §5, §10,
`docs/11-quality/TEST-PLAN.md` §4, `IMPLEMENTATION-PLAN.md` decisions 1–7.

## 1. Milestone Risks

|ID|Risk|Likelihood|Impact|Mitigation|
|:---|:---|:---|:---|:---|
|R-501|time-limit drift: a client clock, a cached page or a slow response decides expiry|medium|FR-ASSESS-005 violated; a student gains or loses time|`expires_at` is computed and compared on the server only; the policy functions take `now` as a parameter so the decision is testable; no client time enters any schema input; U-510, I-504, I-506|
|R-502|answer-key leak: `is_correct` or `distractor_diagnosis` reaches an open-attempt payload through a widened `SELECT *`, a joined row or a post-filter|high if unguarded|NFR-SEC-002 and `A-10` broken; the assessment is worthless|one projection function per surface with an explicit column list and no post-filtering; the SQL projection names no key column; U-512 and the I-512 string scan assert both the key and the value absence (`SDD.md` §9.1)|
|R-503|non-idempotent submission: two tabs, a retry or a double click writes two results or scores stale answers|medium|FR-ASSESS-009 violated; teacher statistics corrupted|`SELECT … FOR UPDATE` on the attempt row for the whole transaction; `assessment_results_attempt_key` makes a second row impossible; the status check returns the stored result before any write; I-505, I-507|
|R-504|scoring recomputation divergence: float drift, a rounding difference or an item-point edit changes a score|medium|FR-ASSESS-006 violated; the thesis data is not reproducible|integer-hundredths arithmetic only; `score`, `max_score`, `percentage`, `correct_count`, `total_count` and `algorithm_version` are stored once and read afterwards (`SDD.md` §9.3); U-502, U-503, I-507|
|R-505|the `notifications` writer is M10's and is not built at execution time, so the publication transaction cannot be completed or verified|high at plan time|FR-ASSESS-004's acceptance ("a published assessment becomes visible and startable") still holds, but the notification part of the transaction is unverified|publication calls the fixed contract `notifyAssessmentPublished(tx, { assessmentId, classId }) ⇒ number`; integration tests inject the implementation, including a throwing one that must roll the publication back (I-503); M05 never touches the table (`MODULE-MAP.md` §5)|
|R-506|FK parents (`users`, `classes`, `learning_modules`, `subjects`) do not exist when the migration runs|high at plan time|migration fails or, worse, a hand-edited schema drifts from the documents|M05 declares the FK columns and the referenced tables' names and keys exactly as `DATABASE-CONSTRAINTS.md` §3 states; integration fixtures create minimal parent rows; module code imports no parent module (`D3`); if the parent migration exists by execution time, M05 generates a diff-only migration|
|R-507|no scaffold: `app/`, `components/`, `package.json`, Vitest and Playwright are absent, so pages and E2E cannot exist|certain at plan time|FR-ASSESS-007's page-level and the RD-ASSESS-01..04 guards are unverifiable now|module-level projections and predicates carry the behavior and are tested (U-512, U-513, I-511, I-512); E-501..E-503 and the page guards are recorded DEFERRED with owner and date (`TEST-PLAN.md` §4) and move with the M00 scaffold, exactly as M03's C03-03..C03-05 did|
|R-508|`idempotency_key` has no storage column, so `OP-ASSESS-09`'s same-key/different-key distinction cannot be implemented|certain|FR-ASSESS-009 partially unimplementable from the frozen data contract|decision 4 of `IMPLEMENTATION-PLAN.md`: add `assessment_attempts.submit_idempotency_key text?` (check: null or 16–64) and update `DATA-DICTIONARY.md` §6 and `DATABASE-CONSTRAINTS.md` §5 in the same milestone; if refused, every repeat submission returns the stored result with `CONFLICT` and AC-06 is recorded `PARTIAL`|
|R-509|curriculum and vocabulary drift: tag slugs, indicator text or seeds assert something the school has not validated|medium|`BLK-001` breach; a thesis claim without a source|the slug vocabulary is frozen once (`APPROVED_TOPIC_TAGS`, decision 6) and the two `DATA-DICTIONARY.md` §6 prose rows are corrected to reference it; indicator text is stored as supplied and marked provisional; no seed row is created by M05 (M14 owns seeds)|
|R-510|retake approval race: two grants or a grant racing a start produce two approvals or an unapproved attempt-number bump|low|S-10 violated; a student gains an extra attempt|`retake_approvals_pending_key` permits one pending approval; the start consumes it under `SELECT … FOR UPDATE` in the same transaction as the insert; I-509|
|R-511|item mutation after publication changes `max_score` for attempts already started, so students of one assessment are scored against different item sets|medium|FR-ASSESS-006 comparability lost|every item write (`saveQuestion`, `saveOptions`, `deleteQuestion`) requires `status = 'draft'` else `CONFLICT`; `max_score` is stored at scoring time (S-02) so a historical row is never silently restated; I-501, I-502|

## 2. Project Blockers

|Blocker|Applies to M05?|State|
|:---|:---|:---|
|`BLK-001` (school curriculum validation)|no — topic tags come from the module's own vocabulary and indicator statements stay provisional, so M05 asserts no unvalidated curriculum fact|open|
|`BLK-002` (school materials for RAG)|no — no retrieval or corpus access in M05|open|
|`BLK-003` (LLM provider decision)|no — scoring, review and distribution are deterministic TypeScript over stored rows; no provider is called (`AI-ASSESSMENT-SPEC.md` §1)|open|

Neither the missing parent schema (`R-506`) nor the missing scaffold (`R-507`) is a blocker under
this milestone's own gate: M05 owns the schema rows it needs and its module-level behavior is
verifiable with fixtures and unit tests. The one item that needs an explicit human answer with
this plan is `R-508`'s additive column.

## 3. Escalation

A risk that materializes stops only its chapter: the issue, its impact and the proposed recovery
are recorded here and in `docs/10-tasks/PROGRESS.md`, then the human decides (`AGENTS.md` §8 —
blocking ambiguity). A schema conflict or a missing column is resolved at the migration and data
document layer (`DATA-DICTIONARY.md` §6, `DATABASE-CONSTRAINTS.md` §5) — never by editing module
code around it, and never by relaxing a constraint that protects an answer key or a stored score.

---

Status: APPROVED (pending human decision on this proposal)
Owner: Research Student
Last Updated: 2026-12-08
