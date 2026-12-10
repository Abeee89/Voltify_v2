# M10 — Notifications Dependency Map

Milestone: M10 — Notifications (G11 at exit)
Stage: 9 — Implementation Planning (prompt `9_plan_implementation.md`)
Scope: what M10 receives, what it builds internally, what it hands out, and the verification
gate of the milestone — the same split M05/M06 use for the notification writers: the call
sites are theirs, the table and its read surface are M10's.
Related: `MODULE-MAP.md` §1, §3, §4.1, §4.5, §5; `ADR-0009-notifications.md`;
`IMPLEMENTATION-PLAN.md` (this set, lead doc); `GOVERNANCE.md` §4; `BLOCKERS.md`;
`PROJECT-STRUCTURE.md` §1, §3; `DATA-DICTIONARY.md` §10; `INDEXING-STRATEGY.md` §3, §7;
`API-SPEC.md` §12.

## 1. Inbound Dependencies

| Dependency | Source | Used for | Status at plan time |
| :--- | :--- | :--- | :--- |
| `users`, `classes`, `class_enrollments` (rows) | M01 (C01-03/C01-04, `modules/classes`) | the recipient list for publication fan-out; the codes of `remindCodeExpiry` | **not built at plan time**: M10 reads them through ports; fixtures create the parent rows; M10 never reads a foreign table directly (`MODULE-MAP.md` §4.5) |
| `notifications` writers `notifyAssessmentPublished` / `notifyFeedbackReady` | **PRODUCED here** and consumed by M05/M06 — the key inversion | the M05 §4 step 4 publication transaction (returns `notified` as the inserted row count); the M06 decision-10 three-leg evaluation transaction and the decision-13 approval leg | M05/M06 test-inject their own implementations (`TASK-BREAKDOWN.md` §1); no prerequisite on their rollout |
| Drizzle client + `platform/db` | M00/M01 (C00-01) | the schema file, the generated migration and the fixtures | `NOT RUN` at plan time — no `package.json`, no Drizzle client, no Neon connection string |
| `RateLimitPort` implementation | M11 (persisted counters, `SECURITY-CHECKLIST.md`) | the `markRead` 60/min and `markAllRead` 10/hour buckets | seam declared here; the counter is M11's (`R-1003`, `IMPLEMENTATION-PLAN.md` decision 9) |
| `AppError` + error envelope | the platform errors layer (`platform/errors/`) | the uniform `NOT_FOUND` of `A-03` and `RATE_LIMITED` with `retry_after_seconds` (`API-ERROR-HANDLING.md` §2) | platform layer, stable at every milestone |

## 2. Intra-M10 Dependencies

| From | To | Edge |
| :--- | :--- | :--- |
| `C10-01` schema + migration | `C10-02` read surface | `T10-002` runs only after the table and both indexes exist |
| `ports.ts` | writers and reads | every service function is `(actor, input, deps)` and receives the port bundle (`IMPLEMENTATION-PLAN.md` decision 7) |
| `policy.ts` | `remindCodeExpiry` | the expiry predicate of decision 8 and the dedupe keys of decision 6 are the only pure policy surface |
| `service.ts` writers | `service.ts` reads | `unreadCount` reads the rows the writers insert; no read without a writer test |

`T10-002` depends on `T10-001` (the table and its indexes); the split is by function group
and enforced by the test trace (`CHAPTER-MAP.md` §3).

## 3. Outbound Dependencies

| Dependency | Consumer | Note |
| :--- | :--- | :--- |
| the notification writers (contracts) | M05 (publication) and M06 (evaluation + approval) | frozen two-field signatures adopted exactly (`R-1005`), no new payload fields |
| notification rows + read surface | the bell UI (`CMP-30`), app pages and action adapters | owner M00 (`C00-01`), the deferred list of decision 11 |
| the unread-badge count | `RD-NOTIF-01` header | via `countUnread`, supplement of the read surface |
| demo seed rows | `SEED-DATA-STRATEGY.md` §4 | ~40 rows, mixed read/unread, shape documented in `IMPLEMENTATION-PLAN.md` §9; count delivered by M14 |
| the persisted rate-limit counter | `SECURITY-CHECKLIST.md` SEC-RATE-01..05 | M11 |
| audit-trail consumers | M12 | the rows flow through the shared lifecycles of `DATA-LIFECYCLE.md`; notification writes are audited by their caller (M05/M06) |
| metric readouts | M15 | the unread-count and notification-volume figures live in the `notifications` rows |

## 4. Verification Gate

Before `G11 (M10)` is raised, each row of this gate must be green (proven by the artifact in
`TEST-PLAN.md` §3 `docs/13-reports/M10-TEST-REPORT.md`):

1. `I-1001` green — schema audit and migration-twice idempotence, `git show HEAD` of the
   migrations byte-equal.
2. `I-1002`..`I-1004` green — the writers are transactional, the fan-out is exactly one row
   per actively enrolled student, the expiry reminder materialises at most once per code.
3. `U-1001`..`U-1009` green — the dedupe, predicate, ordering and ownership unit surface.
4. `I-1005`..`I-1007` per status — own-rows-only reads and the FK cascade green; `I-1006`
   `BLOCKED` with owner M11, refusal arithmetic unit-tested with a fake.
5. Every criterion id `AC-01`..`AC-10` of `ACCEPTANCE-CRITERIA.md` §1 is graded `PASS` or
   `PARTIAL` with a referenced test id, or `DEFERRED` with owner and date; no criterion is
   silently dropped (`TASK-BREAKDOWN.md` §3).
6. The deferrals of decision 11 are recorded with owner and date and never gate `G11 (M10)`.
7. `PROGRESS.md` §2 gains the `G11 (M10)` row and the roadmap row is marked closed, at closure
   only — M10 never edits those files itself.
8. The M05/M06 writer contracts are re-proven: the injected implementations satisfy
   `notifyAssessmentPublished(tx, { assessmentId, classId }) => Promise<number>` and
   `notifyFeedbackReady(tx, { studentId, attemptId })` byte-for-byte.
9. `BLK-001`/`BLK-002`/`BLK-003` carry no M10 impact (`RISKS-AND-BLOCKERS.md` §2).

---

Status: APPROVED (pending human decision on this proposal)
Owner: Research Student
Last Updated: 2026-12-09