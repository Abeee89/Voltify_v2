# M10 — Notifications Test Plan

Milestone: M10 — Notifications (G11 at exit)
Stage: 9 — Implementation Planning (prompt `9_plan_implementation.md`)
Scope: the verification of both M10 chapters — unit, integration and e2e catalogues, the
fixture contract, the result vocabulary, and the deferred and non-run rows — culminating in
the `G11 (M10)` closure evidence.
Related: `TEST-STRATEGY.md` §1, §3, §4, §6, §7; `PROJECT-STRUCTURE.md` §5;
`IMPLEMENTATION-PLAN.md` (this set, lead doc); `PRD.md` §3.9; `AUTH-RBAC.md` §4, §5, §10;
`API-SPEC.md` §9, §11, §12; `DATA-LIFECYCLE.md` §1, §3, §7; `INDEXING-STRATEGY.md` §3, §7;
`SEED-DATA-STRATEGY.md` §4; `DATABASE-CONSTRAINTS.md` §2, §3, §4, §5; `AGENTS.md` §9.

## 1. Scope and Levels

| Level | Tool | Location | Status |
| :--- | :--- | :--- | :--- |
| Unit | `node --test tests/unit/notifications/` (Vitest + `vitest.config.ts` once the project tooling exists) | `tests/unit/notifications/` | `NOT RUN` at plan time — no `package.json`, no Drizzle client; the catalogue is the run schedule |
| Integration | Vitest + disposable Neon branch, migration applied twice | `tests/integration/notifications/` | `NOT RUN` — no Neon connection string |
| E2E | Playwright on staging, seeded fixture class | `tests/e2e/` | `DEFERRED`, owner M00 |

Unit tests never touch the network, a provider or the filesystem (`TEST-STRATEGY.md` §3).
No test in version 1 calls a paid provider (`PROJECT-STRUCTURE.md` §5).

## 2. Fixtures and Isolation

- One owning teacher, one enrolled student, one foreign student (not enrolled), one
  `assessments` row, one `ai_evaluations` + `remedial_sets` state for the approval no-op leg,
  and `class_codes` with an expiring code (`expires_at = now + 2 days` for the reminder leg),
  one already revoked, and one site-expired.
- Parent rows (`users`, `classes`, `class_enrollments`, `assessments`, `ai_evaluations`,
  `remedial_sets`) are inserted by the fixture because M01/M02/M05/M06 have not run
  (`IMPLEMENTATION-PLAN.md` §5); M10 module code never writes those tables
  (`MODULE-MAP.md` §4.5).
- Port fakes in `tests/integration/notifications/fakes.ts`: recording fakes and a throwing
  variant per seam, plus a hostile `ClassesPort` fake that injects a foreign student for the
  cross-class assertion of `I-1003`.
- Fixed clock: every policy function takes `now` as a parameter and the fixture pins it; no
  test sleeps.
- Every integration run uses a disposable Neon branch where the migration is applied from
  scratch, then re-applied to prove idempotence (`DATABASE-DESIGN.md` §14,
  `TEST-STRATEGY.md` §4); a diff prompts a diff-only contingency migration (M11 class,
  `I-1001`).

## 3. Result Vocabulary and Evidence

Outcomes use exactly `PASS`, `FAIL`, `PARTIAL`, `BLOCKED`, `NOT RUN`, `DEFERRED`
(GOVERNANCE.md §10). Evidence per `TEST-STRATEGY.md` §6: the command and its captured output
for every PASS; the failing assertion and the blocked task id for every FAIL; the blocker id
and the missing input for every BLOCKED; owner, date and future milestone for every DEFERRED.
The artifact is `docs/13-reports/M10-TEST-REPORT.md`, referenced by `PROGRESS.md` §2 as the
`G11 (M10)` decision artifact. A failing `MUST` requirement (`FR-NOTIF-001..003`) blocks
closure; a failing `SHOULD` is recorded with its owner and date (`AGENTS.md` §9).

## 4. Deferred and Non-Runs

| Row | Reason | Owner / Milestone |
| :--- | :--- | :--- |
| `I-1006` | the persisted rate-limit counter does not exist and has no owner before M11 | `BLOCKED`, M11 |
| `E-1001`..`E-1003` | a Playwright journey needs pages M00 has not scaffolded | `DEFERRED` owner M00, 2026-12-09 |
| `I-1001`..`I-1007` | no `package.json`, no Drizzle client, no Neon connection string at plan time | `NOT RUN` |
| demo `notifications` seed rows (~40, mixed read and unread) | seed data is a single M14 pass | M14 |

`I-1006` `BLOCKED` and the three `E-` rows never gate `G11 (M10)`; the refusal arithmetic of
`I-1006` is still unit-tested with a fake (`U-1001`).

## 5. Required Test Catalogue

Unit — `tests/unit/notifications/`, run with `node --test` (Vitest once the project tooling
exists); no network, no database:

| ID | Asserts | Requirement |
| :--- | :--- | :--- |
| U-1001 | writer dedupe arithmetic: false-positive-free keys and exact duplicates collapse | FR-NOTIF-001..003, ADR-0009 |
| U-1002 | `notifyFeedbackReady` idempotence: a second call on the same `(attemptId, studentId)` is a no-op; the M06 approval replay is a no-op — no 4th event | FR-NOTIF-001, `R-1002`, `R-1004` |
| U-1003 | fan-out to the active student list: one row per student, none outside | FR-NOTIF-002 |
| U-1004 | predicate boundaries: inside the T−3d window, exactly at the boundary, past expiry, revoked | FR-NOTIF-003 |
| U-1005 | dedupe-key construction, all three fixed literals | ADR-0009 |
| U-1006 | `listNotifications` ordering (unread first, then `created_at DESC`) + `unreadCount` | FR-NOTIF-001, RD-NOTIF-01 |
| U-1007 | `markRead` ownership: own row marks, foreign id is `NOT_FOUND` (byte-identical to never-existing) | AUTH-RBAC §10, OP-NOTIF-01 |
| U-1008 | `markAllRead` marks the caller's rows only; `countUnread` drops to 0 | OP-NOTIF-02, FR-NOTIF-001 |
| U-1009 | port fakes: recording fakes return fixtures, throwing variants throw | decision 7, `R-1005` |

Integration — Vitest + disposable Neon branch, files under
`tests/integration/notifications/`, fixed clock, seeded fixture class:

| ID | Asserts | Requirement |
| :--- | :--- | :--- |
| I-1001 | schema audit: eight columns of `DATA-DICTIONARY.md` §10 exactly, `notification_kind` enum members, unique `notifications_dedupe_key`, covering `notifications_unread_idx`, migration applied twice to a disposable branch without foreign-table alteration, `git show HEAD` of the migrations byte-equal | DATA-DICTIONARY §10, DATABASE-CONSTRAINTS §2–§5, INDEXING-STRATEGY §7 |
| I-1002 | `notifyFeedbackReady` writes the row inside the evaluation transaction; a throwing port rolls back the event write; approval replay on a decided set is a no-op | FR-NOTIF-001, M06 decision 13 |
| I-1003 | publication fan-out: exactly one row per actively enrolled student, zero to the foreign student, one row per within-window class code | FR-NOTIF-002, INDEXING-STRATEGY §3 |
| I-1004 | expiry reminder: materialised at most once per code despite repeated reads | FR-NOTIF-003, ADR-0009 |
| I-1005 | own-rows-only reads: forged actor contexts return zero rows; foreign `notification_id` is `NOT_FOUND` | AUTH-RBAC §5, §10, OP-NOTIF-01 |
| I-1006 | rate limits: `markRead` 60/min, `markAllRead` 10/hour, `RATE_LIMITED` with `retry_after_seconds` | API-SPEC §12, OP-NOTIF-01/02 — **`BLOCKED`, owner M11** |
| I-1007 | FK cascade `users.id → notifications.user_id ON DELETE CASCADE`; unread count resolves through `notifications_unread_idx` | DATA-DICTIONARY §10, INDEXING-STRATEGY §7 |

E2E — Playwright on staging, `tests/e2e/notifications.spec.ts`, seeded fixture class;
`DEFERRED`, owner M00, 2026-12-09, see §4:

| ID | Asserts | Requirement |
| :--- | :--- | :--- |
| E-1001 | the bell badge appears with the unread count and opens the list; marking read updates the badge | FR-NOTIF-001, US-NOTIF-001 |
| E-1002 | publication notices only the enrolled students of the class | FR-NOTIF-002 |
| E-1003 | the teacher sees the expiry reminder once in the class list | FR-NOTIF-003, US-NOTIF-003 |

| Task | Chapter | Requirement | Tests | Criterion |
| :--- | :--- | :--- | :--- | :--- |
| T10-001 | C10-01 | FR-NOTIF-001..003 | U-1001, U-1002, U-1003, U-1004, U-1005, U-1009, I-1001, I-1002, I-1003, I-1004, I-1006, I-1007, E-1002 | AC-01, AC-02, AC-03, AC-04, AC-05, AC-09, AC-10 |
| T10-002 | C10-02 | FR-NOTIF-001 | U-1006, U-1007, U-1008, I-1005, E-1001, E-1003 | AC-06, AC-07, AC-08 |

Counts: 9 unit, 7 integration (1 `BLOCKED`), 3 e2e (`DEFERRED`). Every `U-`/`I-`/`AC-` id
appears in exactly one row.

---

Status: APPROVED (pending human decision on this proposal)
Owner: Research Student
Last Updated: 2026-12-09