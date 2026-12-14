# C01-02 — Identity Module (Credentials, Sessions, Revocation, Throttle)

Stage: 5 — Implementation (chapter record, not a milestone closure report)
Scope: chapter C01-02 of milestone M01 (`CHAPTER-MAP.md`), its tasks T01-003, T01-004, T01-005 and
T01-012, and the files it owns: `modules/identity/`, `platform/auth/{digest,session-token,credential-hash,session-token-store}.ts`,
the extended `platform/auth/server.ts`, the counter-index migration and the two test trees
(`tests/unit/identity/`, `tests/integration/identity-signin.test.ts`). It also corrects two defects
of the C01-01 migration that only a real database can surface (F-107, F-116) — the first run of
`db:migrate` against a Neon branch rejected both. It does not close M01: C01-03 (credential reset
and change), C01-04 (classes) and C01-05 (admin lifecycle) remain, and no M01 acceptance criterion
is signed off here.
Related: `docs/10-tasks/milestones/M01/{CHAPTER-MAP,IMPLEMENTATION-PLAN,TASK-BREAKDOWN,TEST-PLAN}.md`,
`docs/04-api/{API-SPEC,AUTH-RBAC,API-ERROR-HANDLING}.md` §2, §3, §5, §7, §10, §12,
`docs/03-data/{DATABASE-DESIGN,DATABASE-CONSTRAINTS,DATA-DICTIONARY}.md` §2, §8,
`docs/10-tasks/IMPLEMENTATION-LOG.md` entry L-005.

## 1. Deliverables

| File | State | Content |
| :--- | :--- | :--- |
| `platform/auth/digest.ts` | new | `sha256Hex(value)` — the one digest function the session token and the throttle counters share |
| `platform/auth/session-token.ts` | new | `SESSION_TOKEN_BYTES = 32`, `mintSessionToken()` (base64url, 43 characters), `digestSessionToken`, `isSessionTokenDigest`, `normalizeSessionTokenKey` (idempotent for a value that is already a digest) |
| `platform/auth/credential-hash.ts` | new | `ARGON2ID_PARAMETERS` (m = 19 456 KiB, t = 2, p = 1 — the OWASP minimum), `hashCredential`, `verifyCredential` (answers `false` for a missing hash instead of throwing) |
| `platform/auth/session-token-store.ts` | new | `withSessionTokenDigest(factory)`, an adapter wrapper: `create` mints the token and stores its digest while returning the raw token to the cookie, and every `token` predicate and update is rewritten to a digest |
| `platform/auth/server.ts` | extended | `database: withSessionTokenDigest(drizzleAdapter(…))`; `emailAndPassword.password = { hash: hashCredential, verify }`; `session.additionalFields.revokedAt` (input: false) so the guard reads revocation in the same query as the session |
| `platform/db/schema/index.ts` | extended, corrected | `login_attempts_identifier_attempted_at_idx` on `(identifier_hash, attempted_at)`; `users_reset_flag_consistency` rewritten to valid SQL (F-116) |
| `platform/db/migrations/0001_lively_loki.sql` + `meta/0001_snapshot.json` | corrected | the same constraint expression, and `CREATE EXTENSION IF NOT EXISTS "citext"` before the tables that use it (F-107) |
| `platform/db/migrations/0001_rapid_la_nuit.sql` + `meta/` | new | the generated index migration, journal entry `idx: 1`, post-index snapshot |
| `modules/identity/schema.ts` | new | transport schemas of OP-AUTH-01/02 with Indonesian messages, `credentialFields` (one sentence per request field), the shared constants (`USERNAME_PATTERN`, `PIN_PATTERN`, `SECRET_*`, `EMAIL_MAX_LENGTH`); no `server-only`, because a client form imports the same limits |
| `modules/identity/throttle.ts` | new | `SIGN_IN_THROTTLE` (5 / 10 min / 10 min lock) and `SIGN_IN_IP_THROTTLE` (20 / 10 min / 10 min), `windowStart`, `throttleVerdict`, `digestIdentifier` (trim + case-fold + SHA-256), `hashIpAddress` (SHA-256 truncated to 16 hex), `clientIp`, `identifierCounters`, `addressCounters`, `assertSignInAllowed`, `recordLoginAttempt` |
| `modules/identity/policy.ts` | new | `Role`/`AccountStatus` from the enum values, `ROLE_HOME`, `SIGN_IN_PATH`, `STUDENT_SIGN_IN_PATH`, `CHANGE_CREDENTIAL_PATH`, `sessionSchema`, `actorFromSession`, `decideGuard`, `readSessionActor`, `requireRole`, `requireSession` |
| `modules/identity/service.ts` | new | OP-AUTH-01 `signInStudent`, OP-AUTH-02 `signInStaff`, OP-AUTH-03 `signOut`, plus `attemptSignIn`/`settleSignIn`/`dropSession` |
| `modules/identity/index.ts` | new | the module's public surface (service, guard, throttle, schemas) |
| `package.json` / `package-lock.json` | extended | exact pin `@node-rs/argon2@2.2.2` in `dependencies` |
| `tests/unit/identity/*.test.ts` | new | U-103 (6), U-104 (11), U-105 (12), U-106 (5) — 34 tests |
| `tests/integration/identity-signin.test.ts` | new | I-101, I-102, I-103, I-105 and the OP-AUTH-01..03 halves — 5 scenarios, all PASS against the branch |

## 2. Decisions

| Decision | Reason |
| :--- | :--- |
| The adapter wrapper mints the session token (`mintSessionToken`) instead of accepting the library's draw | Better Auth's `createSession` writes `token: generateId(32)` — 32 alphanumerics, a ~190-bit search space; a 256-bit base64url token is free here because the wrapper already owns the token path, and the cookie is signed from the raw value |
| Only the digest is stored, and every `token` predicate is digested on the way in | `DATABASE-DESIGN.md` §8 keeps only `sessions.token_hash`; the wrapper must therefore intercept `findOne`/`update`/`delete`, not just `create` |
| `ARGON2ID_PARAMETERS` is a literal in `credential-hash.ts` rather than a configuration value | the hash header self-describes m/t/p, so a later policy change only affects new hashes; a `Config`-typed import is impossible because the package declares `Algorithm` as an ambient `const enum`, which `isolatedModules` cannot read |
| `verifyCredential` returns `false` for a `null`/absent hash | the wrapper is reached for accounts without a credential row; a throw there would surface as `INTERNAL` instead of a credential failure |
| A wrong secret and an unknown identifier both answer `AUTH_REQUIRED` (`API-SPEC.md` §3) | non-disclosure; the service converts the library's `401` and ignores its message (`INVALID_USERNAME_OR_PASSWORD` / `INVALID_EMAIL_OR_PASSWORD`) |
| Only `statusCode === 401` counts as a credential failure | anything else is a real fault: an outage must never poison the throttle of the identifiers it touched, so it becomes `INTERNAL` and writes no attempt row |
| A locked identifier is refused before the secret is verified | the sixth attempt is `RATE_LIMITED` even when it carries the right secret; the response carries `retry_after_seconds` (`AUTH-RBAC.md` §7 / `API-SPEC.md` §12) |
| A success row resets the window | `identifierCounters` counts failures after `max(now - 10 min, last success)` — a user who signs in is not punished for earlier typos |
| An `inactive` account is refused after the credentials are verified, and the session it just created is deleted | `API-SPEC.md` §3: an inactive account is `FORBIDDEN`, not `AUTH_REQUIRED`; the credentials were right, so the answer reveals nothing new |
| `status === 'reset_required'` is *not* refused at sign-in | `A-08` needs the temporary-credential sign-in to reach `CHANGE_CREDENTIAL_PATH`; the flag becomes a `FORBIDDEN` only at the guard, unless the page opts in via `allowDuringCredentialChange` |
| The guard resolves the actor from the session row (`readSessionActor` → `actorFromSession`) rather than a second query | one query per request; `requireRole` is the only boundary, so `AUTH-RBAC.md` §5's "server-side RBAC" holds without a round trip |
| Sign-out deletes the session row | `T01-003` step 3, and `AUTH-RBAC.md` §2's "`A-07` logout makes the cookie inert"; `revoked_at` is written by C01-03/C01-05 and only read here |
| `sessions.revoked_at` is exposed to the library as `session.additionalFields.revokedAt` | the marker then arrives with the session the library already fetched, which keeps the guard at one query (F-106) |
| The window is a query over `login_attempts`, not a counter column | the frozen table is append-only (`DATABASE-DESIGN.md` §8) and `A-05` requires the rows to be retained; ordering by `attempted_at` with `limit(maxFailures + 1)` also avoids the driver's unusable `max()`/`min()` typing |
| `retry_after_seconds` is a string in `AppError.fields` | `fields` is `Record<string, string>`; the action layer renders it as a number for the client |
| `sessionSchema` uses `z.timestamp().nullish().transform(…)` | Zod 4 keeps an object key *required* when a union includes `z.undefined()`, which made `actorFromSession` return `undefined` for every live session (found by U-105 and fixed) |
| The identity module imports `server-only` transitively (`service` → `policy` → `platform/auth/server`) | one marker instead of four; `schema.ts` deliberately stays free of it so a form can import the limits |
| `@node-rs/argon2` (exact `2.2.2`) as the hashing provider | `AUTH-RBAC.md` §1 and `TEST-PLAN.md` U-106 require Argon2id but no approved document names a library; the alternatives (WASM, `hash-wasm`) trade native speed for portability, and the project runs on Node 24 on Vercel where the prebuilt native binding is available |
| `CREATE EXTENSION IF NOT EXISTS "citext"` is written into the first migration instead of a schema-declared extension | drizzle-kit 0.31 has no `pgExtension` in the schema; the alternative was a manual pre-migration step in the deployment runbook, which is easier to forget than a statement inside the migration that needs the type |

## 3. Test Evidence

Executed on 2026-12-14 on this workstation (Node v24.13.1, npm 11.8.0) against the disposable Neon
branch the human supplied (`DATABASE_URL` + `AUTH_SECRET` in the shell environment only; no
environment file in the repository was touched).

| Command | Result |
| :--- | :--- |
| `npm run typecheck` | PASS — exit 0, no diagnostics |
| `npm run lint` | PASS — exit 0, 0 problems (`eslint app components modules platform tests`) |
| `npm run test:unit` | PASS — 24 files / 141 tests, 141 passed, 0 failed (34 new) |
| `npx vitest run tests/unit/identity` | PASS — 4 files / 34 tests |
| `npm run db:migrate` (Neon branch) | PASS — exit 0, "migrations applied successfully!"; both migrations applied, `drizzle.__drizzle_migrations` holds 2 rows |
| `npm run test:integration` (no `DATABASE_URL`) | PARTIAL — 3 files / 9 tests: 4 passed, 5 skipped — the identity scenarios self-skip and the verbose runner names the reason (this is also what CI sees) |
| `npm run test:integration` (Neon branch) | PASS — exit 0, 3 files / 9 tests passed, 0 failed, 0 skipped |
| `npx drizzle-kit generate` (after the fixes) | PASS — "No schema changes, nothing to migrate" |
| Argon2id probe (`hashCredential`/`verifyCredential` parameters) | PASS — `$argon2id$v=19$m=19456,t=2,p=1$…`, 38.4 ms per hash, `true` for the right secret and `false` for a wrong one |
| Fixture hygiene probe (throwaway, deleted) | PASS — after the suite: 0 fixture users, 0 `login_attempts` rows, 2 applied migrations; the branch is left as the run found it |

| ID | What is proven | Result |
| :--- | :--- | :--- |
| U-103 | 256-bit random token; only the digest is stored and returned to no one; `findOne`/`update`/`delete` digest their predicate; the raw value never matches the stored one | PASS (6 tests) |
| U-104 | window start, verdict at 0–5 failures, `retry_after_seconds` (ceil), success resets, address rule, `RATE_LIMITED` shape with `fields.retry_after_seconds` | PASS (11 tests) |
| U-105 | actor resolution `{userId, role, status}`, `AUTH_REQUIRED` for missing/expired/revoked/inactive, `FORBIDDEN` for a wrong role and for the credential-change flag, `ROLE_HOME` | PASS (12 tests) |
| U-106 | Argon2id: same secret → different hashes, verify passes, wrong secret fails, no plaintext in the hash, verifier answers `false` for a missing hash | PASS (5 tests) |
| I-101 | A-01: a student session is `FORBIDDEN` on the teacher/admin surface; an inactive account is `FORBIDDEN` at sign-in and `AUTH_REQUIRED` at the guard | PASS (429 ms / 730 ms) |
| I-102 | A-04 guard half: no cookie and a garbage cookie are `AUTH_REQUIRED` (the sign-in redirect is the page chapter's) | PASS |
| I-103 | A-05: five failures lock the identifier, the sixth attempt is `RATE_LIMITED` with `retry_after_seconds` in `(0, 600]`, `login_attempts` keeps all five rows with no plaintext identifier, the window releases after ten minutes, and the success appends a `succeeded` row and sets `users.last_login_at` | PASS (2 803 ms) |
| I-105 | A-07: the row holds the SHA-256 of the cookie's token (the raw token is nowhere), `sessions.revoked_at` ends one device while the other keeps working, sign-out deletes its row and its cookie is dead | PASS (2 428 ms) |
| OP-AUTH-01/02/03 | student `→ /siswa` with a 30-day row, teacher `→ /guru` with a 7-day row, sign-out `→ /masuk` | PASS (502 ms) |
| I-104, I-106 | reset and change-credential flows | NOT RUN (C01-03) |
| I-107, I-108, I-109 | admin lifecycle, class ownership, enrollment idempotency | NOT RUN (C01-04/C01-05) |
| E-101, E-102, E-104 | sign-in, join and logout journeys | NOT RUN (page chapters + Playwright e2e) |

How the branch run was produced, and what the first attempt exposed:

1. `npm run db:migrate` reported `[✓] migrations applied successfully!` only after two
   defects were fixed. The first attempt exited 1 and, in a piped shell, its progress line hid the
   reason; applying the migrations through the driver the application uses
   (`drizzle-orm/neon-serverless/migrator` with `platform/db/client.ts`, in a throwaway probe that
   was deleted afterwards) surfaced them in order: `syntax error at or near "IMPLIES"` (F-116) and
   then `type "citext" does not exist` (F-107). Both are C01-01 artifacts, and both are invisible to
   `npx drizzle-kit generate` — it reported "No schema changes, nothing to migrate" for a constraint
   PostgreSQL cannot create. A generated migration is text, not a proof.
2. With the migration applied, the first integration run failed exactly one of five scenarios:
   `OP-AUTH-02` sent `password` where `signInStaff` (and `OP-AUTH-02`) take `secret`, so it exercised
   the validation path and the assertion caught it (F-117). The second run was 5/5, and the third
   (verbose) provided the timings above.

## 4. Findings

| ID | Finding | State |
| :--- | :--- | :--- |
| F-102 | Session token at rest (`C01-01` handed it over) | CLOSED — `withSessionTokenDigest` is in the production adapter path; U-103 drives it through `auth.$context.adapter`, and I-105 proves it against a real cookie: `sessions.token_hash` equals `sha256(token of the signed cookie)` and the raw token appears in no row |
| F-103 | Argon2id hashing | CLOSED — `emailAndPassword.password` hooks wired to `hashCredential`/`verifyCredential`; U-106 covers the policy, I-103 and OP-AUTH-02 the real sign-in path |
| F-106 | `sessions.revoked_at` read policy | CLOSED — read through `session.additionalFields.revokedAt` and enforced by `decideGuard`; I-105 sets the marker on one of two devices and the other keeps working |
| F-107 | The migration never created the `citext` extension, so `CREATE TABLE` failed with `type "citext" does not exist` | CLOSED — `CREATE EXTENSION IF NOT EXISTS "citext"` is the first statement of `0001_lively_loki.sql`; verified by applying the migration to the branch |
| F-110 | `CHANGE_CREDENTIAL_PATH = '/ganti-sandi'` is an invented route | OPEN — no approved document names the change-credential screen (`SITEMAP.md` lists `/masuk`, `/siswa/masuk` and the role homes only); C01-03 must confirm or replace it before a page binds to it |
| F-111 | Migration filenames repeat the `0001_` prefix (`0001_lively_loki.sql`, `0001_rapid_la_nuit.sql`) while `_journal.json` increments `idx` | RECORDED — drizzle-kit owns these names; left untouched, because hand-editing the journal is worse than a cosmetic prefix. A future chapter that regenerates twice in one milestone should check the journal rather than the filename |
| F-112 | `@better-auth/memory-adapter` implements `transaction` by handing the callback a **fresh** adapter over a `structuredClone` of the store, which the library then puts in async storage — so an outer adapter wrapper is bypassed for every write made inside an API call. The Drizzle adapter declares no transaction implementation, so `createAsIsTransaction` passes the adapter straight through and production uses the wrapper | RECORDED — a testing hazard for every future adapter wrapper: the invariant must be proven against the real adapter (I-105's cookie-to-`token_hash` equality) and cannot be inferred from an in-memory run. U-103 therefore calls `auth.$context.adapter` directly |
| F-113 | `T01-012` says "`login_attempts` unique per identifier+window", but the frozen design is an append-only table that retains every attempt (`DATABASE-DESIGN.md` §8, `A-05`) | CLOSED as a design decision — implemented as the *counting* key `login_attempts_identifier_attempted_at_idx`; a `UNIQUE` constraint would reject the second failure of the same window |
| F-114 | The catalogue sentence of `AUTH_REQUIRED` ("Sesi Anda telah berakhir…") is session-expiry-shaped, although `API-SPEC.md` §3 also assigns the code to a wrong secret | RECORDED — frozen wording; the sign-in screens (C01-05) own the caption shown next to a failed credential |
| F-115 | An unknown identifier answers measurably faster than a wrong secret: the library resolves the user before the hash hook runs, so no Argon2id verify happens | OPEN — the response body is identical (`AUTH_REQUIRED`, same message) and `AUTH-RBAC.md` §7 does not require uniform latency; if a later milestone does, the fix is a dummy verify inside a `signIn*` wrapper, not a change to the throttle |
| F-116 | `users_reset_flag_consistency` was written with an `IMPLIES` operator, which PostgreSQL does not have, so the first migration could not run anywhere (`42601`, `syntax error at or near "IMPLIES"`). `drizzle-kit generate` cannot catch it: it compares text and reported no drift | CLOSED — the check is now `(status <> 'reset_required') OR must_change_credential`, equivalent because both columns are `NOT NULL`; the schema, `0001_lively_loki.sql` and `meta/0001_snapshot.json` carry the same expression and `drizzle-kit generate` still reports no drift after the correction |
| F-117 | The `OP-AUTH-02` integration case first sent `password` where the operation takes `secret`, so it proved the transport schema and not the sign-in | CLOSED — corrected to `secret`; the case now asserts `redirect: '/guru'` and the 7-day row. Lesson for the remaining chapters: a validation refusal is indistinguishable from a credential refusal at a glance, so each sign-in case asserts the *outcome*, never just "it did not throw" |

## 5. Security Notes

- No plaintext identifier, PIN, password or session token is written by this chapter: the throttle
  stores `sha256(case-fold(identifier))` and a 16-hex truncated address hash; the session table
  stores `sha256(token)`. U-103, I-103 and I-105 assert both, the last one against a real cookie.
- The PIN and password limits (`6–32` digits for a student PIN, `8–128` characters for a staff
  password) are enforced on the transport schema and independently by `AUTH-RBAC.md` §1; the argon2
  header carries its own parameters.
- The guard is server-side by construction: `requireRole` reads the session row and the account's
  current `role`/`status`, so a role change or a deactivation takes effect on the next request,
  whatever the client holds.
- No API key, provider credential or hashing parameter is exposed to the client; the identity
  module's only client-facing import is `schema.ts`.
- The branch credentials the human supplied live in the shell environment for this run only; no
  environment file, fixture or documentation records them.

## 6. Known Issues

| ID | Issue | State |
| :--- | :--- | :--- |
| KI-1 | Continuous integration cannot run the identity scenarios: `.github/workflows/ci.yml` has no database secret, so `npm run test:integration` reports them as skipped there | BLOCKED (CI only) — locally they pass against the disposable branch; wiring `DATABASE_URL`/`AUTH_SECRET` as repository secrets (a disposable branch, never production) is the remaining step |
| KI-2 | The branch the suite ran against is a live database the human provided; nobody has recorded whether it is shared with other work | NOT RUN — `TEST-PLAN.md` §2 requires a disposable branch, and the suite deleted its fixtures, but the branch's ownership is outside this chapter |
| KI-3 | The throttle's window boundary is proven by unit tests and by an integration test that backdates the stored rows; the database clock itself is not exercised | PARTIAL — `attempted_at` defaults to `now()` in the database, so the rows carry the server's time, not the test's |
| KI-4 | `E-101`, `E-102`, `E-104` (the journeys this chapter makes possible) | NOT RUN — no sign-in screen exists yet (chapters T01-009/T01-010) |

## 7. Remaining Work

1. Wire the disposable branch into CI as repository secrets so the identity rows stop being skipped
   in the pipeline, and re-check KI-2 (that the branch is not shared with other work).
2. C01-03 (T01-006): the reset and change-credential flows, which write `revoked_at`, consume
   `verifications`, and confirm F-110's route.
3. C01-04 (T01-007) and C01-05 (T01-008, T01-009, T01-010, T01-011) as planned.
4. Prompt 14 at M01 closure: the milestone test report must carry these rows with their final
   status, and F-115/F-111 remain open or recorded as above.

---

Status: DRAFT
Owner: Research Student
Last Updated: 2026-12-14
