# Environment Variables

Stage: 8 — Quality and Deployment Planning
Scope: the environment variables of the platform, their owners, and the parity rule between
local, staging and production. Secrets are read only in the server-side configuration layer
(`platform/config`) behind the `server-only` marker (`SEC-SECR-01`); none may reach a client
bundle (`NFR-SEC-001` / SM-11).
Related: `DEPLOYMENT.md`, `docs/02-architecture/TECH-STACK.md` §4, `SECURITY-CHECKLIST.md` §7.

## 1. Variable Register

| Variable | Kind | Local | Staging | Prod | Read by |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `DATABASE_URL` | secret | dev branch URL | staging URL | prod URL | `platform/db` |
| `AUTH_SECRET` | secret | random dev value | generated | generated | `platform/auth` |
| `AI_PROVIDER_ACTIVE` | config | `stub` | selected provider | selected provider | `ai-core` registry |
| `AI_PROVIDER_API_KEY_<NAME>` | secret | none (stub) | provider key | provider key | `platform/ai/providers` |
| `AI_QUOTA_STUDENT_DAILY` | config | 10 | 10 | 10 | `ai-core` quota |
| `AI_QUOTA_CLASS_DAILY` | config | 100 | 100 | 100 | `ai-core` quota |
| `AI_FEEDBACK_MASTERY_THRESHOLD_PERCENT` | config | 75 | 75 | 75 | `ai-feedback` policy |
| `EXPORT_LIMIT_PER_HOUR` | config | 5 | 5 | 5 | export handler |
| `PUBLIC_SITE_URL` | config | `http://localhost:3000` | staging URL | prod URL | origin check, CSRF |
| `LOG_LEVEL` | config | `debug` | `info` | `warn` | `platform/obs` |
| `NEXT_PUBLIC_*` | — | none defined | none | none | — |

## 2. Rules

1. Every variable is validated at startup by the Zod schema of `platform/config/env.ts`; an
   invalid or missing required variable fails the build (fail-fast, never a silent default).
2. `NEXT_PUBLIC_` prefix is forbidden for secrets and for any value with a public prefix; a
   provider key variable never carries the prefix (`SEC-SECR-01`).
3. Environment files are ignored by git (`SEC-SECR-03`); the committed `.env.example` lists
   keys with placeholder values and no secrets.
4. The stub provider in local requires no key: `AI_PROVIDER_ACTIVE=stub` and the absence of a
   key is a valid configuration, keeping `PROJECT-STRUCTURE.md` §5's no-paid-provider rule.

## 3. Parity Rule

The set of variable names is identical across the three environments; only the secret values
and `PUBLIC_SITE_URL` differ. A promotion is blocked when `ENVIRONMENT-VARIABLES.md` §1 shows
a name present in one environment and missing in another (DV-07 gate in `DEPLOYMENT.md`).

## 4. Rotation

Rotating a provider key or `AUTH_SECRET` is a configuration change with no code change
(`SEC-SECR-05`): update the injected value, redeploy the environment, verify a signed-in
session and one AI call, and record the rotation in the ops log of `MONITORING.md` §5. A
rotated key is never written into the repository or a client bundle.

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-06