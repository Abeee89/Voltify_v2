# C01-01 — Platform DB and Auth Primitives

Stage: 5 — Implementation (chapter record, not a milestone closure report)
Scope: chapter C01-01 of milestone M01 (`CHAPTER-MAP.md`), its tasks T01-001 and T01-002, the
files it owns (`platform/db/`, `platform/config/`, `platform/auth/`, `.env.example`) and the
ADR-0004 capability check. It does not close M01: `modules/identity` (C01-02) is where
credentials, sessions, revocation and the throttle live, and no acceptance criterion of M01 is
signed off here.
Related: `docs/10-tasks/milestones/M01/{CHAPTER-MAP,IMPLEMENTATION-PLAN,TASK-BREAKDOWN,TEST-PLAN}.md`,
`docs/02-architecture/adr/ADR-0002-drizzle-neon.md`, `ADR-0004-authentication.md`,
`docs/04-api/AUTH-RBAC.md` §1–2, §7, `docs/03-data/{DATABASE-DESIGN,DATABASE-CONSTRAINTS,DATA-DICTIONARY}.md`,
`docs/12-deployment/ENVIRONMENT-VARIABLES.md` §1, `docs/10-tasks/IMPLEMENTATION-LOG.md` entry L-004.

## 1. Deliverables

| File | State | Content |
| :--- | :--- | :--- |
| `platform/db/client.ts` | new | `server-only`; `neonConfig.fetchConnectionCache = true`; `new Pool({ connectionString: getEnv().DATABASE_URL })`; `drizzle(pool, { schema })` exported as `db`, plus `type Db` (ADR-0002: the pooled string is the application's) |
| `platform/db/schema/index.ts` | new | M01 schema: `citext` custom type, `user_role` / `user_status` enums, `users`, `accounts`, `sessions`, `verifications`, `login_attempts`, `academic_years`, `subjects`, `classes`, `class_codes`, `class_enrollments` |
| `platform/db/migrations/0001_lively_loki.sql` + `meta/` | new | the generated migration for the schema above, one journal entry (`idx: 0`) |
| `platform/config/env.ts` | extended | `SESSION_STUDENT_DAYS` (default 30), `SESSION_TEACHER_DAYS` (7), `SESSION_ADMIN_HOURS` (8) |
| `platform/config/limits.ts` | new | `limits` — 5 failures / 10-minute window / 10-minute lock, 3 reset requests per hour, 10 joins per hour (`AUTH-RBAC.md` §7, `API-SPEC.md` §4), as `const` |
| `platform/auth/session-lifetime.ts` | new | per-role lifetime seconds, `sessionExpiresAt`, `sessionCookieMaxAgeSeconds`; pure, type-only import |
| `platform/auth/server.ts` | new | the `betterAuth` instance: Drizzle adapter, field mapping, per-role expiry hook, `__Host-sid` cookie, username plugin, `nextCookies` |
| `platform/auth/client.ts` | new | `createAuthClient` from `better-auth/react` with the username client plugin; `signIn`, `signOut`, `useSession` |
| `.env.example` | extended | the three `SESSION_*` keys with their defaults and the `AUTH-RBAC.md` §7 citation |
| `package.json` / `package-lock.json` | extended | exact pins `drizzle-orm@0.45.4`, `@neondatabase/serverless@1.2.2`, `better-auth@1.7.30` |

Tests added or updated: `tests/unit/platform/session-lifetime.test.ts` (U-102, 4 tests),
`tests/unit/platform/auth-schema-mapping.test.ts` (T01-002 evidence, 4 tests),
`tests/unit/platform/env.test.ts` (U-101, 2 tests, plus the three session defaults in U-002),
`tests/unit/governance/env-example.test.ts` (key-set parity for the three new keys).

## 2. Configuration Decisions

| Decision | Reason |
| :--- | :--- |
| `drizzle-orm/neon-serverless` + `@neondatabase/serverless` `Pool` | ADR-0002; `drizzle.config.ts` keeps the direct string for the CLI only |
| `better-auth/minimal` | the full entry pulls Kysely; the Drizzle adapter needs no query builder of its own |
| Drizzle model map `{ user: users, session: sessions, account: accounts, verification: verifications }` | Better Auth models are singular, the M01 tables are plural |
| `advanced.database.generateId = () => crypto.randomUUID()` | every M01 primary key is `uuid`; Better Auth's default id is a random string the column would reject |
| `advanced.useSecureCookies: false` + `cookies.session_token.name = '__Host-sid'` | Better Auth prepends `__Secure-` to its cookie names when it considers itself secure, which would produce `__Secure-__Host-sid`; with the prefix suppressed, better-call's serializer sees the `__Host-` name and forces `Secure`, `Path=/`, no `Domain` |
| `session.expiresIn = sessionCookieMaxAgeSeconds(env)` (the longest, 30 days) | one global value exists; the cookie must not expire before the row, because the row is what validation reads |
| `databaseHooks.session.create.before` writes the role's `expires_at` | per-role lifetimes (30 d / 7 d / 8 h); an unreadable role fails closed to the shortest (admin) |
| `session.disableSessionRefresh: true` | a refresh would rewrite `expires_at` with the global value and give an admin a 30-day session |
| No `session.cookieCache` | enabled only for stateless setups; with a database it is off, so every `getSession` reads the row and revocation is immediate (`FR-AUTH-004`) |
| `rateLimit: { enabled: false }` | `AUTH-RBAC.md` §2 / R-103 require persisted counters in `login_attempts`; in-memory counters do not exist across serverless instances. C01-02 owns the throttle |
| No `emailAndPassword.password` hooks | Argon2id is C01-02 (F-103) |
| `advanced.database.validateSchema: false` | required, not cosmetic: `ctx.checkSchema()` throws `SchemaMismatchError` for the eight columns M01 deliberately omits (F-104) |

## 3. Capability Check (T01-002, ADR-0004)

ADR-0004 asks whether Better Auth's username capability covers a non-email identifier with a
custom hash policy, and requires a thin credential adapter in `platform/auth` only if it does not.

| Question | Evidence | Conclusion |
| :--- | :--- | :--- |
| Does a user row with `email = null` authenticate by identifier? | a probe built `betterAuth` on `memoryAdapter` with the username plugin, seeded a user with `email: null` and a `credential` account, then called `auth.api.signInUsername` — it succeeded with `userEmail: null`; a wrong secret returned `UNAUTHORIZED Invalid username or password` | yes |
| Is the hash policy pluggable? | the same probe's `emailAndPassword.password.hash` / `verify` were invoked on every attempt | yes — Argon2id is a configuration seam, not a fork |
| Are role and status visible on the session? | `user.additionalFields` for `role`, `status`, `mustChangeCredential` appeared on the sign-in response | yes |
| Is the per-role `expires_at` honoured? | `databaseHooks.session.create.before` returning `{ data: { ...session, expiresAt } }` produced a 168-hour row while `session.expiresIn` was 60 s | yes |
| Is the contracted cookie emitted? | `__Host-sid=…; Max-Age=2592000; Path=/; HttpOnly; Secure; SameSite=Lax` — byte-for-byte the `AUTH-RBAC.md` §2 row | yes |
| Does the M01 schema satisfy the credential flows? | `tests/unit/platform/auth-schema-mapping.test.ts` drives the shipped `platform/auth/server.ts` and reads the rendered SQL: `sessions.token_hash`, `users.username_nisn`, `accounts.user_id`/`provider_id`/`account_id`, and a session insert naming only existing columns | yes |

**Result: no credential adapter is needed.** R-101 does not materialize. The `platform/auth`
boundary stays worth keeping for one reason unrelated to the capability check — see F-102.

## 4. Verification Evidence

Every row was executed in this session on Node v24.13.1 / npm 11.8.0, Windows, repository root.

| Step | Command | Observed | Status |
| :--- | :--- | :--- | :--- |
| typecheck | `npm run typecheck` | exit 0, no diagnostics | PASS |
| lint | `npm run lint` (eslint over `app components modules platform tests`) | exit 0, 0 problems | PASS |
| unit | `npm run test:unit` | 20 files, 107 tests passed | PASS |
| integration | `npm run test:integration` | 2 files, 4 tests passed (I-001 import boundary intact) | PASS |
| migration drift | `npx drizzle-kit generate` | "No schema changes, nothing to migrate" | PASS |
| schema mapping | `npx vitest run tests/unit/platform/auth-schema-mapping.test.ts` | 4 tests passed | PASS |
| cookie contract | probe: `signInEmail` on `memoryAdapter` with the shipped `advanced.cookies` block | `__Host-sid=…; Max-Age=2592000; Path=/; HttpOnly; Secure; SameSite=Lax` | PASS |
| per-role expiry | probe: `databaseHooks.session.create.before` + teacher role | row expiry 168.00 h while `session.expiresIn` was 60 s | PASS |
| capability | probe: `signInUsername` for `email: null` | authenticated; wrong secret refused | PASS |
| migrations applied | `npm run db:migrate` against a Neon branch | no `DATABASE_URL` in this environment | NOT RUN |
| DB connectivity | `platform/db/client.ts` against a live Neon branch | requires the same credential | NOT RUN |

The throwaway probe files (`.probe-r101.cjs`, `.probe-b.cjs`, `.probe-c.cjs`) are deleted; the
schema-mapping assertion was promoted to the permanent test in §3.

## 5. Acceptance Mapping

| Criterion (`CHAPTER-MAP.md` C01-01) | State |
| :--- | :--- |
| DB client connects | PARTIAL — module, pool and typed `db` exist and typecheck; a live connection is unverified because this environment has no `DATABASE_URL` |
| env schema validates DB and AUTH vars | PASS — U-101: a missing `DATABASE_URL` or `AUTH_SECRET` throws `EnvError` naming the key and no value |
| env schema validates the three session lifetimes | PASS — U-102 and the U-002 defaults (30 / 7 / 8) |
| Better Auth capability check resolved, adapter written if needed | PASS — resolved with no adapter (§3) |
| T01-002: the capability finding is recorded | PASS — this report, §3 and §6, plus the permanent regression test |

## 6. Findings

| ID | Finding | Action |
| :--- | :--- | :--- |
| F-101 | The username plugin covers the non-email student identifier with a pluggable hash policy, so ADR-0004's conditional credential adapter is unnecessary | RESOLVED — recorded here and guarded by `tests/unit/platform/auth-schema-mapping.test.ts` |
| F-102 | Better Auth mints an opaque session token but stores it **raw** and compares the cookie against that value. `AUTH-RBAC.md` §2 requires only the SHA-256 digest in `sessions.token_hash` | OPEN — C01-02 (T01-003/U-103) must digest at rest. `platform/auth/server.ts` maps logical `token` onto `token_hash`, so the column name is already the contract's; the digest hook is the remaining work. Until then the column holds a plaintext token, which is a security-contract deviation and must not reach a deployment |
| F-103 | `emailAndPassword.password` is unset, so Better Auth's default hasher (scrypt) is active; the contract requires Argon2id | OPEN — C01-02 (U-106). No Argon2 library is an approved dependency yet, so nothing was installed here. The seam is the two `password` hooks |
| F-104 | Better Auth's expected schema has eight columns the M01 data design has no place for — `user.emailVerified`, `user.image`, `account.accessToken`, `account.refreshToken`, `account.idToken`, `account.accessTokenExpiresAt`, `account.refreshTokenExpiresAt`, `account.scope`. `ctx.checkSchema()` raises `SchemaMismatchError` with exactly these findings, so `advanced.database.validateSchema: false` is required | CLOSED for C01-01 — M01 is credential-only: no email verification, no avatars, no OAuth. `requireEmailVerification` must stay off and no code may filter on those fields; the four operations a sign-in performs are proven to resolve (§3) |
| F-105 | `customType<{ data: string }>` failed `tsc` (`fromDriver` is typed `(value: unknown) => string`) | FIXED — the custom type now declares `driverData: string`; `drizzle-kit generate` confirms the migration is unchanged |
| F-106 | `sessions.revoked_at` and the `revoked_at IS NULL` half of the `AUTH-RBAC.md` §2 validation predicate are not a Better Auth concept: `signOut` deletes the row | OPEN — acceptable for C01-02, whose `requireRole` reads the row itself (§3 of `AUTH-RBAC.md`). C01-02 must decide and record whether revocation sets `revoked_at` or deletes the row |
| F-107 | The generated migration references `"citext"` but emits no `CREATE EXTENSION "citext"` | OPEN — confirm the type exists on the target Neon database before the first `db:migrate` on a disposable branch |
| F-108 | `M01 TEST-PLAN.md` §1 has no unit row for "logical field resolves to an M01 column", so the strongest C01-01 regression test carries no U-ID | OPEN — propose adding the row when M01's plan set is next amended (approval needed; the plan set is frozen for this chapter) |

## 7. Out of Scope, Remaining

| Item | Owner |
| :--- | :--- |
| Apply `0001_lively_loki.sql` to a disposable Neon branch and run `platform/db/client.ts` against it | C01-02 or the first session with credentials |
| Argon2id hashing hooks (F-103), token digest at rest (F-102), `revoked_at` policy (F-106) | C01-02 (T01-003) |
| Throttle and lockout with persisted counters (`login_attempts`) | C01-02 (T01-005) |
| `requireRole` guard and the role matrix | C01-02 (T01-004) |
| `users.last_login_at` write on sign-in | C01-02 |
| `citext` extension confirmation (F-107) | first migration run |

---

Status: DRAFT
Owner: Research Student
Last Updated: 2026-12-14
