# M12 — Quality and Security Audit Test Plan

Milestone: M12 — Quality and Security Audit (G11 at exit)
Stage: 9 — Implementation Planning (prompt `9_plan_implementation.md`)
Scope: the verification of all four M12 chapters — the unit, integration and e2e catalogues, the
fixture contract, the result vocabulary, and the non-run and deferred rows — culminating in the
`G11 (M12)` closure evidence.
Related: `TEST-STRATEGY.md` §1, §3, §4, §5, §6, §7; `TEST-PLAN.md` §1, §2, §4, §5;
`PROJECT-STRUCTURE.md` §5; `IMPLEMENTATION-PLAN.md` (this set, lead doc); `PRD.md` §4;
`SUCCESS-METRICS.md` §2, §3; `ACCESSIBILITY-TEST.md`; `SECURITY-CHECKLIST.md`;
`AI-QUALITY-TEST.md`; `SIMULATION-TEST.md`; `ACCEPTANCE-CRITERIA.md`; `GOVERNANCE.md` §10;
`AGENTS.md` §9.

## 1. Scope and Levels

| Level | Tool | Location | Status |
| :--- | :--- | :--- | :--- |
| Unit / component | `node --test tests/unit/audit/` (Vitest once the project tooling exists) | `tests/unit/audit/` | `NOT RUN` at plan time — no `package.json` and no toolchain; the catalogue below is the run schedule |
| Integration | Vitest + disposable Neon branch, seeded fixture class, fixed clock | `tests/integration/{security,ai,simulation,audit}/` | `NOT RUN` — no Neon connection string at plan time |
| E2E | Playwright, three pinned projects, local production build (`next build` + `next start`) | `tests/e2e/{accessibility,matrix,simulation}/` | `NOT RUN` — no `playwright.config.ts` and no scaffold at plan time |
| Audit rows | axe-core via Playwright; the manual keyboard and screen-reader pass | the milestone `G11 (M12)` run | `BLOCKED` — owner M00/M03: no student route renders before the scaffold and the M03 UI chapters land |
| Re-run evidence | `node --test` over the accepted M03 suite | `tests/unit/engine/` | runnable now — 13 files, 81 tests, green on 2026-12-11 |

Unit tests never touch the network, a provider or the filesystem (`TEST-STRATEGY.md` §3). No test
in version 1 calls a paid provider: the AI matrix runs through the stub adapter that implements
the same interface (`TEST-STRATEGY.md` §1, `PROJECT-STRUCTURE.md` §5).

## 2. Fixtures and Isolation

- The seeded fixture class with fixed identifiers and a seeded student session
  (`tests/fixtures/class.ts`), consumed by the axe scan, the matrix journeys and the runbook dry
  run; no suite derives its own class.
- The axe route list of `ACCESSIBILITY-TEST.md` §1 — dashboard, module view, simulation page,
  assessment attempt, feedback, tutor panel, notes, flashcards — scanned as a signed-in student.
- The pinned browser versions of decision 7 — Chrome ≥ 120, Edge ≥ 120, Android Chrome ≥ 120
  (emulation profile) — asserted by `U-1202`, never read from the host.
- The `SEC-*` row accounting over the 66 ids of `SECURITY-CHECKLIST.md` §1–§11: one row per id,
  no id twice, no status outside the vocabulary.
- The AI fixtures of `tests/fixtures/ai/`: a valid payload, a payload missing a mandatory field,
  a numeric contradiction of the stored score, an embedded URL, extra unknown fields, a
  prompt-injection chunk and a no-chunk case.
- The simulation catalog fixture: the eight catalog rows against the eight engine files, the
  per-row `engine_version` and a snapshot exercised against the 8 KB cap.
- A fixed clock where a window matters (session expiry, quota window, retry arithmetic); no test
  sleeps.
- Every integration run uses a disposable Neon branch seeded from scratch; no run targets the
  production branch (`docs/11-quality/TEST-PLAN.md` §3).

## 3. Result Vocabulary and Evidence

Outcomes use exactly `PASS`, `FAIL`, `PARTIAL`, `BLOCKED`, `NOT RUN`, `DEFERRED`
(`GOVERNANCE.md` §10), plus `WAIVED` for a recorded waiver. Evidence per `TEST-STRATEGY.md` §6:
the command and its captured output for every `PASS`; the failing assertion for every `FAIL`; the
blocker id and the missing input for every `BLOCKED`; owner, date and future milestone for every
`DEFERRED`. A waiver is never a status without a record: `WAIVED` names the owner, the date and
the reason, and never covers `SM-13` or `SM-14`, which are pass/fail (`SUCCESS-METRICS.md` §2).

The artifacts are `docs/13-reports/M12-AUDIT-REPORT.md` (the audit report of roadmap §15, written
by this milestone's build) and `docs/13-reports/M12-TEST-REPORT.md` (the closure report of prompt
14). `TEST-PLAN.md` §4 of `docs/11-quality/` governs both: a row never changes after it is
written; a re-run appends a new dated row group. A threshold is never edited to match an observed
result, and a deferred leg is never reported `PASS` (`SUCCESS-METRICS.md` §3).

## 4. Deferred and Non-Runs

| Row | Reason | Owner / Milestone |
| :--- | :--- | :--- |
| `U-1201`..`U-1204`, `I-1201`..`I-1206`, `E-1201`..`E-1203` | no `package.json`, no Playwright/Vitest toolchain and no Neon connection string at plan time (2026-12-11) | `NOT RUN` |
| `A-01`..`A-04`, `A-05`..`A-10`, `E-1201` | no scaffold and no M03 UI chapters, so no student route renders | `BLOCKED`, M00/M03 |
| `E-1202` and the real-device matrix | the staging deploy gate runs it (`TEST-PLAN.md` §1 "Deploy gate"); emulation is not a real device | `DEFERRED`, M13, 2026-12-11 |
| `I-1201`..`I-1206`, `U-1203` | the modules, guards and `ai_calls` writers do not exist yet | `BLOCKED`, M01–M07 |
| `SIM-01`..`SIM-10` | re-run of the accepted M03 suite; the only leg with executed evidence at build start | runnable now |
| `SIM-14`..`SIM-18`, `E-1203` | the interaction journeys need the simulation UI | `BLOCKED`, M00/M03 |
| The PUIL/MCB rows of the standards checklist | `BLK-001`; reported `BLOCKED`, never `PASS` | `BLOCKED`, `BLK-001` |
| `SEC-*` rows whose verification needs the assembled app | the owning milestone is named per row; never silently dropped | `BLOCKED`, owning milestone |
| `BLK-001`, `BLK-002`, `BLK-003` | verified in `RISKS-AND-BLOCKERS.md` §2 | no M12-wide effect |

No non-run row gates `G11 (M12)`: each is recorded with its owner and its missing input, and the
leg it blocks is re-stated on `ACCEPTANCE-CRITERIA.md` §3.

## 5. Required Test Catalogue

Unit — `tests/unit/audit/`, run with `node --test` (Vitest once the project tooling exists); no
network, no database:

| ID | Asserts | Requirement |
| :--- | :--- | :--- |
| U-1201 | the axe triage classifier fails on `critical`/`serious` impact and records `moderate`/`minor`; a false-positive record without a rule id and reason is rejected | NFR-A11Y-001, SM-13, `ACCESSIBILITY-TEST.md` §2 |
| U-1202 | the browser-matrix configuration lists exactly Chrome, Edge and Android Chrome projects and fails any project whose pinned major version is below 120 | NFR-COMPAT-001, SM-14 |
| U-1203 | the security-row accounting reads all 66 `SEC-*` ids of `SECURITY-CHECKLIST.md` and fails on a missing id, a duplicate row or a status outside the §10 vocabulary | SECURITY-CHECKLIST, `GOVERNANCE.md` §10 |
| U-1204 | the runbook assembler emits one row per release-runbook step `AC-01`..`AC-08` with an evidence source, fails on an ungraded row or a missing artifact, and appends instead of rewriting on re-run | `ACCEPTANCE-CRITERIA.md` §2, §5 |

Integration — Vitest + disposable Neon branch, seeded fixture class, fixed clock:

| ID | Asserts | Requirement |
| :--- | :--- | :--- |
| I-1201 | authentication and session rows: the §1 rows `SEC-AUTH-01`..`09` and the §3 rows `SEC-SESS-01`..`05` hold, with the M01 rows `A-01`..`A-12` of `AUTH-RBAC.md` §10 re-run as evidence | SECURITY-CHECKLIST §1, §3 |
| I-1202 | authorization, input-validation, rate-limiting and CSRF rows: `SEC-AZ-01`..`07`, `SEC-VAL-01`..`05`, `SEC-RATE-01`..`05`, `SEC-CSRF-01`..`04` (21 rows), including the re-run route-coverage test `I-1108` (M11) and the `SEC-AZ-05` client-role grep | SECURITY-CHECKLIST §2, §4, §5, §6; NFR-SEC-002 |
| I-1203 | secrets, AI security, data isolation, audit and supply-chain rows: `SEC-SECR-01`..`05`, `SEC-AI-01`..`09`, `SEC-DATA-01`..`06`, `SEC-AUDIT-01`..`05`, `SEC-SC-01`..`06`, including the M11 secret-scan re-run `I-1102` and the `SEC-SC-06` registry audit | SECURITY-CHECKLIST §7–§11 |
| I-1204 | the AI quality fixture matrix `AI-01`..`AI-14` through the stub adapter: structured-output conformance, retrieval evaluation, refusal and guardrail, failure accounting, plus the §3 no-chunk negative fixture that must state the limitation rather than fabricate a source | `AI-QUALITY-TEST.md` §2, §3, §4, §5, §6 |
| I-1205 | catalog and version integrity `SIM-11`..`SIM-13`: eight catalog rows ↔ eight engine files and eight page components, per-row `engine_version`, `toSnapshot()` ≤ 8 KB | `SIMULATION-TEST.md` §4; `SIMULATION-MODULES.md` §6 |
| I-1206 | the acceptance-runbook dry run grades every release-runbook step with `PASS`/`FAIL`/`BLOCKED`/`WAIVED(owner, date)` and blocks on an open `MUST` failure | `ACCEPTANCE-CRITERIA.md` §2, §5; SM-07 |

E2E — Playwright against the local production build, three pinned projects:

| ID | Asserts | Requirement |
| :--- | :--- | :--- |
| E-1201 | the axe scan of every student route with a seeded session reports zero open `critical`/`serious` violations (rows `A-01`..`A-04`) | NFR-A11Y-001, SM-13 |
| E-1202 | the student journeys of `TEST-STRATEGY.md` §5 (Student join, Module read, Simulate, Assess, Feedback, Tutor) pass on Chrome ≥ 120, Edge ≥ 120 and Android Chrome ≥ 120; the Teacher review and Admin journeys of the same table stay the deploy gate's | NFR-COMPAT-001, SM-14 |
| E-1203 | the simulation interaction run `SIM-14`..`SIM-18`: drag frame trace within budget, keyboard-only control, mode switch and hazard announcement, boundary clamp, tutor snapshot handoff | `SIMULATION-TEST.md` §5; FR-SIM-007 |

Re-runs recorded as evidence, never re-implemented: the M03 engine suite
(`node --experimental-strip-types --test tests/unit/engine/*.test.ts`, 13 files, 81 tests —
executed 2026-12-11: 81 pass, 0 fail, 3–5 s wall across runs) for `SIM-01`..`SIM-10`; M11's
`I-1102` and `I-1108`; M01's `A-01`..`A-12`.

Counts: 4 unit, 6 integration, 3 e2e, 0 replaced — 13 new test rows, plus three re-run groups.
Every `U-`/`I-`/`E-` id appears in exactly one catalogue row above; the manual `A-05`..`A-10` rows
are recorded in the audit report, not numbered as tests.

| Task | Chapter | Requirement | Tests | Criterion |
| :--- | :--- | :--- | :--- | :--- |
| T12-001 | C12-01 | NFR-A11Y-001 | U-1201, E-1201 | AC-01, AC-02 |
| T12-002 | C12-02 | NFR-COMPAT-001 | U-1202, E-1202 | AC-03 |
| T12-003 | C12-03 | SECURITY-CHECKLIST | U-1203, I-1201, I-1202, I-1203 | AC-04, AC-05 |
| T12-004 | C12-04 | AI-QUALITY-TEST | I-1204 | AC-06 |
| T12-005 | C12-04 | SIMULATION-TEST | I-1205, E-1203 | AC-07 |
| T12-006 | C12-04 | ACCEPTANCE-CRITERIA | U-1204, I-1206 | AC-08, AC-09 |

A failing `MUST` requirement (`NFR-A11Y-001`, `NFR-COMPAT-001`, a `SECURITY-CHECKLIST.md` row)
gates the milestone; a `SHOULD` failure is recorded with owner and date (`TEST-STRATEGY.md` §6,
`AGENTS.md` §9).

---

Status: APPROVED (pending human decision on this proposal)
Owner: Research Student
Last Updated: 2026-12-11
