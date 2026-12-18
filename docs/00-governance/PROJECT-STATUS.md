# Project Status

Stage: 0–6 — Initialization, Discovery, Specification, Data Design, API and Security, UX and UI, AI and Simulation
Update rule: this file changes only at a stage transition or approval-gate decision. It is not
a progress log; per-chapter progress belongs to `docs/10-tasks/PROGRESS.md` once prompt `7`
creates it.

## 1. Engineering Stage Status (AGENTS.md §6)

| Stage | Name | Artifacts produced so far | Status |
| :--- | :--- | :--- | :--- |
| 0 | Initialization | `.gitignore`, `docs/00-governance/` (6 documents), `AGENTS.md`, `docs/` skeleton | APPROVED — 2026-12-05 |
| 1 | Discovery | `docs/01-discovery/` (9 documents) | APPROVED — 2026-12-05 |
| 2 | Specification | `docs/02-architecture/` (6 documents + 9 ADRs, G2 approved), `docs/03-data/` (8 documents, G3 approved), `docs/04-api/` (5 documents, G4 approved), `docs/11-quality/SECURITY-CHECKLIST.md` (G4 approved), `docs/05-ux/` (8 documents, G5 approved), `docs/06-ai/` (11 documents, G6 approved), `docs/07-simulation/` (5 documents, G7 approved) | APPROVED — G2, G3, G4, G5, G6 and G7 approved 2026-12-05 |
| 3 | Planning | `docs/08-workflow/` (8 diagrams), `docs/09-specifications/` (4 templates, + 8 simulation-spec instances 2026-12-07), `docs/10-tasks/` (5 documents) | APPROVED — G8 approved 2026-12-06 |
| 4 | Approval | nine of eleven gates closed (G1…G9); G10 raised for M00, others pending (§2) | IN PROGRESS |
| 5 | Implementation | M03 engine + harness (§5 M03 record); M03 C03-03 simulation UI (§5); M00 C00-01..C00-03 (§6 M00 record); M01 C01-01..C01-05; M02 C02-01..C02-05 (chapter reports in `docs/13-reports/`) | IN PROGRESS — M03 C03-01..C03-03 implemented (C03-03 on 2026-12-19), C03-04/C03-05 remain; M00/M01/M02 chapters implemented 2026-12-14/18, milestone closures pending; M02's migrations `0003`–`0005` remain unapplied in this checkout (KI-2) |
| 6 | Testing | `tests/unit/{engine,simulation,platform,governance,identity,classes,admin,learning,analytics}/` — 44 files / 291 tests; `tests/integration/` — 10 files / 57 tests; `tests/e2e/simulation/simulation-ui.spec.ts` — E-301..E-304; `.github/workflows/ci.yml` | IN PROGRESS — 291 unit tests green and 4 integration tests passed / 53 self-skipped under Vitest (2026-12-19); the integration rows run against a disposable Neon branch and self-skip without `DATABASE_URL`/`AUTH_SECRET`, which is what CI does today; C03-03's E-301..E-304 are written but NOT RUN without a seeded branch, the first push is pending and frame trace stays blocked |
| 7 | Code Review | M03 engine reviewed in working sessions | IN PROGRESS |
| 8 | Documentation Update | M03 specs and tracking updated (§5), including the C03-03 chapter report; M01 reports and tracking updated for C01-01..C01-05; M02 reports C02-01..C02-05 and the six `MODULE-SPEC-MOD-0N.md` instances; remaining docs follow the milestone | IN PROGRESS |
| 9 | Acceptance | none — M03 G4 not yet signed | NOT STARTED |
| 10 | Progress Update | M03 record below; M00 and M01 records below; full progress in `PROGRESS.md` | IN PROGRESS |

## 2. Approval Gates

| Gate | Question asked of the reviewer | Decision artifact | State |
| :--- | :--- | :--- | :--- |
| Discovery | Are the problem, users, requirements and curriculum mapping correct and complete? | `docs/01-discovery/PRD.md` and siblings | CLOSED — approved 2026-12-05 |
| Architecture | Does the SDD, its alternatives and its ADRs describe the system we will build? | `docs/02-architecture/SDD.md` and `adr/` | CLOSED — approved 2026-12-05 |
| Database design | Do the schema, constraints, indexes, lifecycle and seed plan protect answer keys, isolate classes and keep assessment history? | `docs/03-data/DATABASE-DESIGN.md` and siblings | CLOSED — approved 2026-12-05 |
| API and Security | Do the endpoint contracts enforce server-side RBAC and safe credential handling? | `docs/04-api/` and `docs/11-quality/SECURITY-CHECKLIST.md` | CLOSED — approved 2026-12-05 |
| UX and UI | Do the sitemap, the flows, the wireframes, the design system and the accessibility contract describe the interface we will build? | `docs/05-ux/` | CLOSED — approved 2026-12-05 |
| AI and Simulation | Do the AI architecture, provider strategy, tutor, feedback, RAG, prompts, guardrails, evaluation and cost plans describe the AI we will build? | `docs/06-ai/` | CLOSED — approved 2026-12-05 |
| Simulation | Do the engine, UI standard, validation plan and module inventory describe the simulations we will build? | `docs/07-simulation/` | CLOSED — approved 2026-12-05 |
| Complete planning review | Do the workflow diagrams, the specification templates and the M00–M15 milestone plan describe what we will build and in what order? | `docs/10-tasks/MILESTONE-ROADMAP.md` | CLOSED — approved 2026-12-06 |
| Final Planning | Are quality, deployment and milestone plans sufficient to start implementation? | `docs/11-quality/`, `docs/12-deployment/` | CLOSED — approved 2026-12-06 |
| G10 (M00) | Does the M00 plan (chapters, tasks, tests, acceptance criteria) describe the foundation we will build? | `docs/10-tasks/milestones/M00/` | OPEN — raised 2026-12-06, awaiting human decision |
Per-prompt gates G10 and G11 follow the same scheme and are enumerated in
`GOVERNANCE.md` §4.

## 3. Artifacts Present

| Path | Kind | Count | Status |
| :--- | :--- | :--- | :--- |
| `AGENTS.md` | normative rules | 1 | Pre-existing, unchanged |
| `0_Initialize Project.md` … `17_Simulation implementation workflow.md` | workflow prompts | 19 | Pre-existing, read-only |
| `Resume_Pengembangan_E-Learning_Dasar_Listrik_AI.md` | thesis design reference | 1 | Pre-existing, read-only |
| `docs/00-governance/` | governance | 6 | APPROVED |
| `docs/01-discovery/` | discovery | 9 | APPROVED |
| `docs/02-architecture/` | architecture and ADRs | 6 + 9 | APPROVED |
| `docs/03-data/` | database design | 8 | APPROVED |
| `docs/04-api/` | API and security | 5 | APPROVED |
| `docs/05-ux/` | UX and UI | 8 | APPROVED |
| `docs/11-quality/` | quality | 8 | APPROVED |
| `docs/06-ai/` | AI and simulation | 11 | APPROVED |
| `docs/07-simulation/` | simulation | 5 | APPROVED |
| `docs/08-workflow/` | workflow diagrams | 8 | APPROVED |
| `docs/09-specifications/` | specification templates, simulation spec instances, module feature/API instances, module specifications | 4 + 8 + 4 + 6 | APPROVED (templates); 8 M03 instances DRAFT — 2026-12-07; `FEATURE-SPEC-CLASSES.md`, `API-SPEC-CLASSES.md`, `FEATURE-SPEC-CP-MAPPING.md` and `API-SPEC-CP-MAPPING.md` DRAFT — 2026-12-15/16; `MODULE-SPEC-MOD-01..06.md` DRAFT — 2026-12-18 |
| `docs/10-tasks/` | task planning | 5 | APPROVED |
| `docs/12-deployment/` | deployment | 7 | APPROVED |
| `docs/13-reports/` | reports | 14 | `C00-01-SCAFFOLD-REPORT.md`, `C00-02-GOVERNANCE-AUDIT.md`, `C00-03-CI-EVIDENCE.md`, `C01-01-DB-AUTH-REPORT.md`, `C01-02-IDENTITY-REPORT.md`, `C01-03-IDENTITY-CREDENTIAL-REPORT.md` DRAFT — 2026-12-14; `C01-04-CLASSES-REPORT.md` DRAFT — 2026-12-15; `C01-05-ADMIN-SCREENS-SEEDS-REPORT.md`, `C02-01-LEARNING-SERVICE-REPORT.md`, `C02-02-CP-MAPPING-REPORT.md` and `C02-03-MODULE-AUTHORING-REPORT.md` DRAFT — 2026-12-16; `C02-04-STUDENT-READING-REPORT.md`, `C02-05-RAG-CHUNKING-SEEDS-REPORT.md` and `C03-03-SIMULATION-UI-REPORT.md` DRAFT — 2026-12-18/19 |
| `modules/simulation/` | engine, harness, registry, index | 15 source files | engine 2026-12-07 — C03-03 added `engine/version.ts` and the pure `registry.ts` 2026-12-19 |
| `components/simulation/` | harness, controls, formula panel, modes, hazard, live region, scenes | 15 new source files + `simulation-embed.tsx` (C02-04) | C03-03 2026-12-19; includes `scenes/` (six SVG scenes and their shared types) |
| `tests/unit/engine/` | engine unit tests | 13 files / 81 tests | green — 2026-12-07 |
| `tests/unit/simulation/` | C03-03 unit rows | 5 files / 18 tests | green 2026-12-19 — U-313, U-314, U-315, U-316, U-317 and U-318 |
| `package.json` + `package-lock.json` | scaffold | 1 + 1 | created 2026-12-14 — exact pins, Node 24 `engines` |
| `app/` + `components/ui/` | App Router shell + shadcn-API primitives | 4 + 3 | scaffold 2026-12-14 |
| `app/(student)/siswa/simulasi/[simId]/` | student simulation route | 2 source files | C03-03 2026-12-19 — server page and `not-found.tsx`; `requirePageActor('student')`; build route generated |
| `platform/` | `config/{env,limits}`, `errors/app-error`, `obs/logger`, `db/{client,schema/index}`, `db/migrations/{0001..0005}.sql`, `content/chunking.ts`, `db/seed/{connection,namespace,reference,demo,module-content}.ts`, `auth/{session-lifetime,server,client,digest,session-token,opaque-token,credential-hash,session-token-store}` | 20 source files + 5 migrations | scaffold 2026-12-14; M01 C01-01..C01-03 and M02 C02-05 added 2026-12-14/18 |
| `modules/identity/` | identity module | 5 source files | implemented 2026-12-14 — `schema`, `throttle`, `policy`, `service`, `index` (C01-02, extended by C01-03) |
| `modules/classes/` | classes module | 3 source files | implemented 2026-12-15 — `schema`, `service`, `index` (C01-04: OP-CLASS-01..08, RD-CLASS-01's read surface, `isEnrolled`) |
| `tests/unit/{platform,governance,identity,classes}/` + `tests/integration/` | platform, governance, identity, class and integration tests | 6 + 1 + 6 + 1 + 5 files / 22 + 4 + 53 + 15 + 18 tests | green 2026-12-15 — includes U-101..U-106, the T01-002 schema-mapping test, C01-03's schema and token files and C01-04's class schema file; the identity and class integration rows pass against the disposable Neon branch (I-101..I-106, I-108, I-109 and OP-AUTH-01..06, OP-CLASS-01..08) and self-skip when no `DATABASE_URL` is set |
| `.env.example` | environment template | 1 | created 2026-12-14 — eleven keys (three session lifetimes added by C01-01), two empty secrets, provider-key pattern commented |
| `.github/workflows/ci.yml` | push pipeline | 1 | created 2026-12-14 — four jobs, local run green; first push pending |
| Gate at exit | G4 — roadmap §6 says G2, superseded per plan decision (TASKS.md §M03) | SIGNED OFF 2026-12-07 — engine + harness chapters accepted; C03-03 implemented 2026-12-19; C03-04/C03-05 and the M03 reports remain |
data rather than assumptions: CP rows carry a provisional validation status until the school
confirms them, the retrieval corpus stays limited to platform-authored content, and the embedding
dimension is fixed by the provider decision rather than guessed. None of the three blocks
`docs/04-api/`: `BLK-003` bounds provider selection only, and the endpoint contracts already
express a provider failure as `AI_UNAVAILABLE` regardless of which provider is chosen.

Gate G9 is closed: the quality plan (`TEST-STRATEGY.md`, `TEST-PLAN.md`,
`PERFORMANCE-PLAN.md`, `ACCESSIBILITY-TEST.md`, `AI-QUALITY-TEST.md`, `SIMULATION-TEST.md`,
`ACCEPTANCE-CRITERIA.md`, with `SECURITY-CHECKLIST.md`) and the deployment plan
(`DEPLOYMENT.md`, `ENVIRONMENT-VARIABLES.md`, `DATABASE-MIGRATION.md`, `BACKUP-RESTORE.md`,
`MONITORING.md`, `RUNBOOK.md`, `INCIDENT-RESPONSE.md`) were approved 2026-12-06. Gate G10 is
raised for M00: the milestone plan set in `docs/10-tasks/milestones/M00/` awaits the human
decision. C00-01 was nevertheless implemented on 2026-12-14 after the human issued prompt
`10_Build_Chapter x.md`; the G10 row in §2 stays OPEN until the human changes it.

## 5. M03 — Simulation Engine and UI (out-of-order build session 2026-12-07; C03-03 2026-12-19)

| Item | Status |
| :--- | :--- |
| Engine core | DONE — `units.ts`, `tables.ts`, `types.ts` (C03-01) |
| Clamp + snapshot harness | DONE — `harness/clamp.ts`, `harness/snapshot.ts` (C03-01) |
| Per-simulation engines | DONE — all eight + Kirchhoff and capacitor modes (C03-02) |
| Public entry | DONE — `modules/simulation/index.ts`: `compute*`, `clamp*`, `toSnapshot`, `snapshotBytes`, `SNAPSHOT_MAX_BYTES`, `formulaIds`, `engineVersion = '1.0.0'` from `engine/version.ts` |
| Own test suite | DONE — 13 engine files / 81 tests green: fixtures (56), determinism same+fresh process, domain sweep + clamp-first, snapshot ≤ 8 KB, catalog parity I-301/I-302, import boundary T03-017; C03-03 adds 5 simulation files / 18 tests (U-313..U-318) |
| Import boundary | DONE — `engine/**` imports only its own files (T03-017), enforced by `tests/unit/engine/boundary.test.ts` |
| Simulation UI — C03-03 (page shell, six scenes, controls, formula panel, modes, hazard, live region, version chip) | IMPLEMENTED 2026-12-19 — `/siswa/simulasi/[simId]` with `requirePageActor('student')`; pure `registry.ts`; SVG scenes; URL deep link and clamped state; safe/K3 overlay; CSS/SVG animation only (F-164). Typecheck/lint clean, build PASS (`Dvke9MkuMAr7t-T3uYudB`), unit 44/291; E-301..E-304 written and NOT RUN without a seeded branch (KI-2) |
| C03-04/C03-05 — meter/wiring surfaces, catalog, `OP-SIM-01`/`RD-SIM-01`, frame trace | OPEN — the registry rows for `meter-reading` and `wiring-installation` are `available: false`; the `simulations`/`simulation_attempts` schema, seed, version/enablement/enrollment guards and the page-level catalog parity check remain |
| e2e (drag, formula panel, mode switch) and frame trace | NOT RUN — `tests/e2e/simulation/simulation-ui.spec.ts` has E-301..E-304 and self-skips without `DATABASE_URL` (KI-2); frame trace T03-016 needs Playwright/Android emulation |
| 8 SIMULATION-SPEC instances | DONE — `docs/09-specifications/SIMULATION-SPEC-*.md` (DRAFT, BLK-001 markers) |
| Gate at exit | G4 — roadmap §6 says G2, superseded per plan decision (TASKS.md §M03) | SIGNED OFF 2026-12-07 — engine + harness chapters accepted; C03-03 implemented 2026-12-19; C03-04/C03-05 and the M03 reports remain |

Engine deliverable state: fully implemented and green. The engine and harness chapters
(C03-01..C03-02) are accepted at G4 — human signoff 2026-12-07. C03-03 was implemented on
2026-12-19 as a DRAFT chapter record: the page shell, six SVG scenes, controls, formula panel,
safe/K3 modes, hazard overlay, live region and version chip exist and are covered by typecheck,
lint, 18 simulation unit cases and the production build. C03-04 (meter/wiring) and C03-05
(catalog, `OP-SIM-01`/`RD-SIM-01`, seed, frame trace) remain OPEN, and the E2E journeys are not
yet executed against a seeded database (KI-2).

Evidence report: `docs/13-reports/C03-03-SIMULATION-UI-REPORT.md`.

## 6. M00 — Project Foundation (C00-01 scaffold + C00-02 audit, 2026-12-14)

| Item | Status |
| :--- | :--- |
| Toolchain | DONE — `package.json` (exact pins), `.nvmrc` 24, strict `tsconfig.json`, `next.config.ts`, `eslint.config.mjs`, `postcss.config.mjs` |
| Design tokens | DONE — `app/globals.css` `@theme` block (Tailwind CSS 4 is CSS-first; no `tailwind.config.ts`) |
| Primitives | DONE — `components/ui/{cn,button,card}.tsx` on the shadcn API (CMP-01, CMP-12) |
| Configs | DONE — `drizzle.config.ts`, `vitest.config.ts`, `playwright.config.ts`, each parse-verified |
| Platform skeleton | DONE — `platform/config/env.ts`, `platform/errors/app-error.ts`, `platform/obs/logger.ts` |
| Tests | DONE — U-001..U-004 (platform + governance), I-001..I-002 (boundary + governance); 101 tests green in total |
| C00-02 governance skeleton | DONE — six governance docs and 19 prompts verified, `.env.example` added, audit report DRAFT (finding F-101/F-102 owned by other docs) |
| C00-03 CI pipeline | DONE — four jobs green on the local equivalent; first push pending (`AC-06` PARTIAL) |
| Gate at exit | G10 — still OPEN in §2; closure is prompt 14 → G11 |

Evidence reports: `C00-01-SCAFFOLD-REPORT.md`, `C00-02-GOVERNANCE-AUDIT.md`,
`C00-03-CI-EVIDENCE.md`.

## 7. M01 — Platform DB and Auth (C01-01..C01-05; 2026-12-14/15/16)

| Item | Status |
| :--- | :--- |
| T01-001 DB client and config | PARTIAL — `platform/db/client.ts` (Neon `Pool` + Drizzle, `server-only`), the M01 schema and the generated migrations `0001_lively_loki` (tables) and `0001_rapid_la_nuit` (throttle counter index); the three session lifetimes in `platform/config/env.ts` and `platform/config/limits.ts`. `npm run db:migrate` applied both migrations to a disposable Neon branch on 2026-12-14 and `drizzle-kit generate` reports no drift. The first apply attempt forced two corrections recorded below |
| Migration corrections | DONE — the C01-01 migration could not run on any PostgreSQL: `users_reset_flag_consistency` used an `IMPLIES` operator that does not exist (`42601`, F-116) and no statement created the `citext` extension the identifier columns need (F-107). Both fixed in `platform/db/schema/index.ts`, `0001_lively_loki.sql` and `meta/0001_snapshot.json`, verified by applying them; `drizzle-kit generate` had reported "no schema changes" for the broken constraint, so generation alone is not evidence |
| T01-002 Better Auth configuration | IMPLEMENTED — `platform/auth/{session-lifetime,server,client}.ts` with the C01-01 capability check resolved, plus the C01-02 closure of both findings it handed over: `credential-hash.ts` (Argon2id at the OWASP minimum parameters, `emailAndPassword.password` hooks) and `session-token-store.ts` (only the SHA-256 digest of a session token is stored; every lookup matches the digest) |
| ADR-0004 capability check | RESOLVED — the username plugin authenticates a `users` row with `email = null` by `username_nisn` with a pluggable hash policy, so the conditional credential adapter is not needed (finding F-101) |
| Schema divergence | RECORDED — Better Auth's expected schema has eight columns M01 omits (`user.emailVerified`, `user.image`, six `account` OAuth columns), so `advanced.database.validateSchema: false` is required (finding F-104) |
| T01-003 identity module | IMPLEMENTED — `modules/identity/{schema,throttle,policy,service,index}.ts`: OP-AUTH-01..03 (student PIN, staff email, sign-out), the session guard, the sliding throttle and the Indonesian field messages |
| T01-004 role guard | IMPLEMENTED — `requireRole` and `requireSession` in `modules/identity/policy.ts`: `AUTH_REQUIRED` for a missing, expired, revoked or inactive session; `FORBIDDEN` for a wrong role or a session that still owes a credential change |
| T01-005 throttle | IMPLEMENTED — `modules/identity/throttle.ts`: ten-minute sliding window, five failures per identifier and twenty per address, `RATE_LIMITED` carrying `retry_after_seconds`; the identifier is stored case-folded and hashed, the address as a sixteen-hex truncated hash |
| T01-012 counter index | IMPLEMENTED — `login_attempts_identifier_attempted_at_idx` counts the window; a UNIQUE constraint is unusable because the frozen design retains every attempt (F-113) |
| T01-006 reset and change | IMPLEMENTED — `modules/identity/service.ts`: `requestReset` (OP-AUTH-04: three per identifier per hour counted over the `verifications` rows, `accepted: true` for a known and an unknown identifier alike), `confirmReset` (OP-AUTH-05: the single-use token claimed by the transaction's own predicate, fifteen-minute expiry, new secret under the account's role floor, every session of the account revoked, the flag set) and `changeCredential` (OP-AUTH-06: own account, per-role floor, flag cleared, `reset_required` left for `active`, every other session revoked); A-08's gate was already `decideGuard`, so the chapter added `requireSessionActor` as the seam for the one write that stays open |
| `verifications` corrections | DONE — `verifications.identifier` was `text` while `DATA-DICTIONARY.md` §2 declares `citext` (F-120), and `drizzle-kit generate` writes `"undefined"."citext"` for a `customType` column inside an `ALTER` (F-121). Migration `0002_faithful_joshua_kane` was generated, its statement corrected by hand to `SET DATA TYPE citext USING "identifier"::citext`, applied to the branch (three rows in `drizzle.__drizzle_migrations`) and followed by a `db:generate` that reports no drift |
| T01-007 classes module | IMPLEMENTED — `modules/classes/{schema,service,index}.ts`: OP-CLASS-01..08 over one ownership predicate (`classes.teacher_id = $actor AND archived_at IS NULL`), so a foreign class, an archived class and a class that never existed answer the same `NOT_FOUND` body (I-108); `issueCode` mints six characters from a 31-character unambiguous alphabet with `crypto.randomInt` and retries a collision inside a savepoint, `rotate: true` revokes the previous code in the same transaction (FR-CLASS-006); `joinClass` resolves the code, its lifetime and the class state in one query, so expired, revoked, unknown and archived-class codes all answer the single FR-CLASS-002 message (I-109) and `class_enrollments_live_unique` answers the duplicate; `removeStudent` sets `removed_at` so attempts keep their reference and the student can be added again; read surface `listClassesForTeacher`, `getClassForTeacher`, `listRoster` and the shared `isEnrolled(studentId, classId)` |
| T01-008 admin lifecycle | IMPLEMENTED — `modules/admin/{schema,service,index}.ts` (OP-ADMIN-01..03): `createStaff` installs a first credential under a twelve-character floor for an administrator, `setUserStatus` revokes the sessions of an account it deactivates inside the same transaction and refuses the last active administrator under a `SELECT … FOR UPDATE` count, `resetCredential` serves an administrator for any account and a teacher for a student of their own class, takes `reset_required` from `active` alone and leaves an inactive target inactive with `must_change_credential` set; I-107/A-12 and 13 unit plus 8 integration scenarios green |
| FR-ADMIN-002 student creation | NOT RUN (F-133) — `FR-ADMIN-002` says an administrator creates student accounts, while OP-ADMIN-01's role enum is `{teacher, admin}` and OP-CLASS-07 enrolls an existing student; in M01 a student account exists only through the demo seed |
| Audit rows of OP-ADMIN-01..03 | NOT RUN (F-134) — `API-SPEC.md` §10 marks the three operations "audited" and M01 has no `audit_logs` table (`DATABASE-DESIGN.md` §8 owns it); no row was faked, and the operations are written so the insert fits their existing transactions once the table exists |
| Module boundary | RECORDED (F-137) — `modules/admin` writes `users`, `accounts` and `sessions` directly, where `MODULE-MAP.md` §4 rule 1 asks for the owning module's exported function; the row and the reason are recorded in `MODULE-MAP.md` §1 for the M02 boundary decision |
| T01-009 sign-in screens | IMPLEMENTED — `app/(public)/masuk` (staff) and `app/(public)/siswa/masuk` (student) over `components/auth/sign-in-form.tsx` (CMP-71) and the shared `(public)` layout; a refused credential answers with one sentence per mode instead of the catalogue `AUTH_REQUIRED` text (F-114), a throttled attempt renders the catalogue sentence with its wait in minutes (`Coba lagi dalam 9 menit.`, unit-tested in `tests/unit/auth/error-notice.test.ts`), and `homePathForRole` decides the landing (`/admin`, `/guru`, `/siswa` or the forced change) |
| T01-010 join screen | IMPLEMENTED — `app/(public)/gabung` with `components/auth/join-form.tsx` (CMP-76): the code is up-cased before submission, a fresh join confirms the class with its teacher (the name the frozen OP-CLASS-06 payload omits, F-132), a student who is already enrolled reads `Anda sudah terdaftar di kelas ini.` instead of a failure, a dead code keeps the CMP-27 `ErrorBanner` sentence plus the `#code-error` caption (F-131), and an anonymous visitor is redirected to `/siswa/masuk` |
| T01-011 seeds | DONE — `platform/db/seed/{namespace,connection,reference,demo}.ts` run directly with `node --conditions=react-server` (no `@/` import, no `platform/config/env.ts`): the reference tier writes `roles`, `subjects` and `academic_years`, the demo tier writes the administrator (credential from `SEED_ADMIN_*`, never a literal), the teacher `guru1@example.test`, the students `siswa01`/`siswa02` (PIN `123456`) and the class `X TITL 1` with its live code; ids come from UUIDv5 `seededUuid`, so a rerun is idempotent and `--reset-demo` reproduces the same dataset after sweeping the demo identifiers' throttle rows and reset tokens |
| C01-05 screens and shells | IMPLEMENTED — `app/(public)/{layout.tsx,actions.ts,_lib/{visitor,auth-tabs}.ts}`, `/reset-sandi` and `/ganti-sandi` (the two pages C01-03 named, F-110), the member shells `/siswa`, `/guru` and `/admin` so a sign-in has a landing, `components/auth/*` (CMP-71..CMP-77), `components/ui/{input,error-banner,tabs}.tsx` (CMP-03, CMP-10, CMP-27), `platform/obs/request-id.ts` and `platform/errors/http-map.ts` |
| E2E suite | PASS — `playwright.config.ts` (testDir `./tests/e2e`, one worker, `E2E_BASE_URL` honoured) and `tests/e2e/{support/demo.ts,sign-in,join-class,sign-out-and-reset}.spec.ts` exercise E-101..E-104 against the demo dataset: 14 passed on two consecutive runs without a reseed in between, the second run taking the already-enrolled branch of E-103 |
| FR-CLASS-005 last activity and OP-CLASS-03 audit | PARTIAL (F-126) — `listRoster` returns the enrollment date only (the last-activity column needs `learning_events`, M08) and `archiveClass` cannot refuse a class with an open assessment (`assessments`, M05) and writes no audit row |
| Class rate limits | NOT RUN (F-124) — the per-hour limits of OP-CLASS-01/02/04/06 and the 60-per-minute write default of `API-SPEC.md` §12 need a persisted counter that M01 does not have; none was faked in memory, and `API-SPEC-CLASSES.md` records the contract and the gap |
| `/gabung` join screen | DONE — the screen C01-04 handed over (F-127) is built in C01-05 with E-103 green: the code is up-cased, a fresh join confirms the class and its teacher, a student who is already enrolled reads `Anda sudah terdaftar di kelas ini.`, and a dead code is refused by caption and banner (F-131) |
| Tests | PASS — unit: 29 files / 195 tests (C01-05 adds 13 admin-schema and 7 error-notice cases); integration: 6 files / 26 tests, all green against the disposable Neon branch (I-101..I-109 and OP-AUTH-01..06, OP-CLASS-01..08, OP-ADMIN-01..03) and green against the branch that carries the demo tier as well, because the admin suite parks the other administrators and restores them; the same suite skips its scenarios when no `DATABASE_URL` is set, which is what CI does today (KI-1); E2E: 14 of 14 twice in a row (E-101..E-104). One engine test (`U-311`, M03) timed out once on a loaded host and passes alone. Typecheck and lint exit 0, and C01-05 needed no migration either |
| Gate at exit | G10 (M01) — plan set approved 2026-12-06; the chapters ran on the human build prompts. All five chapters of `CHAPTER-MAP.md` are implemented, so closure is now the milestone test and completion reports plus G2; `AC-08` (the M01 row reading `DONE` and the G2 outcome recorded) is the human's call, not the chapter's |

Task status words follow `TASKS.md` §1: a task reads `DONE` only once M01's Definition of Done is
met, so the rows above say `IMPLEMENTED` for their chapter scope.

Evidence reports: `C01-01-DB-AUTH-REPORT.md`, `C01-02-IDENTITY-REPORT.md`,
`C01-03-IDENTITY-CREDENTIAL-REPORT.md`, `C01-04-CLASSES-REPORT.md`,
`C01-05-ADMIN-SCREENS-SEEDS-REPORT.md`.

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-19