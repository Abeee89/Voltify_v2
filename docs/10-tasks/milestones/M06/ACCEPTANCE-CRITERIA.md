# M06 — Acceptance Criteria

Milestone: M06 — AI Diagnostic Feedback
Purpose: the acceptance criteria for M06 and the milestone Definition of Done, followed by the
blockers and partial legs known at plan time. `G7` is signed only when §1 and §2 hold
(`MILESTONE-ROADMAP.md` §1; the §9 "Gate at exit: G4" literal is stale — decision 1).
Related: `IMPLEMENTATION-PLAN.md` §8, §10, `CHAPTER-MAP.md` §4, `TASK-BREAKDOWN.md` §3,
`TEST-PLAN.md` §3, §4, §5, `docs/11-quality/TEST-PLAN.md` §3, `docs/11-quality/TEST-STRATEGY.md` §6,
`docs/11-quality/SECURITY-CHECKLIST.md` §5, §8, §9, §10, `docs/06-ai/AI-FEEDBACK-SPEC.md` §1–§7,
`docs/06-ai/AI-QUALITY-TEST.md` §2, §6, `docs/00-governance/BLOCKERS.md`, `docs/10-tasks/PROGRESS.md` §2.

## 1. Criteria

|ID|Criterion|Method / evidence|
|:---|:---|:---|
|AC-01|An attempt's feedback has exactly one stored evaluation, and both views of the attempt (the student's `RD-ASSESS-04` data plane and the teacher's) read that same stored row — a second request never generates again|`U-601`, `U-602`, `I-603`, `I-604`|
|AC-02|The narrative carries the four components of `FR-AI-005` — a ≤ 300-token summary, per-wrong-option misconceptions grounded in the recorded diagnosis, weak topics, and recommendations with resolved targets — and passes all nine validation checks in the fixed order of decision 8|`U-603`, `U-604`, `U-605`, `I-603`|
|AC-03|The remedial lifecycle is forward-only (`proposed → approved` \| `rejected`; `approved → completed`), every decision is audited exactly once without leaking a key, and the approved set is served key-free to its own student|`U-606`, `U-607`, `I-607`, `I-608`, `I-609`, `I-613`|
|AC-04|Feedback is owner-only and secret-safe: a foreign student, a foreign teacher or an unknown id receives the same `NOT_FOUND` shape, and no `is_correct`, `distractor_diagnosis` or answer key reaches a student payload|`U-612`, `I-601`, `I-602`, `I-614`|
|AC-05|A fallback stores one deterministic evaluation, marked `generated_without_ai = true`, displays the single notice `Hasil sementara tanpa AI`, and keeps the trigger (`quota_blocked` \| `provider_error` \| `invalid_output`) distinguishable|`U-609`, `U-610`, `U-611`, `I-605`, `I-606`|
|AC-06|Regeneration is the owning teacher's action only and is capped at three: revisions 2–4 succeed, the fourth attempt is `RATE_LIMITED` with no provider call, and `revision` never exceeds 4|`U-608`, `I-611`, `I-612`|
|AC-07|Every number shown is traceable: it comes from the stored `assessment_results` row or from the record of decision 7, and a contradicting or invented figure rejects the payload|`U-603`, `U-604`, `I-610`, `I-613`, `I-615`|
|AC-08|Persistence invariants hold in the database, not only in application code: one evaluation per attempt, `revision >= 1`, `student_id` consistent with the attempt, `remedial_sets_topic_key` honoured (a rejected pair is never re-proposed), and the cascade rules of `DATABASE-CONSTRAINTS.md` §3 verified by deletion tests|`I-603`, `I-605`, `I-606`|
|AC-09|The documentation delta is exactly the set approved in `IMPLEMENTATION-PLAN.md` §9: the two FEATURE-SPEC instances exist, the listed rows are added, and every other approved document is unchanged byte for byte|`git diff` on `docs/` limited to the listed §9 rows, plus existence of `docs/09-specifications/AI-FEEDBACK-VIEW-SPEC.md` and `AI-REMEDIAL-QUIZ-SPEC.md`|
|AC-10|Every file of `IMPLEMENTATION-PLAN.md` §6 exists, no file exists without a row, no page or component (`app/**`, `components/feedback/**`) is created, and the five ports are the only seam between M06 and other modules (`MODULE-MAP.md` §4.1)|file audit: the §6 table vs `git status`|
|AC-11|`docs/13-reports/M06-TEST-REPORT.md` exists, with one row per `TEST-PLAN.md` §5 test id and its vocabulary state, and the run ids it cites are the ones defined here|the report file plus `PROGRESS.md` §2's `G7` row|
|AC-12|`G7` is signed by the human owner|the `G7` row in `PROGRESS.md` §2|

## 2. Definition of Done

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

The section numbers §3, §4, §7, §9 in items 1, 2 and 8 are those of
`docs/10-tasks/milestones/M06/IMPLEMENTATION-PLAN.md`; this list is otherwise verbatim identical to
that document's §8.

## 3. Blockers and Partial Legs

|Item|State|Effect on `G7`|
|:---|:---|:---|
|`BLK-003` (no live LLM provider credential/target for the AI leg)|BLOCKED — the live-provider leg only|Does not block: the acceptance floor is the stub provider of `AI-01`..`AI-05` plus the deterministic fallback (`AI-QUALITY-TEST.md` §1, `AI-ARCHITECTURE.md` §3). The leg is reported `BLOCKED` with the missing input|
|`BLK-002` (no ingestion/RAG pipeline)|No effect on the M06 pipeline; a retrieval-quality effect|Does not block the gate. `SEC-AI-08` is satisfied by the port contract and the recorded `chunk_ids`; a real retrieval leg is only exercised once M04's pipeline exists (`SDD.md` §8.4, `AI-FEEDBACK-SPEC.md` §2)|
|`BLK-001` (Neon database provisioning)|No effect|Does not block: the disposable Neon branch is the integration target, and no seeded production data is required|
|Fewer than two remedial candidates for the weakest topic|PARTIAL (`owner: Research Student, 2026-12-08`)|Does not block. The implementation omits the offer, retains `weak_topics` and records the case as `PARTIAL`, never as a pass (`IMPLEMENTATION-PLAN.md` §5 step 6, `U-606`)|
|The automatic `evaluateAttempt` call after a submission commits (`DF-05` trigger)|PARTIAL (`owner: M00 scaffold + M05 submit path, 2026-12-08`)|Does not block. The module function is implemented and exercised directly (`I-603`, `I-604`); only the app-layer call site is deferred|
|`FR-AI-006`'s deletion leg (the evaluation vanishes with its attempt)|PARTIAL — operation-level|Recorded as operation-level: the cascade is proven by `I-601`'s schema audit (FK `on delete cascade`) and the operation is not exercised end-to-end until an attempt-deletion surface exists (M05/M13)|
|The three Playwright journeys (`E-601`..`E-603`) and the `RD-ASSESS-04`/`RD-AI-02` page guards|DEFERRED (`owner: M00 scaffold, 2026-12-08`)|Does not block (`TEST-PLAN.md` §4)|

No other blocker is opened by M06. `docs/00-governance/BLOCKERS.md` states the same three project
blockers; M06 adds no new id and does not change their state.

---

Status: APPROVED (pending human decision on this proposal)
Owner: Research Student
Last Updated: 2026-12-08