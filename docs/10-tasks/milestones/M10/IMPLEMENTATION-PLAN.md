# M10 — Notifications Implementation Plan

Milestone: M10 — Notifications (G11 at exit)
Stage: 9 — Implementation Planning (prompt `9_plan_implementation.md`)
Scope: the `notifications` table and the `notifications` module — the three event writers
(feedback-ready, assessment-published, class-code-expiring), dedupe, the read surface
(list, read state, unread badge) and the tests and documentation that close chapter
C10-01 and C10-02.
Related: `TASKS.md` §M10; `MILESTONE-ROADMAP.md` §13; `PROGRESS.md` §1, §2;
`MODULE-MAP.md` §1, §3, §4.5, §5; `PROJECT-STRUCTURE.md` §1, §3, §5;
`ADR-0009-notifications.md`; `PRD.md` §3.9; `USER-STORIES.md` §Student, §Teacher;
`SITEMAP.md` §2.1, §2.2, §3; `WIREFRAME-SPEC.md` §9, §10, §12;
`COMPONENT-INVENTORY.md` CMP-30; `ACCESSIBILITY.md` §2, §5;
`DATA-DICTIONARY.md` §10, §12; `DATABASE-CONSTRAINTS.md` §2, §3, §4, §5;
`INDEXING-STRATEGY.md` §3, §4, §7, §10; `DATA-LIFECYCLE.md` §1, §3, §7;
`SEED-DATA-STRATEGY.md` §4, §5, §8; `DATABASE-DESIGN.md` §2, §7, §10, §11, §14;
`API-SPEC.md` §2, §9, §11, §12; `API-ENDPOINT-MAP.md` §2, §3, §6;
`AUTH-RBAC.md` §4, §5, §10; `API-ERROR-HANDLING.md` §2;
`AI-FEEDBACK-SPEC.md` §Completion; the M05 milestone set; the M06 milestone set;
`TEST-STRATEGY.md` §1, §4, §6; `PROJECT-STRUCTURE.md` §5; `GOVERNANCE.md` §4, §10;
`BLOCKERS.md`; `SEED-DATA-STRATEGY.md`; `MILESTONE-ROADMAP.md`.

**Decision for implementer:** twelve decisions, fixed at plan time and non-negotiable during
build. Deviating from any of them requires a new human decision recorded in
`docs/13-reports/M10-TEST-REPORT.md` and on `RISKS-AND-BLOCKERS.md` §3.

1. **Gate `G11 (M10)`.** The exit gate of this milestone is `G11 (M10)`; the entry condition
   is the approval of this plan-set (workflow gate `G10`, `GOVERNANCE.md` §4). The
   `MILESTONE-ROADMAP.md` §13 literals "Gate at exit: G5" and "T10-001..T10-004" are stale —
   they describe the pre-M09 numbering and are quoted here only to mark them stale. The
   register `TASKS.md` §M10 and the gate table `GOVERNANCE.md` §4 are authoritative. At closure,
   `PROGRESS.md` §2 gains the `G11 (M10)` row (not created by this plan, `PROGRESS.md` §2 is not
   touched).
2. **Exactly two tasks.** `T10-001` `Notification service (3 events, dedupe)` mapping
   `FR-NOTIF-001..003`; `T10-002` `In-app list + read state + badge` mapping `FR-NOTIF-001`
   (the read half and the badge are FR-NOTIF-001's delivery surface). Chapters map 1:1 to tasks:
   `C10-01` Notification service ← T10-001, `C10-02` In-app list UI ← T10-002.
3. **Files.** `modules/notifications/{service,index}.ts` per `PROJECT-STRUCTURE.md` §1, plus
   two documented additions in the M09 precedent: `modules/notifications/ports.ts` (the seams
   of decision 7) and `modules/notifications/policy.ts` (the expiry predicate of decision 8).
   The schema lives at `platform/db/schema/notifications.ts` and the generated migration under
   `platform/db/migrations/` (decision 4).
4. **Schema, column-for-column.** `DATA-DICTIONARY.md` §10 is copied exactly and gains nothing:
   `id bigserial PK`, `user_id uuid NOT NULL FK → users.id ON DELETE CASCADE`, `kind
   notification_kind NOT NULL`, `entity_type text NOT NULL` (values `assessment`, `attempt`,
   `class_code`), `entity_id uuid NOT NULL`, `dedupe_key text NOT NULL`, `read_at timestamptz
   NULL`, `created_at timestamptz NOT NULL DEFAULT now()`. The enum `notification_kind =
   ai_feedback_ready | assessment_published | class_code_expiring` (`DATABASE-CONSTRAINTS.md`
   §2); the unique index `notifications_dedupe_key` on `dedupe_key` (§4); the covering index
   `notifications_unread_idx` on `(user_id, read_at, created_at DESC)` (`INDEXING-STRATEGY.md`
   §7; §4 rule 4 covers "notification badge counts"). No check constraint corresponds to this
   table (`DATABASE-CONSTRAINTS.md` §5 lists none for notifications) — none is invented. The
   migration is applied twice to a disposable Neon branch (`DATABASE-DESIGN.md` §14,
   `TEST-STRATEGY.md` §4); a diff-only contingency migration is generated and recorded if `git
   show HEAD` of the migrations differs (M11 class, `I-1001`).
5. **Functions.** `modules/notifications/service.ts` exports exactly seven functions:
   - `notifyFeedbackReady(tx, { studentId, attemptId }) ⇒ Promise<void>` — writer for
     `FR-NOTIF-001`; insert with `dedupe_key = 'ai_feedback_ready:' + attemptId + ':' +
     studentId`; the unique index makes a replay (delivery, approval) a no-op.
   - `notifyAssessmentPublished(tx, { assessmentId, classId }) ⇒ Promise<number>` — writer for
     `FR-NOTIF-002`, the frozen M05 contract, adopted exactly (two fields only, no new payload
     fields); returns the number of inserted rows (the `notified` count of M05 step 4), one per
     actively enrolled student, fan-out via `ClassesPort.listActiveStudentIds` inside the same
     transaction (decision 7).
   - `remindCodeExpiry(actor, {}, deps) ⇒ Promise<number>` — writer for `FR-NOTIF-003`;
     materialised on read of the teacher's class list with its own transaction and `ON
     CONFLICT DO NOTHING` on `dedupe_key` (decision 8); returns the number of rows inserted.
   - `listNotifications(actor, {}, deps) ⇒ { unreadCount, items }` — unread rows first, then
     `created_at DESC`; `unreadCount` is the row count with `read_at IS NULL` (one query, no
     second round-trip).
   - `markRead(actor, { notificationId }, deps) ⇒ ok` — a row not owned by the actor is
     `NOT_FOUND`, byte-identical to a never-existing row (`AUTH-RBAC.md` §10 `A-03`).
   - `markAllRead(actor, {}, deps) ⇒ { marked }` — the caller's rows only; count reported.
   - `countUnread(actor, {}, deps) ⇒ number` — the header bell supplement of `RD-NOTIF-01`,
     `read_at IS NULL`.
6. **Dedupe keys.** Fixed literals: `ai_feedback_ready:<attemptId>:<studentId>`;
   `assessment_published:<assessmentId>:<studentId>`; `class_code_expiring:<classCodeId>:<expiresAt
   ISO>`. The approval replay of `notifyFeedbackReady` (the `OP-AI-02` notification leg of M06
   decision 13) hits the same attempt key as the evaluation write, so it is a dedupe no-op — not
   a fourth event (`R-1004`).
7. **Ports.** `modules/notifications/ports.ts` declares exactly three seams;
   `notifications` never reads a foreign table directly (`MODULE-MAP.md` §4.5; the "reader of
   the event that caused the notification"):
   - `AssessmentPort` — `getAssessmentForNotification({ assessmentId })` → identity + title for
     message rendering; `getAttemptForNotification({ attemptId })` → identity for the
     feedback-ready message (the only content the writer reads; `ADR-0009`: "the payload stores
     identifiers, not prose").
   - `ClassesPort` — `getClassContext({ classId })` → class identity + teacher id for
     publication message rendering and ownership; `getCodeContext({ classCodeId })` →
     class + code + owner + expiry; `listActiveStudentIds({ classId }, tx) ⇒ Promise<string[]>`
     — the `class_enrollments` read (`INDEXING-STRATEGY.md` §3: `class_enrollments_class_idx`
     is "the recipient list for publication notifications") used by the publication fan-out
     inside the same transaction.
   - `RateLimitPort` — `checkRate(actor, action, limit, windowSeconds)`; the persisted counter
     does not exist yet, so the seam is declared and M11 implements it (decision 9); M10 unit
     tests the refusal arithmetic with a fake.
8. **Expiry predicate** (`modules/notifications/policy.ts`): `now() >= class_codes.expires_at -
   interval '3 days' AND now() < class_codes.expires_at AND revoked_at IS NULL`, the code is
   the live one per class, owner = `classes.teacher_id`. `remindCodeExpiry` runs for the
   teacher role over the teacher's own classes only (ClassesPort ownership). Unique key carries
   the code identifier and the ISO due date (`ADR-0009` consequences: "code identifier,
   reminder kind and due date"), so a repeated read never duplicates. The class list itself is
   the read that materialises (`ADR-0009`, mitigation for the "teacher never opens the class
   list" case).
9. **Rate limits.** `RateLimitPort` seams with the `API-SPEC.md` §12 buckets: `markRead`
   default 60/min; `markAllRead` 10/hour (`OP-NOTIF-02`). The persisted counter is M11's
   (`R-1003`), so `I-1006` is reported `BLOCKED` with owner M11 and the refusal arithmetic is
   unit-tested with a fake.
10. **No badge notification.** There is no fourth event: `FR-EXTRA-003` ("announced once") is
    the badge *channel*, and the three events of `ADR-0009` are the complete set. The completion
    of the bell badge is the read surface, not a new kind (`R-1002`, recorded escalation). M09's
    `newlyAwarded` seam is not consumed by `notifications`.
11. **Deferrals.** App pages, action adapters, `CMP-30 NotificationPanel` and the e2e journeys
    `E-1001`..`E-1003` → owner M00 (C00-01), dated 2026-12-09; the persisted rate-limit counter
    → M11; demo `notifications` seed rows (~40, mixed read/unread,
    `SEED-DATA-STRATEGY.md` §4) → M14 (row shape documented in this plan, count left to M14);
    persisted counters → M11.
12. **Error envelope.** `NOT_FOUND` for a foreign or absent `notification_id` — byte-identical
    to a never-existing row (`API-ERROR-HANDLING.md` §2, `AUTH-RBAC.md` §10); `RATE_LIMITED`
    with `retry_after_seconds` when the seam refuses; no new error codes.

---

## 1. Objective and Gate

M10 builds and proves the `notifications` table and the `notifications` module: three event
writers with dedupe, the expiry-reminder materialisation on read, and the read surface
(list, read state, unread badge). It is the destination of the two frozen writer contracts
that M05 and M06 call inside their transactions (see §2) and it passes `G11 (M10)` when every
requirement of `TASKS.md` §M10 is proven by the test plan.

| Milestone | Gate | Chapter | Requirement source |
| :--- | :--- | :--- | :--- |
| M10 — Notifications | `G11 (M10)` | `C10-01` Notification service; `C10-02` In-app list UI | `FR-NOTIF-001..003` (`PRD.md` §3.9), `US-NOTIF-001..003` |

Entry condition: this plan-set is approved (`G10`); the `notifications` directory
(`docs/10-tasks/milestones/M10/`) holds exactly the seven planning documents and no
implementation artifacts yet.

## 2. Scope

### In scope

| Area | Deliverable | Source |
| :--- | :--- | :--- |
| Schema | `platform/db/schema/notifications.ts` — table, enum, unique + covering index; generated migration | `DATA-DICTIONARY.md` §10; `DATABASE-CONSTRAINTS.md` §2, §4; `INDEXING-STRATEGY.md` §7 |
| Writers | `notifyFeedbackReady`, `notifyAssessmentPublished` (fan-out + dedupe), `remindCodeExpiry` (own tx, `ON CONFLICT DO NOTHING`) | `ADR-0009`; `FR-NOTIF-001..003` |
| Reads | `listNotifications`, `markRead`, `markAllRead`, `countUnread` | `API-SPEC.md` §9 (`OP-NOTIF-01/02`), §11 (`RD-NOTIF-01`); `AUTH-RBAC.md` §4, §5 |
| Ports | `modules/notifications/ports.ts`; policy in `modules/notifications/policy.ts` | `MODULE-MAP.md` §4.5; decision 7, 8 |
| Tests | `tests/unit/notifications/`, `tests/integration/notifications/` | §7; `TEST-STRATEGY.md` §1, §4 |

### Out of scope

| Area | Reason | Owner |
| :--- | :--- | :--- |
| App pages, action adapters, `CMP-30 NotificationPanel` | No scaffold; page surfaces are M00's (`C00-01`); the panel is specified by `COMPONENT-INVENTORY.md` CMP-30 | M00 |
| E2E journeys `E-1001`..`E-1003` | Playwright needs a page M00 has not scaffolded; recorded `DEFERRED` | M00 |
| Persisted rate-limit counter (`RateLimitPort` implementation) | `SECURITY-CHECKLIST.md` SEC-RATE-01..05 and the shared counter are M11's | M11 |
| Demo `notifications` seed rows (~40, mixed read/unread) | Seed data is a single M14 pass over the whole schema | M14 |
| `PROGRESS.md` §2 `G11 (M10)` row | Written at closure only; M10 never edits `PROGRESS.md` | closure |
| Docs (`docs/13-reports/M10-TEST-REPORT.md`) | Created at closure; referenced by `PROGRESS.md` §2 as the `G11 (M10)` decision artifact | closure |
| FEATURE-SPEC instance for notifications | None exists in `docs/09-specifications/` (simulation specs only); the read surface is specified by `API-SPEC.md` §9/§11 and this plan-set | not created |

## 3. Chapters

| Chapter | Name | Task | Entry | Exit |
| :--- | :--- | :--- | :--- | :--- |
| `C10-01` | Notification service | T10-001 | `TASKS.md` §M10, T10-001 | Writers + policy + ports proven; schema merged and migration idempotent |
| `C10-02` | In-app list UI | T10-002 | `TASKS.md` §M10, T10-002 | Read surface + read state + unread count proven |

Chapter ↔ task statement (byte-identical in `CHAPTER-MAP.md` §1 and `TASK-BREAKDOWN.md` §1):

> `C10-01` Notification service ← T10-001 | `C10-02` In-app list UI ← T10-002

## 4. Tasks and Order

| # | Step | Files | Exit evidence |
| :--- | :--- | :--- | :--- |
| 1 | Schema + migration | `platform/db/schema/notifications.ts`, `platform/db/migrations/` | `I-1001` green: migration applied twice to a disposable branch, schema byte-equal |
| 2 | Ports | `modules/notifications/ports.ts` | `U-1009` green: recording fakes and throwing variants behave |
| 3 | Writers | `modules/notifications/service.ts` | `U-1001..U-1005`, `I-1002..I-1004` green (dedupe, idempotence, fan-out, predicate) |
| 4 | Reminder materialisation | `modules/notifications/policy.ts`, `service.ts` | `U-1004`, `U-1005`, `I-1004` green (single row on repeated reads) |
| 5 | Reads and read state | `service.ts` | `U-1006..U-1008`, `I-1005`, `I-1007` green (ordering, ownership, `countUnread`) |
| 6 | Documentation | the seven plates of this plan-set plus the closure report | plan-set consistent (traceability), `M10-TEST-REPORT.md` evidence |
| 7 | Closure | `PROGRESS.md` §2 row, `docs/13-reports/M10-TEST-REPORT.md` | `G11 (M10)` passed; `MILESTONE-ROADMAP.md` §13 row marked closed |

| Task | Chapter | Requirement | Tests | Criterion |
| :--- | :--- | :--- | :--- | :--- |
| T10-001 | C10-01 | FR-NOTIF-001..003 | U-1001, U-1002, U-1003, U-1004, U-1005, U-1009, I-1001, I-1002, I-1003, I-1004, I-1006, I-1007, E-1002 | AC-01, AC-02, AC-03, AC-04, AC-05, AC-09, AC-10 |
| T10-002 | C10-02 | FR-NOTIF-001 | U-1006, U-1007, U-1008, I-1005, E-1001, E-1003 | AC-06, AC-07, AC-08 |

Every `U-` id and every `I-` id appears in exactly one row above, and every criterion id
`AC-01`..`AC-10` appears in exactly one row. `E-1001`..`E-1003` are recorded `DEFERRED` on
their chapters (`CHAPTER-MAP.md` §4) and on `AC-01` / `AC-05` / `AC-07` of
`ACCEPTANCE-CRITERIA.md` §1, because a Playwright journey needs a page M00 has not scaffolded.
All three are `DEFERRED` and never gate `G11 (M10)`.

## 5. Implementation Order

1. **Schema, enum and migration (step 1; C10-01 / T10-001 schema half).**
   `platform/db/schema/notifications.ts` declares the eight columns of decision 4, the
   `notification_kind` enum, the unique index `notifications_dedupe_key` on `dedupe_key` and
   the covering index `notifications_unread_idx` on `(user_id, read_at, created_at DESC)`.
   The generated migration goes to `platform/db/migrations/`. Applied twice to a disposable
   Neon branch for idempotence; when `git show HEAD` of the migrations differs after the
   second run, a diff-only contingency migration is generated and recorded (M11 class,
   `R-1003`-adjacent, `I-1001`).
2. **Ports (step 2; C10-01 half).** `modules/notifications/ports.ts` declares `AssessmentPort`,
   `ClassesPort` and `RateLimitPort` with the exact members of decision 7. Tests in
   `tests/integration/notifications/fakes.ts` provide recording fakes and one throwing variant
   per seam, plus a hostile `ClassesPort` fake that injects a foreign student for the
   cross-class assertion (`I-1003`).
3. **Writers (step 3; C10-01 half).** In `modules/notifications/service.ts`:
   - `notifyFeedbackReady(tx, { studentId, attemptId })` — after `AssessmentPort`
     `getAttemptForNotification` confirmations, insert with the fixed `ai_feedback_ready`
     key of decision 6; the unique index turns any replay (evaluation leg, M06 approval leg)
     into a no-op. `Promise<void>` — the caller (M06) does not consume a count.
   - `notifyAssessmentPublished(tx, { assessmentId, classId })` — exactly the M05 shape; the
     fan-out reads `ClassesPort.listActiveStudentIds({ classId }, tx)` inside the same
     transaction, one row per active enrolled student, keys
     `assessment_published:<assessmentId>:<studentId>`; returns the inserted row count.
   - `remindCodeExpiry(actor, {}, deps)` — reads the teacher's own live codes through
     `ClassesPort`, applies the policy predicate of decision 8 to the cursor rows, and inserts
     with `ON CONFLICT DO NOTHING` on `dedupe_key` in its own transaction; returns the number
     of rows inserted.
4. **Reminder materialisation (step 4; C10-01 half).** `modules/notifications/policy.ts`
   exports the pure predicate `isWithinExpiryWindow(expiresAt, now) = now >= expiresAt - 3
   days AND now < expiresAt` plus the revoked/code-liveness clauses per decision 8. The
   materialisation is idempotent because the unique key carries the code identifier and the
   ISO due date (`ADR-0009` consequences). The class list is the read that materialises
   (`ADR-0009`).
5. **Reads and read state (step 5; C10-02 / T10-002).** `listNotifications` (unread-first,
   `created_at DESC`, `unreadCount` from `read_at IS NULL` in the same query),
   `markRead` (own row only, else `NOT_FOUND`), `markAllRead` (own rows only, `{ modifiedCount:
   n }`), `countUnread` (header bell supplement of `RD-NOTIF-01`).
6. **Documentation (step 6).** the seven plates of this plan-set are the milestone's
   specification; the closure report is `docs/13-reports/M10-TEST-REPORT.md` (§9).
7. **Closure (step 7).** `PROGRESS.md` §2 row `G11 (M10)` and the roadmap row `M10` are marked
   closed **only** after the closure report is written and the human approves closure
   (`GOVERNANCE.md` §4; `AGENTS.md` §13).

Fixture shortcuts (mirroring the M04/M05/M06 pattern): every parent row needed by an M10 test
(`users`, `classes`, `class_enrollments`, `assessments`, `ai_evaluations`, `remedial_sets`)
is inserted by the test fixture because M01/M02/M05/M06 have not run; M10 module code never
touches those tables (`MODULE-MAP.md` §4.5).

## 6. Files Expected

| File | Kind | Contents |
| :--- | :--- | :--- |
| `platform/db/schema/notifications.ts` | built | table + enum + two indexes |
| `platform/db/migrations/<generated>` | built | generated migration |
| `modules/notifications/ports.ts` | built | `AssessmentPort`, `ClassesPort`, `RateLimitPort` |
| `modules/notifications/policy.ts` | built | expiry predicate, dedupe-key builders |
| `modules/notifications/service.ts` | built | the seven functions of decision 5 |
| `modules/notifications/index.ts` | built | module boundary re-export (public surface only) |
| `tests/unit/notifications/` | test | `U-1001`..`U-1009` |
| `tests/integration/notifications/fakes.ts` | test | port fakes, throwing variants, hostile fake |
| `tests/integration/notifications/` | test | `I-1001`..`I-1007` |
| `docs/13-reports/M10-TEST-REPORT.md` | doc | created at closure, not by this plan |

## 7. Required Tests

Unit (`node --test tests/unit/notifications/`, no network, no database):
`U-1001`..`U-1009` per `TEST-PLAN.md` §5 — writer dedupe arithmetic, idempotence, fan-out,
predicate boundaries, ordering + unread count, ownership + `NOT_FOUND`, `markAllRead` +
`countUnread`, port-fake behaviour.

Integration (Vitest + disposable Neon branch, `tests/integration/notifications/`):
`I-1001`..`I-1007` per §5 — schema audit, transactional writers (+ rollback on throwing port),
one-per-student fan-out, single-reminder-on-read, own-rows-only reads, FK cascade + index
path.

E2E (Playwright, `tests/e2e/`): `E-1001`..`E-1003` — `DEFERRED` to M00 (owner M00,
2026-12-09); never gate `G11 (M10)`.

A passing `MUST` requirement (`FR-NOTIF-001..003`) gates the milestone; a `SHOULD` failure is
recorded with owner and date (`TEST-STRATEGY.md` §6, `AGENTS.md` §9).

## 8. Definition of Done

- `I-1001` green: the schema audit, the enum members, both indexes, the migration applied
  twice to a disposable branch, and `git show HEAD` of the migrations byte-equal.
- `I-1002`..`I-1004` green: the writers act transactionally (a throwing port rolls back the
  event write), the publication fan-out hits each active student exactly once and no one
  outside, and the expiry reminder materialises at most once per code.
- `U-1001`..`U-1009` green and `I-1005`..`I-1007` per status.
- `G11 (M10)` is passed; `PROGRESS.md` §2 gains the row; `MILESTONE-ROADMAP.md` §13 row marked
  closed; `M10-TEST-REPORT.md` exists.
- Deferred items are recorded with owner and date, and never block closure.

## 9. Documentation Updates

| Document | Change | Reason |
| :--- | :--- | :--- |
| `docs/10-tasks/milestones/M10/*` | this plan-set | the milestone's specification |
| `docs/02-architecture/MODULE-MAP.md` §3 | record `markAllRead` and `countUnread` in the `notifications` row | the read-state delta (M09 precedent) |
| `docs/03-data/INDEXING-STRATEGY.md` §7 | record the built index | the built resource |
| `docs/03-data/DATA-DICTIONARY.md` §10 | record the built table | the built resource |
| `docs/13-reports/M10-TEST-REPORT.md` | created at closure | the `G11 (M10)` decision artifact |

Untouched: `TASKS.md`, `PROGRESS.md` (until closure), `MILESTONE-ROADMAP.md` §13 (until the
closure row), `API-SPEC.md`, `AUTH-RBAC.md`, `API-ERROR-HANDLING.md`, the M05/M06 milestone
sets, `ADR-0009`, `SEED-DATA-STRATEGY.md` (M14's seed row shape is documented in this plan,
not written), the M11 rate-limit rows of `SECURITY-CHECKLIST.md`, and every file outside
`docs/10-tasks/milestones/M10/`.

## 10. Gate and Approval

The exit gate is `G11 (M10)` (`GOVERNANCE.md` §4; the workflow "Gate at exit: G5" literal of
`MILESTONE-ROADMAP.md` §13 is stale, see decision 1). Approval of this plan-set is the single
G10 decision for M10; the milestone then awaits the build order and a disposable Neon branch.

---

Status: APPROVED (pending human decision on this proposal)
Owner: Research Student
Last Updated: 2026-12-09