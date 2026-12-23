# C08-01 Implementation Report: Event Logging and Progress Projection

**Chapter:** C08-01 (T08-001, T08-002; `FR-ANALYTICS-001`, `FR-ANALYTICS-003`; decisions 5–10,
15, 18)
**Milestone:** M08 — Analytics and Export
**Date:** 2026-12-23
**Status:** IMPLEMENTED locally — `tests/unit/analytics` is 5 files / 36 tests PASS (new:
U-801, U-802, U-803, U-804, U-811; existing U-205 preserved); `tests/integration/analytics` is
2 files / 8 tests skipped, **BLOCKED** on `DATABASE_URL`/`AUTH_SECRET` (KI-2), with `I-810`
additionally `BLOCKED` on `R-805`. C08-01 is implemented; M08 is not complete, `G9` is not
re-raised, and `TASKS.md` M08 rows stay `OPEN` (milestone closure rule).

## 1. Summary

| Task | Delivered |
| :--- | :--- |
| T08-001 (schema) | `platform/db/schema/analytics.ts` now owns the two enums (`progress_status`, `event_type`), the two tables (`student_progress`, `learning_events`), the three checks, the full unique `student_progress_key`, the FK delete rules and the five frozen indexes; `platform/db/schema/index.ts` re-exports them. M02's migration `0004_square_satana` already contains these objects, so no new migration was generated (`R-801`). |
| T08-001 (ports) | `modules/analytics/ports.ts` declares the seven decision-7 ports (`ClassesPort`, `AssessmentPort`, `LearningPort`, `AiFeedbackPort`, `AiTutorPort`, `AiCorePort`, `RateLimitPort`), `AnalyticsDeps`, and the recording/throwing fakes for unit tests. No production adapters (decision 18). |
| T08-001 (validation and class resolution) | `modules/analytics/policy.ts` holds the eight event types, payload bound (`payloadProblem`), and `resolveClassIdForModule`; `modules/analytics/schema.ts` adds `recordEventSchema`/`parseRecordEvent`; `modules/analytics/events.ts` adds `resolveEventClassId` (live enrollments via ports; removed enrollment counts as zero; zero or two matches → `null`) and `buildEventRow`. |
| T08-001 (ingestion) | `modules/analytics/service.ts` adds `recordEvent(actor, input, deps)`: student-only, decision-9 validation, `RateLimitPort.consume` (`event_ingestion`, 60/60s; refusal `RATE_LIMITED { retry_after_seconds }`), class resolution (never from the client), and one transaction inserting `learning_events` plus the projection. |
| T08-002 (projection) | `modules/analytics/progress.ts` adds the pure `reduceProgress` reducer (U-803) and the transactional SQL upsert `applyEventProjection` (`onConflictDoUpdate` on the full unique): `module_open`/`section_view` add coalesced `duration_seconds` and keep `first_opened_at`; a completed row is never downgraded; `module_complete` sets `completed` and keeps the first `completed_at`; append-only events touch no progress row. |
| T08-002 (progress view) | `modules/analytics/service.ts` adds `getStudentProgress(actor, {}, deps)` per decision 11: actor-scoped reads, hostile-fact filtering, `submitted`/`expired` attempts newest-first, `averagePercentage` over submitted only (two decimals), simulation interactions counted from the student's own `learning_events`. |
| Decision 15 | `modules/analytics/policy.ts` adds `computeWeakTopics` (75% threshold, three-answered floor, `submitted`/`expired` only, ascending percentage then tag); `service.ts` adds `getWeakTopics(actor, { studentId, classId }, deps)` with student-self, teacher `getClassScope`, admin refused. |
| Public surface | `modules/analytics/index.ts` exports the C08-01 functions, constants, result/input types, schema helpers and port types; M02 exports remain intact. |
| Tests | `tests/unit/analytics/fake-db.ts` + `events.test.ts` (U-801/U-802/rate-limit seam), `projection.test.ts` (U-803), `progress.test.ts` (U-804), `weaktopics.test.ts` (U-811); integration fixtures + `schema.test.ts` (I-801, I-815), `projection.test.ts` (I-802, I-803, I-804, I-812, I-814, I-810 skipped BLOCKED). |
| Plan decision 17 delta | Applied for the C08-01 rows: `DATA-DICTIONARY.md` §8, `DATABASE-CONSTRAINTS.md` §2/§4, `MODULE-MAP.md` §1/§2/§3/§4, `AUTH-RBAC.md` §5, new `ANALYTICS-DASHBOARD-SPEC.md` (DRAFT, progress view only); `PROGRESS.md` §1/§3 and `IMPLEMENTATION-LOG.md` L-028. |

## 2. Files created

| File | Purpose |
| :--- | :--- |
| `platform/db/schema/analytics.ts` | Analytics enums, tables and constraints extracted from `index.ts` (verbatim DDL, re-exported) |
| `modules/analytics/policy.ts` | Pure decision-9 validation rules, class resolution, payload bound and decision-15 weak-topic arithmetic |
| `modules/analytics/ports.ts` | Seven decision-7 injected ports, `AnalyticsDeps`, recording and throwing fakes |
| `modules/analytics/events.ts` | Event class resolution through ports and `learning_events` row builder |
| `modules/analytics/progress.ts` | Pure projection reducer and transactional SQL upsert |
| `tests/unit/analytics/fake-db.ts` | In-memory Drizzle select fake for the analytics unit suites |
| `tests/unit/analytics/events.test.ts` | U-801, U-802 and the rate-limit refusal seam |
| `tests/unit/analytics/projection.test.ts` | U-803 reducer |
| `tests/unit/analytics/progress.test.ts` | U-804 progress assembly, hostile fact and actor refusal |
| `tests/unit/analytics/weaktopics.test.ts` | U-811 arithmetic and authorization |
| `tests/integration/analytics/fixtures.ts` | Self-skipping integration fixture (parent tables) |
| `tests/integration/analytics/schema.test.ts` | I-801 schema audit/idempotent migration, I-815 FK delete rules |
| `tests/integration/analytics/projection.test.ts` | I-802, I-803, I-804, I-812, I-814 and I-810 skipped BLOCKED |
| `docs/09-specifications/ANALYTICS-DASHBOARD-SPEC.md` | DRAFT feature spec for the C08-01 progress view (evaluation history noted for C08-04) |
| `docs/10-tasks/milestones/M08/IMPLEMENTATION-C08-01.md` | This chapter report |

## 3. Files modified

| File | Change | Reason |
| :--- | :--- | :--- |
| `platform/db/schema/index.ts` | Removed inline analytics enums/tables; appended re-exports from `./analytics` | Single owner of the analytics schema without changing DDL |
| `modules/analytics/schema.ts` | `analyticsFields` handles `unrecognized_keys`; added `recordEventSchema`/`parseRecordEvent`/`getWeakTopicsSchema` and input types | Decision 9/15 boundary validation |
| `modules/analytics/service.ts` | Added `recordEvent`, `getStudentProgress`, `getWeakTopics` and their result types/constants | C08-01 operations and reads |
| `modules/analytics/index.ts` | Exported C08-01 functions, types, constants, schema helpers and port types | Public module entry |
| `docs/03-data/DATA-DICTIONARY.md` | §8 event_type literals and projection notes | Decision 17 |
| `docs/03-data/DATABASE-CONSTRAINTS.md` | §2 event_type pointer; §4 `student_progress_key` full-unique note | Decision 17 |
| `docs/02-architecture/MODULE-MAP.md` | §1/§2 `classes` dependency and edge; §3 analytics functions and reader-seam contract additions; §4 ports | Decision 17 |
| `docs/04-api/AUTH-RBAC.md` | §5 `getWeakTopics` predicate and `RD-CLASS-02` reading condition | Decision 17 |
| `docs/10-tasks/PROGRESS.md` | §1 M08 row and §3 C08-01 entry | Progress tracking |
| `docs/10-tasks/IMPLEMENTATION-LOG.md` | L-028 entry | Chronological record |

## 4. Technical decisions

1. **Schema extraction, not re-creation.** M02's `0004_square_satana` already created the
   tables; moving the Drizzle definitions to `platform/db/schema/analytics.ts` and re-exporting
   them keeps one source of truth without a new migration (`R-801`). `npx drizzle-kit generate`
   was not run without a database/environment; the DDL is unchanged from the M02 migration.
2. **Ports are injected, no foreign SQL.** `analytics` reads `classes`, `assessment`, `learning`,
   `ai-feedback`, `ai-tutor` and `ai-core` only through the seven declared ports; SQL in
   `analytics` touches only its own two tables. Production adapters wait for the page wiring
   (decision 18, same pattern as M07 `R-704`).
3. **Class resolution asks learning per live enrollment.** `EnrollmentRef` carries no subject, so
   `resolveEventClassId` asks `LearningPort.listModulesForStudent(actor, classId)` for each live
   enrollment and matches the module id through the pure `resolveClassIdForModule`; zero or two
   matches store `class_id = null`.
4. **Projection rule stated twice but not duplicated semantically.** The insert values come from
   `reduceProgress(null, ...)`; the conflict path uses atomic SQL (`reading_seconds + excluded`,
   `coalesce` on `first_opened_at`/`completed_at`, `case when status = 'completed'`) so a
   concurrent append cannot lose seconds and a completed row is never downgraded.
5. **Rate limiting is a seam.** `recordEvent` calls `RateLimitPort.consume` before class
   resolution/DB writes; the persisted counter belongs to M11 (`R-805`), so `I-810` is
   `BLOCKED` and only the refusal leg is unit-tested.
6. **Weak topics match decision 15 and M07's contract.** `computeWeakTopics` counts non-null
   selections of `submitted`/`expired` attempts, rounds `correct/answered*100`, requires at
   least three answered and mastery below 75, sorts ascending percentage then tag, and returns
   `[]` when nothing qualifies.
7. **Average is submitted-only.** Expired attempts appear in the attempts list (newest first,
   missing `submittedAt` last) but do not enter `attemptsSubmitted` or `averagePercentage`.

## 5. Tests executed

| Command | Result |
| :--- | :--- |
| `npx vitest run tests/unit/analytics` | **PASS** — 5 files / 36 tests (existing U-205 5 + U-801/U-802/U-803/U-804/U-811 31) |
| `npx vitest run tests/integration/analytics` | **BLOCKED** — 2 files / 8 tests skipped without `DATABASE_URL`/`AUTH_SECRET` (KI-2); I-810 additionally `BLOCKED` on `R-805` |
| `npx eslint modules/analytics platform/db/schema/analytics.ts tests/unit/analytics tests/integration/analytics` | **PASS** — exit 0, 0 problems |
| `npx tsc --noEmit` | **PARTIAL** — only pre-existing errors outside M08 (`app/(student)/siswa/simulasi/[simId]/actions.ts`, `modules/simulation/service.ts`, `platform/db/seed/reference.ts` ×3); no analytics error |

## 6. Test results

| ID | Level | State | Evidence |
| :--- | :--- | :--- | :--- |
| U-801 | unit | **PASS** | `tests/unit/analytics/events.test.ts`: eight types accepted; unknown type names `event_type`; `simulation_key` required only for `simulation_interaction`; `module_id` required for the four module-scoped types; duration 0/86400 accepted, −1/86401 refused; payload over 2 KB, nine keys, nested object and non-scalar array refused; absent payload and client `class_id` refused; invalid request refused before any port. |
| U-802 | unit | **PASS** | One matching live enrollment → its `classId`; zero → `null`; two matches → `null`; removed enrollment (absent from live list) counts as zero; no module → `null` with no port call; learning asked once per live enrollment. |
| U-803 | unit | **PASS** | Two `section_view` events accumulate `reading_seconds`; `first_opened_at` set once; `not_started` → `in_progress`; null duration as zero; `module_complete` sets `completed_at`; second `module_complete` keeps the first; later `module_open` does not downgrade; append-only types and unmoduled events project nothing. |
| U-804 | unit | **PASS** | Modules/attempts/totals assembled with `averagePercentage` over submitted attempts only (80 from submitted 80 and expired 40); hostile other-student attempt filtered; actor-scoped port inputs asserted; empty enrollment yields empty collections and zero totals; non-student `FORBIDDEN` before any port. |
| U-811 | unit | **PASS** | Below-threshold topic with three answered included, 75% excluded, fewer than three answered excluded, unanswered selections ignored, expired included, in-progress and other-student ignored, ordering asserted, `[]` when nothing qualifies; `getWeakTopics` student-self, foreign student `FORBIDDEN`, teacher `getClassScope` and foreign class refusal, admin refused, malformed input `VALIDATION_FAILED`. |
| I-801 | integration | **BLOCKED** | Written in `tests/integration/analytics/schema.test.ts` (enums, columns, checks, unique, FKs, indexes, foreign-table column check, migration applied twice); self-skips without DB (KI-2). |
| I-802 | integration | **BLOCKED** | Written in `tests/integration/analytics/projection.test.ts` (forced check violation rolls back both event and progress); needs DB (KI-2). |
| I-803 | integration | **BLOCKED** | Written: reading seconds, `first_opened_at`, completion and idempotent second completion through `recordEvent`; needs DB (KI-2). |
| I-804 | integration | **BLOCKED** | Written: other student's progress and attempt excluded; needs DB (KI-2). |
| I-810 | integration | **BLOCKED** | `R-805` persisted rate limiter owned by M11; explicit skipped test in `tests/integration/analytics/projection.test.ts`; refusal leg unit-tested in `events.test.ts`. |
| I-812 | integration | **BLOCKED** | Written against stored `assessment_attempts`/`student_answers` rows; needs DB (KI-2). |
| I-814 | integration | **BLOCKED** | Written against seeded demo counts (12 attempts, 8 evaluations, ~300 events; `student_progress` and `simulation_attempts` unseeded); needs seeded DB branch (KI-2). |
| I-815 | integration | **BLOCKED** | Written: student cascade, class set-null, module cascade/set-null; needs DB (KI-2). |
| E-801..E-803 | e2e | **DEFERRED** | No page surfaces (decision 18); owner M00 scaffold. |

## 7. Known issues

1. **Integration BLOCKED on KI-2.** `.env` is absent (`DATABASE_URL`/`AUTH_SECRET` missing), so
   `tests/integration/analytics` self-skips; `0004_square_satana` and later migrations remain
   unapplied locally. The integration suite must run on a disposable Neon branch (with demo seed
   applied for `I-814`) before M08 closure.
2. **I-810 BLOCKED on `R-805`.** No persisted shared rate limiter exists; M11 owns it. The
   `RateLimitPort` seam and refusal path are implemented and unit-tested.
3. **No production port adapters (decision 18).** Seven ports are contracts/fakes only;
   `ai-core.getUsageSummary`, `assessment.getClassAttemptFacts`, `ai-feedback.listEvaluationsForStudent`,
   `ai-tutor.getConsultationCounts`, `classes.getClassScope`, `rateLimit` adapters land with the
   page wiring. Signature deltas exist against current module exports (for example
   `listModulesForStudent` currently takes headers-based callers), recorded as adapter work.
4. **Schema already present in M02 migration.** `drizzle-kit generate` was not executed without
   a database; the schema definitions are diff-identical to `0004_square_satana`. Confirm no
   drift when the DB is available.
5. **Four event types have no producer page (`R-813`).** `tutor_question`, `assessment_start`,
   `assessment_submit`, `flashcard_review` are validated and append-only in the projection, but
   no page posts them yet; `FR-ANALYTICS-003` is `PARTIAL`.
6. **Pre-existing `tsc` errors outside M08.** `app/(student)/siswa/simulasi/[simId]/actions.ts`,
   `modules/simulation/service.ts`, `platform/db/seed/reference.ts` (three); not fixed here.
7. **Documentation delta partially applied for C08-01.** Export/history UI rows of decision 17
   (`API-SPEC.md` §9/§11 `OP-ANALYTICS-02`/`RD-ANALYTICS-01`, `SITEMAP` feedback row,
   `DATA-LIFECYCLE.md`, `ANALYTICS-EXPORT-SPEC.md`) belong to C08-02..C08-05 and were not
   claimed here; `ANALYTICS-DASHBOARD-SPEC.md` is DRAFT for the progress view only.

## 8. Documentation updates

- `docs/03-data/DATA-DICTIONARY.md` §8; `docs/03-data/DATABASE-CONSTRAINTS.md` §2/§4.
- `docs/02-architecture/MODULE-MAP.md` §1/§2/§3/§4; `docs/04-api/AUTH-RBAC.md` §5.
- `docs/09-specifications/ANALYTICS-DASHBOARD-SPEC.md` (new, DRAFT).
- `docs/10-tasks/PROGRESS.md` §1/§3; `docs/10-tasks/IMPLEMENTATION-LOG.md` L-028.
- `docs/10-tasks/TASKS.md` M08 rows intentionally remain `OPEN` until milestone closure.

## 9. Remaining tasks

1. Run `tests/integration/analytics` (and the demo seed for I-814) on a disposable Neon branch
   and record results; resolve any SQL/type drift.
2. Wire production adapters for the seven ports when the M00 scaffold surfaces exist, or inside
   the later M08 chapters' route/action wiring (decision 18).
3. C08-02 (heatmap), C08-03 (CSV export), C08-04 (evaluation history), C08-05 (admin usage) are
   not started; do not mark M08 complete or raise G9 until closure checks in
   `IMPLEMENTATION-PLAN.md` §8 pass.
4. Complete the remaining decision-17 documentation rows with the chapters that implement them.

## 10. Recommended next step

Implement C08-02 (`getClassHeatmap` + closure gating + `insufficientData`) against the same
seven-port seam, or run the integration suite on a disposable Neon branch once credentials are
available; the next chapter should reuse `AnalyticsDeps`/`makeRecordingDeps` and the existing
`assessment.isClosed` export (`R-810`).
