# M09 — Acceptance Criteria

Milestone: M09 — Engagement
Purpose: the acceptance criteria for M09 and the milestone Definition of Done, followed by the
blockers and partial legs known at plan time. `G10 (M09)` is signed only when §1 and §2 hold
(`MILESTONE-ROADMAP.md` §1; roadmap §12's "Gate at exit: G5" literal is stale —
`IMPLEMENTATION-PLAN.md` decision 1).
Related: `IMPLEMENTATION-PLAN.md` §8, §10, `CHAPTER-MAP.md` §4, `TASK-BREAKDOWN.md` §3,
`TEST-PLAN.md` §3, §4, §5, `docs/11-quality/ACCEPTANCE-CRITERIA.md`,
`docs/11-quality/TEST-STRATEGY.md` §6, `docs/11-quality/SECURITY-CHECKLIST.md` §9, §10,
`docs/04-api/AUTH-RBAC.md` §4, §5, §10 (A-04, A-11), `docs/01-discovery/PRD.md` §3.8,
`docs/01-discovery/USER-STORIES.md` US-EXTRA-001..003,
`docs/01-discovery/SUCCESS-METRICS.md` §1, `docs/03-data/DATA-DICTIONARY.md` §9,
`docs/03-data/SEED-DATA-STRATEGY.md` §3, §4, `docs/03-data/DATA-LIFECYCLE.md` §3,
`docs/10-tasks/PROGRESS.md` §2, `docs/00-governance/BLOCKERS.md`.

## 1. Criteria

|ID|Criterion|Evidence|Requirement|
|:---|:---|:---|:---|
|AC-01|A note is visible only to its author and reappears in place on the next visit|`U-902`, `I-902`, `E-901`|FR-EXTRA-001, US-EXTRA-001|
|AC-02|Saving a note on a module is an upsert: one row per (student, module), the second save updates content and returns the same `note_id`|`U-902`, `I-901`|FR-EXTRA-001|
|AC-03|Content is validated and sanitised before storage: 1..5000 chars, no executable markup|`U-901`, `I-901`|`SEC-VAL-01`, `SEC-VAL-02`|
|AC-04|A module outside the enrollment or an unpublished module is refused `FORBIDDEN`; a foreign `note_id` is `NOT_FOUND`|`U-901`, `U-902`, `I-902`|`AUTH-RBAC.md` §4, A-11|
|AC-05|A flashcard created from a module stores front and back text and appears in the review queue|`U-903`, `I-901`, `E-902`|FR-EXTRA-002|
|AC-06|Marking a card `known` removes it from the current queue and computes `next_review_at = +2 days`; `unknown` → `+1 hour`|`U-904`, `U-905`, `I-904`|FR-EXTRA-002, US-EXTRA-002|
|AC-07|A card not owned by the caller is `NOT_FOUND`; the queue survives a logout and a new login|`U-905`, `I-904`, `E-902`|`SEC-DATA-02`, FR-EXTRA-002|
|AC-08|The seven seeded badge rows exist with machine-readable criteria; line 151's "five badges" is corrected to seven|`I-906`, `U-906`|FR-EXTRA-003, `SEED-DATA-STRATEGY.md` §3|
|AC-09|The eligibility rules are deterministic and pure: first-module, perfect-quiz, simulation-explorer, streak-7 (consecutive), tutor-curious, ohm-law, wiring-safety each award at their exact boundary and not below it|`U-906`, `U-907`, `U-908`, `I-907`|FR-EXTRA-003, `IMPLEMENTATION-PLAN.md` decision 9|
|AC-10|A badge inserts once per student and is announced once (composite-PK no-op + `newlyAwarded` seam); a second award changes nothing|`U-909`, `I-906`|FR-EXTRA-003, roadmap §12 acceptance|
|AC-11|The badge list shows earned badges with their award date, and badges never change a score or an assessment result|`U-910`, `E-903`|US-EXTRA-003|
|AC-12|No engagement function writes a `notifications` row, reads `simulation_attempts`, or runs SQL against a foreign table; the six ports are the only seam|`U-901`..`U-910`, `I-901`..`I-908`|`MODULE-MAP.md` §4, decisions 10-11|

Every test id cited above is defined in `TEST-PLAN.md` §5 and mapped to a task in
`TASK-BREAKDOWN.md` §3. `AC-01`, `AC-05`, `AC-07` and `AC-11` additionally cite an `E-` id:
those legs are `DEFERRED` to the M00 scaffold and never gate `G10 (M09)` (`TEST-PLAN.md` §4).

## 2. Definition of Done

1. The three chapters of `CHAPTER-MAP.md` §1 are complete in order, each on its own
   verification of `DEPENDENCY-MAP.md` §4.
2. `FR-EXTRA-001`, `FR-EXTRA-002` and `FR-EXTRA-003` are verified (roadmap §12's Definition of
   Done) and `AC-01`..`AC-12` each hold with their evidence test.
3. The whole `TEST-PLAN.md` §5 suite is green with the ports faked: `U-901`..`U-910`,
   `I-901`..`I-908` with `I-903` reported `BLOCKED` with owner M11.
4. The migration applies to a fresh disposable branch and re-applies idempotently, altering no
   foreign table (`I-901`).
5. The unit level is green on the day the milestone executes (`node --test
   tests/unit/engagement/`); the integration level is green in the run before `G10 (M09)`
   except the one `BLOCKED` row; the e2e level is `DEFERRED` to the M00 scaffold and is not
   claimed.
6. Every read function returns only the caller's own rows; the six ports are the only seam
   between M09 and other modules, no M09 file runs SQL against a foreign table and `badges`
   is listed in the engagement owned-tables cell (`MODULE-MAP.md` §1, §4).
7. A badge inserts once per student and is announced once — the composite-PK no-op plus the
   `newlyAwarded` seam — and no `notifications` row and no `simulation_attempts` read exists
   (`U-909`, `I-906`, `R-903`, `R-906`).
8. The two specification instances of `IMPLEMENTATION-PLAN.md` decision 15 exist and cite
   frozen identifiers only; the documentation delta is applied and is limited to the approved
   rows, and every document listed as unchanged is unchanged byte for byte.
9. `docs/13-reports/M09-TEST-REPORT.md` exists with one row per test id and the evidence of
   `TEST-PLAN.md` §3; `TASKS.md` §M09, `PROGRESS.md` §1/§2 and `IMPLEMENTATION-LOG.md` are
   updated; `G10 (M09)` is signed by the human owner.

Items 1, 2, 3 and 4 restate `IMPLEMENTATION-PLAN.md` §8; the section numbers in items 5 to 9
are that document's §7, §9 and §10.

## 3. Blockers and Partial Legs

|Item|State|Effect on `G10 (M09)`|
|:---|:---|:---|
|`I-903` (the two rate-limit refusals)|BLOCKED (`R-905`, owner M11)|Does not block `G10 (M09)`. M09 declares `RateLimitPort`, unit-tests the refusal arithmetic (the bucket, the limit, the window and the `retryAfterSeconds` value) and reports the integration leg `BLOCKED` with the missing input named: a persisted shared counter. M09 does not write a second limiter|
|`E-901`..`E-903`|DEFERRED (owner M00 C00-01, 2026-12-09)|Does not block. The module-level behaviour of all three journeys is implemented and tested (`U-902`, `U-905`, `U-910`); the journeys need pages M00 has not scaffolded|
|the `flashcard_review` producer leg|PARTIAL in M08 → DONE here|Does not block. `reviewFlashcard` emits the event and `I-904` asserts the single row; the other three producer-less event types (`tutor_question`, `assessment_start`, `assessment_submit`) stay M00/M05/M07's (`R-907`, `TEST-PLAN.md` §4)|
|`R-903` (`simulation_attempts` orphaned)|Owner open|Does not block. M09 reads `learning_events` instead; the human names an owner at `G10 (M09)` (§3 of `RISKS-AND-BLOCKERS.md`)|
|`R-906` (badge announcement vs M10)|Open seam|Does not block. The `newlyAwarded` flag is module-level; M10 consumes `student_badges` only if the human approves at `G10 (M09)`; no `notifications` row is written either way|
|`BLK-003` (no live provider credential/target)|BLOCKED — not applicable to M09|Does not block: M09 makes **zero** provider calls. It reads the tutor-grounding count and the assessment facts through ports|
|`BLK-002` (no ingestion/RAG pipeline)|No effect on M09|Does not block: M09 performs no retrieval|
|`BLK-001` (Neon provisioning for production)|No effect|Does not block: the disposable Neon branch is the integration target and no seeded production data is required|

No other blocker is opened by M09. `docs/00-governance/BLOCKERS.md` states the same project
blockers; M09 adds no new blocker id and does not change their state.

---

Status: APPROVED (pending human decision on this proposal)
Owner: Research Student
Last Updated: 2026-12-09
