# ADR-0009: In-App Notifications Written Transactionally

Stage: 2 — Architecture
Date: 2026-12-05
Decision status: Recommended, pending G2 approval

## Context

`PRD.md` restricts notifications to exactly three events: AI feedback ready
(`FR-NOTIF-001`), an assessment published to a class (`FR-NOTIF-002`), and a class code nearing
expiry (`FR-NOTIF-003`). Volume is small: one row per student per published assessment, one per
evaluated attempt, and one per expiring code. The approved scope excludes email and push
(`SCOPE.md` §2), and there is no worker, queue or scheduler in the architecture.

## Decision

- A `notifications` row is inserted inside the same transaction as the event that causes it:
  publishing an assessment inserts the class-wide rows, storing an evaluation inserts the
  student's row, and a read of the class list materialises due expiry reminders idempotently.
- Notification delivery is the row itself: the student interface reads unread rows. There is no
  dispatcher, no queue and no external channel in version 1.
- Expiry reminder idempotency uses a unique key of code identifier, reminder kind and due date,
  so repeated reads cannot create duplicates.
- The notification payload stores identifiers, not prose that can drift: the interface renders
  the message from the referenced entity.

## Alternatives Considered

| Alternative | Advantages | Disadvantages | Verdict |
| :--- | :--- | :--- | :--- |
| Email provider (transactional email) | Reaches a student outside the app | Students may have no email, and email would add a dependency, a template system and a bounce policy for one school | Rejected for v1 |
| Push service (web push) | Mobile reach without email | Requires service worker, subscription storage and a browser permission flow that low-end Android devices handle inconsistently | Rejected for v1 |
| Background queue with a worker and scheduler | Reliable retries, decoupled latency | New infrastructure with no requirement that needs it; expiry reminder is the only time-based event and can be materialised on read | Rejected for v1 |
| Transactional rows with on-read materialisation (chosen) | No new dependency; notification and event cannot disagree; idempotent by unique key | A reminder appears only when the class list is read, not at a fixed hour | Accepted |

## Consequences

- Positive: no notification can exist for an event that was rolled back, because both are in one
  transaction.
- Positive: the three events of `PRD.md` §3.9 are the complete set; adding a fourth requires a
  requirement change, which keeps the surface honest.
- Negative: a teacher who never opens the class list never sees the expiry reminder. The
  mitigation is that the reminder also renders in the class list itself, which is the screen the
  teacher uses to copy the code.
- Negative: if email is added later, the existing rows become the outbox and a dispatcher is
  introduced behind the same records; that change needs a new ADR.

## Verification

- A transaction test proves a rolled-back publication leaves no notification.
- A unique-key test proves repeated reads of an expiring code produce exactly one reminder.
- A cross-class test proves a published assessment notifies only the enrolled students of the
  target class.

## References

`PRD.md` §3.9, `FR-NOTIF-001`–`FR-NOTIF-003`; `SCOPE.md` §2;
`SYSTEM-ARCHITECTURE.md` §4–§5; `DATA-FLOW.md` §6.

---

Status: DRAFT
Owner: Research Student
Last Updated: 2026-12-05