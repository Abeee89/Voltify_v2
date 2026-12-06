# Monitoring

Stage: 8 — Quality and Deployment Planning
Scope: what the platform observes, where the signals live, and the dashboards and alerts that
turn them into action. The application-log contract is `SDD.md` §11 and `SECURITY-CHECKLIST.md`
§10 (no secrets, answers or chat text in logs); the AI observability contract is
`AI-EVALUATION-PLAN.md` §2 (`NFR-OBS-001` / SM-15).
Related: `RUNBOOK.md`, `INCIDENT-RESPONSE.md`, `PERFORMANCE-PLAN.md`, `DEPLOYMENT.md`.

## 1. Signals

| Signal | Source | Field set | Retention |
| :--- | :--- | :--- | :--- |
| AI call log | `ai_calls` | provider, model, prompt version, input/output tokens, latency, outcome (`AI-EVALUATION-PLAN.md` §2) | 1 year (`DATA-LIFECYCLE.md` §3) |
| Application log | `platform/obs` | `request_id`, level, module, duration; no body/answer/chat/secrets (`SEC-AUDIT-04`) | 30 days rolling |
| Audit log | `audit_logs` | actor, actor role, entity, `request_id`, action, metadata (no secrets) | 2 years |
| Runtime health | `GET /api/v1/health` | `{ ok, data: { status, version, commit } }` (`SEC-SC-05`) | probe, no store |
| Performance | Lighthouse + frame trace + export timing | P-01..P-04 of `PERFORMANCE-PLAN.md` | per-run report |

## 2. Dashboards

| Dashboard | Builds from | Shows | Alert on |
| :--- | :--- | :--- | :--- |
| AI usage | `ai_calls`, `ai_quotas` | per-provider requests, tokens, failures, quota state (`FR-ADMIN-004`) | quota exhaustion, failure-rate spike, P-03 breach |
| Error rate | app log | `5xx` by module, correlated by `request_id` | rate above 1 % over 5 minutes |
| Latency | app log + `ai_calls` | p50/p95 of page loads, tutor TTFB, export duration | P-03 p95 > 3 s sustained |
| Database | Neon branch metrics | connections, slow queries, branch size | slow-query count, size growth |
| Deployment | Vercel + neon | deploy status, migration applied, promotion step | failed migration or deploy |

## 3. Alert Rules

| Alert | Condition | Channel | Severity |
| :--- | :--- | :--- | :--- |
| AI-ALERT-01 | `ai_calls` failure rate > 5 % over 5 min | ops chat + email | high |
| AI-ALERT-02 | Quota exhausted for a class | ops chat | medium |
| PERF-ALERT-01 | P-03 p95 > 3 s sustained 10 min | ops chat | high |
| ERR-ALERT-01 | `5xx` rate > 1 % over 5 min | ops chat | high |
| DB-ALERT-01 | Migration failed on a branch | ops chat + email | critical |
| DB-ALERT-02 | Database size growth > 20 % in a week | ops chat | medium |

An alert that fires without a corresponding runbook entry is a defect in the runbook and is
added within the same week (`INCIDENT-RESPONSE.md` §4).

## 4. Observability Honesty Rules

- Every AI call carries the six fields or it is a defect (SM-15 query returns zero rows
  missing a field).
- Logs hold identifiers and timings only (`SEC-AUDIT-04`); a log line containing a secret, an
  answer or chat text is a security finding at the next milestone.
- `request_id` correlates the HTTP response, the app log line and the audit row
  (`SEC-AUDIT-05`).

## 5. Ops Log

A dated ops log records: promotions and their DV-* rows, migrations applied, backups and
restores taken, key rotations (`ENVIRONMENT-VARIABLES.md` §4), alerts triaged and their
resolutions. The log is the change history of operations and is reviewed at each G11 closure.

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-06