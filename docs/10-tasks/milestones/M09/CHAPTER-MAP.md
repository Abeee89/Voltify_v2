# M09 — Chapter Map

Milestone: M09 — Engagement
Purpose: the chapter boundaries of M09, each independently executable, each with a clear entry
and exit. Chapters follow `MILESTONE-ROADMAP.md` §12 (C09-01..C09-03 verbatim) and the task
register `TASKS.md` §M09 (T09-001..T09-003, exactly three rows — roadmap §12's
"T09-001..T09-006" is a stale count); the milestone closes at `G10 (M09)`.
Related: `IMPLEMENTATION-PLAN.md` §3, §4, §5, `TASK-BREAKDOWN.md`, `TEST-PLAN.md`,
`DEPENDENCY-MAP.md`, `docs/10-tasks/MILESTONE-ROADMAP.md` §1, §12,
`docs/10-tasks/TASKS.md` §M09, `docs/01-discovery/PRD.md` §3.8,
`docs/01-discovery/USER-STORIES.md` US-EXTRA-001..003, `docs/01-discovery/SUCCESS-METRICS.md`
§1, `docs/02-architecture/MODULE-MAP.md` §1, §2, §3, §4,
`docs/02-architecture/PROJECT-STRUCTURE.md`, `docs/03-data/DATA-DICTIONARY.md` §9,
`docs/03-data/DATABASE-DESIGN.md` §2, §7, `docs/03-data/DATABASE-CONSTRAINTS.md` §2, §3, §4,
§5, `docs/03-data/INDEXING-STRATEGY.md` §7, `docs/03-data/SEED-DATA-STRATEGY.md` §3, §5,
`docs/04-api/API-SPEC.md` §9, §11, §12, `docs/04-api/AUTH-RBAC.md` §4, §5, §10,
`docs/04-api/API-ENDPOINT-MAP.md` §1, §2, §6, `docs/05-ux/SITEMAP.md` §1, §2.1, §3, §4,
`docs/05-ux/WIREFRAME-SPEC.md` §10, `docs/05-ux/COMPONENT-INVENTORY.md` CMP-11, CMP-60..CMP-64,
`docs/11-quality/SECURITY-CHECKLIST.md` §9, §10, `docs/11-quality/PERFORMANCE-PLAN.md` §1,
`docs/12-deployment/DATABASE-MIGRATION.md`.

The chapter↔task mapping is one statement, identical in `IMPLEMENTATION-PLAN.md` §3,
`TASK-BREAKDOWN.md` §1 and this file:

`C09-01` Notes ← T09-001 | `C09-02` Flashcards ← T09-002 | `C09-03` Badges ← T09-003.

## 1. Chapter Table

|Chapter|Name|Entry (must already exist)|Exit (done when)|Files touched|
|:---|:---|:---|:---|:---|
|C09-01|Notes|`platform/db` client and migration runner (M00 C00-01, M01); the identity actor (M01); `users` and `learning_modules` as FK targets (M01, M02); the six ports of `IMPLEMENTATION-PLAN.md` decision 7 declared in this chapter — no other intra-milestone dependency|`notes` with the `notes_content` check, the full unique `notes_key`, the FK delete rules and the migration applied twice; `saveNote` with validation, sanitisation, ownership and the upsert; `listNotes`; `U-901`, `U-902`, `I-901`, `I-902` green|`platform/db/schema/engagement.ts`, the generated migration, `modules/engagement/{schema,ports,policy,notes,service,index}.ts`, `tests/unit/engagement/notes.test.ts`, `tests/integration/engagement/notes.test.ts`|
|C09-02|Flashcards|C09-01 (the port bundle and the schema); the `flashcard_reviews` table lands with the schema in this chapter|`flashcards` and `flashcard_reviews` with the `flashcards_text` check, the `flashcard_reviews_card_idx` and the `flashcards_student_idx`; `createFlashcard`, `reviewFlashcard` with the scheduler, the `flashcard_review` event emission and `listFlashcards` with the due queue; `U-903`, `U-904`, `U-905`, `I-904`, `I-905` green and `I-903` reported `BLOCKED`|`modules/engagement/{flashcards,service}.ts`, `tests/unit/engagement/flashcards.test.ts`, `tests/integration/engagement/flashcards.test.ts`|
|C09-03|Badges|C09-01 (the ports) and `AnalyticsPort`/`AssessmentPort`/`AiTutorPort` facts as injected contracts|the seven seeded badge rows; the pure eligibility rules of `IMPLEMENTATION-PLAN.md` decision 9; `awardBadgeIfEligible` with the composite-PK once-per-student and the `newlyAwarded` seam; `listBadges`; the two specification instances; `U-906`..`U-910`, `I-906`, `I-907`, `I-908` green|`modules/engagement/{badges,service}.ts`, `tests/unit/engagement/badges.test.ts`, `tests/integration/engagement/badges.test.ts`, `docs/09-specifications/ENGAGEMENT-NOTES-SPEC.md`, `docs/09-specifications/ENGAGEMENT-BADGES-SPEC.md`|

## 2. Chapter Boundaries

|Chapter|Includes|Excludes|
|:---|:---|:---|
|C09-01|the `flashcard_result` enum, the five tables, the two checks, the two uniques (`notes_key`, `badges_key_key`), the composite `student_badges_pkey`, the FK delete rules, the three frozen indexes, the generated migration, the six port declarations, the decision-10 validators and sanitizer, the `notes_key` upsert and `listNotes`|every `app/**` surface and the action adapter for `action:engagement.saveNote` (M00 C00-01, 2026-12-09); the shared persisted rate limiter (`R-905`, owner M11); `simulation_attempts` (`R-903`); the `notes` component CMP-60 and `/siswa/catatan` (owner M00); any second sanitisation policy (the sanitizer of decision 10 is the single one)|
|C09-02|the flashcard validation (front 1..300, back 1..1000), the decision-9 scheduler (`known` +2 days, `unknown` +1 hour, UTC), ownership (`NOT_FOUND`), the `flashcard_review` event emission and the audit row, the due-queue read|a spaced-repetition engine beyond the two intervals (not in the FR); the `kartu` page and CMP-61..CMP-63 (M00 C00-01, 2026-12-09); the `E-902` journey (owner M00); a second rate-limit implementation (the seam is declared here, enforced by M11)|
|C09-03|the seven seeded badge rows with machine-readable `criteria`, the seven pure eligibility rules including the streak-7 consecutive-day rule, the composite-PK once-per-student insert, the `newlyAwarded` announcement seam and `listBadges`|a `notifications` row or any other announcement channel (M10, decision 11 — the seam is module-level); badge writing into `simulation_attempts` or any foreign table (`R-903`); the badge list page and CMP-64 (M00 C00-01, 2026-12-09); the `E-903` journey (owner M00); rewarding a badge outside the seven seeded keys|

## 3. Executability Notes

- Order C09-01 → C09-02 → C09-03 for the integration assertions. Steps 1 and 2 of
  `IMPLEMENTATION-PLAN.md` §5 are the only prerequisites; steps 5, 6, 7 and 8 (the four later
  chapter legs) need nothing beyond them and may run in any session order or in parallel; no
  session implements two chapters.
- M09 owns the five tables and their three indexes (decision 5) because no parent milestone has
  run at plan time; the migration is applied **twice** to a disposable branch
  (`DATABASE-MIGRATION.md`) and the second run is a no-op. If a plan-time stray created an
  engagement table the migration is **diff-only** and never rewrites what exists.
- M09 is independently executable at module level: `users` and `learning_modules` are
  foreign-key targets, and `classes`, `learning`, `assessment`, `analytics` and `ai-tutor` are
  port payloads, never imports; tests create the parent rows as fixtures
  (`DEPENDENCY-MAP.md` §1). No direct module import exists at all — the six ports are the only
  seam.
- Unit suites run today with `node --test` (Node v24.13.1 type stripping, the M03/M05/M06/M07/
  M08 convention) — no package manager, no network, no database. Integration suites need the
  toolchain of M00 C00-01 and a disposable Neon branch; until both exist they are recorded
  `NOT RUN` with the command that will run them (`TEST-PLAN.md` §4).
- The deferred surfaces are every `app/**` page, the two action adapters,
  `components/engagement/**` (CMP-60..CMP-64) and the three Playwright journeys
  (`E-901`..`E-903`); their module-level behaviour is implemented and tested here (decision 16).
- The one arithmetic rule a reader must not re-open is decision 9 in two places: the D13
  scheduler's two fixed intervals (+2 days known, +1 hour unknown) and the streak-7
  consecutive-day rule (≥ 7 distinct days with at most one gap, sorted before evaluation).
  `U-904` and `U-907` assert them explicitly.
- The two new read identifiers are `RD-EXTRA-01` (`/siswa/catatan`) and `RD-EXTRA-02`
  (`/siswa/kartu`); they collide with no existing `RD-` id (`API-SPEC.md` §11).
- A chapter that hits a blocking ambiguity stops and records it per `AGENTS.md` §8 before the
  human decides (`RISKS-AND-BLOCKERS.md` §3).

## 4. Traceability

Every row of this table closes against `G10 (M09)`; no chapter row is complete on its own. The
chapter list and the task map are identical in `IMPLEMENTATION-PLAN.md` §3/§4 and
`TASK-BREAKDOWN.md` §1.

|Chapter|Roadmap §12 section|Tasks|Requirements|Tests|Criteria|
|:---|:---|:---|:---|:---|:---|
|C09-01|§12 Chapters, C09-01|T09-001|FR-EXTRA-001|U-901, U-902, I-901, I-902, E-901|AC-01, AC-02, AC-03, AC-04|
|C09-02|§12 Chapters, C09-02|T09-002|FR-EXTRA-002|U-903, U-904, U-905, I-903, I-904, I-905, E-902|AC-05, AC-06, AC-07|
|C09-03|§12 Chapters, C09-03|T09-003|FR-EXTRA-003|U-906, U-907, U-908, U-909, U-910, I-906, I-907, I-908, E-903|AC-08, AC-09, AC-10, AC-11, AC-12|

The exit gate is `G10 (M09)` (`MILESTONE-ROADMAP.md` §1); roadmap §12's "Gate at exit: G5" and
"T09-001..T09-006" are stale, and `PROGRESS.md` §2's workflow `G10` row is a different gate
(`IMPLEMENTATION-PLAN.md` decision 1).

---

Status: APPROVED (pending human decision on this proposal)
Owner: Research Student
Last Updated: 2026-12-09
