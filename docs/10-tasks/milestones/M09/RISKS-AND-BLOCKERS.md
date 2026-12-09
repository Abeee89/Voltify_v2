# M09 — Risks and Blockers

Milestone: M09 — Engagement
Purpose: the milestone risks with their mitigations, the project blockers that touch M09, and
the escalation path. Risk ids are `R-901`..`R-907` and are unique to this milestone; no id
outside that band exists.
Related: `IMPLEMENTATION-PLAN.md` §5, §9, §10, `CHAPTER-MAP.md` §3, `TEST-PLAN.md` §3, §4,
`ACCEPTANCE-CRITERIA.md` §3, `DEPENDENCY-MAP.md` §1, §4, `docs/00-governance/BLOCKERS.md`,
`docs/10-tasks/PROGRESS.md` §2, §4, `docs/01-discovery/PRD.md` §3.8,
`docs/01-discovery/USER-STORIES.md` US-EXTRA-003, `docs/02-architecture/MODULE-MAP.md` §1, §4,
`docs/03-data/DATA-DICTIONARY.md` §9, `docs/03-data/DATABASE-DESIGN.md` §2, §7,
`docs/03-data/DATABASE-CONSTRAINTS.md` §2, §3, §4, §5,
`docs/03-data/INDEXING-STRATEGY.md` §7, `docs/03-data/SEED-DATA-STRATEGY.md` §3,
`docs/04-api/AUTH-RBAC.md` §4, §10 (A-11), `docs/04-api/API-SPEC.md` §9, §11, §12,
`docs/06-ai/RAG-ARCHITECTURE.md`, `docs/11-quality/SECURITY-CHECKLIST.md` §5, §9, §10,
`docs/10-tasks/milestones/M08/RISKS-AND-BLOCKERS.md` (`R-803`, `R-813`), `M08/TEST-PLAN.md` §4,
`M08/ACCEPTANCE-CRITERIA.md` §3.

## 1. Milestone Risks

|ID|Risk|Likelihood / impact|Effect on `G10 (M09)`|Mitigation|
|:---|:---|:---|:---|:---|
|R-901|`MILESTONE-ROADMAP.md` §12's "Tasks: T09-001..T09-006" counts six rows while `TASKS.md` §M09 has exactly three (T09-001..T09-003)|High (the contradiction is verified in both files) / Low (a plan-time count literal)|Does not block: the roadmap count is quoted as stale in all seven documents and never adopted (decision 2)|`TASKS.md` §M09 is authoritative; the three chapters of decision 3 map 1:1 to its three rows and no register row is invented|
|R-902|The badge catalog is inconsistent: `SEED-DATA-STRATEGY.md` §3 lists five keys and line 151 counts "five badges", while `FR-EXTRA-003` requires the badge set to include an Ohm's-law and a wiring-safety badge — which are simulation keys in §3's own catalog|High (both files verified) / Low (a seed-row and reference-count defect, no runtime effect until the seed runs)|Does not block: decision 6 canonicalizes seven rows — `first-module`, `perfect-quiz`, `simulation-explorer`, `streak-7`, `tutor-curious`, `ohm-law`, `wiring-safety` — and the §9 delta corrects the count|The seven keys are fixed here and by `I-906` (7 keys); `U-906`/`U-908` prove the ohm-law and wiring-safety boundaries against the simulation keys|
|R-903|`simulation_attempts` is orphaned — the M08 `R-803` class: three conflicting owners and an index on a `created_at` column no document defines|High (verified in M08) / Medium (an unowned table with an unbuildable index)|Does not block: M09 reads `learning_events` for the simulation-explorer rule instead of `simulation_attempts`, and never creates, migrates or reads the table|`I-908` states that `simulation_attempts` is not seeded and not read; the human names an owner at `G10 (M09)` (§3)|
|R-904|`MODULE-MAP.md` §1 does not list `badges` in the engagement owned-tables cell (the cell reads `notes`, `flashcards`, `flashcard_reviews`, `student_badges`)|Medium (verified) / Low (a documentation gap)|Does not block: the §9 delta adds the `badges` cell (`MODULE-MAP.md` §1) with its driver|The ownership row and the graph are corrected by decision 15; `I-901` asserts the table's existence against the schema, not against the prose|
|R-905|No shared persisted rate limiter exists or has an owner, so the two M09 buckets (engagement 60/min, flashcard_create 60/hour) have no implementation — the M08 `R-805` class|High (no owner exists at plan time) / Medium (`SEC-RATE-05` cannot be proved end to end)|Does not block: `I-903` is reported `BLOCKED` with owner M11 and the refusal arithmetic is unit-tested with a fake|`RateLimitPort` is declared with the bucket names, limits and windows of decision 7; M09 writes no second limiter and no in-process counter; `SECURITY-CHECKLIST.md` SEC-RATE-01..05 stay M11's|
|R-906|FR-EXTRA-003 requires a badge to be "announced once" but `FR-NOTIF-001`..`FR-NOTIF-003` cover no badge event, and M10's contract is exactly three notification events|Medium / Low|Does not block: decision 11 defines the announcement as the module-level `newlyAwarded` flag in the award response — the single source M10 may consume later; no `notifications` row is written|`U-909` asserts the flag's shape and the once-per-award behaviour; `ACCEPTANCE-CRITERIA.md` §3 and §3's escalation record the seam so M10's event set is an explicit human decision, not an assumption|
|R-907|M08's `R-813` leg: the `flashcard_review` `event_type` had no producer page, so `FR-ANALYTICS-003` could not be exercised end to end for that type|High (verified in M08) / Medium (a producer-leg gap)|**Closed by M09**: `reviewFlashcard` emits the event (decision 11) and `I-904` asserts the single `learning_events` row; the other three event types remain M00/M05/M07's|The emitter is a one-row insert through the analytics record seam; `TEST-PLAN.md` §4 records the leg as `PARTIAL → DONE here`|

## 2. Project Blockers

|Blocker|Affects M09?|Detail|
|:---|:---|:---|
|`BLK-003` no live LLM provider credential/target|No|M09 makes **zero** provider calls, so the blocker does not touch `G10 (M09)`. It reads the tutor-grounding count and the assessment facts through ports|
|`BLK-002` no ingestion/RAG pipeline|No|M09 performs no retrieval and reads no `material_chunks` row; the tutor-curious rule counts `chat_messages.chunk_ids` values through `AiTutorPort`, never the chunks themselves|
|`BLK-001` Neon database provisioning|No|A disposable Neon branch is the integration target (`DATABASE-MIGRATION.md`) and no seeded production data is needed; the branch is dropped after the run (`TEST-PLAN.md` §2)|

No finding row inside this milestone stands open as a register blocker: the badge catalog
inconsistency (`R-902`) is resolved by the seven-row decision 6 at plan time, and the
`flashcard_review` producer leg (`R-907`) is closed by M09's own design. No new blocker id is
introduced by M09; `docs/00-governance/BLOCKERS.md` remains the single register.

## 3. Escalation

The five human decisions at `G10 (M09)`:

1. **Accept the seven-row badge catalog and the `SEED` count correction.** The catalog gains
   `ohm-law` and `wiring-safety` (which `FR-EXTRA-003` mandates) and line 151's "five badges"
   becomes "seven badges" (D6, D15; `R-902`). Declining means the two keys stay unseedable —
   the seed run would abort on the missing catalog rows it fixes.
2. **Name an owner for `simulation_attempts`.** The table has three conflicting owners and an
   index on a column that no document defines (R-903). M09 leaves it untouched and reads
   `learning_events` instead; assigning it to a module is a new milestone delta, not a silent
   addition here.
3. **Confirm M11 as the rate-limiter owner.** The shared persisted counter does not exist
   (R-905), and no milestone names it: M11 is recorded as the owner because it is the platform
   hardening milestone (`NFR-SEC-002`, the `G11` closure gate on SEC-RATE-01..05) and no other
   milestone carries a rate-limit task. M09 declares the seam and unit-tests the arithmetic.
4. **Decide whether M10 consumes `student_badges` for a badge notification.** FR-EXTRA-003
   requires the announcement once, while FR-NOTIF-001..003 cover exactly three events (R-906).
   M09 writes no `notifications` row either way; the `newlyAwarded` flag is the module-level
   seam ready for a `G11`-era M10 delta if the human approves one.
5. **Confirm the `RD-EXTRA-01`/`RD-EXTRA-02` identifiers.** They collide with no existing
   `RD-` id in `API-SPEC.md` §11; adding them is the delta of decision 15, and it turns §4's
   identifier-less count for `/siswa/catatan` and `/siswa/kartu` into documented rows.

The standing rules:

6. A blocker is never closed by narration: a row is closed only by a recorded human decision or
   by the evidence the row names (`GOVERNANCE.md` §4, §10).
7. A blocker that stops a chapter is recorded per `AGENTS.md` §8 with the affected task id, the
   impact and the options — in that order — and the chapter stops there (`CHAPTER-MAP.md` §3).
8. `R-902` resolves by the seven-row decision 6 plus the §9 delta; `R-903` and `R-904` need a
   human decision (or the recorded delta) and are never resolved by M09's own judgement.
9. Any change that would alter a frozen contract (OP-EXTRA-01/02/03, the `flashcard_result`
   enum values, the three indexes of `INDEXING-STRATEGY.md` §7, `RD-EXTRA-01`/`RD-EXTRA-02`,
   the two scheduler intervals or the streak-7 rule) is escalated before the code is written:
   `ACCEPTANCE-CRITERIA.md` §2 item 8 verifies that the delta is limited to the approved rows.
10. `G10 (M09)` is raised by the human owner only, after §1 and `ACCEPTANCE-CRITERIA.md` §2
    hold; until then `PROGRESS.md` §1 `M09` stays `NOT STARTED`/`IN PROGRESS` and no chapter is
    reported complete. Roadmap §12's "Gate at exit: G5" literal is stale and never gates M09.

---

Status: APPROVED (pending human decision on this proposal)
Owner: Research Student
Last Updated: 2026-12-09
