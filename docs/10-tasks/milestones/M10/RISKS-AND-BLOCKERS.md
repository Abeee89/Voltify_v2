# M10 — Notifications Risks and Blockers

Milestone: M10 — Notifications (G11 at exit)
Stage: 9 — Implementation Planning (prompt `9_plan_implementation.md`)
Scope: the six milestone risks `R-1001`..`R-1006`, the five project-wide blockers, and the
escalation rows that need a human decision before or during the build.
Related: `IMPLEMENTATION-PLAN.md` (this set, lead doc); `BLOCKERS.md`;
`MILESTONE-ROADMAP.md` §13; `PRD.md` §3.9; `FR-EXTRA-003`; `ADR-0009-notifications.md`;
`AUTH-RBAC.md` §4; `API-SPEC.md` §12; `MODULE-MAP.md` §4.5; the M05/M06 milestone sets;
`TASKS.md` §M10.

## 1. Milestone Risks R-1001..R-1006

| ID | Risk | Likelihood / Impact | Effect on gate | Mitigation |
| :--- | :--- | :--- | :--- | :--- |
| R-1001 | No scaffold exists at M10 time, so the bell, the list page and `CMP-30 NotificationPanel` cannot be built or e2e-tested | High (no scaffold at plan time) / Medium (the counted surface is FR-NOTIF-001) | Does not block: `E-1001`..`E-1003` are `DEFERRED` with owner M00, date 2026-12-09 | The module functions (`listNotifications`, `countUnread`) are built and unit/integration-tested; pages, adapters, `CMP-30` and the journeys are owner M00 (C00-01) and never gate `G11 (M10)` |
| R-1002 | `FR-EXTRA-003` ("announced once") reads as a fourth event, contradicting "exactly three events" | Medium (textual ambiguity, no behaviour yet) / Low | No gate effect; recorded escalation | Human decision recorded on §3: no badge notification; the badge is the read surface of `FR-NOTIF-001` (unread count), not a new kind; M09's `newlyAwarded` seam is not consumed |
| R-1003 | No shared persisted rate limiter exists or has an owner, so the two M10 buckets (markRead 60/min, markAllRead 10/hour) have no enforcement | High (no owner exists at plan time) / Medium (`SEC-RATE-05` cannot be proved end to end) | Does not block: `I-1006` is reported `BLOCKED` with owner M11 and the refusal arithmetic is unit-tested with a fake | `RateLimitPort` is declared with the bucket names, limits and windows of `API-SPEC.md` §12; M10 writes no second limiter and no in-process counter; `SECURITY-CHECKLIST.md` SEC-RATE-01..05 stay M11's |
| R-1004 | M06 decision 13 "Approval notifies the student" reads as a fourth notification kind | Low (the same kind/attempt/recipient already exists) / Low | No gate effect | The approval replay hits the same dedupe key (`ai_feedback_ready:<attemptId>:<studentId>`) as the evaluation write, so it is a no-op (`U-1002`); `AC-02` asserts no second row |
| R-1005 | The publication fan-out needs `class_enrollments` (M01's table), breaking the "notifications reads nothing foreign" rule | Medium (impulse to pass `studentIds` into the frozen contract) / Medium (contract drift breaks M05) | No gate effect | Adopt the frozen two-field signature `notifyAssessmentPublished(tx, { assessmentId, classId })` exactly and fan out through `ClassesPort.listActiveStudentIds({ classId }, tx)` inside the same transaction — never direct SQL into M01's table (`MODULE-MAP.md` §4.5) |
| R-1006 | `MILESTONE-ROADMAP.md` §13 still lists four tasks "T10-001..T10-004" and "Gate at exit: G5" | High (stale register) / Low (no behaviour) | No gate effect; register is authoritative | `TASKS.md` §M10 is authoritative (two tasks); the stale literals are quoted as stale in `IMPLEMENTATION-PLAN.md` decision 1 and never adopted; the gate is `G11 (M10)` |

## 2. Project Blockers

| ID | Blocker | Effect on M10 |
| :--- | :--- | :--- |
| BLK-001 | Official CP/ATP document not supplied | **No effect.** M10 has no curriculum traceability; notification kinds come from `PRD.md` §3.9 |
| BLK-002 | School-owned learning materials for the RAG corpus not supplied | **No effect.** No retrieval, grounding or prompt is built here (`ADR-0009` stores identifiers, never prose) |
| BLK-003 | LLM provider account, keys and token budget not decided | **No effect.** The feedback notification is a row insert; the provider call is M04/M06's (`AI-FEEDBACK-SPEC.md` §Completion fires the writer once per evaluation row) |

No other open blocker touches M10; the register `BLOCKERS.md` is current.

## 3. Escalation

| # | Decision needed | Options | Recommended | Status |
| :--- | :--- | :--- | :--- | :--- |
| 1 | Badge as a fourth event? (`R-1002`) | (a) no badge notification — the badge is the unread-count read surface; (b) a new `notification_kind` + a new ADR | (a) — `FR-EXTRA-003` is the badge *channel*, the three events of `ADR-0009` are the complete set | Recorded: no badge notification (`ACCEPTANCE-CRITERIA.md` §3) |
| 2 | Rate-limit owner confirm: M11 implements the persisted counter behind `RateLimitPort`? (`R-1003`) | (a) M11 owns it, `I-1006` `BLOCKED` until then; (b) M10 builds its own counter | (a) — one shared counter, `SECURITY-CHECKLIST.md` SEC-RATE-01..05 already name M11 | Pending human confirmation at build time |
| 3 | Deferral owner confirm: M00 (C00-01) owns pages, adapters, `CMP-30` and `E-1001`..`E-1003`? (`R-1001`) | (a) M00 owns them, M10 delivers the functions; (b) M10 scaffolds the UI | (a) — scaffold is C00-01; e2e needs a page | Pending human confirmation at build time |
| 4 | Classes-read confirmation for the publication fan-out? (`R-1005`) | (a) fan-out through `ClassesPort.listActiveStudentIds({ classId }, tx)`; (b) extend the frozen contract | (a) — the two-field signature is frozen by M05 and adopted exactly | Pending human confirmation at build time |

Escalations 2–4 are recorded for build-time confirmation; only the approval of this plan-set
is the single G10 decision for M10. Any change to decisions 1–12 of
`IMPLEMENTATION-PLAN.md` must be recorded in `docs/13-reports/M10-TEST-REPORT.md` and on this
§3 table before the affected code is written.

---

Status: APPROVED (pending human decision on this proposal)
Owner: Research Student
Last Updated: 2026-12-09