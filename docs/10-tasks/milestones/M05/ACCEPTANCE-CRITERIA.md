# M05 — Acceptance Criteria

Milestone: M05 — Assessment
Purpose: the measurable criteria the human reviews to close M05 (gate G6). Criteria follow
`MILESTONE-ROADMAP.md` §8 (acceptance: `A-08` and `A-10` pass; DoD: all FR-ASSESS-001..010
verified, no client-side score derivation) and `docs/11-quality/ACCEPTANCE-CRITERIA.md` §1
(every criterion verified by a named method; a failing criterion blocks closure).
Related: `IMPLEMENTATION-PLAN.md` §7, §8, `CHAPTER-MAP.md`, `TASK-BREAKDOWN.md`, `TEST-PLAN.md`,
`docs/01-discovery/PRD.md` §3.5, §4, `docs/04-api/API-SPEC.md` §7, §11, §12,
`docs/04-api/AUTH-RBAC.md` §5, §6, §10, `docs/03-data/DATABASE-CONSTRAINTS.md` §8,
`docs/06-ai/AI-ASSESSMENT-SPEC.md` §1, §5, §6, `docs/11-quality/SECURITY-CHECKLIST.md`.

## 1. Criteria

|ID|Criterion|Method|Passes when|
|:---|:---|:---|:---|
|AC-01|FR-ASSESS-001: an item carries a topic tag and a cognitive level, and is reusable in any assessment of the same teacher|U-507, U-516, I-501, I-514|a tag-less or level-less save is rejected with a field-level error; a saved item appears in the bank and can be reused without duplication|
|AC-02|FR-ASSESS-002: every wrong option carries its misconception|U-508, I-502, I-501|an item whose incorrect option lacks a 10–200 character diagnosis cannot be saved; the correct option carries none|
|AC-03|FR-ASSESS-003: exactly one of `pretest`, `quiz`, `posttest`; immutable after the first attempt|U-506, I-501|creating without a type is rejected; a type change after an attempt exists returns `CONFLICT`|
|AC-04|FR-ASSESS-004: publication is scoped to exactly one class and its window governs startability|I-503, I-504, I-511|enrolled students can start inside the window and no other student can; publication is idempotent|
|AC-05|FR-ASSESS-005: server-tracked start, fixed item set, one active attempt, server-clock expiry|U-510, U-511, I-504, I-505, I-506|a second start returns the open attempt with no new row; `expires_at` is computed by the server; a client-supplied time is ignored|
|AC-06|FR-ASSESS-009: idempotent submission; a retake opens only with teacher approval|U-503, U-509, I-507, I-509|one result row per attempt; a repeat returns the stored result; a retake requires a consumed approval and bumps `attempt_number` exactly once|
|AC-07|FR-ASSESS-006: deterministic scoring on the server, reproducible from stored rows|U-501..U-505, I-507, I-508|stored score equals the recomputation; `max_score` equals the item-point sum at scoring time; no re-scoring of a submitted attempt|
|AC-08|FR-ASSESS-007: review shows own selections before closure and keys plus the selected diagnosis after|U-513, I-512|no key before closure; keys and the wrong-selection diagnosis after; never another student's attempt|
|AC-09|FR-ASSESS-008: the bank filters by topic tag and cognitive level and items are reusable across classes|U-514, I-514|filtering by one tag and one level returns exactly the matching items of the calling teacher; reuse creates a new row|
|AC-10|FR-ASSESS-010: per-item correctness distribution for a class attempt set|U-515, I-513|per item, each option's count and share are reported and the buckets (including unanswered) sum to the number of submitted attempts|
|AC-11|NFR-DATA-001: zero client-side score derivation|U-517, I-508, source review of the read path|a forged payload field cannot change a stored score; a mutated response body cannot change a fresh read; score arithmetic exists only in `scoring.ts`|
|AC-12|NFR-SEC-002 + `A-10`: the answer key never leaves the server for an open attempt|U-512, I-512, `SEC-AZ-06`|no `is_correct` and no `distractor_diagnosis` appears as a key or a value anywhere in the serialized open-attempt payload|
|AC-13|`A-08`: `must_change_credential` blocks `startAttempt` until the credential change succeeds|I-511|the actor is refused `FORBIDDEN` before any read or write, and the flag alone clears it|
|AC-14|Ownership and class isolation: a foreign teacher or student reads zero rows|I-511, `SEC-AZ-02`, `SEC-DATA-02`, `SEC-DATA-03`|forged actor contexts return `NOT_FOUND` or an empty set, never data; `assessment_attempts.class_id` is an immutable snapshot|
|AC-15|Audit and logging: every audited assessment action writes exactly one row, carrying no key or answer|I-515, `SEC-AUDIT-01`, `SEC-AUDIT-02`|one row per `assessment.publish`, `assessment.close`, `question.delete`, `retake.grant`, `attempt.void`; no `is_correct` or option text in `metadata`|
|AC-16|Service invariants S-01..S-10 hold at the module boundary|U-509, I-502, I-504, I-506, I-507, I-509|an answer referencing a foreign question, an attempt outside an enrolled class, a class mismatch, or an unapproved attempt-number bump is refused|
|AC-17|Schema fidelity and migration idempotence|I-502, migration re-run on a disposable branch|the applied schema matches `DATA-DICTIONARY.md` §6 and `DATABASE-CONSTRAINTS.md` §4–§5 (plus the approved `submit_idempotency_key` row) and a second `migrate` is a no-op|

## 2. Definition of Done (from `MILESTONE-ROADMAP.md` §8 + the decisions of `IMPLEMENTATION-PLAN.md`)

1. Every criterion of FR-ASSESS-001..010 has a passing test named above.
2. Zero client-side score derivation (`NFR-DATA-001`) and no answer key for an open attempt
   (`NFR-SEC-002`, `A-10`).
3. `A-08` passes.
4. The migration applies to a fresh branch and re-applies idempotently.
5. The three specification instances exist (`ASSESSMENT-ATTEMPT-SPEC.md`,
   `ASSESSMENT-REVIEW-SPEC.md`, `ASSESSMENT-API-SPEC.md`) and the four documentation
   corrections of `IMPLEMENTATION-PLAN.md` §9 are applied.
6. `TASKS.md` §M05 rows are DONE, `PROGRESS.md` §1 records M05 and §2 records G6 CLOSED with
   `docs/13-reports/M05-TEST-REPORT.md` as the artifact.
7. E-501..E-503 and the RD-ASSESS page guards are recorded DEFERRED with owner and date.

## 3. Blockers

|Blocker|Applies to M05?|State|
|:---|:---|:---|
|`BLK-001` (school curriculum validation)|no — item topic tags come from the module and the approved slug vocabulary; indicator statements are stored as supplied and stay marked provisional, so no official citation is asserted|open|
|`BLK-002` (school materials for RAG)|no — M05 makes no retrieval call|open|
|`BLK-003` (LLM provider decision)|no — M05 calls no provider; scoring is deterministic TypeScript (`AI-ASSESSMENT-SPEC.md` §1)|open|

The one approval item inside M05 is decision 4 of `IMPLEMENTATION-PLAN.md` (the additive
`submit_idempotency_key` column). Refusal narrows AC-06 to "every repeat submission returns the
stored result" and the criterion is recorded `PARTIAL` with the reason; it does not block the
other sixteen criteria.

---

Status: APPROVED (pending human decision on this proposal)
Owner: Research Student
Last Updated: 2026-12-08
