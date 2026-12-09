# M09 — Task Breakdown

Milestone: M09 — Engagement
Purpose: the executable task list for M09, derived from `TASKS.md` §M09 (T09-001..T09-003, the
authoritative register — exactly three rows) and from the chapters of `CHAPTER-MAP.md`. Each
task is one bounded unit of work with its own exit evidence. Roadmap §12's "T09-001..T09-006"
is a stale count and is quoted as stale (`IMPLEMENTATION-PLAN.md` decision 2).
Related: `IMPLEMENTATION-PLAN.md` §3, §4, §5, §7, `CHAPTER-MAP.md`, `TEST-PLAN.md`,
`DEPENDENCY-MAP.md`, `docs/10-tasks/TASKS.md` §M09, `docs/01-discovery/PRD.md` §3.8,
`docs/01-discovery/USER-STORIES.md` US-EXTRA-001..003, `docs/02-architecture/MODULE-MAP.md`
§1, §2, §3, §4, `docs/03-data/DATA-DICTIONARY.md` §9, `docs/03-data/DATABASE-CONSTRAINTS.md`
§2, §3, §4, §5, `docs/03-data/INDEXING-STRATEGY.md` §7, `docs/03-data/SEED-DATA-STRATEGY.md`
§3, §5, `docs/04-api/API-SPEC.md` §9, §11, §12, `docs/04-api/AUTH-RBAC.md` §4, §5, §10,
`docs/05-ux/WIREFRAME-SPEC.md` §10, `docs/11-quality/SECURITY-CHECKLIST.md` §9, §10,
`docs/11-quality/PERFORMANCE-PLAN.md` §1.

## 1. Task Register

The chapter↔task mapping is one statement, identical in `IMPLEMENTATION-PLAN.md` §3,
`CHAPTER-MAP.md` §1 and this section:

`C09-01` Notes ← T09-001 | `C09-02` Flashcards ← T09-002 | `C09-03` Badges ← T09-003.

|ID|Chapter|Title|Requirement|Status|
|:---|:---|:---|:---|:---|
|T09-001|C09-01|Notes service + UI (`catatan`)|FR-EXTRA-001|OPEN|
|T09-002|C09-02|Flashcards service + review queue (`kartu`)|FR-EXTRA-002|OPEN|
|T09-003|C09-03|Badge engine + seeded definitions|FR-EXTRA-003|OPEN|

The three titles are copied verbatim from `TASKS.md` §M09, which is authoritative over the
roadmap's count. No register row is added by this plan set (decision 2): the badge catalog
seed, the three read functions and the two specification instances are implementation details
of T09-003 or documentation rows.

|Task|Dependencies|Deliverable|
|:---|:---|:---|
|T09-001|`platform/db` client and migration runner (M00 C00-01, M01); the identity actor (M01); `users`, `learning_modules` as FK targets (M01, M02); no intra-milestone predecessor|`platform/db/schema/engagement.ts` plus the generated migration, `modules/engagement/{schema,ports,policy,notes,service,index}.ts` (`saveNote`, `listNotes`)|
|T09-002|T09-001 (the schema, the ports and the shared validators)|`modules/engagement/flashcards.ts` (the scheduler), `createFlashcard`, `reviewFlashcard`, `listFlashcards` with the due queue|
|T09-003|T09-001 (the ports) and the injected `AnalyticsPort`/`AssessmentPort`/`AiTutorPort` facts|the seven seeded badge rows, `modules/engagement/badges.ts`, `awardBadgeIfEligible`, `listBadges`, the two specification instances|

## 2. Task Detail

**T09-001 — Notes service + UI (`catatan`) (FR-EXTRA-001)**

|Field|Value|
|:---|:---|
|Chapter|C09-01|
|Sub-steps|1. `platform/db/schema/engagement.ts`: the `flashcard_result` enum, the five tables with the two checks, the two uniques, the composite `student_badges_pkey`, the FK delete rules and the three frozen indexes (`IMPLEMENTATION-PLAN.md` §5 step 1); generate the migration and apply it twice to a disposable branch. 2. `modules/engagement/ports.ts`: the six port types of decision 7 with a recording fake and a throwing variant each. 3. `modules/engagement/schema.ts`: the decision-10 validators (`note_id` optional uuid, `module_id` optional uuid, `content` trimmed 1..5000). 4. `modules/engagement/notes.ts`: the sanitizer (no executable markup — `SEC-VAL-01`/`SEC-VAL-02`) and the membership predicate (absent `module_id` = free note). 5. `service.saveNote(actor, input, deps)`: validate → `RateLimitPort` bucket `engagement` → own-note check (`NOT_FOUND` uniform) → `LearningPort.getModule` (`FORBIDDEN` for draft or out-of-enrollment) → upsert on `notes_key` (second save updates content, same `note_id`) → audit row. 6. `listNotes(actor, {}, deps)`: the caller's own rows only|
|Tests that turn green|U-901, U-902, I-901, I-902|
|Files touched|`platform/db/schema/engagement.ts`, the generated migration, `modules/engagement/{schema,ports,policy,notes,service,index}.ts`, `tests/unit/engagement/notes.test.ts`, `tests/integration/engagement/notes.test.ts`|
|Documentation touched|`DATA-DICTIONARY.md` §9, `DATABASE-CONSTRAINTS.md` §5, `API-SPEC.md` §9, §11 (`RD-EXTRA-01`), `API-ENDPOINT-MAP.md` §1/§6, `AUTH-RBAC.md` §4, `SITEMAP.md` §3, `MODULE-MAP.md` §3 (the contract additions), `docs/09-specifications/ENGAGEMENT-NOTES-SPEC.md`|
|Risk rows|`R-903`, `R-904`, `R-905`|

**T09-002 — Flashcards service + review queue (`kartu`) (FR-EXTRA-002)**

|Field|Value|
|:---|:---|
|Chapter|C09-02|
|Sub-steps|1. `modules/engagement/flashcards.ts`: the validators (front 1..300, back 1..1000) and the pure scheduler of decision 9 — no review → due now; `known` → `reviewed_at + 2 days`; `unknown` → `reviewed_at + 1 hour`, computed in UTC. 2. `service.createFlashcard(actor, input, deps)`: validate → `LearningPort.getModule` (`FORBIDDEN`) → `RateLimitPort` bucket `flashcard_create` 60/hour → store. 3. `service.reviewFlashcard(actor, input, deps)`: ownership (`NOT_FOUND` uniform) → exactly one `flashcard_reviews` row → the `flashcard_review` `learning_events` emission (closes M08's `R-813` producer leg) → audit row → `{ next_review_at }`. 4. `listFlashcards(actor, {}, deps)`: the caller's own cards, queue = due (no review or `next_review_at <= now`)|
|Tests that turn green|U-903, U-904, U-905, I-904, I-905; I-903 reported `BLOCKED` (owner M11)|
|Files touched|`modules/engagement/{flashcards,service}.ts`, `tests/unit/engagement/flashcards.test.ts`, `tests/integration/engagement/flashcards.test.ts`|
|Documentation touched|`API-SPEC.md` §9, §11 (`RD-EXTRA-02`), `API-ENDPOINT-MAP.md` §1/§6, `AUTH-RBAC.md` §4, `SITEMAP.md` §3, `MODULE-MAP.md` §2 (the `engagement --> analytics` edge)|
|Risk rows|`R-905`, `R-907`|

**T09-003 — Badge engine + seeded definitions (FR-EXTRA-003)**

|Field|Value|
|:---|:---|
|Chapter|C09-03|
|Sub-steps|1. The seven seeded catalog rows (`first-module`, `perfect-quiz`, `simulation-explorer`, `streak-7`, `tutor-curious`, `ohm-law`, `wiring-safety`) with machine-readable `criteria`, upserted by seed key. 2. `modules/engagement/badges.ts`: the seven pure eligibility rules of decision 9 over the port facts, including the sorted streak-7 consecutive-day rule. 3. `service.awardBadgeIfEligible(actor, { badgeKey }, deps)`: rule → `INSERT ... ON CONFLICT DO NOTHING` on `student_badges_pkey` → `{ newlyAwarded, badge: { key, name, description, awardedAt } }`; the `newlyAwarded` flag is the module-level announcement seam — no `notifications` row (decision 11, `R-906`). 4. `listBadges(actor, {}, deps)`: own rows joined to catalog name/description, `awarded_at DESC`. 5. The two specification instances of decision 15|
|Tests that turn green|U-906, U-907, U-908, U-909, U-910, I-906, I-907, I-908|
|Files touched|`modules/engagement/{badges,service}.ts`, `tests/unit/engagement/badges.test.ts`, `tests/integration/engagement/badges.test.ts`, `docs/09-specifications/ENGAGEMENT-NOTES-SPEC.md`, `docs/09-specifications/ENGAGEMENT-BADGES-SPEC.md`|
|Documentation touched|`SEED-DATA-STRATEGY.md` §3 (the two new key rows and the "five badges" → "seven badges" correction), `MODULE-MAP.md` §1 (the `badges` cell) and §3 (the contract additions), `DATA-DICTIONARY.md` §9, `docs/09-specifications/ENGAGEMENT-BADGES-SPEC.md`|
|Risk rows|`R-901`, `R-902`, `R-903`, `R-904`, `R-906`|

## 3. Task Summary

Three tasks, three chapters, five tables, one enum, three indexes, seven functions (four
engagement writes plus three reads), six ports, ten unit tests, eight integration tests (one
`BLOCKED` on `R-905`), three e2e tests `DEFERRED` to the M00 scaffold, and two specification
instances. The map is identical to `IMPLEMENTATION-PLAN.md` §4 and `TEST-PLAN.md` §5:

| Task | Chapter | Requirement | Tests | Criterion |
|:---|:---|:---|:---|:---|
|T09-001|C09-01|FR-EXTRA-001|U-901, U-902, I-901, I-902|AC-01, AC-02, AC-03, AC-04|
|T09-002|C09-02|FR-EXTRA-002|U-903, U-904, U-905, I-903, I-904, I-905|AC-05, AC-06, AC-07|
|T09-003|C09-03|FR-EXTRA-003|U-906, U-907, U-908, U-909, U-910, I-906, I-907, I-908|AC-08, AC-09, AC-10, AC-11, AC-12|

Every one of the ten `U-` ids and the eight `I-` ids appears in exactly one trace row above, and
every criterion `AC-01`..`AC-12` appears in exactly one row. `E-901`..`E-903` are recorded
`DEFERRED` at chapter level on C09-01, C09-02 and C09-03 (`CHAPTER-MAP.md` §4) and on `AC-01` /
`AC-05` / `AC-07` / `AC-11` of `ACCEPTANCE-CRITERIA.md` §1, because a Playwright journey belongs
to a page that M00 has not scaffolded. All three are `DEFERRED` and never gate `G10 (M09)`.

No task id outside `T09-001..T09-003` exists in this milestone. `R-901` (the roadmap's
six-task count), `R-902` (the badge catalog inconsistency), `R-903` (`simulation_attempts`
orphaned), `R-905` (no shared rate limiter) and `R-906` (the announcement seam) are
milestone-level findings rather than task rows: none opens a task and none is invented into one
(`RISKS-AND-BLOCKERS.md` §1).

## 4. Task Status

|Task|Status|Note|
|:---|:---|:---|
|T09-001|OPEN|`TASKS.md` §M09 row, unchanged|
|T09-002|OPEN|`TASKS.md` §M09 row, unchanged|
|T09-003|OPEN|`TASKS.md` §M09 row, unchanged|

Every row stays OPEN until the milestone Definition of Done holds; a task is DONE only when its
exit evidence is captured in `docs/13-reports/M09-TEST-REPORT.md` (`TASKS.md` §2). Partial work
is reported `PARTIAL` with the failing assertion and the task it blocks (`TEST-STRATEGY.md`
§6). The deferred obligations (`E-901`..`E-903`, every `app/**` surface, every
`components/engagement/**` component) do not reopen a task whose module-level evidence is
green.

---

Status: APPROVED (pending human decision on this proposal)
Owner: Research Student
Last Updated: 2026-12-09
