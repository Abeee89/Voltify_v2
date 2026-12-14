# C01-03 — Credential Reset and Change

Stage: 5 — Implementation (chapter record, not a milestone closure report)
Scope: chapter C01-03 of milestone M01 (`CHAPTER-MAP.md`), its task T01-006, and the files it owns:
`platform/auth/opaque-token.ts`, `modules/identity/{schema,throttle,policy,service,index}.ts`, the
`verifications.identifier` correction in `platform/db/schema/index.ts` with migration
`0002_faithful_joshua_kane`, and the test trees (`tests/unit/identity/{credential-schema,opaque-token}.test.ts`,
the reset-request block of `tests/unit/identity/throttle.test.ts`, `tests/integration/identity-credential.test.ts`).
It does not close M01: C01-04 (classes) and C01-05 (admin lifecycle and screens) remain, and no M01
acceptance criterion is signed off here.
Related: `docs/10-tasks/milestones/M01/{CHAPTER-MAP,IMPLEMENTATION-PLAN,TASK-BREAKDOWN,TEST-PLAN}.md`,
`docs/04-api/{API-SPEC,AUTH-RBAC,API-ERROR-HANDLING}.md` §3, §5, §7, §10,
`docs/03-data/{DATABASE-DESIGN,DATABASE-CONSTRAINTS,DATA-DICTIONARY}.md` §2, §8,
`docs/10-tasks/IMPLEMENTATION-LOG.md` entry L-006.

## 1. Deliverables

| File | State | Content |
| :--- | :--- | :--- |
| `platform/auth/opaque-token.ts` | new | `OPAQUE_TOKEN_BYTES = 32`, `mintOpaqueToken()` (256 bits, base64url, 43 characters), `digestOpaqueToken()` (SHA-256 hex through `sha256Hex`) — the token the reset link carries and the only value the database stores |
| `platform/config/limits.ts` | extended | `resetTokenMinutes: 15`; the file comment now names the two counter tables (`login_attempts`, `verifications`) and C01-03 |
| `platform/db/schema/index.ts` | corrected | `verifications.identifier` is `citextColumn('identifier').notNull()`, matching `DATA-DICTIONARY.md` §2 (F-120) |
| `platform/db/migrations/0002_faithful_joshua_kane.sql` + `meta/0002_snapshot.json` | new, corrected | the generated `ALTER COLUMN … SET DATA TYPE citext` with its `USING` clause corrected by hand (F-121); journal entry `idx: 2` |
| `modules/identity/schema.ts` | extended | `IDENTIFIER_MAX_LENGTH`, `RESET_MIN_LENGTH`/`RESET_MAX_LENGTH`, `resetRequestSchema`, `resetConfirmationSchema`, `changeCredentialSchema`, the `SecretPolicy` type and `nextSecretProblem(policy, secret)` — the per-role floor both write paths call |
| `modules/identity/throttle.ts` | extended | `RESET_REQUEST_THROTTLE` (3 / hour / hour), `resetRequestCounters` (counts `verifications` rows of the identifier in the last hour), `assertResetRequestAllowed`; the shared window arithmetic was factored into `countersOf(timestamps)` so sign-in and reset count the same way |
| `modules/identity/policy.ts` | extended | `RESET_CREDENTIAL_PATH = '/reset-sandi'`, `requireSessionActor(headers, { allowDuringCredentialChange })` — the seam for the one write a flagged session may still perform; `requireSession` now delegates to it |
| `modules/identity/service.ts` | extended | OP-AUTH-04 `requestReset`, OP-AUTH-05 `confirmReset`, OP-AUTH-06 `changeCredential`, plus `credentialHashOf` |
| `modules/identity/index.ts` | extended | the three operations, `requireSessionActor`, both route constants, the throttle rule, the three schemas and `nextSecretProblem` |
| `tests/unit/identity/credential-schema.test.ts` | new | 12 cases: the reset-request identifier (trim, case, both ends of the frozen range), the token boundary, and `nextSecretProblem` per role |
| `tests/unit/identity/opaque-token.test.ts` | new | 4 cases: 256 bits, no repeat, the transport bound, only the digest is stored |
| `tests/unit/identity/throttle.test.ts` | extended | 3 cases for the reset-request rule (third request allowed, fourth refused, the window slides) |
| `tests/integration/identity-credential.test.ts` | new | OP-AUTH-04, I-104, I-105, I-106 against the disposable branch, self-skipping without `DATABASE_URL`/`AUTH_SECRET` |
| `docs/{02-architecture,05-ux}` | extended | `PROJECT-STRUCTURE.md` §1 names `/reset-sandi` and `/ganti-sandi`; `SITEMAP.md` §1/§3 carries both rows and the `OP-AUTH-04` form; `USER-FLOW.md` UF-13 names the screens; `MODULE-MAP.md` §3 lists the new surface (F-110) |

## 2. Decisions

| Decision | Reason |
| :--- | :--- |
| A reset request writes a `verifications` row for an unknown identifier too | The three-per-hour count and the `accepted: true` answer are then identical for a known and an unknown identifier, so the endpoint cannot enumerate accounts; the row is worthless because no account can ever confirm it |
| `confirmReset` validates token, expiry and the role floor **before** hashing, then claims the row inside the transaction | A refused confirmation costs no Argon2id pass and never burns the token; the claim predicate (`used_at IS NULL AND expires_at > now`) is the only authority on single use, so two concurrent confirmations cannot both succeed |
| `confirmReset` revokes **every** session of the account (`revoked_at = now()`, not `DELETE`) | `A-06`; the row stays as the audit trail the guard already reads |
| `confirmReset` sets `must_change_credential` as well | The secret that was just installed travelled through a channel the chapter cannot secure (F-118), so the account must replace it at the next sign-in |
| `changeCredential` answers `VALIDATION_FAILED { current }` for a wrong current secret | The catalogue has no credential-mismatch code (F-122); `AUTH_REQUIRED` would eject a signed-in caller and `FORBIDDEN` is not true |
| `changeCredential` answers only `{ ok: true }` | The frozen response of OP-AUTH-06 carries no redirect; the screen resolves the destination with `homePathForRole` from the same session (F-123) |
| `changeCredential` clears the flag and moves `reset_required` to `active` in two guarded updates | `users_reset_flag_consistency` forbids `status = 'reset_required'` with the flag false, so the status update must follow the flag update inside one transaction |
| `verifications.identifier` is `citext` with a hand-written `USING` cast | The dictionary declares `citext` (F-120) and drizzle-kit emits `"undefined"."citext"` for a `customType` column inside an `ALTER` (F-121); applying the generated statement fails, applying the corrected one succeeds |

## 3. Test Evidence

Unit rows: `TEST-PLAN.md` registers `U-101..U-106` only, so the C01-03 files are supporting
coverage for T01-006 rather than new identifiers (the plan is frozen). Chapter rows of the M01 plan
are `I-104`, `I-105` and `I-106`; `OP-AUTH-04` has no integration row of its own and is proven by the
first scenario of `identity-credential.test.ts`.

| Row | What it proves | Result |
| :--- | :--- | :--- |
| `tests/unit/identity/credential-schema.test.ts` | reset request trims and keeps case, both ends of the frozen length range, the token boundary is a transport bound only, `nextSecretProblem` accepts a six-digit PIN for a student and refuses it for staff | PASS (12 tests) |
| `tests/unit/identity/opaque-token.test.ts` | 256 bits, base64url, no repeat, only the lowercase hex SHA-256 is stored | PASS (4 tests) |
| `tests/unit/identity/throttle.test.ts` (C01-03 block) | three requests in the window pass, the fourth is `RATE_LIMITED`, the window slides | PASS (3 tests) |
| OP-AUTH-04 | three requests per identifier per hour for a known and an unknown identifier, `accepted: true` both times, no row on the refusal, the row's lifetime is fifteen minutes, the requested token is nowhere in the table | PASS |
| I-104 (A-06) | the first confirmation revokes every session and sets the flag while `status` stays `active`; the second confirmation of the same token fails and changes nothing; an expired, never-issued or too-weak confirmation burns nothing | PASS |
| I-105 (A-07) | the change ends the other device and keeps the caller signed in; each refusal leaves the hash and both sessions intact | PASS |
| I-106 (A-08) | the flag blocks `requireRole` with `FORBIDDEN` and lets the change through; four refusals (wrong current, weak next, same next, missing field); the PIN change clears the flag and leaves exactly one live session | PASS |
| I-101..I-103, I-105 (C01-02) | unchanged and re-run together with the new file | PASS |
| simulate A-08 guarded operation | the guarded operation is `action:assessment.startAttempt`, which belongs to M05 | NOT RUN (owning milestone); M01 asserts the gate through `requireRole` |
| E-101, E-102, E-104 | the journeys this chapter makes possible need the screens of C01-05 | NOT RUN |

Commands, final state:

| Command | Result |
| :--- | :--- |
| `npm run typecheck` | exit 0 |
| `npm run lint` | exit 0, no problems |
| `npm run test:unit` | 26 files / 160 tests PASS (24 / 141 before the chapter) |
| `npm run test:integration` with `DATABASE_URL` and `AUTH_SECRET` | 4 files / 13 tests PASS against the disposable Neon branch |
| `npm run test:integration` without them | 2 files / 4 tests PASS, 2 files / 9 tests skipped — the shape CI runs |
| `npm run db:migrate` | applied `0002_faithful_joshua_kane`; `information_schema` reports `identifier` as `citext`; `drizzle.__drizzle_migrations` holds three rows |
| `npm run db:generate` | "No schema changes, nothing to migrate" |
| branch inspection after the run | `users`, `accounts`, `sessions`, `verifications`, `login_attempts` all zero rows |

## 4. Findings

| ID | Finding | State |
| :--- | :--- | :--- |
| F-110 | `CHANGE_CREDENTIAL_PATH = '/ganti-sandi'` was an invented route | CLOSED — both routes now exist in `PROJECT-STRUCTURE.md` §1, `SITEMAP.md` §1/§3 and `USER-FLOW.md` UF-13, so no page binds to an undocumented path |
| F-118 | No mail or SMS provider is approved in M01, so `requestReset` mints a token that no channel delivers | OPEN — the operation writes the row and drops the plaintext; the integration test issues the row directly, standing in for the future notification chapter. Adding a provider is a milestone decision, not a chapter one |
| F-120 | `verifications.identifier` was `text` although `DATA-DICTIONARY.md` §2 declares `citext` | CLOSED — schema, migration and snapshot agree; the applied branch reports `citext` |
| F-121 | `drizzle-kit generate` writes `"undefined"."citext"` for a `customType` column inside an `ALTER COLUMN … SET DATA TYPE` | RECORDED — the generated file was corrected by hand to `SET DATA TYPE citext USING "identifier"::citext`. Any future `citext` change needs the same review; the generator prints a valid statement for `CREATE TABLE` only |
| F-122 | The catalogue has no code for a wrong current secret on a signed-in request | RECORDED — answered as `VALIDATION_FAILED` with `fields.current`; `AUTH_REQUIRED` would end the session the caller is using |
| F-123 | OP-AUTH-06's frozen response carries no redirect, although the screen must leave | RECORDED — the screen resolves `homePathForRole(role)` from the same session; no server change needed |
| F-111 | Migration filenames repeat the `0001_` prefix while `_journal.json` increments `idx` | RECORDED — unchanged; `0002_faithful_joshua_kane` is the third migration and its journal entry is the generator's, untouched |
| F-115 | An unknown identifier answers faster than a wrong secret at sign-in | OPEN (C01-02) — unchanged by this chapter: `requestReset` is uniform in body and in rows, and `confirmReset` refuses an unknown token before any hashing |

## 5. Security Notes

- No plaintext token reaches the database: `requestReset` stores `sha256(token)` and drops the raw
  value; `confirmReset` digests the presented token before the lookup. The test asserts the raw
  token appears in no column of the row.
- Refusals cost nothing: an unknown, used or expired token is refused before the role floor and
  before hashing, so neither the token nor a hash work is a resource an attacker can spend.
- The reset request cannot enumerate accounts: one row, one body, one timing-independent answer for
  a known and an unknown identifier, bounded to three per identifier per hour.
- `confirmReset` and `changeCredential` both end the sessions they replace: every session of the
  account after a reset, every other session after a change. The claim predicate makes a token
  single-use without a lock.
- The flagged-session seam is `requireSessionActor(..., { allowDuringCredentialChange: true })`
  used by exactly one operation; `requireSession` and `requireRole` still refuse a flagged session
  with `FORBIDDEN`, so the gate is the default and the exception is explicit.
- The branch credentials the human supplied live in the shell environment for this run only; no
  environment file, fixture or documentation records them.

## 6. Known Issues

| ID | Issue | State |
| :--- | :--- | :--- |
| KI-1 | Continuous integration cannot run the identity scenarios: `.github/workflows/ci.yml` has no database secret, so the pipeline reports 9 skipped scenarios | BLOCKED (CI only) — locally they pass against the disposable branch; wiring `DATABASE_URL`/`AUTH_SECRET` as repository secrets is the remaining step |
| KI-2 | A requested reset token has no delivery channel | OPEN (F-118) — the row is written and the link is not sent; the flow cannot be exercised end to end until a notification chapter exists |
| KI-3 | `simulate A-08`'s guarded operation is `action:assessment.startAttempt` | NOT RUN (M05) — M01 proves the gate through `requireRole`/`requireSession`, which is what I-106 asserts |
| KI-4 | No screen exists for either route: the `/masuk` "Lupa kata sandi" form, `/reset-sandi` and `/ganti-sandi` are documented but not built | NOT RUN (C01-05, T01-009) — the operations and the routes are named so the screens bind to a contract |
| KI-5 | `0002_faithful_joshua_kane.sql` is a hand-corrected generated file | RECORDED (F-121) — never regenerate it without re-applying the `USING` clause |

## 7. Remaining Work

1. Wire the disposable branch into CI as repository secrets so the identity rows stop being skipped,
   and record the branch's ownership (KI-1, KI-2 of the C01-02 report).
2. C01-04 (T01-007): the classes module on top of the guards, with I-108/I-109.
3. C01-05 (T01-008..T01-011): the admin lifecycle, the two sign-in screens, `/gabung` and the seeds,
   which also build the pages for `/reset-sandi` and `/ganti-sandi` (KI-4).
4. A notification chapter owns the delivery of the reset token (F-118); until then the reset is a
   server operation with a tested contract and no transport.
5. Prompt 14 at M01 closure: the milestone test report must carry these rows with their final
   status; F-115, F-118 and F-121 stay open or recorded as above.

---

Status: DRAFT
Owner: Research Student
Last Updated: 2026-12-14