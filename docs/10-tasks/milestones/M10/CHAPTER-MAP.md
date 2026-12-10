# M10 — Notifications Chapter Map

Milestone: M10 — Notifications (G11 at exit)
Stage: 9 — Implementation Planning (prompt `9_plan_implementation.md`)
Scope: the chapter boundaries of M10 — `C10-01` Notification service and `C10-02` In-app list
UI — what each includes, what it excludes, when it is executable, and how the whole traces to
`TASKS.md` §M10, the requirements, the test catalogue and the acceptance criteria.
Related: `MILESTONE-ROADMAP.md` §13; `TASKS.md` §M10; `PRD.md` §3.9; `USER-STORIES.md`
§Student, §Teacher; `ADR-0009-notifications.md`; `API-SPEC.md` §9, §11;
`IMPLEMENTATION-PLAN.md` (this set, lead doc).

## 1. Chapter Table

Chapter ↔ task statement (byte-identical in `IMPLEMENTATION-PLAN.md` §3 and
`TASK-BREAKDOWN.md` §1):

> `C10-01` Notification service ← T10-001 | `C10-02` In-app list UI ← T10-002

| Chapter | Name | Entry | Exit | Files touched |
| :--- | :--- | :--- | :--- | :--- |
| `C10-01` | Notification service (3 events, dedupe) | `TASKS.md` §M10, T10-001 | writers + policy + ports proven (dedupe, idempotence, fan-out, expiry predicate) | `platform/db/schema/notifications.ts`, `modules/notifications/{ports,policy}.ts`, `modules/notifications/service.ts` (writers), `tests/unit/notifications/`, `tests/integration/notifications/` |
| `C10-02` | In-app list + read state + badge | `TASKS.md` §M10, T10-002 | read surface + read state + unread count proven (list order, own-row read-state, `countUnread`) | `modules/notifications/service.ts` (reads), `tests/unit/notifications/`, `tests/integration/notifications/` |

Both chapters belong to the same module and share `service.ts`; the split is by function
group — writers under `C10-01`, read functions under `C10-02` — and enforced by the test
trace in `TASK-BREAKDOWN.md` §3.

## 2. Chapter Boundaries

| Chapter | Includes | Excludes |
| :--- | :--- | :--- |
| `C10-01` | the table + enum + both indexes of `DATA-DICTIONARY.md` §10; the three writers `notifyFeedbackReady`, `notifyAssessmentPublished`, `remindCodeExpiry`; the ports of `IMPLEMENTATION-PLAN.md` decision 7; the expiry predicate of decision 8; the three dedupe keys of decision 6; the generated migration (applied twice) | the read surface (`C10-02`); app pages, `CMP-30`, e2e (M00); the persisted rate-limit counter (M11); demo seed rows (M14) |
| `C10-02` | `listNotifications`, `markRead`, `markAllRead`, `countUnread`; own-row-only scope with the uniform `NOT_FOUND` of `A-03`; unread-first ordering and `created_at DESC`; the unread count behind the bell | the bell UI itself (`CMP-30`, M00); new notification kinds (decision 10); rate-limit enforcement (seam only, M11) |

## 3. Executability Notes

- Both chapters run against the plan-set order of `IMPLEMENTATION-PLAN.md` §5: schema →
  ports → writers → reminder → reads; `C10-01` alone is buildable and testable, and `C10-02`
  needs no new schema.
- Each integration run applies the migration twice to a disposable Neon branch to prove
  idempotence (`TEST-STRATEGY.md` §4); a diff prompts a diff-only contingency migration (M11
  class, `R-1003`-adjacent, `I-1001`).
- Unit tests runnable today with `node --test tests/unit/notifications/` (the project has no
  `package.json` yet, so no Vitest; the catalogues in `TEST-PLAN.md` §5 record statuses
  honestly: units `NOT RUN`, integration `NOT RUN`, `I-1006` `BLOCKED` owner M11, e2e
  `DEFERRED` owner M00).
- The deferred surfaces — pages, action adapters, `CMP-30 NotificationPanel`, e2e — never
  gate `G11 (M10)`; the bell badge requirement (`FR-NOTIF-001`) gates only through the
  unread-count function and the read surface (`AC-06`), never through the UI.

## 4. Traceability

| Chapter | Roadmap | Task | Requirement | Tests | Criteria |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `C10-01` | `MILESTONE-ROADMAP.md` §13, `C10-01` | `T10-001` | `FR-NOTIF-001..003` | `U-1001`..`U-1009`, `I-1001`..`I-1007`, `E-1002` | `AC-01`..`AC-05`, `AC-09`, `AC-10` |
| `C10-02` | `MILESTONE-ROADMAP.md` §13, `C10-02` | `T10-002` | `FR-NOTIF-001` | `E-1001`, `E-1003` | `AC-06`, `AC-07`, `AC-08` |

Every `U-` id and every `I-` id appears in exactly one row; `E-1002` in the `C10-01` row,
`E-1001` and `E-1003` in the `C10-02` row (the bell hosts the notification list, and the
teacher story runs through the same read surface); every criterion id appears in exactly one
row. All three `E-` ids are recorded `DEFERRED` with owner M00, date 2026-12-09
(`ACCEPTANCE-CRITERIA.md` §3) and never gate `G11 (M10)`.

Gate note: `G11 (M10)` is this milestone's gate (`GOVERNANCE.md` §4). The
`MILESTONE-ROADMAP.md` §13 literals "Gate at exit: G5" and "T10-001..T10-004" are stale
(decision 1 of the plan-set).

---

Status: APPROVED (pending human decision on this proposal)
Owner: Research Student
Last Updated: 2026-12-09