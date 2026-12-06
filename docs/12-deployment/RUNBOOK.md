# Runbook

Stage: 8 — Quality and Deployment Planning
Scope: the operational procedures an operator follows day to day — promotion, rollback,
restore, migration, key rotation, and the alert responses of `MONITORING.md` §3. Each
procedure is written as a checklist with a verification step, so a run is either complete or
explicitly not.
Related: `DEPLOYMENT.md`, `DATABASE-MIGRATION.md`, `BACKUP-RESTORE.md`, `MONITORING.md`,
`INCIDENT-RESPONSE.md`.

## 1. Promote to Production

1. Confirm the release candidate tag and the staging DV-* rows of `DEPLOYMENT.md` §5 are green.
2. Take the pre-migration snapshot (`BACKUP-RESTORE.md` §2).
3. Apply the pending migrations (`DATABASE-MIGRATION.md` §4) and verify the schema.
4. Deploy the build to prod; verify `GET /api/v1/health`.
5. Smoke the student path: dashboard, one module, one simulation, one assessment attempt.
6. Record the promotion in the ops log with the commit id and DV-07 timing.

## 2. Rollback

| Case | Action | Verify |
| :--- | :--- | :--- |
| Application regression | Redeploy the previous Vercel build | Health + smoke green; no forward schema change made |
| Schema mismatch | Apply the forward-only corrective migration, then redeploy | Schema idempotency test green |
| Data loss suspicion | Restore from the pre-migration snapshot to a new branch, verify, promote | Restore procedure §3 steps 1–3 |

Rollback never includes a destructive schema statement (`DATABASE-MIGRATION.md` §3).

## 3. Restore

Follow `BACKUP-RESTORE.md` §3 exactly: target artifact → restore to a new branch → verify →
promote → log. Time target RTO ≤ 1 hour.

## 4. Key Rotation

1. Inject the new key in the environment (`ENVIRONMENT-VARIABLES.md` §4) without touching
   code or the repository.
2. Redeploy the environment; verify one signed-in session and one AI call.
3. Record the rotation in the ops log; confirm no client bundle carries the old or new value
   (`SEC-SECR-02`).

## 5. Alert Responses

| Alert | Procedure | Escalation |
| :--- | :--- | :--- |
| AI-ALERT-01 (failure spike) | Inspect `ai_calls` outcomes for the window; switch provider via `AI_PROVIDER_ACTIVE` if a single provider degrades | > 15 min → `INCIDENT-RESPONSE.md` §3 P1 |
| AI-ALERT-02 (quota) | Confirm `ai_quotas`; inform the teacher; do not raise the limit without the owner | — |
| PERF-ALERT-01 (TTFB) | Check provider latency vs app latency; verify the fallback path serves | > 30 min → P1 |
| ERR-ALERT-01 (5xx) | Correlate by `request_id`; restore from the last good build if a regression | > 15 min → P1 |
| DB-ALERT-01 (migration failed) | Abort promotion; restore the pre-migration snapshot | immediate → P1 |
| DB-ALERT-02 (size growth) | Review retention purge (`DATA-LIFECYCLE.md` §5); schedule the purge | — |

## 6. Weekly Checks

| Check | Procedure |
| :--- | :--- |
| Backups | Confirm the weekly export artifact exists and its checksum matches the log |
| Retention purge | Dry-run the purge script; apply on the dev branch only until M13's drill verifies it |
| Alerts triage | Review the alert log; every alert has a runbook entry or is a runbook defect |
| AI usage | Review `FR-ADMIN-004` usage view against the budget (`AI-COST-AND-RATE-LIMIT.md` §3) |

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-06