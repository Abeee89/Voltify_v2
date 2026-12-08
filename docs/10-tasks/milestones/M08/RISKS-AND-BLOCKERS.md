# M08 — Risks and Blockers

Milestone: M08 — Analytics and Export
Purpose: the milestone risks with their mitigations, the project blockers that touch M08, and the
escalation path. Risk ids are `R-801`..`R-814` and are unique to this milestone; no id outside that
band exists.
Related: `IMPLEMENTATION-PLAN.md` §5, §9, §10, `CHAPTER-MAP.md` §3, `TEST-PLAN.md` §3, §4,
`ACCEPTANCE-CRITERIA.md` §3, `DEPENDENCY-MAP.md` §1, §4, `docs/00-governance/BLOCKERS.md`,
`docs/10-tasks/PROGRESS.md` §2, §4, `docs/01-discovery/SUCCESS-METRICS.md` §1,
`docs/02-architecture/MODULE-MAP.md` §1, §4, `docs/03-data/DATA-DICTIONARY.md` §8,
`docs/03-data/DATABASE-DESIGN.md` §2, §7, `docs/03-data/DATABASE-CONSTRAINTS.md` §2, §4,
`docs/03-data/INDEXING-STRATEGY.md` §7, `docs/03-data/DATA-LIFECYCLE.md` §7,
`docs/04-api/AUTH-RBAC.md` §4, §10 (A-11), `docs/04-api/API-SPEC.md` §9,
`docs/06-ai/AI-COST-AND-RATE-LIMIT.md` §4, §7, `docs/11-quality/SECURITY-CHECKLIST.md` §5, §9, §10,
`docs/11-quality/PERFORMANCE-PLAN.md` §1, `docs/10-tasks/milestones/M02/RISKS-AND-BLOCKERS.md`,
`M06/RISKS-AND-BLOCKERS.md`, `M07/DEPENDENCY-MAP.md` §1.

## 1. Milestone Risks

|ID|Risk|Likelihood / impact|Effect on `G9 (M08)`|Mitigation|
|:---|:---|:---|:---|:---|
|R-801|M02 writes M08's two tables directly: `M02/IMPLEMENTATION-PLAN.md` §5 and T02-005 insert a `learning_events` row and upsert `student_progress` on completion, although M02 declares no `analytics` edge and `MODULE-MAP.md` §4.4 makes `analytics` a reader only|High (the write path is verified in M02's plan) / High (two writers with two completion rules)|Would block if the two rules disagreed. The decision-10 projection is **idempotent** — `status = 'completed'` with `coalesce(completed_at, now())` — so M02's write and M08's projection converge on one row and one timestamp; `U-803` and `I-803` assert it|`U-803` and `I-803` prove the coexistence; the migration is **diff-only** if M02 already created either table (decision 6); the finding is escalated in §3 so the human either blesses the second writer or moves M02's write to `analytics.recordEvent`|
|R-802|A double completion from two tabs writes two completions or advances `completed_at` twice|Medium / Medium (double-counted completions)|Does not block. The full unique `student_progress_key (student_id, module_id)` plus `coalesce(completed_at, now())` make the second write a no-op|The full unique is implemented as `DATABASE-CONSTRAINTS.md` §4 freezes it (not the partial index M02's prose calls it) and `U-803`, `I-803` assert the idempotence. M02's `R-205` wording is quoted as stale in `IMPLEMENTATION-PLAN.md` decision 6|
|R-803|`simulation_attempts` is orphaned: `DATABASE-DESIGN.md` §2 line 39 assigns it to `simulation`, `DATA-DICTIONARY.md` §8 and `ERD.md` line 48 to Analytics, `MODULE-MAP.md` §1 to nobody; `INDEXING-STRATEGY.md` §7 line 98 indexes `(student_id, created_at DESC)` while `DATA-DICTIONARY.md` §8 defines no `created_at` column|High (all four contradictions verified) / High (an unowned table with an unbuildable index)|Does not block, because M08 does not adopt it: it is neither created, migrated nor read (decision 5), and `I-814` states that it is not seeded|The table stays out of M08's migration and out of every M08 query; the index defect is named here rather than silently fixed; the human names an owner at `G9 (M08)` (§3)|
|R-804|`FR-ADMIN-004` (`admin.getAiUsage`, the `/admin/ai` usage view) had no task row in any milestone: roadmap §1 gives it to M02, M02's plan gives it to M04, M04's plan to M06/M07, and M06 refused it (`M06/RISKS-AND-BLOCKERS.md` `R-605`); M13's five tasks are deployment and CI/CD only and M15's run is measurement only|High (the full chain is verified) / Medium (`FR-ADMIN-004` is a `SHOULD` requirement that would have shipped unowned)|**Closed at plan time**: the human approved delivering it inside M08 as chapter C08-05 with register row T08-006 (decisions 2, 16), and `TASKS.md` §M08 now carries the row|The row, the chapter, the function, the pure aggregation, the fake port and the tests `U-812` / `I-813` are fixed by decision 16; the module-level evidence is independent of the assumption that M04 exposes no reader (`R-806`)|
|R-805|No shared persisted rate limiter exists or has an owner, so the two M08 buckets (event ingestion 60/min, exports 5/h) have no implementation|High (no owner exists at plan time) / Medium (SEC-RATE-05 cannot be proved end to end)|Does not block: `I-810` is reported `BLOCKED` with owner M11 and the refusal arithmetic is unit-tested with a fake|`RateLimitPort` is declared with the bucket names, limits and windows of `API-SPEC.md` §9/§12; M08 writes no second limiter and no in-process counter; `SECURITY-CHECKLIST.md` SEC-RATE-01..05 stay M11's|
|R-806|`ai-core` exposes no `ai_calls`/`ai_quotas` reader: M04's exported five functions are `generateFeedback`, `streamTutorReply`, `retrieveChunks`, `checkQuota`, `recordCall` (`MODULE-MAP.md` §3)|High (verified) / Medium (the usage view would need a foreign-table read)|Does not block: `getUsageSummary` is declared as an injected contract with a fake, and the aggregation plus the three flags are pure functions in `modules/admin/usage.ts`|The contract addition is recorded in `MODULE-MAP.md` §3 by the delta of decision 17; `U-812` proves the aggregation without a database and `I-813` runs against fixture rows once the port adapter exists|
|R-807|`DATA-LIFECYCLE.md` §7 states that the export's salt and the mapping are "kept outside the repository", while SEC-DATA-04 and §7's own Identifier row require the identifier to be per-export and never stable across exports — a stored mapping would recreate exactly the linkability the control removes|Medium (the divergence is documented, not hidden) / Medium (a reviewer could ask for the mapping)|Does not block: the anonymisation is implemented as the contract states (per-export salted hash, no salt stored, no mapping written) and the divergence is recorded|`U-809` asserts stability inside one export, difference across two exports and the absence of every excluded token class; `DATA-LIFECYCLE.md` §7's Handling row is updated by the delta of decision 17 to say that the application stores no salt and no mapping; `SM-04` stays computable because the hash is stable within one export|
|R-808|`AI-COST-AND-RATE-LIMIT.md` §7 forbids "a price, a raw counter or a provider name" in any response payload while §4 requires the admin view to report per-provider request counts and token totals|Medium (both rows verified) / Low for the gate, Medium for review|Does not block: the view reports the `provider` label because `FR-ADMIN-004` requires per-provider reporting, and the divergence is recorded rather than silently resolved|`U-812` asserts that no field of the result is a price; the `provider` label is a configuration value (`stub` is legitimate while `BLK-003` is open); §7's rule is read as scoped to non-admin payloads and the reading is escalated in §3 — if the reviewer prefers the stricter reading, `provider` becomes an opaque index and `U-812` changes in one place|
|R-809|M03 has no plan set and the repository has no scaffold: no `package.json`, no `app/`, no `platform/db`, no `components/`, no Playwright runner; `docs/13-reports/` does not exist|Certain (verified) / Medium (the milestone could be reported done with no visible surface)|Does not block the module level, which is the acceptance floor: the fourteen unit tests run today under `node --test` on Node v24.13.1|Every deferred surface is an explicit `TEST-PLAN.md` §4 and `CHAPTER-MAP.md` §2 row with an owner (M00 C00-01) and a date; `ACCEPTANCE-CRITERIA.md` §2 item 5 states that the e2e level is never claimed; the integration level is `NOT RUN` with its future command, not reported as passed|
|R-810|`isClosed` is M05's private predicate (`M05/IMPLEMENTATION-PLAN.md` §5, tested by `U-510`) and is not exported; a local re-implementation would let an open assessment's keys reach the heatmap or the export|Medium (the predicate exists, the export does not) / High (an open assessment's keys disclosed to a teacher view)|Would block `AC-15` if it happened. Decision 7.2 requires a **one-line re-export** from `modules/assessment/index.ts` and M08 implements no second predicate|`U-813` and `I-806` fail if any closed-only filter is bypassed, and `I-806` probes the response body for a key; the contract addition is recorded in `MODULE-MAP.md` §3 and in `DEPENDENCY-MAP.md` §1|
|R-811|`SM-05` (teacher dashboard weekly active rate) has no data source: `SUCCESS-METRICS.md` §1 reads it "from `FR-ANALYTICS-002` access records", and no table M08 owns records a teacher page view|High (verified) / Low for the gate, Medium for M15|Does not block: `SM-05` is a measurement run owned by M15, and M08 delivers the heatmap the metric is *about*|`ACCEPTANCE-CRITERIA.md` §3 records the gap with its owner (M15) and §3's escalation asks the human whether `SM-05` needs a recorded teacher page view; M08 adds no table and no event type for it|
|R-812|The eight `event_type` literals are documented only in `DATABASE-DESIGN.md` §7 line 144 while `DATABASE-CONSTRAINTS.md` §2 points readers at `DATA-DICTIONARY.md` for them, and `DATA-DICTIONARY.md` §6's `topic_tag` notes still say "six curriculum topics" for a vocabulary M05 froze as `APPROVED_TOPIC_TAGS`|High (all three pointers verified) / Low (a documentation defect, no runtime effect)|Does not block, but it is fixed by the planned delta: `DATA-DICTIONARY.md` §8 restates the eight literals and `DATABASE-CONSTRAINTS.md` §2's pointer is corrected|The delta rows are in `IMPLEMENTATION-PLAN.md` §9; the `topic_tag` prose stays M05's correction and is not re-corrected here|
|R-813|Four of the eight event types (`tutor_question`, `assessment_start`, `assessment_submit`, `flashcard_review`) have no producer page in any plan set, so `FR-ANALYTICS-003` can never be exercised end to end by M08 alone|High (verified across M05, M07, M09) / Medium (`FR-ANALYTICS-003` is `SHOULD`, and the ingestion contract is what M08 owns)|Does not block: the ingestion contract, the validation of all eight values and the projection of all eight are implemented and tested (`U-801`, `U-803`); the producer leg is reported `PARTIAL` with owner M00|`ACCEPTANCE-CRITERIA.md` §3 records the partial leg with its owner; M08 invents no page and no second source for those four events|
|R-814|`P-04` (CSV export ≤ 30 s for ≤ 40 students) is unverifiable without the route adapter and a Neon database|High (verified: neither exists) / Low (a budget, not a requirement)|Does not block: the measurement is `DEFERRED` with owner M11 and its source is prepared|`exportAttemptsCsv` logs the handler start and the end (decision 13), so the measurement needs no new code; the deferral is a `TEST-PLAN.md` §4 row with a date|

## 2. Project Blockers

|Blocker|Affects M08?|Detail|
|:---|:---|:---|
|`BLK-003` no live LLM provider credential/target|Only cosmetically|M08 makes **zero** provider calls, so the blocker does not touch `G9 (M08)`. It fixes the `provider` label values the usage view renders (`stub` is legitimate) and the `ai_quotas` limits the three flags compare against|
|`BLK-002` no ingestion/RAG pipeline|No|M08 performs no retrieval and reads no `material_chunks` row|
|`BLK-001` Neon database provisioning|No|A disposable Neon branch is the integration target (`DATABASE-MIGRATION.md`) and no seeded production data is needed; the branch is dropped after the run (`TEST-PLAN.md` §2)|

`FR-ADMIN-004`'s orphan status was the one register-level blocker inside this milestone. It is
**closed at plan time**: the human approved delivering it as chapter C08-05 with the register row
`T08-006` (decisions 2, 16), so no finding row stands open for it. No new blocker id is introduced by
M08; `docs/00-governance/BLOCKERS.md` remains the single register.

## 3. Escalation

The four decisions the human takes at `G9 (M08)`:

1. **Accept the `T08-006` delta.** `TASKS.md` §M08 now carries six rows; the sixth (the admin AI
   usage view) was previously unowned (`R-804`). Accepting it closes `R-804`; declining it means the
   chapter C08-05 and its two tests leave the set and `FR-ADMIN-004` returns to the orphan list.
2. **Name an owner for `simulation_attempts`.** The table has three conflicting owners and an index on
   a column that no document defines (`R-803`). M08 leaves it untouched; assigning it to `analytics`
   is a new milestone delta, not a silent addition here.
3. **Decide whether `SM-05` needs a recorded teacher page view.** No table records one today
   (`R-811`); the metric is M15's, and a decision is needed before the measurement run.
4. **Accept `I-810` as `BLOCKED` with owner M11.** The shared persisted rate limiter does not exist
   (`R-805`), and no milestone names it: M11 is recorded as the owner because it is the platform
   hardening milestone (`NFR-SEC-002`, the `G11` closure gate on SEC-RATE-01..05) and no other
   milestone carries a rate-limit task; the human confirms or reassigns the name at `G9 (M08)`. M08
   declares the seam and unit-tests the arithmetic. If the human wants the integration leg inside
   M08, the persisted counter must land first.

The standing rules:

5. A blocker is never closed by narration: a row is closed only by a recorded human decision or by the
   evidence the row names (`GOVERNANCE.md` §4, §10).
6. A blocker that stops a chapter is recorded per `AGENTS.md` §8 with the affected task id, the
   impact and the options — in that order — and the chapter stops there (`CHAPTER-MAP.md` §3).
7. `R-801` resolves by the idempotent projection of decision 10 plus the diff-only migration rule;
   `R-803` and `R-811` need a human decision and are never resolved by M08's own judgement.
8. Any change that would alter a frozen contract (`OP-ANALYTICS-01/02`, the eight `event_type`
   values, the five indexes of `INDEXING-STRATEGY.md` §7, `RD-ANALYTICS-01`, the CSV header of
   decision 13) is escalated before the code is written: `ACCEPTANCE-CRITERIA.md` §2 item 8 verifies
   that the delta is limited to the approved rows.
9. The milestone closes at `G9 (M08)` (`MILESTONE-ROADMAP.md` §1); roadmap §11's "Gate at exit: G5"
   literal is stale, and `PROGRESS.md` §2's workflow `G9` row (stage-8 planning approval, CLOSED
   2026-12-06 per `GOVERNANCE.md` §4) is a different gate and is never used to gate M08.
10. `G9 (M08)` is raised by the human owner only, after §1 and `ACCEPTANCE-CRITERIA.md` §2 hold;
    until then `PROGRESS.md` §1 `M08` stays `NOT STARTED`/`IN PROGRESS` and no chapter is reported
    complete.

---

Status: APPROVED (pending human decision on this proposal)
Owner: Research Student
Last Updated: 2026-12-08