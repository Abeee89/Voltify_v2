# M10 — Notifications Acceptance Criteria

Milestone: M10 — Notifications (G11 at exit)
Stage: 9 — Implementation Planning (prompt `9_plan_implementation.md`)
Scope: the ten acceptance criteria `AC-01`..`AC-10` of M10 — each with its evidence test ids —
plus the definition of done and the blockers and partial legs of the milestone.
Related: `IMPLEMENTATION-PLAN.md` (this set, lead doc); `TEST-PLAN.md` §5;
`PRD.md` §3.9 (`FR-NOTIF-001..003`, verbatim acceptance text); `USER-STORIES.md` §Student,
§Teacher; `ADR-0009-notifications.md`; `AUTH-RBAC.md` §4, §5, §10; `API-SPEC.md` §9, §11;
`COMPONENT-INVENTORY.md` CMP-30; `ACCESSIBILITY.md` §2, §5; `WIREFRAME-SPEC.md` §9, §12.

## 1. Criteria AC-01..AC-10

| ID | Criterion | Evidence | Requirement |
| :--- | :--- | :--- | :--- |
| AC-01 | An evaluation-ready row references the attempt and appears once per attempt | `U-1002`, `I-1002` (idempotence + transactional write) | FR-NOTIF-001 |
| AC-02 | An approval replay does not create a second row, and no fourth event exists | `U-1002`; `R-1002` (recorded escalation), `R-1004` (dedupe no-op) | FR-NOTIF-001, ADR-0009 |
| AC-03 | A publication notifies exactly the actively enrolled students, none outside the class | `I-1003` (hostile `ClassesPort` fake), `U-1003` | FR-NOTIF-002 |
| AC-04 | An expiring class code raises at most one reminder naming the class and its expiry date | `U-1004`, `U-1005`, `I-1004` (repeated reads) | FR-NOTIF-003 |
| AC-05 | A notification belongs to one recipient; a foreign `notification_id` is `NOT_FOUND`, byte-identical to a never-existing row | `U-1007`, `I-1005` | RD-NOTIF-01 (ownership; `AUTH-RBAC.md` §5, §10) |
| AC-06 | The list is unread-first and `countUnread` counts exactly the rows with `read_at IS NULL` | `U-1006`, `U-1008` | RD-NOTIF-01 |
| AC-07 | The bell badge shows the unread count and opens the list | `E-1001` (DEFERRED owner M00, 2026-12-09); `CMP-30` (owner M00); the count surface proven by `U-1008` | FR-NOTIF-001 |
| AC-08 | Marking a notification read persists and the unread count drops | `U-1007`, `I-1005` | OP-NOTIF-01, RD-NOTIF-01 |
| AC-09 | A message renders from entity references, never stored prose | `U-1006`, `I-1005`; `ADR-0009` ("the payload stores identifiers, not prose") | ADR-0009 |
| AC-10 | No out-of-process channel exists; the three kinds are the complete set | `U-1002` (no 4th row), `R-1002` (recorded escalation) | FR-NOTIF-001..003, ADR-0009 |

Every cited test id exists in `TEST-PLAN.md` §5, and every criterion id appears in exactly one
row of the trace table (`IMPLEMENTATION-PLAN.md` §4, `TASK-BREAKDOWN.md` §3, `TEST-PLAN.md`
§5). `AC-01`, `AC-05` and `AC-07` additionally carry e2e rows (`E-1001`..`E-1003`) that are
`DEFERRED` and never gate `G11 (M10)`.

## 2. Definition of Done

Restates `IMPLEMENTATION-PLAN.md` §8:

- `I-1001` green: schema audit, enum members, both indexes, migration applied twice to a
  disposable branch, `git show HEAD` of the migrations byte-equal.
- `I-1002`..`I-1004` green: the writers act transactionally (a throwing port rolls back the
  event write), the publication fan-out hits each active student exactly once and no one
  outside, and the expiry reminder materialises at most once per code.
- `U-1001`..`U-1009` green and `I-1005`..`I-1007` per status.
- `G11 (M10)` passed; `PROGRESS.md` §2 gains the row; `MILESTONE-ROADMAP.md` §13 row marked
  closed; `M10-TEST-REPORT.md` exists.
- Deferred items are recorded with owner and date, and never block closure.

## 3. Blockers and Partial Legs

| Row | Status | Note |
| :--- | :--- | :--- |
| `I-1006` (rate limits) | `BLOCKED` | owner M11 (persisted counters); the refusal arithmetic is unit-tested with a fake (`U-1001`), the seam is declared (`IMPLEMENTATION-PLAN.md` decision 9) |
| `E-1001`..`E-1003` | `DEFERRED` | owner M00, 2026-12-09; a Playwright journey needs pages M00 has not scaffolded |
| badge notification kind | no fourth event | `R-1002`, recorded escalation; `FR-EXTRA-003` is the badge *channel*, the three kinds are the complete set (`ADR-0009`) |
| `BLK-001`, `BLK-002`, `BLK-003` | no effect on M10 | verified in `RISKS-AND-BLOCKERS.md` §2 |

Closure is blocked only by a failing `MUST` criterion with no `PARTIAL` or `DEFERRED` record;
`SHOULD` failures are recorded with owner and date (`TEST-STRATEGY.md` §6).

---

Status: APPROVED (pending human decision on this proposal)
Owner: Research Student
Last Updated: 2026-12-09