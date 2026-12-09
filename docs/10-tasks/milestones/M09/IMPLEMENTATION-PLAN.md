# M09 — Engagement Implementation Plan

Milestone: M09 — Engagement (G10 at exit)
Stage: 9 — Implementation Planning (prompt `9_plan_implementation.md`)
Scope: the engagement module of the platform — the `flashcard_result` enum, the `notes`,
`flashcards`, `flashcard_reviews`, `badges` and `student_badges` tables with their two checks
(`length(content) between 1 and 5000`, `length(front) between 1 and 300 and length(back)
between 1 and 1000`), the two uniques (`notes_key`, `badges_key_key`), the foreign key delete
rules, the three frozen indexes and one generated migration; the four engagement functions
(`saveNote`, `createFlashcard`, `reviewFlashcard`, `awardBadgeIfEligible`) plus the three reads
(`listNotes`, `listFlashcards`, `listBadges`); the six injected ports of decision 7; the pure
eligibility, validation and schedule helpers that make the unit level runnable today; and the
documentation delta of decision 15. Every `app/**` page, every `components/engagement/**`
component (`CMP-60`..`CMP-64`), and the three Playwright journeys are deferred to the M00
scaffold with an owner and a date (decision 16, §2).
Related: `MILESTONE-ROADMAP.md` §1, §12, `TASKS.md` §M09, `PRD.md` §3.8 (FR-EXTRA-001..003),
`USER-STORIES.md` US-EXTRA-001..003, `SUCCESS-METRICS.md` §1, `MODULE-MAP.md` §1, §2, §3, §4,
`DATA-DICTIONARY.md` §9, `DATABASE-DESIGN.md` §2, §7, `DATABASE-CONSTRAINTS.md` §2, §3, §4, §5,
`INDEXING-STRATEGY.md` §7, `SEED-DATA-STRATEGY.md` §3, §5, `API-SPEC.md` §9, §11, §12,
`API-ERROR-HANDLING.md` §2, `API-ENDPOINT-MAP.md` §1, §2, §6, `AUTH-RBAC.md` §4, §5, §10
(A-04, A-11), `SITEMAP.md` §1, §2.1, §3, §4, `WIREFRAME-SPEC.md` §10,
`COMPONENT-INVENTORY.md` CMP-11, CMP-60..CMP-64, `TEST-PLAN.md` §2, `TEST-STRATEGY.md` §1..§7,
`SECURITY-CHECKLIST.md` §9, §10 (SEC-VAL-01, SEC-VAL-02, SEC-DATA-02, SEC-RATE-05, SEC-AUDIT-01,
SEC-AUDIT-02), `DATA-LIFECYCLE.md` §3, `PERFORMANCE-PLAN.md` §1, `ENVIRONMENT-VARIABLES.md` §1,
`212-deployment/DATABASE-MIGRATION.md`, `GOVERNANCE.md` §4, §10,
`docs/00-governance/BLOCKERS.md`, and the approved plan sets of `docs/10-tasks/milestones/M05/`,
`M06/`, `M07/`, `M08/` as the format template.

**Decision for implementer:** seventeen decisions. Every number, name and ordering below is
fixed; a fresh session builds M09 from this list without inventing a value.

1. **Exit gate `G10 (M09)` (D1).** `MILESTONE-ROADMAP.md` §1 gives M09 the exit gate `G10` and
   `PROGRESS.md` §1 carries `G9` in M09's blocker column — the row was written before the
   roadmap's current table and is stale for M09. Deadline optimization: the `G10` identifier is
   already taken by the workflow (`GOVERNANCE.md` §4: `G10` is the per-milestone implementation
   plan approval gate), but the workflow table is the one place numbers coexist; the milestone
   gate is written `G10 (M09)` in `PROGRESS.md` §2 so the workflow `G10` row keeps its own
   meaning. Roadmap §12's "Gate at exit: G5" and "T09-001..T09-006" are the stale
   copy-paste class already recorded for M02, M04, M05, M06, M07 and M08. The entry gate of
   this plan set is its approval (the workflow `G10` row, `GOVERNANCE.md` §4). `PROGRESS.md` §1
   M09 moves to DONE at closure (decision 10).
2. **Task register: three rows, no delta (D2).** `TASKS.md` §M09 rows T09-001..T09-003 are
   authoritative and exactly three; `MILESTONE-ROADMAP.md` §12's "T09-001..T09-006" is a stale
   count and is quoted as stale in all seven documents, never adopted. The three chapters of
   decision 3 map 1:1 to the three rows. The badge catalog seed, the three read functions, the
   `RD-EXTRA-01`/`RD-EXTRA-02` identifiers and the two specification instances are
   implementation details of T09-003 or documentation rows, not new register rows.
3. **Three chapters (D3).** `C09-01` Notes ← T09-001 | `C09-02` Flashcards ← T09-002 |
   `C09-03` Badges ← T09-003. The names are roadmap §12's chapter names verbatim (minus the
   `←` arrow, which the roadmap leaves implicit; TASKS rows carry the requirement ids). The
   chapter↔task mapping is one statement, byte-identical in §3 of this document,
   `CHAPTER-MAP.md` §1 and `TASK-BREAKDOWN.md` §1.
4. **Scope boundary (D4).** *In:* the `flashcard_result` enum, the five tables, the two checks,
   the two uniques, the FK delete rules, the three frozen indexes and one generated migration;
   the four engagement functions and the three reads of decision 8; the six ports of decision 7
   with their fake and throwing implementations; the pure helpers of decision 9; the unit tests
   that run today; the documentation delta of decision 15. *Out*, each with its owner and date
   in §2, `TEST-PLAN.md` §4 and `CHAPTER-MAP.md` §2: every `app/**` page, every
   `components/engagement/**` component (CMP-60..CMP-64) and `E-901`..`E-903` (M00 C00-01),
   the shared persisted rate limiter (M11, `R-905`), the `simulation_attempts` table (`R-903`),
   every write into a foreign module's table, the `notifications` table and the badge
   announcement channel (M10, decision 11).
5. **Two checks, two uniques, five tables, three indexes, one migration (D5).** `flashcard_result`
   = `known`, `unknown` (`DATABASE-DESIGN.md` §7 line 151). Columns exactly as
   `DATA-DICTIONARY.md` §9 defines them. `notes`: `id uuid` primary key default
   `gen_random_uuid()`; `student_id uuid not null` FK → `users.id` on delete **cascade**;
   `module_id uuid null` FK → `learning_modules.id` on delete **set null**; `content text not
   null`. `flashcards`: `id uuid` PK default `gen_random_uuid()`; `student_id uuid not null` FK
   → `users.id` cascade; `module_id uuid null` FK → `learning_modules.id` set null; `front text
   not null`; `back text not null`. `flashcard_reviews`: `id uuid` PK default
   `gen_random_uuid()`; `flashcard_id uuid not null` FK → `flashcards.id` cascade; `result
   flashcard_result not null`; `reviewed_at timestamptz not null default now()`. `badges`: `id
   uuid` PK default `gen_random_uuid()`; `key text not null`; `name text not null`;
   `description text not null`; `criteria jsonb not null`. `student_badges`: `student_id uuid
   not null` FK → `users.id` cascade; `badge_id uuid not null` FK → `badges.id` cascade;
   `awarded_at timestamptz not null default now()`; composite primary key `(student_id,
   badge_id)` — the once-per-student guarantee of FR-EXTRA-003.
6. **Constraints, indexes, migration (D6).** Checks: `length(content) between 1 and 5000` (the
   notes bound of `API-SPEC.md` §9 OP-EXTRA-01); `length(front) between 1 and 300 and
   length(back) between 1 and 1000` (OP-EXTRA-02). Uniques: `notes_key` on `notes
   (student_id, module_id)` — full, at the DB level; a second save upserts on it (decision 12);
   `badges_key_key` on `badges (key)` (`DATABASE-CONSTRAINTS.md` §4 — restated as the full
   unique it is, the M02-`R-205` class; no M09 file quotes a partial variant). The FK delete
   rules are exactly those of decision 5 and `DATABASE-CONSTRAINTS.md` §3. The three frozen
   indexes are verbatim `INDEXING-STRATEGY.md` §7: `flashcards_student_idx (student_id)`,
   `flashcard_reviews_card_idx (flashcard_id, reviewed_at DESC)`,
   `student_badges_student_idx (student_id, awarded_at DESC)`. No index on `notes` beyond the
   full unique and none on `badges` beyond the PK and the key unique. One generated migration
   `platform/db/migrations/<NNNN>_engagement.sql` (plus `meta/`), applied **twice** to a
   disposable Neon branch, altering no foreign table (contingency: if a plan-time stray created
   any engagement table, the migration becomes **diff-only** — add exactly what is missing,
   rewrite nothing).
7. **Six injected ports, never imports (D7).** `modules/engagement/ports.ts` declares exactly
   these seams; each has a recording fake for unit tests and a throwing variant for the refusal
   legs. `ClassesPort`: `getEnrollments(actor)` → `{ classId, className }[]` (the caller's live
   enrollments; binds to M01's `RD-CLASS-02` source function, read from `modules/classes/
   index.ts` at execution time). `LearningPort`: `getModule(actor, { moduleId })` → `{
   moduleId, title, status }` or throws `FORBIDDEN` uniformly for an unknown and for a module
   outside the caller's enrollment (A-11) — **new contract addition** over M02's published
   surface; M09 never reads `learning_modules` directly. `AssessmentPort`:
   `getBestScore(actor, { assessmentId? })` → `{ percentage } | null` over the caller's own
   submitted attempts — **new contract**; M09 never reads `assessment_results`. `AnalyticsPort`:
   `getModuleCompletion(actor, { moduleId? })` → `{ completed: boolean }`,
   `countDistinctLearningDays(actor, { since })` → `{ days: number }` and
   `getSimulationInteractions(actor, {})` → `{ keys: string[] }` — **new contract additions**
   over M08's owned tables; M09 never reads `learning_events` or `student_progress` directly.
   `AiTutorPort`: `countGroundedQuestions(actor, {})` → `{ count: number }` — **new contract**
   counting the caller's `chat_messages` whose `chunk_ids` length ≥ 10 (RAG-ARCHITECTURE.md
   grounding record); M09 never reads `chat_messages`. `RateLimitPort`: `consume(actor, {
   bucket: 'engagement' | 'flashcard_create', limit, windowSeconds })` → `{ allowed: true } |
   { allowed: false, retryAfterSeconds: number }`, with `engagement` 60/min (the write-default
   of `API-SPEC.md` §12) and `flashcard_create` 60/hour (OP-EXTRA-02). The shared persisted
   counter has no owner at plan time (`R-905`): M09 declares the seam, unit-tests the refusal
   arithmetic with a fake and reports the refusal integration test `I-903` `BLOCKED` with owner
   M11. M09 never writes direct SQL against a foreign table (`MODULE-MAP.md` §4.1) and no M09
   file imports another module's internal path (`MODULE-MAP.md` §4.2).
8. **Module surface and file layout (D8).** `modules/engagement/{index,service,schema,ports,
   policy,notes,flashcards,badges}.ts`; schema in `platform/db/schema/engagement.ts`; migration
   under `platform/db/migrations/`. Public surface (`MODULE-MAP.md` §3 plus the additions
   recorded by the decision-15 delta): `saveNote(actor, input)`, `createFlashcard(actor,
   input)`, `reviewFlashcard(actor, input)`, `awardBadgeIfEligible(actor, { badgeKey })`,
   `listNotes(actor, {})`, `listFlashcards(actor, {})`, `listBadges(actor, {})`. Every
   function takes the actor context first and never reads the session (`MODULE-MAP.md` §3).
   Pure logic lives in `policy.ts`, `notes.ts`, `flashcards.ts` and `badges.ts` and is
   dependency-free, so the unit level runs under `node --test` today.
9. **Pure helpers (D9).** `notes.ts` holds the content sanitizer (strip markup and event
   attributes, `SEC-VAL-01`/`SEC-VAL-02`) and the membership predicate (an absent `module_id`
   is a free note; a present one must be an enrolled published module). `flashcards.ts` holds
   the scheduler: a card with no review is due immediately; after a `known` review
   `next_review_at = reviewed_at + 2 days`; after `unknown`, `reviewed_at + 1 hour`; computed
   in UTC. `badges.ts` holds the seven eligibility rules, each pure — `first-module`:
   `moduleCompletion` on any one module; `perfect-quiz`: best `getBestScore` percentage == 100;
   `simulation-explorer`: ≥ 4 distinct simulated keys; `streak-7`: ≥ 7 distinct days with at
   most one gap, sorted before evaluation; `tutor-curious`: ≥ 10 grounded questions;
   `ohm-law`: any simulation interaction key `ohm-law`; `wiring-safety`: any interaction key
   `cable-sizing` or `wiring-installation`. Every boundary comes from the fakes (decision 14).
10. **Notes contract (D10; FR-EXTRA-001, OP-EXTRA-01 at `/siswa/modul/[moduleId]`).** Input
    exactly `{ note_id?, module_id?, content }`. `note_id` present: the note must be the
    caller's own, else `NOT_FOUND` — uniform with the audit body of `API-ERROR-HANDLING.md` §2
    so foreign ids are not distinguishable (SEC-DATA-02). `module_id` present: `LearningPort.
    getModule` must resolve it to an enrolled **published** module, else `FORBIDDEN` (a draft
    or an out-of-enrollment module is the same refusal, A-11). `content` trimmed; a trimmed
    empty value → `VALIDATION_FAILED`; length 1..5000 else `VALIDATION_FAILED` naming the
    field; stored sanitised (no executable markup — `SEC-VAL-01`/`SEC-VAL-02`). Upsert on
    `notes_key (student_id, module_id)`: a second save with the same pair updates `content`
    and returns the **same** `note_id`; with `module_id` absent the key is `(student_id, null)`
    and the upsert still holds (free note). Writes flow through `RateLimitPort` bucket
    `engagement`. Response `{ note_id }`; every error uses the frozen envelope of
    `API-ERROR-HANDLING.md` §2.
11. **Flashcard contract (D11; FR-EXTRA-002, OP-EXTRA-02/03 at `/siswa/kartu`).**
    `createFlashcard` input `{ flashcard_id?, module_id?, front, back }`; front 1..300 and
    back 1..1000 else `VALIDATION_FAILED`; `module_id` resolved through `LearningPort.getModule`
    (published, in enrollment) else `FORBIDDEN`; store both texts (no sanitisation beyond
    trim — these are plain text). Writes flow through `RateLimitPort` bucket
    `flashcard_create` 60/hour. Response `{ flashcard_id }`. `reviewFlashcard` input
    `{ flashcard_id, result: 'known' | 'unknown' }`; the card must be the caller's own, else
    `NOT_FOUND` — uniform with the same body (SEC-DATA-02); inserts exactly one
    `flashcard_reviews` row; emits the `flashcard_review` `learning_events` row through
    `AnalyticsPort`'s record seam — this closes M08's `R-813` producer leg (I-904 asserts the
    row); writes an audit row (SEC-AUDIT-01/02). Response `{ next_review_at }` from the
    decision-9 scheduler.
12. **Badge contract (D12; FR-EXTRA-003, US-EXTRA-003).** `awardBadgeIfEligible(actor, {
    badgeKey })` runs the pure rule of decision 9 over the port facts, inserts one
    `student_badges` row on the composite PK `(student_id, badge_id)` — a second call inserts
    nothing (`INSERT ... ON CONFLICT DO NOTHING`) and returns `newlyAwarded: false`.
    Response when awarded `{ newlyAwarded: true, badge: { key, name, description,
    awardedAt } }`; the announcement seam is **module-level**: the `newlyAwarded` flag in the
    response is the single source M10 may later consume, and **no `notifications` row is
    written by M09** (decision 11, `R-906`). `listBadges` returns the caller's own
    `student_badges` joined to the catalog `name`/`description`, ordered `awarded_at DESC`.
13. **Read functions (D13).** `listNotes(actor, {})` — student only, the caller's own rows.
    `listFlashcards(actor, {})` — student only, the caller's own rows; the review queue is the
    due set: cards with no review or whose scheduler `next_review_at <= now`. `listBadges` as
    decision 12. Each takes the actor first and every source call is actor-scoped; the
    `RD-EXTRA-01`/`RD-EXTRA-02` identifiers are recorded in the decision-15 delta and
    documented in `API-SPEC.md` §11 and `SITEMAP.md` §3 (decision 15, `R-907`).
14. **Test levels, ids and their status today (D14).** Bands `U-901..U-910` (unit, `node
    --test`, runnable today), `I-901..I-908` (integration, Vitest plus a disposable Neon
    branch: `NOT RUN` — no `package.json`, no Drizzle client, no connection string; `I-903`
    additionally `BLOCKED` on `R-905`), `E-901..E-903` (Playwright: `DEFERRED`, owner M00).
    Risk ids `R-901..R-907`; criteria `AC-01..AC-12`; the milestone report is
    `docs/13-reports/M09-TEST-REPORT.md`, created at closure (step 11). The result vocabulary
    is exactly `PASS`, `FAIL`, `PARTIAL`, `BLOCKED`, `NOT RUN`, `DEFERRED`
    (`TEST-STRATEGY.md` §6, `GOVERNANCE.md` §10) and no level that cannot execute is ever
    reported as passed.
15. **Documentation delta, executed during M09's implementation and not at plan time (D15).**
    Exactly these rows: `DATA-DICTIONARY.md` §9 (the five engagement tables and the
    `flashcard_result` enum restated where readers look for them; the notes/free-notes note
    and the composite-PK note rewritten to name the upsert); `DATABASE-CONSTRAINTS.md` §2,
    §3, §4 (the `flashcard_result` enum row already present — asserted unchanged; the five
    FK rows and the `notes_key`/`badges_key_key`/`student_badges_pkey` rows already present —
    asserted unchanged), §5 (the two new checks `notes_content` and `flashcards_text` rows
    added); `INDEXING-STRATEGY.md` §7 (the three indexes already listed — asserted unchanged);
    `SEED-DATA-STRATEGY.md` §3 (the badge catalog table gains the two `ohm-law` and
    `wiring-safety` rows and the reference-count sentence's "five badges" becomes "seven
    badges"), §5 (the `badges` idempotency row already present — asserted unchanged);
    `API-SPEC.md` §9 (the OP-EXTRA-01 rate-limit cell gains "60 per minute, default"; the
    OP-EXTRA-02 cell already reads "60 per hour"; one sentence naming the note upsert) and §11
    (the `RD-EXTRA-01` row at `/siswa/catatan`, the `RD-EXTRA-02` row at `/siswa/kartu`);
    `API-ENDPOINT-MAP.md` §1 (the read-surface count and the "… indexed entries" sentence
    recomputed **from the file at execution time**, never from this plan), §2, §6 (the two
    `RD-EXTRA-` rows); `AUTH-RBAC.md` §4, §5 (the `RD-EXTRA-01` and `RD-EXTRA-02` rows, the
    `OP-EXTRA-02` and `OP-EXTRA-03` rows already present — asserted unchanged, and the
    `OP-EXTRA-01` reads already covered by `SEC-DATA-02`); `MODULE-MAP.md` §1 (the engagement
    owned-tables cell gains `badges`), §2 (the graph gains `engagement --> analytics` and
    `engagement --> ai-tutor`), §3 (the engagement row gains `listNotes()`,
    `listFlashcards()`, `listBadges()`, and the contract additions `learning.getModule()`,
    `assessment.getBestScore()`, `analytics.getModuleCompletion()`, `analytics.
    countDistinctLearningDays()`, `analytics.getSimulationInteractions()`, `ai-tutor.
    countGroundedQuestions()` are recorded); `SITEMAP.md` §1, §2.1, §3 (the `/siswa/catatan`
    and `/siswa/kartu` rows with `RD-EXTRA-01`/`RD-EXTRA-02`; the two notes that turn §4's
    count of seven into five and delete the six-page sentence); two new specification
    instances from `FEATURE-SPEC-TEMPLATE.md`
    (`docs/09-specifications/ENGAGEMENT-NOTES-SPEC.md` for the notes surface,
    `docs/09-specifications/ENGAGEMENT-BADGES-SPEC.md` for the badge engine); `TASKS.md` §M09
    status, `PROGRESS.md` §1 (M09 moves DONE) and `IMPLEMENTATION-LOG.md` at closure.
16. **Deferrals, each with an owner and a date (D16).** Owner M00 (C00-01 scaffold, executed
    before M09's chapters run): `package.json` plus Vitest and Playwright wiring; every
    `app/**` surface (the `/siswa/modul/[moduleId]` notes row and `/siswa/kartu` queue,
    the badge list and the deferred pages); `components/engagement/**` (CMP-60..CMP-64); the
    two action adapters (`action:engagement.saveNote` et al.); `E-901`..`E-903`. Owner M11:
    the persisted shared rate limiter. Owner M15: the `SM-01`..`SM-06` metric readouts. Every
    deferred row is listed in `TEST-PLAN.md` §4 and `CHAPTER-MAP.md` §2 and none blocks
    `G10 (M09)`.
17. **Findings carried into `RISKS-AND-BLOCKERS.md` (D17).** `R-901` the roadmap's
    "T09-001..T09-006" count vs `TASKS.md`'s three rows; `R-902` the badge catalog
    inconsistency (`SEED` §3 lists five keys + "five badges" while `FR-EXTRA-003` mandates
    ohm-law and wiring-safety, which are simulation keys in `SEED` §3's own catalog);
    `R-903` `simulation_attempts` orphaned (the M08 `R-803` class); `R-904` `MODULE-MAP.md` §1
    does not list `badges` in the engagement owned-tables cell; `R-905` no shared persisted
    rate limiter; `R-906` FR-EXTRA-003's "announced once" vs M10's exactly-three-events
    contract; `R-907` M08's `R-813` leg (the `flashcard_review` event had no producer page).
    Each row states risk, likelihood/impact, effect on `G10 (M09)` and the mitigation applied
    in this plan set.

## 1. Objective and Gate

Deliver M09: the `engagement` module — the notes store, the flashcards review queue, and the
competence badge engine. Every leg of `FR-EXTRA-001`..`FR-EXTRA-003` has a test named in §7;
the module is a reader of `classes`, `learning`, `assessment`, `analytics` and `ai-tutor` via
the six ports of decision 7 and writes only its own five tables (`MODULE-MAP.md` §4).

**Exit gate: `G10 (M09)`** (decision 1; `MILESTONE-ROADMAP.md` §1). **Entry gate: the approval
of this plan set** (`GOVERNANCE.md` §4). Roadmap §12's "Gate at exit: G5" and
"T09-001..T09-006" are stale and are not adopted; `PROGRESS.md` §2's workflow `G10` row is the
stage-8 planning approval and keeps its own meaning (decision 1).

## 2. Scope

| In scope | Out of scope |
|:---|:---|
|the `flashcard_result` enum, `notes`, `flashcards`, `flashcard_reviews`, `badges`, `student_badges`, the two checks, the two uniques, the FK delete rules, the three frozen indexes and one generated migration (decisions 5, 6)|`simulation_attempts` — created, migrated and read by nobody in M09 (`R-903`); any write into a foreign module's table (`MODULE-MAP.md` §4.1)|
|`saveNote`, `createFlashcard`, `reviewFlashcard`, `awardBadgeIfEligible`, `listNotes`, `listFlashcards`, `listBadges` (decision 8)|the two action adapters (`action:engagement.saveNote`, `createFlashcard`, `reviewFlashcard`) and every `app/**` page (M00 C00-01, decision 16)|
|The six ports of decision 7 with their recording fakes and throwing variants|the shared persisted rate limiter (`RateLimitPort` is a declared seam only — `R-905`, owner M11)|
|The pure helpers of `policy.ts`, `notes.ts`, `flashcards.ts`, `badges.ts` plus the unit suite `U-901`..`U-910` that runs today|`components/engagement/**` (CMP-60..CMP-64), `E-901`..`E-903` (owner M00); the `SM-01`..`SM-06` readouts (owner M15)|
|RBAC and ownership inside every module function (`AUTH-RBAC.md` §4, §5; A-11), the sanitisation (`SEC-VAL-01`/`SEC-VAL-02`) and the write audit rows|`requireRole`, the session and the identity actor (M01); M09 receives the actor|
|The documentation delta of decision 15 and the two specification instances|the `notifications` table and the badge announcement channel (M10, decision 11); the persisted counters of M11|

## 3. Chapters

| Chapter | Name | Tasks | Exit |
|:---|:---|:---|:---|
|C09-01|Notes|T09-001|the `notes` table with the `notes_content` check, the full unique `notes_key`, the FK delete rules and the migration applied twice; `saveNote` with validation, sanitisation, ownership and the upsert; `listNotes`; `U-901`, `U-902`, `I-901`, `I-902` green|
|C09-02|Flashcards|T09-002|`flashcards` and `flashcard_reviews` with the `flashcards_text` check and the `flashcard_reviews_card_idx`; `createFlashcard`, `reviewFlashcard`, the decision-9 scheduler, the `flashcard_review` event emission and `listFlashcards` with the due queue; `U-903`, `U-904`, `U-905`, `I-904`, `I-905` green and `I-903` reported `BLOCKED`|
|C09-03|Badges|T09-003|the seven seeded badge rows; the pure eligibility rules of decision 9 in `badges.ts`; `awardBadgeIfEligible` with the composite-PK once-per-student and the `newlyAwarded` seam; `listBadges`; the two specification instances; `U-906`..`U-910`, `I-906`, `I-907`, `I-908` green|

The chapter↔task mapping is one statement, identical in `CHAPTER-MAP.md` §1, `TASK-BREAKDOWN.md`
§1 and this section:

`C09-01` Notes ← T09-001 | `C09-02` Flashcards ← T09-002 | `C09-03` Badges ← T09-003.

Boundaries, entry conditions and files: `CHAPTER-MAP.md`. The three chapters are roadmap §12's
verbatim and each maps 1:1 to a `TASKS.md` §M09 row; no chapter is merged or renumbered.

## 4. Tasks and Order

| Step | Chapter / task | Deliverable | Exit evidence |
|:---|:---|:---|:---|
|1|C09-01 / T09-001 (schema half)|`platform/db/schema/engagement.ts` with the enum, the five tables, the two checks, the two uniques, the FK rules and the three indexes (§5 step 1), plus the generated migration|`I-901`|
|2|C09-01 / T09-001 (ports half)|`modules/engagement/ports.ts` — the six seams of decision 7 with their payload types, fake and throwing implementations|`U-902`|
|3|C09-01 / T09-001 (notes service)|`modules/engagement/{schema,policy,notes,service}.ts` — the decision-10 validators, the sanitizer and `saveNote` (validate → rate-limit seam → ownership → resolve module → upsert → audit)|`U-901`, `U-902`, `I-902`|
|4|C09-01 / T09-001 (notes read)|`listNotes` in `service.ts` and the `index.ts` export|`U-902`, `I-902`|
|5|C09-02 / T09-002 (flashcards service)|`modules/engagement/flashcards.ts` — `createFlashcard`, `reviewFlashcard`, the scheduler of decision 9, the `flashcard_review` event emission and the audit row|`U-903`, `U-904`, `U-905`, `I-904`, `I-903` (`BLOCKED`)|
|6|C09-02 / T09-002 (review + queue read)|`reviewFlashcard`'s due-queue removal and `listFlashcards` (queue = due cards)|`U-905`, `I-905`|
|7|C09-03 / T09-003 (seed + eligibility)|the seven seeded badge rows and the pure rules of decision 9 in `badges.ts`|`U-906`, `U-907`, `U-908`|
|8|C09-03 / T09-003 (award seam + read)|`awardBadgeIfEligible` with the composite-PK no-op, the `newlyAwarded` seam and `listBadges`|`U-909`, `U-910`, `I-906`, `I-907`, `I-908`|
|9|docs half (spans all)|the two specification instances and every document row of decision 15|file audit of §9|
|10|closure preparation|the whole §7 suite, `docs/13-reports/M09-TEST-REPORT.md`, the `TASKS.md`/`PROGRESS.md`/`IMPLEMENTATION-LOG.md` rows and `G10 (M09)`|`AC-01`..`AC-12`|

Steps 1 and 2 are the only two prerequisites: step 3 needs both, steps 4 follows step 3 in
order, and steps 5, 6, 7 and 8 need nothing beyond steps 1 and 2, so they may run in any session
order or in parallel. No session implements two chapters (`9_plan_implementation.md` token
efficiency). The task → requirement → test → criterion map is fixed and identical to
`TASK-BREAKDOWN.md` §3 and `TEST-PLAN.md` §5:

| Task | Chapter | Requirement | Tests | Criterion |
|:---|:---|:---|:---|:---|
|T09-001|C09-01|FR-EXTRA-001|U-901, U-902, I-901, I-902|AC-01, AC-02, AC-03, AC-04|
|T09-002|C09-02|FR-EXTRA-002|U-903, U-904, U-905, I-903, I-904, I-905|AC-05, AC-06, AC-07|
|T09-003|C09-03|FR-EXTRA-003|U-906, U-907, U-908, U-909, U-910, I-906, I-907, I-908|AC-08, AC-09, AC-10, AC-11, AC-12|

Every one of the ten `U-` ids and the eight `I-` ids appears in exactly one row above, and every
criterion id `AC-01`..`AC-12` appears in exactly one row. `E-901`..`E-903` are recorded
`DEFERRED` on their chapters (`CHAPTER-MAP.md` §4) and on `AC-01` / `AC-05` / `AC-07` / `AC-11`
of `ACCEPTANCE-CRITERIA.md` §1, because a Playwright journey needs a page M00 has not
scaffolded. All three are `DEFERRED` and never gate `G10 (M09)`.

## 5. Implementation Order

1. **Schema, enum and migration (step 1; C09-01 / T09-001 schema half).**
   `platform/db/schema/engagement.ts` declares the enum `flashcard_result` (`known`,
   `unknown`; append-only, `DATABASE-DESIGN.md` §7 line 151), then the five tables of decision
   5 as `DATA-DICTIONARY.md` §9 defines them. Checks: `length(content) between 1 and 5000`;
   `length(front) between 1 and 300 and length(back) between 1 and 1000`. Uniques
   `notes_key (student_id, module_id)` and `badges_key_key (badges.key)` — both full,
   `DATABASE-CONSTRAINTS.md` §4. Primary key `student_badges_pkey (student_id, badge_id)`
   composite. The three indexes of decision 6 verbatim and no fourth. Parent tables (`users`,
   `learning_modules`) are foreign-key targets only: no M09 file runs SQL against a foreign
   table and no other module is imported except through its `index.ts` (`MODULE-MAP.md` §4.1,
   §4.2). Then generate the migration and apply it **twice** to a disposable Neon branch
   (`DATABASE-MIGRATION.md`): the second run is a no-op and no foreign table is altered. If a
   plan-time stray already created an engagement table, the migration is **diff-only** and
   never rewrites what exists.
2. **Ports (step 2; C09-01 / T09-001 ports half).** `modules/engagement/ports.ts` declares
   exactly the six seams of decision 7 with the payload types, a recording fake per port and a
   throwing variant per port. If `modules/classes` (M01), `modules/learning` (M02),
   `modules/assessment` (M05), `modules/analytics` (M08), `modules/ai-tutor` (M07) or the M11
   rate limiter exist at execution time, each port is implemented as a thin adapter over their
   exported functions; until then the fakes serve (decision 14).
3. **Notes service (step 3; C09-01 / T09-001 notes service).**
   `modules/engagement/schema.ts` holds the Zod validators of decision 10 (`note_id` optional
   uuid, `module_id` optional uuid, `content` trimmed 1..5000). `modules/engagement/notes.ts`
   holds the sanitizer (strip markup and event attributes: `<script>`, `on*=` removed, plain
   text kept — `SEC-VAL-01`/`SEC-VAL-02`) and the membership predicate. `service.saveNote(actor,
   input, deps)` runs the decision-10 pipeline in order — validate → `RateLimitPort.consume(
   { bucket: 'engagement', limit: 60, windowSeconds: 60 })` → own-note check when `note_id`
   present (`NOT_FOUND`, uniform) → `LearningPort.getModule` when `module_id` present
   (`FORBIDDEN` for a draft or an out-of-enrollment module) → upsert on `notes_key` → audit
   row — and a refusal at any point writes no row. `modules/engagement/policy.ts` holds the
   pure predicates the validators and the service share.
4. **Notes read (step 4; C09-01 / T09-001 notes read).** `listNotes(actor, {}, deps)` returns
   the caller's own notes, newest first, each `{ noteId, moduleId, content, updatedAt }`; the
   query is scoped by `student_id` so a hostile fixture never leaks (U-902).
5. **Flashcards (step 5; C09-02 / T09-002).** `modules/engagement/flashcards.ts` exports the
   pure scheduler of decision 9 — no review → due now; `known` → `reviewed_at + 2 days`;
   `unknown` → `reviewed_at + 1 hour`, all computed in UTC — plus the validators (front
   1..300, back 1..1000). `service.createFlashcard(actor, input, deps)` validates, resolves
   `module_id` through `LearningPort.getModule` (`FORBIDDEN`), consumes `RateLimitPort` bucket
   `flashcard_create` 60/hour and stores. `service.reviewFlashcard(actor, input, deps)` checks
   ownership (`NOT_FOUND`, uniform), inserts exactly one `flashcard_reviews` row, emits the
   `flashcard_review` `learning_events` row through the analytics record seam (closing M08's
   `R-813` producer leg; `I-904` asserts it), writes the audit row and returns `{ next_review_at
   }`. `flashcards.ts` is dependency-free, so `U-904` proves the scheduler arithmetic without a
   database.
6. **Queue read (step 6; C09-02 / T09-002 review + queue).** `reviewFlashcard`'s `known`
   branch advances `next_review_at` past `now`, removing the card from the current queue;
   `listFlashcards(actor, {}, deps)` returns the caller's own cards whose queue state is due —
   no review, or `next_review_at <= now` — ordered by due time, each `{ flashcardId,
   moduleId, front, back, nextReviewAt }`.
7. **Badge seed and rules (step 7; C09-03 / T09-003).** The seven catalog rows — `first-module`,
   `perfect-quiz`, `simulation-explorer`, `streak-7`, `tutor-curious`, `ohm-law`,
   `wiring-safety` — seeded with `name`, `description` and a machine-readable `criteria` JSON,
   inserted by seed key (`SEED-DATA-STRATEGY.md` §3, §5) and counted by `I-906`. The pure rules
   of decision 9 live in `modules/engagement/badges.ts` over the port facts (`AnalyticsPort`
   completions, learning days and simulation keys; `AssessmentPort` best score; `AiTutorPort`
   grounded count). `streak-7` sorts distinct learning days before checking ≥ 7 days with at
   most one gap — `U-907` proves the sorting.
8. **Award and badge read (step 8; C09-03 / T09-003).** `service.awardBadgeIfEligible(actor,
   { badgeKey }, deps)` runs the rule, resolved through `badges_key_key`, and inserts one
   `student_badges` row on the composite PK with `INSERT ... ON CONFLICT DO NOTHING`: the
   second call inserts nothing and returns `newlyAwarded: false` (U-909, I-906).
   `listBadges(actor, {}, deps)` returns the caller's own `student_badges` joined to the
   catalog `name`/`description`, ordered `awarded_at DESC`.
9. **Documentation half (step 9; spans all chapters).** The two specification instances of
   decision 15 and every document row of §9. No chapter is complete until its rows are
   written.
10. **Closure preparation (step 10).** The full §7 suite, `docs/13-reports/M09-TEST-REPORT.md`
    (which creates `docs/13-reports/`), the `TASKS.md` §M09 status, `PROGRESS.md` §1/§2,
    `IMPLEMENTATION-LOG.md` and `G10 (M09)`.

The ordered constraints are the two above: step 3 requires steps 1 and 2; step 4 requires step
3; steps 5, 6, 7 and 8 require steps 1 and 2 only and are independent of one another and of
step 4.

## 6. Files Expected

| File | Chapter | Purpose |
|:---|:---|:---|
|`platform/db/schema/engagement.ts`|C09-01|the `flashcard_result` enum, the five tables, the two checks, the two uniques, the FK delete rules and the three indexes|
|`platform/db/migrations/<NNNN>_engagement.sql` + `meta/`|C09-01|the generated migration, applied twice idempotently|
|`modules/engagement/schema.ts`|C09-01|the Zod validators of decisions 10 and 11|
|`modules/engagement/ports.ts`|C09-01|the six port types with the fake and throwing implementations of `TEST-PLAN.md` §2|
|`modules/engagement/policy.ts`|C09-01..C09-03|the shared pure predicates (ownership helpers, membership checks)|
|`modules/engagement/notes.ts`|C09-01|the sanitizer and the note-update pure logic of decision 10|
|`modules/engagement/flashcards.ts`|C09-02|the pure scheduler of decision 9 and the flashcard validation|
|`modules/engagement/badges.ts`|C09-03|the seven pure eligibility rules of decision 9|
|`modules/engagement/service.ts`|C09-01..C09-03|`saveNote`, `createFlashcard`, `reviewFlashcard`, `awardBadgeIfEligible`, `listNotes`, `listFlashcards`, `listBadges` — each `(actor, input, deps)`|
|`modules/engagement/index.ts`|C09-01..C09-03|the exported module surface of decision 8|
|`tests/unit/engagement/notes.test.ts`|C09-01|`U-901`, `U-902`|
|`tests/unit/engagement/flashcards.test.ts`|C09-02|`U-903`, `U-904`, `U-905`|
|`tests/unit/engagement/badges.test.ts`|C09-03|`U-906`..`U-910`|
|`tests/integration/engagement/notes.test.ts`|C09-01|`I-901`, `I-902`|
|`tests/integration/engagement/flashcards.test.ts`|C09-02|`I-903` (`BLOCKED`), `I-904`, `I-905`|
|`tests/integration/engagement/badges.test.ts`|C09-03|`I-906`, `I-907`, `I-908`|
|`tests/e2e/engagement.spec.ts`|all|`E-901`..`E-903`, `DEFERRED` to the M00 scaffold (decision 16)|
|`docs/09-specifications/ENGAGEMENT-NOTES-SPEC.md`|C09-01|the notes surface specification instance|
|`docs/09-specifications/ENGAGEMENT-BADGES-SPEC.md`|C09-03|the badge engine specification instance|

## 7. Required Tests

Unit (`node --test`, no network, no database, files under `tests/unit/engagement/`; the full
acceptance text lives in `TEST-PLAN.md` §5):

|ID|Asserts|Requirement|
|:---|:---|:---|
|U-901|notes validation: content trimmed to empty refused `VALIDATION_FAILED`; content length 5001 refused, 5000 accepted; content containing `<script>` and an event attribute stored sanitised (no executable markup, `SEC-VAL-01`/`SEC-VAL-02`); `module_id` of an unpublished module refused `FORBIDDEN`; `module_id` of a foreign-subject module refused `FORBIDDEN`; absent `module_id` accepted (free note)|FR-EXTRA-001|
|U-902|notes upsert + ownership: second `saveNote` same (student, module) updates content and returns the same `note_id`; a `note_id` owned by another student → `NOT_FOUND` uniform body; `listNotes` returns only the caller's rows (hostile fake injection never appears)|FR-EXTRA-001, `SEC-DATA-02`|
|U-903|flashcard validation: `front` 0/301 refused, 1/300 accepted; `back` 0/1001 refused, 1/1000 accepted; unpublished or foreign `module_id` → `FORBIDDEN`; absent `module_id` accepted|FR-EXTRA-002|
|U-904|scheduler: no review → due immediately; `known` → `reviewed_at + 2 days`; `unknown` → `reviewed_at + 1 hour`; `next_review_at` computed in UTC|decision 9|
|U-905|review ownership + queue: foreign `flashcard_id` → `NOT_FOUND` uniform body; a `known` review inserts one `flashcard_reviews` row and the card leaves the due queue; a card marked `unknown` stays due after 1 hour; `listFlashcards` queue = cards with no review or `next_review_at <= now`|FR-EXTRA-002, `SEC-DATA-02`|
|U-906|first-module / perfect-quiz / simulation-explorer rules: facts from fakes; 0 completed → false, 1 → true; best quiz percentage 99 → false, 100 → true; 3 distinct simulation keys → false, 4 → true|FR-EXTRA-003, decision 9|
|U-907|streak-7 consecutive rule: 7 consecutive distinct days → true; 7 days with one gap → false; 6 consecutive → false; 8 consecutive → true; unordered input handled (engine sorts)|decision 9|
|U-908|tutor-curious / ohm-law / wiring-safety rules: 9 grounded questions → false, 10 → true; interactions without `ohm-law` → false, with it → true; with `cable-sizing` or `wiring-installation` → true, without both → false|FR-EXTRA-003, decision 9|
|U-909|once-per-student award: first `awardBadgeIfEligible` returns `newlyAwarded` true and inserts; second call returns `newlyAwarded` false and no second row; response badge payload shape `{ key, name, description, awardedAt }`|FR-EXTRA-003|
|U-910|badge read: `listBadges` returns the caller's own `student_badges` joined to catalog name/description ordered by `awarded_at DESC`; another student's badges never appear|FR-EXTRA-003, `SEC-DATA-02`|

Integration (Vitest plus a disposable Neon branch, port fakes, fixed clock; `NOT RUN` at plan
time):

|ID|Asserts|Requirement|
|:---|:---|:---|
|I-901|schema audit: the five tables, the `flashcard_result` enum, the two length checks, the two uniques (`notes_key` full, `badges_key_key`), the composite `student_badges_pkey`, the FK delete rules and the three frozen indexes exist; the migration applies twice idempotently; no foreign table is altered|decisions 5, 6|
|I-902|notes isolation: another student's notes never appear; a note outside the enrollment module is refused `FORBIDDEN` end to end|FR-EXTRA-001, `SEC-DATA-02`|
|I-903|rate limits (`BLOCKED`, owner M11): the 61st engagement write in a minute and the 61st flashcard create in an hour return `RATE_LIMITED` with `retry_after_seconds`|`SEC-RATE-05`, `R-905`|
|I-904|review against stored rows: `reviewFlashcard` inserts exactly one `flashcard_reviews` row with `reviewed_at = now()`; the `flashcard_review` learning_event is emitted (one row in `learning_events` with `event_type = 'flashcard_review'`)|decision 11, M08 `R-813` closure|
|I-905|FK delete rules: deleting a student cascades `notes`, `flashcards` (and their reviews) and `student_badges`; deleting a module nulls `notes.module_id` and `flashcards.module_id`; deleting a flashcard cascades its reviews|`DATABASE-CONSTRAINTS.md` §3|
|I-906|badge once-per-student against stored rows: two `awardBadgeIfEligible` calls with the same badge produce one `student_badges` row; the seeded catalog rows exist (7 keys)|FR-EXTRA-003, `SEED-DATA-STRATEGY.md` §3|
|I-907|award against real fixture: perfect-quiz awarded for a stored 100% attempt and not for a 99%; ohm-law awarded when a stored `simulation_interaction` event carries `ohm-law`|FR-EXTRA-003|
|I-908|demo-seed read: the seed's events (approx 300, deterministic) produce non-empty simulation-interaction facts for the eligibility reads; `student_badges` starts empty and badges award cleanly on the demo branch (stated, not silently assumed)|`SEED-DATA-STRATEGY.md` §4|

E2E (Playwright, `DEFERRED` — §2 and `TEST-PLAN.md` §4):

|ID|Asserts|Requirement|
|:---|:---|:---|
|E-901|student: creates a note on a module and it reappears in place on the next visit|FR-EXTRA-001, US-EXTRA-001|
|E-902|student: creates a flashcard, reviews it `known` and the queue empties; the queue survives a logout and a new login|FR-EXTRA-002, US-EXTRA-002|
|E-903|student: the badge list shows an earned badge with its award date once, and the announcement appears once|FR-EXTRA-003, US-EXTRA-003|

The unit suite runs now (`node --test tests/unit/engagement/`); the integration suite needs
Vitest and a disposable Neon branch, both absent at plan time, so `I-901`..`I-908` are `NOT
RUN` with their future command (`TEST-PLAN.md` §4) and `I-903` is additionally `BLOCKED`; the
e2e suite is `DEFERRED` to the M00 scaffold. No test is reported as passed at plan time:
`docs/13-reports/` does not exist yet, so `M09-TEST-REPORT.md` is created at closure (step 10).

## 8. Definition of Done

1. The three chapters of §3 are complete in order, each on its own verification of §4.
2. The whole §7 suite is green with the ports faked: `U-901`..`U-910`, `I-901`..`I-908` with
   `I-903` reported `BLOCKED` with owner M11.
3. The migration applies to a fresh disposable branch and re-applies idempotently, altering no
   foreign table (`I-901`).
4. `AC-01`..`AC-12` of `ACCEPTANCE-CRITERIA.md` §1 each hold with their evidence test.
5. `notes` holds one row per (student, module) with the upsert returning the same `note_id`
   on a second save; the note is visible only to its author (`U-902`, `I-902`).
6. Every read function is actor-scoped: no foreign student's note, card or badge reaches a
   response (`U-902`, `U-905`, `U-910`, `I-902`).
7. A badge inserts once per student and is announced once — the composite-PK no-op plus the
   `newlyAwarded` seam (`U-909`, `I-906`).
8. The six ports are declared, faked and injected; no M09 file runs SQL against a foreign
   table, no M09 file imports another module's internal path, and no `notifications` row is
   written (`MODULE-MAP.md` §4.1, §4.2, decision 11).
9. The two specification instances of decision 15 exist and cite frozen identifiers only; the
   §9 delta is applied in full and every document listed as unchanged is unchanged byte for
   byte.
10. The `flashcard_review` learning_event is emitted by `reviewFlashcard`, closing M08's
    `R-813` producer leg (`I-904`).
11. `docs/13-reports/M09-TEST-REPORT.md` exists with one row per test id and the evidence of
    `TEST-PLAN.md` §3; `PROGRESS.md` §1 (M09 → DONE) and `IMPLEMENTATION-LOG.md` are updated;
    `G10 (M09)` is signed by the human owner.

## 9. Documentation Updates

The rows of decision 15, each with its driver. Every row is executed during M09's
implementation, never at plan time.

| Document | Change | Driver |
|:---|:---|:---|
|`DATA-DICTIONARY.md` §9|the five engagement tables and the `flashcard_result` enum restated where readers look for them; the `notes` row names the upsert and the `student_badges` note names the composite-PK once-per-student guarantee|decision 10, `FR-EXTRA-003`|
|`DATABASE-CONSTRAINTS.md` §5|the two new check rows `notes_content` and `flashcards_text`|decision 6|
|`SEED-DATA-STRATEGY.md` §3|the badge catalog gains the `ohm-law` and `wiring-safety` rows; the reference-count sentence's "five badges" becomes "seven badges"|decision 6, `R-902`|
|`API-SPEC.md` §9|the OP-EXTRA-01 rate-limit cell gains "60 per minute, default"; one sentence names the note upsert|decision 10|
|`API-SPEC.md` §11|the `RD-EXTRA-01` row (student, `/siswa/catatan`, own notes only) and the `RD-EXTRA-02` row (student, `/siswa/kartu`, own cards and queue only)|decision 13, `R-907`|
|`API-ENDPOINT-MAP.md` §1, §2, §6|the two `RD-EXTRA-` rows; §1's read-surface count and the "… indexed entries" sentence recomputed **from the file at execution time**|decision 15|
|`AUTH-RBAC.md` §4, §5|the `RD-EXTRA-01` and `RD-EXTRA-02` rows (`no`/`no`/`own`)|decision 13|
|`MODULE-MAP.md` §1, §2, §3|the engagement owned-tables cell gains `badges`; the graph gains `engagement --> analytics` and `engagement --> ai-tutor`; §3 gains `listNotes()`, `listFlashcards()`, `listBadges()` on `engagement` and the six contract additions of decision 7|decision 7, `R-904`|
|`SITEMAP.md` §1, §2.1, §3|the `/siswa/catatan` and `/siswa/kartu` rows with `RD-EXTRA-01`/`RD-EXTRA-02`; §4's count of seven becomes five and the six-page sentence is replaced by the two `RD-EXTRA-` rows (the surface is no longer identifier-less)|decision 13, `R-907`|
|`docs/09-specifications/ENGAGEMENT-NOTES-SPEC.md` (new)|`FEATURE-SPEC-TEMPLATE.md` instance: the notes surface|roadmap §12|
|`docs/09-specifications/ENGAGEMENT-BADGES-SPEC.md` (new)|`FEATURE-SPEC-TEMPLATE.md` instance: the badge engine and the seven rules|roadmap §12|
|`TASKS.md` §M09, `PROGRESS.md` §1, `IMPLEMENTATION-LOG.md`|task status, the milestone row (M09 → DONE), the chronological entry|closure|

Unchanged and asserted byte-identical: `PRD.md`, `USER-STORIES.md`, `SUCCESS-METRICS.md`,
`SCOPE.md`, `SECURITY-CHECKLIST.md` (SEC-VAL-01, SEC-VAL-02, SEC-DATA-02, SEC-RATE-05,
SEC-AUDIT-01 and SEC-AUDIT-02 already cover M09 — never renumbered; SEC-DATA-02's
`OP-EXTRA-03` row already names a cross-student probe), `ENVIRONMENT-VARIABLES.md` (no new
key; the engagement buckets reuse the write-default 60/min and the OP-EXTRA-02 60/hour),
`INDEXING-STRATEGY.md` §7 (all three engagement indexes already listed),
`WIREFRAME-SPEC.md` §10, `DATABASE-DESIGN.md`, `ERD.md`, `TEST-PLAN.md` §2 (the M09 suite row
already reads "badge eligibility + once-per-student").

## 10. Gate and Approval

**`G10 (M09)`** (milestone exit, `MILESTONE-ROADMAP.md` §1; roadmap §12's "Gate at exit: G5" is
stale — decision 1). The human signs it when §8 holds: the §7 suite green with the ports faked
and `I-903` recorded `BLOCKED` with owner M11, the migration applied twice and idempotent,
the notes upsert one row per (student, module) with an idempotent second save, every read
actor-scoped, the badge inserted once per student and announced once through the `newlyAwarded`
seam, the six ports faked and injected with no direct SQL against a foreign table and no
`notifications` row, the `flashcard_review` event emitted by `reviewFlashcard`, the two
specification instances written, the §9 delta limited to the approved rows, and
`docs/13-reports/M09-TEST-REPORT.md` present. `PROGRESS.md` §1 `M09` then moves to DONE; the
workflow `G10` row of `PROGRESS.md` §2 is a different gate (the approval of this plan set) and
is not touched.

No chapter starts before this plan set is approved (`GOVERNANCE.md` §4). The deferrals that do
not block `G10 (M09)` are `E-901`..`E-903`, the two action adapters, every `app/**` surface,
`components/engagement/**` (CMP-60..CMP-64), the persisted rate limiter (M11) and the metric
readouts (M15) — each with an owner and a date in §2 and `TEST-PLAN.md` §4. `I-901`..`I-908`
must run before `G10 (M09)` is signed except `I-903`, which is `BLOCKED` on a rate limiter
owned by M11 (`R-905`).

---

Status: APPROVED (pending human decision on this proposal)
Owner: Research Student
Last Updated: 2026-12-09
