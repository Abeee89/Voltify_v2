# Backup and Restore

Stage: 8 — Quality and Deployment Planning
Scope: the backup schedule, restore procedure and the recovery drill of the Neon database.
The retention schedule of application tables is `DATA-LIFECYCLE.md` §3; this document covers
the operational copies needed to restore service and to satisfy the research-data window.
Related: `DEPLOYMENT.md`, `DATABASE-MIGRATION.md`, `MONITORING.md`, `INCIDENT-RESPONSE.md`,
`docs/03-data/DATA-LIFECYCLE.md`.

## 1. Backup Model

| Tier | What | When | Retained for |
| :--- | :--- | :--- | :--- |
| Neon point-in-time | The prod branch's automatic PITR window | continuous (Neon-managed) | Neon retention window (≥ 7 days) |
| Weekly export | Logical dump of the `prod` schema + data | every Sunday 02:00 WIB | 4 weeks |
| Pre-migration snapshot | Copy before each prod migration | before the migration applies | until the next migration succeeds |
| Research freeze | Frozen export of the thesis dataset | once, after the posttest window closes | through the thesis defense (`DATA-LIFECYCLE.md` §3) |

## 2. Backup Procedure

- The weekly export runs `pg_dump` against `prod` and stores the artifact in the school's
  approved storage (not in the repository). The export excludes secrets by construction (no
  secret lives in the database) and contains no plaintext credentials (`SEC-AUTH-01`).
- The pre-migration snapshot follows `DATABASE-MIGRATION.md` §4: take it, record its
  identifier in the ops log (`MONITORING.md` §5), apply, verify, then delete only after the
  next migration's snapshot exists.
- The research freeze is taken once on the frozen dataset used in the thesis
  (`SUCCESS-METRICS.md` §3) and is never overwritten.

## 3. Restore Procedure

| Step | Action | Time target |
| :--- | :--- | :--- |
| 1 | Identify the target artifact (PITR point, weekly export, pre-migration snapshot) | — |
| 2 | Restore to a **new** Neon branch; never overwrite prod in place | ≤ 30 min |
| 3 | Verify the restored branch: row counts, the latest assessment attempt, one sign-in | ≤ 10 min |
| 4 | Promote the verified branch to prod after the promotion gates of `DEPLOYMENT.md` §3 | per gate |
| 5 | Record the restore in the ops log with the artifact id and the outcome | — |

Restore is always to a new branch first: it keeps prod untouched until verification passes and
makes the restore itself reviewable.

## 4. Recovery Drill (M13)

The drill runs on a scratch branch pair: back up the fixture database, apply a deliberately
broken migration, restore, and assert the fixture data is intact and the app serves. The drill
log names the artifact, the timing and the person who ran it; it is re-run before each prod
release and recorded in `DEPLOYMENT.md` §5 as DV-07.

## 5. RPO and RTO

| Metric | Target | Basis |
| :--- | :--- | :--- |
| RPO | ≤ 7 days (Neon PITR window) with a weekly full export | Neon-managed PITR plus the weekly export |
| RTO | ≤ 1 hour from incident to a verified restored branch | Restore procedure §3 steps 1–3 |

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-06