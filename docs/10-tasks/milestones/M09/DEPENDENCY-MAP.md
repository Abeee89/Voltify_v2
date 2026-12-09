# M09 — Dependency Map

Milestone: M09 — Engagement
Purpose: what M09 consumes from prior milestones and from its own chapters, and what later
milestones consume from M09. Dependencies follow `MILESTONE-ROADMAP.md` §12 (M05 for the
perfect-quiz badge, M03 for the simulation-explorer badge) and the ownership split of
`MODULE-MAP.md` §1. Every inbound dependency is an injected port (decision 7): M09 imports no
other module and runs no SQL against a foreign table.
Related: `IMPLEMENTATION-PLAN.md` §4, §5, `CHAPTER-MAP.md` §3, `TASK-BREAKDOWN.md`,
`docs/02-architecture/MODULE-MAP.md` §1, §2, §3, §4, `docs/03-data/DATA-DICTIONARY.md` §9,
`docs/03-data/DATABASE-CONSTRAINTS.md` §3, §4, §5, `docs/03-data/INDEXING-STRATEGY.md` §7,
`docs/03-data/SEED-DATA-STRATEGY.md` §3, §5, `docs/02-architecture/DATA-FLOW.md`,
`docs/04-api/API-SPEC.md` §9, §11, §12, `docs/04-api/API-ERROR-HANDLING.md` §2,
`docs/04-api/AUTH-RBAC.md` §4, §5, §10 (A-04, A-11), `docs/05-ux/SITEMAP.md` §1, §3,
`docs/06-ai/RAG-ARCHITECTURE.md`, `docs/11-quality/SECURITY-CHECKLIST.md` §5, §9, §10,
`docs/12-deployment/DATABASE-MIGRATION.md`, `docs/00-governance/BLOCKERS.md`,
`docs/10-tasks/milestones/M08/DEPENDENCY-MAP.md` §1, §3.

## 1. Inbound (M09 consumes)

|Dependency|Source|Consumed by|Anchor / note|
|:---|:---|:---|:---|
|Identity actor `{ userId, role, status }` and `requireRole`|`identity` (M01, C01-02)|every module function (first argument), `U-902`, `U-905`, `U-910`, `I-902`|`MODULE-MAP.md` §3: functions take the actor and never read the session. M09 applies the predicates of `AUTH-RBAC.md` §4, §5 inside its own functions|
|`getEnrollments(actor)` → `{ classId, className }[]`|`classes` (M01)|the learning-membership resolution of steps 3 and 5|`RD-CLASS-02`'s source function, read from `modules/classes/index.ts` at execution time; injected as `ClassesPort`|
|`getModule(actor, { moduleId })` → `{ moduleId, title, status }` or `FORBIDDEN`|`learning` (M02)|the `module_id` gate of `saveNote` and `createFlashcard` (published + in enrollment)|**new contract addition required by decision 7**: M02's published surface lists no single-module reader; it is added to `MODULE-MAP.md` §3 by the delta of decision 15 and lands in `modules/learning/service.ts` during C09-01|
|`student_progress`, `learning_events` facts as port payloads|`analytics` (M08)|steps 7, 8 (the first-module, simulation-explorer and streak-7 rules)|read only through `AnalyticsPort`; M09 runs no SQL against M08's tables (`MODULE-MAP.md` §4.1)|
|`getModuleCompletion(actor, { moduleId? })` → `{ completed: boolean }`, `countDistinctLearningDays(actor, { since })` → `{ days: number }`, `getSimulationInteractions(actor, {})` → `{ keys: string[] }`|`analytics` (M08)|steps 7, 8; `U-906`, `U-907`, `U-908`, `I-907`, `I-908`|**new contract additions over M08's owned tables** (decision 7); the `simulation_interaction` keys are M08's event payload — the engine keys `ohm-law`, `cable-sizing` and `wiring-installation` are seed values of `SEED-DATA-STRATEGY.md` §3|
|The `learning_events` record seam for `event_type = 'flashcard_review'`|`analytics` (M08, owns `learning_events`)|step 5 (`reviewFlashcard`), `I-904`|M08's `R-813` leg: the event type had no producer page; M09's `reviewFlashcard` is the producer, asserted by `I-904`. The other three producer-less types stay M00/M05/M07's|
|`getBestScore(actor, { assessmentId? })` → `{ percentage } \| null`|`assessment` (M05)|step 7 (the perfect-quiz rule), `U-906`, `I-907`|**new contract addition required by decision 7**: M05's published surface lists no percentage reader; added to `MODULE-MAP.md` §3 and implemented over the caller's own submitted `assessment_results` during C09-03|
|`countGroundedQuestions(actor, {})` → `{ count: number }`|`ai-tutor` (M07)|step 7 (the tutor-curious rule), `U-908`|**new contract addition required by decision 7**: reads `chat_messages.chunk_ids` (length ≥ 10, the grounding record of `RAG-ARCHITECTURE.md`); M09 never reads `chat_messages`|
|Drizzle client, migration runner and audit writer (`platform/db`, `platform/obs`)|M00 (C00-01), M01 (C01-01, C01-02)|step 1 (schema and migration), the write audit rows, every service function|**not built at plan time**; M09 owns the five tables' schema and generates the migration. The audit rows use the same helper `modules/assessment/service.ts` uses for `assessment.publish` (decision 11)|
|The shared persisted rate limiter|no owner (`R-905`); `SECURITY-CHECKLIST.md` SEC-RATE-01..05, due at M11|steps 3 and 5 through `RateLimitPort`, `I-903`|**not built at plan time**: M09 declares the seam with the two buckets of decision 7 (engagement 60/min — the write-default of `API-SPEC.md` §12 — and flashcard_create 60/hour — OP-EXTRA-02) and never writes a second limiter|
|`AppError` and the HTTP map with `BAD_REQUEST`, `AUTH_REQUIRED`, `FORBIDDEN`, `NOT_FOUND`, `VALIDATION_FAILED`, `RATE_LIMITED`|M00/M01 (C00-01, C01-02), `API-ERROR-HANDLING.md` §2|every refusal of decisions 10, 11 and 12|M09 never invents a code and never invents an HTTP status; a foreign `note_id`/`flashcard_id` and an unknown module share the uniform refusal bodies of `API-ERROR-HANDLING.md` §2|

## 2. Intra-M09 (step → step)

|Dependency|Required by|Provides|
|:---|:---|:---|
|step 1 → steps 2..8|every write and read path|the enum, the five tables, the two checks, the two uniques, the composite PK, the FK delete rules and the three indexes|
|step 2 → steps 3..8|the service functions and the three chapters|the six port types with their fake and throwing implementations|
|step 3 → step 4|the notes read|the validated, sanitised note row and the `notes_key` upsert|
|step 5 → step 6|the queue read|the scheduler output and the `flashcard_reviews` rows that move a card in and out of the queue|
|step 7 → step 8|the award and the badge read|the seven seeded rules and the `criteria` JSON the award resolves through `badges_key_key`|
|steps 1, 2 → steps 5, 6, 7, 8|the four later legs|the schema and the ports; nothing else|

Steps 1 and 2 are the only prerequisites. Steps 3 and 4 run in order; steps 5, 6, 7 and 8
depend only on steps 1 and 2 and are independent of one another, so the later chapter legs may
run in any session order or in parallel after C09-01. No chapter is executable on its own with
respect to the gate: each chapter's exit evidence is listed in §4.

## 3. Outbound (later milestones consume)

|Dependency|Consumer|Notes|
|:---|:---|:---|
|`engagement.saveNote`, `createFlashcard`, `reviewFlashcard`, `awardBadgeIfEligible`, `listNotes`, `listFlashcards`, `listBadges`|the deferred pages `/siswa/modul/[moduleId]` (the notes row), `/siswa/catatan` and `/siswa/kartu`|the module surface exists and is tested here; only the pages are deferred (decision 16). The badge list renders `listBadges`; the review queue renders `listFlashcards`|
|the badge announcement seam (`newlyAwarded` in the module response)|M10, if the human approves a badge notification at `G10 (M09)`|**no `notifications` row is written by M09** (decision 11, `R-906`): the flag is the module-level source M10 may consume once `FR-NOTIF-001..003` extend; M09 stays independent of M10 either way|
|the stored `student_badges` rows and the `notes`/`flashcards`/`flashcard_reviews` reads|M15 (`SM-01`..`SM-06` metric readouts)|the `student_badges` rows are the source for the engagement metric; the readouts run at `T15-001`|
|`learning.getModule` and `assessment.getBestScore`|other class-scoped surfaces after M09|the two contract additions are published from their owners' `index.ts` and recorded in `MODULE-MAP.md` §3 by the delta of decision 15|
|`RD-EXTRA-01`, `RD-EXTRA-02` and the OP-EXTRA rate buckets|M11 (`T11-005`, route-by-route server-side check review), M12 (`T12-003`, adversarial security suite), M15 (`T15-001`, acceptance runbook)|the identifier changes are made in `API-SPEC.md` §11 first and copied to `AUTH-RBAC.md` §4 and `API-ENDPOINT-MAP.md` §6 in the same commit; the two buckets are enforced by M11's persisted counter|
|the `flashcard_review` learning_event|M08's `R-813` leg, closed here|`reviewFlashcard` emits the event; `I-904` asserts the single row. The other three producer-less event types (`tutor_question`, `assessment_start`, `assessment_submit`) remain M00/M05/M07's|

M09 has **no** dependency relationship with `notifications` (M10): the notification events are
triggered by M05 and M06, never by M09, and M09 writes no `notifications` row.

## 4. Verification Gate

|Chapter|Must pass before it exits|
|:---|:---|
|C09-01|`U-901`, `U-902`, `I-901`, `I-902`, and the migration applied twice on a disposable branch|
|C09-02|`U-903`, `U-904`, `U-905`, `I-904`, `I-905`; `I-903` reported `BLOCKED`|
|C09-03|`U-906`, `U-907`, `U-908`, `U-909`, `U-910`, `I-906`, `I-907`, `I-908`|

`G10 (M09)` is raised only when every row above is green and `ACCEPTANCE-CRITERIA.md` §2 holds.
The nine conditions that must hold before the gate:

1. the unit level is green (`node --test tests/unit/engagement/`, ten test files' worth of
   assertions, zero failures);
2. the integration level is green (`npx vitest run tests/integration/engagement` after
   `npx drizzle-kit migrate`) except `I-903`, which is `BLOCKED` with owner M11;
3. the migration applies twice idempotently to a disposable branch and alters no foreign table;
4. the six ports are declared, faked and injected, and no M09 file imports another module or
   runs SQL against a foreign table;
5. the notes upsert is one row per (student, module) with the same `note_id` on a second save;
6. no `notifications` row is written by any engagement function and `simulation_attempts` is
   untouched (`R-903`);
7. the two specification instances of decision 15 exist;
8. the documentation delta is limited to the approved rows of `IMPLEMENTATION-PLAN.md` §9 and
   every document listed as unchanged is unchanged byte for byte;
9. `docs/13-reports/M09-TEST-REPORT.md` exists with one row per test id and its evidence.

The e2e journeys, the deferred pages and components and the metric readouts run only after the
M00 scaffold and M15 exist and **do not block `G10 (M09)`** (`TEST-PLAN.md` §4). `BLK-003`
does not affect M09 at all (no provider call). `BLK-002` does not either (no retrieval is
used). `BLK-001` does not either: the disposable Neon branch is the integration target.

---

Status: APPROVED (pending human decision on this proposal)
Owner: Research Student
Last Updated: 2026-12-09
