# M10 — Notifications Task Breakdown

Milestone: M10 — Notifications (G11 at exit)
Stage: 9 — Implementation Planning (prompt `9_plan_implementation.md`)
Scope: the register, detail, trace and status of the two M10 tasks `T10-001`
`Notification service (3 events, dedupe)` and `T10-002`
`In-app list + read state + badge` — the break points, the tests that turn each green, and
the delivered files per task.
Related: `TASKS.md` §M10 (titles verbatim); `MILESTONE-ROADMAP.md` §13;
`IMPLEMENTATION-PLAN.md` (this set, lead doc); `PRD.md` §3.9; `ADR-0009-notifications.md`;
`AUTH-RBAC.md` §4, §5, §10; `API-SPEC.md` §9, §11, §12; `MODULE-MAP.md` §4.5.

## 1. Task Register

Chapter ↔ task statement (byte-identical in `IMPLEMENTATION-PLAN.md` §3 and
`CHAPTER-MAP.md` §1):

> `C10-01` Notification service ← T10-001 | `C10-02` In-app list UI ← T10-002

| Task | Chapter | Title (from `TASKS.md` §M10) | Requirement | Dependencies | Deliverables |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `T10-001` | `C10-01` | Notification service (3 events, dedupe) | `FR-NOTIF-001..003` | M01 `users`/`classes`/`class_enrollments` (read through ports); M05/M06 are consumers of the writer contracts, never prerequisites; Drizzle client seam; rate-limit seam (M11) | schema + migration; `ports.ts`, `policy.ts`; the three writers; unit + integration tests |
| `T10-002` | `C10-02` | In-app list + read state + badge | `FR-NOTIF-001` | `T10-001` (the table and its indexes) | `listNotifications`, `markRead`, `markAllRead`, `countUnread`; unit + integration tests; (UI = M00, explicit deferral) |

The two writer contracts are produced here and consumed by M05 (`notifyAssessmentPublished`)
and M06 (`notifyFeedbackReady`) inside their transactions — the M05 §3 "key inversion":
M05/M06 call the contract, M10 owns the table and the fan-out. A rollout of the two milestones
is not a prerequisite for M10 (M05/M06 test-inject their own implementations;
`TEST-PLAN.md` §2 fixtures create the parent rows).

## 2. Task Detail

### T10-001 — Notification service (3 events, dedupe) → C10-01

**Sub-steps**

1. Schema: `platform/db/schema/notifications.ts` — the eight columns of
   `DATA-DICTIONARY.md` §10 copied exactly, the `notification_kind` enum, the unique index
   `notifications_dedupe_key`, the covering index `notifications_unread_idx`; generated
   migration in `platform/db/migrations/` (`IMPLEMENTATION-PLAN.md` decision 4).
2. Ports: `modules/notifications/ports.ts` — `AssessmentPort`, `ClassesPort`
   (with `listActiveStudentIds({ classId }, tx)`), `RateLimitPort` (decision 7); recording and
   throwing fakes in `tests/integration/notifications/fakes.ts`.
3. Writers in `modules/notifications/service.ts`: `notifyFeedbackReady(tx, { studentId,
   attemptId }) ⇒ Promise<void>` (dedupe key `ai_feedback_ready:<attemptId>:<studentId>`);
   `notifyAssessmentPublished(tx, { assessmentId, classId }) ⇒ Promise<number>` — the frozen
   M05 contract, two fields only, fan-out one row per active enrolled student inside the same
   transaction, key `assessment_published:<assessmentId>:<studentId>`; `remindCodeExpiry(actor,
   {}, deps) ⇒ Promise<number>` — own tx, `ON CONFLICT DO NOTHING`, key
   `class_code_expiring:<classCodeId>:<expiresAt ISO>`.
4. Policy: `modules/notifications/policy.ts` — the expiry predicate of decision 8 and the
   dedupe-key builders of decision 6.

**Tests that turn green:** `U-1001` writer dedupe arithmetic; `U-1002` `notifyFeedbackReady`
idempotence (second call no-op; M06 approval replay no-op); `U-1003` fan-out to the active
student list; `U-1004` predicate boundaries (T−3d window, revoked, past-expiry); `U-1005`
dedupe-key construction; `U-1009` port fake/throwing behaviour; `I-1001` schema audit +
migration twice; `I-1002` feedback row + rollback on a throwing port; `I-1003` one row per
student, zero outside; `I-1004` single reminder despite repeated reads (hostile
`ClassesPort` fake); `I-1006` rate limits (reported `BLOCKED`, owner M11); `I-1007` FK
cascade user → notifications and the unread-count index path; `E-1002` publication notices
only the class (`DEFERRED`, owner M00).

**Files touched:** `platform/db/schema/notifications.ts`, `platform/db/migrations/`,
`modules/notifications/{ports,policy,service,index}.ts`,
`tests/unit/notifications/`, `tests/integration/notifications/{fakes.ts, …}`.

**Documentation touched:** `MODULE-MAP.md` §3 (`markAllRead`, `countUnread`);
`INDEXING-STRATEGY.md` §7 and `DATA-DICTIONARY.md` §10 (built rows); the closure report.

**Risks:** `R-1002` (FR-EXTRA-003 vs exactly-three-events), `R-1004` (M06 approval replay
read as a 4th event), `R-1005` (fan-out into M01's `class_enrollments`), `R-1003` (no
persisted rate limiter).

### T10-002 — In-app list + read state + badge → C10-02

**Sub-steps**

1. `listNotifications(actor, {}, deps) ⇒ { unreadCount, items }` — unread rows first, then
   `created_at DESC`; `unreadCount` from the `read_at IS NULL` rows of the same query.
2. `markRead(actor, { notificationId }, deps)` — own row only; a foreign or absent id is
   `NOT_FOUND`, byte-identical to a never-existing row (`AUTH-RBAC.md` §10).
3. `markAllRead(actor, {}, deps) ⇒ { marked }` — the caller's rows only.
4. `countUnread(actor, {}, deps) ⇒ number` — the header bell supplement of `RD-NOTIF-01`.

**Tests that turn green:** `U-1006` `listNotifications` ordering + unread count; `U-1007`
`markRead` ownership + `NOT_FOUND`; `U-1008` `markAllRead` + `countUnread`; `I-1005`
own-rows-only reads and the foreign-id `NOT_FOUND`; `E-1001` bell badge appears and marks read
(FR-NOTIF-001); `E-1003` teacher sees the expiry reminder once (FR-NOTIF-003) — both
`DEFERRED`, owner M00, 2026-12-09.

**Files touched:** `modules/notifications/service.ts` (reads), `tests/unit/notifications/`,
`tests/integration/notifications/`. The bell UI itself is `CMP-30` (owner M00) — excluded.

**Documentation touched:** `MODULE-MAP.md` §3 (the same delta row);
`docs/13-reports/M10-TEST-REPORT.md`.

**Risks:** `R-1001` (no scaffold → UI and e2e deferred, owner M00), `R-1002` (no badge
notification kind).

## 3. Task Summary

| Task | Chapter | Requirement | Tests | Criterion |
| :--- | :--- | :--- | :--- | :--- |
| T10-001 | C10-01 | FR-NOTIF-001..003 | U-1001, U-1002, U-1003, U-1004, U-1005, U-1009, I-1001, I-1002, I-1003, I-1004, I-1006, I-1007, E-1002 | AC-01, AC-02, AC-03, AC-04, AC-05, AC-09, AC-10 |
| T10-002 | C10-02 | FR-NOTIF-001 | U-1006, U-1007, U-1008, I-1005, E-1001, E-1003 | AC-06, AC-07, AC-08 |

Counts: 9 unit tests (`U-1001`..`U-1009`), 7 integration tests (`I-1001`..`I-1007`, of which
`I-1006` is `BLOCKED` with owner M11), 3 e2e (`E-1001`..`E-1003`, all `DEFERRED` with owner
M00, 2026-12-09). Every `U-`/`I-`/`AC-` id appears in exactly one row; the three `E-` ids are
deferred and never gate `G11 (M10)`.

## 4. Task Status

| Task | Status |
| :--- | :--- |
| `T10-001` Notification service (3 events, dedupe) | OPEN |
| `T10-002` In-app list + read state + badge | OPEN |

Both tasks open: this plan-set is the G10 entry decision for M10; nothing of the milestone is
implemented yet. Statuses are updated sequentially in `PROGRESS.md` §1 as the build proceeds —
M10 itself never edits that file.

---

Status: APPROVED (pending human decision on this proposal)
Owner: Research Student
Last Updated: 2026-12-09