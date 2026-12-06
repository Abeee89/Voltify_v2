# Incident Response

Stage: 8 — Quality and Deployment Planning
Scope: how an incident is classified, contained, resolved and learned from. Severity drives
the response time; every incident ends with a review that either updates the runbook or
records why it does not.
Related: `MONITORING.md`, `RUNBOOK.md`, `DEPLOYMENT.md`, `BACKUP-RESTORE.md`,
`SECURITY-CHECKLIST.md`.

## 1. Severity Model

| Severity | Definition | Response time | Example |
| :--- | :--- | :--- | :--- |
| P0 | Data loss, credential exposure, or total outage of the student path | immediate, page the Research Student | leaked provider key; prod branch deleted |
| P1 | Major feature unavailable or sustained performance breach | ≤ 15 min | tutor stream down; P-03 breach sustained |
| P2 | Feature degraded or alert firing without user impact | ≤ 4 business hours | export slow; quota misconfigured |
| P3 | Cosmetic, monitoring gap or runbook defect | next milestone | stale dashboard label; missing alert |

## 2. Incident Lifecycle

| Step | Action |
| :--- | :--- |
| Detect | Alert of `MONITORING.md` §3 or a user report; open the incident with a timestamp |
| Triage | Classify severity; assign an owner (default Research Student) |
| Contain | Execute the relevant `RUNBOOK.md` §5 procedure; stop further impact first |
| Resolve | Apply the corrective action; verify with the DV-* or smoke check |
| Log | Record the incident: id, severity, timeline, root cause, artifacts used |
| Review | Within one week: decide the runbook/alert change or record why none is needed |

## 3. Security Incident Handling

A suspected credential exposure or data breach follows `SECURITY-CHECKLIST.md` §7–§9 as the
first containment: rotate the key immediately, revoke the affected sessions
(`AUTH-RBAC.md` §2), verify the audit log for the window, and notify the school owner before
any further deploy. The incident report names the exposure, the window, and the
countermeasures applied; a P0 incident blocks release until the review closes.

## 4. Post-Incident Review

Every incident produces one of:

1. A runbook change (a procedure or alert added in the same week), or
2. A recorded decision that the existing procedure covers it and the incident was
   operator error, with the lesson stated.

The review is appended to the ops log (`MONITORING.md` §5) and referenced in the next
milestone's closure report. An incident that repeated twice without a runbook change is a
process defect at the next G11 review.

## 5. Communication

| Audience | What | When |
| :--- | :--- | :--- |
| School owner | outage or data-impacting incident | at containment, with the ETA |
| Teachers | feature outage affecting a class | after containment |
| Students | outage of the student path | only when it lasts past the school day |
| Thesis supervisor | P0/P1 incidents | in the weekly ops log review |

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-06