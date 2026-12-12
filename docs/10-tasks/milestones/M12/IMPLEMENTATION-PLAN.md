# M12 — Quality and Security Audit Implementation Plan

Milestone: M12 — Quality and Security Audit (G11 at exit)
Stage: 9 — Implementation Planning (prompt `9_plan_implementation.md`)
Scope: the four M12 chapters and their six tasks (`T12-001`..`T12-006`) — the accessibility,
compatibility, security and quality audit passes that prove `NFR-A11Y-001` and `NFR-COMPAT-001`
of `PRD.md` §4 and close the audit obligations of `SECURITY-CHECKLIST.md`, `AI-QUALITY-TEST.md`,
`SIMULATION-TEST.md` and `ACCEPTANCE-CRITERIA.md`.
Related: `TASKS.md` §M12; `MILESTONE-ROADMAP.md` §15; `PROGRESS.md` §1, §2; `PRD.md` §4;
`SUCCESS-METRICS.md` §2, §3; `TEST-STRATEGY.md`; `TEST-PLAN.md`; `ACCESSIBILITY-TEST.md`;
`AI-QUALITY-TEST.md`; `SIMULATION-TEST.md`; `ACCEPTANCE-CRITERIA.md`; `SECURITY-CHECKLIST.md`;
`PERFORMANCE-PLAN.md`; `SIMULATION-VALIDATION.md`; `docs/05-ux/ACCESSIBILITY.md`;
`docs/05-ux/RESPONSIVE-DESIGN.md` §1; `AUTH-RBAC.md` §5, §8, §10; `DATA-LIFECYCLE.md` §3, §5, §7;
`API-SPEC.md` §12; `API-ENDPOINT-MAP.md` §2, §6; `SIMULATION-MODULES.md` §6;
`AI-EVALUATION-PLAN.md` §3, §5; `SIMULATION-UI-STANDARD.md` §2, §5, §8; `PROJECT-STRUCTURE.md` §5;
`docs/02-architecture/adr/ADR-0004-authentication.md`;
`docs/02-architecture/adr/ADR-0005-ai-provider-abstraction.md`;
`docs/02-architecture/adr/ADR-0007-simulation-engine.md`;
`docs/02-architecture/adr/ADR-0008-authorization-model.md`;
`GOVERNANCE.md` §4, §10; `docs/00-governance/BLOCKERS.md`; `docs/10-tasks/BLOCKERS.md`;
the M11 plan set (re-used harnesses); the M03 engine record.

**Decision for implementer:** thirteen decisions, fixed at plan time and non-negotiable during
build. Deviating from any of them requires a new human decision recorded in
`docs/13-reports/M12-TEST-REPORT.md` and on `RISKS-AND-BLOCKERS.md` §3.

1. **Gate `G11 (M12)`.** The exit gate is the milestone-closure gate of `GOVERNANCE.md` §4
   (prompt 14), written `G11 (M12)` in this set's headers. Both roadmap literals are stale:
   §15's "Gate at exit: G6" and the §1 row's `G13` carry the pre-G10 gate numbering. The
   `G13 (audit)` row of `TEST-STRATEGY.md` §7 (`| G13 (audit) | WCAG AA, browser matrix,
   security suite, AI/simulation quality suites | audit report rows |`) and of
   `ACCEPTANCE-CRITERIA.md` §4 is the audit-content gate and is discharged by this milestone's
   closure report, not by a second gate. `PROGRESS.md` §2 gains the `G11 (M12)` row at closure;
   M12 never edits `PROGRESS.md`.
2. **Exactly six tasks.** `TASKS.md` §M12 (`:110-115`) is authoritative and NOT stale:
   `T12-001`..`T12-006`, titles verbatim ("WCAG 2.1 AA audit (axe + manual)", "Browser-matrix
   smoke (Chrome/Edge/Android ≥ 120)", "Security test suite (adversarial)", "AI quality
   evaluation", "Simulation interaction test run", "Acceptance-criteria runbook"). No task is
   added, removed, split or renumbered; the four chapters of roadmap §15 are the only chapters.
3. **Chapter–task mapping.** Accessibility audit (`C12-01`) ← `T12-001`; Compatibility smoke
   (`C12-02`) ← `T12-002`; Security tests (`C12-03`) ← `T12-003`; AI and simulation quality
   tests (`C12-04`) ← `T12-004`, `T12-005`, `T12-006`. `T12-006` sits in `C12-04` because the
   acceptance
   runbook is the milestone's aggregate instrument and transposes the suite evidence of all four
   chapters into the release runbook rows of `docs/11-quality/ACCEPTANCE-CRITERIA.md` §2; it is
   the only task whose requirement cell names a document rather than an NFR.
4. **Evidence, not features.** M12 adds no product behaviour: only audit harnesses, fixtures,
   report rows and the runbook assembler. A defect the audit finds is recorded in
   `docs/13-reports/M12-AUDIT-REPORT.md` with the owning milestone named as its owner; M12 does
   not fix product code (M03's `T03-014` page-level leg stays where `TASKS.md` put it).
5. **Automated accessibility gate semantics.** axe-core violations of impact `critical` or
   `serious` fail the gate (`NFR-A11Y-001`, `SM-13`); `moderate` and `minor` violations are
   recorded, not failing. A false positive is recorded with its rule id and the reason, never
   silently dropped. The scan runs per student route of `ACCESSIBILITY-TEST.md` §1 with a seeded
   student session.
6. **The manual accessibility pass is mandatory and is not tooling.** Rows `A-05`..`A-10` of
   `ACCESSIBILITY-TEST.md` §3 are executed and recorded with browser, assistive technology and
   date (Chrome + NVDA on Windows, Safari + VoiceOver on macOS, per that section). A row that
   cannot run is `BLOCKED` with its missing input, never `PASS`.
7. **Browser matrix.** Three Playwright projects pinned to the `NFR-COMPAT-001` floor — Chrome
   ≥ 120, Edge ≥ 120, Android Chrome ≥ 120 (emulation profile) — run against the local
   production build (`next build` + `next start`). The staging deploy gate and any real-device
   smoke stay M13's (`TEST-PLAN.md` §1 "Deploy gate"); a project below the floor fails the
   config assertion `U-1202`.
8. **Security suite scope.** All 66 `SEC-*` rows of `SECURITY-CHECKLIST.md` (11 sections) are
   executed with the §10 vocabulary of `GOVERNANCE.md` — `PASS`/`FAIL`/`PARTIAL`/`BLOCKED`/
   `NOT RUN`/`DEFERRED` — plus an explicit `WAIVED` record naming owner, date and reason. Rows
   whose verification needs the assembled app are `BLOCKED` with the owning milestone named.
   M11's `I-1102` (secret scan) and `I-1108` (route coverage) are re-run as evidence, never
   re-implemented.
9. **AI quality suite.** Stub adapter only — no version-1 test calls a paid provider
   (`TEST-STRATEGY.md` §1, `PROJECT-STRUCTURE.md` §5); the `AI-01`..`AI-14` expectations of
   `AI-QUALITY-TEST.md` §2, §4, §5 are asserted verbatim. The production re-run with the
   selected provider is M13's, and the 30-answer groundedness sample of `SM-03` stays the thesis
   run (`AI-QUALITY-TEST.md` §3 rubric; `AI-EVALUATION-PLAN.md` §3, §5 live windows).
10. **Simulation pyramid.** `SIM-01`..`SIM-10` are re-run from the accepted M03 suite
    (`node --experimental-strip-types --test tests/unit/engine/*.test.ts`, 13 files, 81 tests)
    as the audit's engine evidence; `SIM-11`..`SIM-13` become the catalog/version/snapshot
    integration rows; `SIM-14`..`SIM-18` are the interaction run. A value whose marker is
    `REQUIRING SCHOOL VALIDATION` (`BLK-001`) is reported `BLOCKED`, never `PASS`
    (`SIMULATION-TEST.md` §2, §6).
11. **Acceptance runbook.** M12 builds the assembler and its dry run; the human-signed release
    run stays M15's (`docs/11-quality/ACCEPTANCE-CRITERIA.md` §2, steps `AC-01`..`AC-08`,
    `AC-08` signed by the human owner). Milestone criteria are numbered `AC-01`..`AC-10` in
    this set's own `ACCEPTANCE-CRITERIA.md`; wherever a document means the release runbook step
    it writes the qualified form "the runbook step `AC-0n` of
    `docs/11-quality/ACCEPTANCE-CRITERIA.md` §2".
12. **Honest status at plan time.** No `app/`, `package.json`, `tsconfig.json`,
    `playwright.config.ts`, `tests/integration/`, `tests/e2e/`, Neon connection or staging
    deploy exists. Every M12 test row is therefore `NOT RUN` (no tooling), `BLOCKED` (missing
    owning milestone) or `DEFERRED` (owner + date given); only the M03 engine suite is runnable
    today and its re-run is recorded with the command and its output. Nothing is reported
    `PASS` without an executed observation (`GOVERNANCE.md` §10).
13. **Artifacts.** This milestone's build creates `docs/13-reports/` (absent today) and writes
    `docs/13-reports/M12-AUDIT-REPORT.md` — §1 accessibility rows, §2 compatibility matrix rows,
    §3 security rows, §4 AI and simulation quality rows, §5 acceptance-runbook rows — as the
    audit report of roadmap §15. `docs/13-reports/M12-TEST-REPORT.md` is the closure report of
    prompt 14 and is not written by the build. `TEST-PLAN.md` §4 of `docs/11-quality/` governs
    both: a row never changes after it is written; a re-run appends a new row.

---

## 1. Objective and Gate

M12 is the independent audit pass: it proves the accessibility contract of `NFR-A11Y-001`, the
browser floor of `NFR-COMPAT-001`, the eleven security control sections of
`SECURITY-CHECKLIST.md`, the AI quality matrix of `AI-QUALITY-TEST.md`, the simulation pyramid of
`SIMULATION-VALIDATION.md` §1 and `SIMULATION-TEST.md`, and it assembles the release runbook of
`docs/11-quality/ACCEPTANCE-CRITERIA.md` §2. It adds no product behaviour (decision 4); its
deliverable is evidence. It passes `G11 (M12)` when every row of the audit report is green or
waived with owner, date and reason, and every requirement of `TASKS.md` §M12 is proven by this
plan-set's test plan.

| Milestone | Gate | Chapter | Requirement source |
| :--- | :--- | :--- | :--- |
| M12 — Quality and Security Audit | `G11 (M12)` | Accessibility audit (`C12-01`); Compatibility smoke (`C12-02`); Security tests (`C12-03`); AI and simulation quality tests (`C12-04`) | `NFR-A11Y-001`, `NFR-COMPAT-001`, `SECURITY-CHECKLIST`, `AI-QUALITY-TEST`, `SIMULATION-TEST`, `ACCEPTANCE-CRITERIA` (`PRD.md` §4; `TASKS.md` §M12) |

Entry condition: this plan-set is approved (`G10`); the `docs/10-tasks/milestones/M12/`
directory holds exactly the seven planning documents and no implementation artifacts yet.

## 2. Scope

### In scope

| Area | Deliverable | Source |
| :--- | :--- | :--- |
| Accessibility audit | `scripts/a11y-audit.ts`, `tests/e2e/accessibility/axe-scan.spec.ts`, `tests/unit/audit/a11y-triage.test.ts`; automated rows `A-01`..`A-04`, manual rows `A-05`..`A-10` | `ACCESSIBILITY-TEST.md` §1–§3; `NFR-A11Y-001`, `SM-13` |
| Compatibility matrix | three pinned Playwright projects, `tests/e2e/matrix/student-path.spec.ts`, `scripts/compat-matrix.ts` | `NFR-COMPAT-001`, `SM-14`; `TEST-STRATEGY.md` §5; `docs/05-ux/RESPONSIVE-DESIGN.md` §1 |
| Security suite | `scripts/security-audit.ts`, `tests/integration/security/`, `tests/unit/audit/security-row-coverage.test.ts`, the row evidence for all 66 `SEC-*` ids | `SECURITY-CHECKLIST.md` §1–§11; `TASKS.md` §M12 |
| AI quality suite | `tests/integration/ai/quality-matrix.test.ts`, `tests/fixtures/ai/`, rows `AI-01`..`AI-14` through the stub adapter | `AI-QUALITY-TEST.md` §2, §4, §5 |
| Simulation pyramid | the accepted M03 suite re-run, `tests/integration/simulation/catalog-integrity.test.ts`, `tests/e2e/simulation/interaction.spec.ts`, rows `SIM-01`..`SIM-18` | `SIMULATION-TEST.md` §2, §4, §5; `SIMULATION-VALIDATION.md` §1 |
| Acceptance runbook | `scripts/acceptance-runbook.ts`, `tests/unit/audit/runbook-assembler.test.ts`, `tests/integration/audit/runbook-dry-run.test.ts`; one audit row per runbook step of `docs/11-quality/ACCEPTANCE-CRITERIA.md` §2 | `ACCEPTANCE-CRITERIA.md` §2, §5 |
| Tests | `tests/unit/audit/`, `tests/integration/{security,ai,simulation,audit}/`, `tests/e2e/{accessibility,matrix,simulation}/`, `tests/fixtures/` | §7; `TEST-STRATEGY.md` §1, §4, §5 |

### Out of scope

| Area | Reason | Owner |
| :--- | :--- | :--- |
| The staging deploy and the real-device smoke | no staging environment exists; `TEST-PLAN.md` §1 "Deploy gate" runs e2e before each staging deploy | M13 |
| The M03 UI chapters and the deferred page-level leg (`T03-014`) | deferred at the human G4 decision 2026-12-07; they move with the M00 scaffold | M00/M03 |
| Product defects the audit finds | recorded in the audit report with the owning milestone named; M12 fixes no product code (decision 4) | owning milestone |
| The seeded content pass and demo rows | seed data is a single M14 pass | M14 |
| The human-signed release run | the runbook step `AC-08` of `docs/11-quality/ACCEPTANCE-CRITERIA.md` §2 is signed by the human owner | M15 |
| The production provider re-run of the AI suite | `BLK-003` keeps the provider open; the stub adapter is the version-1 contract (decision 9) | M13 |
| `PROGRESS.md` §2 `G11 (M12)` row and `docs/13-reports/M12-TEST-REPORT.md` | written at closure only; M12 never edits `PROGRESS.md` | closure |

## 3. Chapters

| Chapter | Name | Task | Entry | Exit |
| :--- | :--- | :--- | :--- | :--- |
| `C12-01` | Accessibility audit | T12-001 | `TASKS.md` §M12, T12-001 | `U-1201`, `E-1201`: zero open `critical`/`serious` violations on every student route; rows `A-05`..`A-10` recorded with browser, assistive technology and date |
| `C12-02` | Compatibility smoke | T12-002 | `TASKS.md` §M12, T12-002 | `U-1202`, `E-1202`: the three pinned projects green on the six student journeys |
| `C12-03` | Security tests | T12-003 | `TASKS.md` §M12, T12-003 | `U-1203`, `I-1201`..`I-1203` green; all 66 `SEC-*` rows graded or `WAIVED(owner, date, reason)` |
| `C12-04` | AI and simulation quality tests | T12-004, T12-005, T12-006 | `TASKS.md` §M12, T12-004 | `I-1204`, `I-1205`, `E-1203`, `U-1204`, `I-1206` green per status; the audit report grades every row |

Chapter ↔ task statement (byte-identical in `CHAPTER-MAP.md` §1 and `TASK-BREAKDOWN.md` §1):

> `C12-01` Accessibility audit ← T12-001 | `C12-02` Compatibility smoke ← T12-002 | `C12-03` Security tests ← T12-003 | `C12-04` AI and simulation quality tests ← T12-004, T12-005, T12-006

## 4. Tasks and Order

| # | Step | Files | Exit evidence |
| :--- | :--- | :--- | :--- |
| 1 | Fixture class, seeded student session, pinned browser projects | `tests/fixtures/class.ts`, `playwright.config.ts` | the seeded session signs in on each of the three projects; `U-1202` green |
| 2 | Accessibility harness (T12-001) | `scripts/a11y-audit.ts`, `tests/e2e/accessibility/axe-scan.spec.ts`, `tests/unit/audit/a11y-triage.test.ts`, audit report §1 | `U-1201`, `E-1201`; rows `A-01`..`A-04`; rows `A-05`..`A-10` recorded with browser, assistive technology and date |
| 3 | Compatibility matrix (T12-002) | `tests/e2e/matrix/student-path.spec.ts`, `scripts/compat-matrix.ts`, audit report §2 | `E-1202` green on Chrome, Edge and Android Chrome ≥ 120 |
| 4 | Security suite (T12-003) | `scripts/security-audit.ts`, `tests/integration/security/`, `tests/unit/audit/security-row-coverage.test.ts`, audit report §3 | `U-1203`, `I-1201`..`I-1203`, re-runs `I-1102` and `I-1108`; 66 rows graded |
| 5 | AI quality matrix (T12-004) | `tests/integration/ai/quality-matrix.test.ts`, `tests/fixtures/ai/`, audit report §4 | `I-1204` green on the stub adapter |
| 6 | Simulation pyramid (T12-005) | `tests/integration/simulation/catalog-integrity.test.ts`, `tests/e2e/simulation/interaction.spec.ts`, audit report §4 | the M03 suite re-run green; `I-1205`, `E-1203` |
| 7 | Acceptance runbook (T12-006) | `scripts/acceptance-runbook.ts`, `tests/unit/audit/runbook-assembler.test.ts`, `tests/integration/audit/runbook-dry-run.test.ts`, audit report §5 | `U-1204`, `I-1206`; one row per runbook step of `docs/11-quality/ACCEPTANCE-CRITERIA.md` §2 |
| 8 | Audit report assembly | `docs/13-reports/M12-AUDIT-REPORT.md` | every row green or waived with owner and date |
| 9 | Quality-document closure | `docs/11-quality/{ACCESSIBILITY-TEST,SECURITY-CHECKLIST,AI-QUALITY-TEST,SIMULATION-TEST,TEST-PLAN}.md` | run evidence appended; `Last Updated:` refreshed |
| 10 | Plan-set traceability check | the seven M12 documents | the ten cross-file invariants hold: every chapter, task, test, criterion and risk id is M12-scoped, each test id sits in exactly one catalogue row and at least one trace row, and the chapter blockquote and the task trace are byte-identical across their three copies |
| 11 | Closure | `docs/13-reports/M12-TEST-REPORT.md`, `PROGRESS.md` §2, `MILESTONE-ROADMAP.md` §15, `TASKS.md` §M12 | `G11 (M12)` passed; roadmap §15 marked closed |

Steps 2–7 are independent of each other once step 1 lands; step 8 needs 2–7; steps 9–11 close.

Task trace (byte-identical in `TASK-BREAKDOWN.md` §3 and `TEST-PLAN.md` §5):

| Task | Chapter | Requirement | Tests | Criterion |
| :--- | :--- | :--- | :--- | :--- |
| T12-001 | C12-01 | NFR-A11Y-001 | U-1201, E-1201 | AC-01, AC-02 |
| T12-002 | C12-02 | NFR-COMPAT-001 | U-1202, E-1202 | AC-03 |
| T12-003 | C12-03 | SECURITY-CHECKLIST | U-1203, I-1201, I-1202, I-1203 | AC-04, AC-05 |
| T12-004 | C12-04 | AI-QUALITY-TEST | I-1204 | AC-06 |
| T12-005 | C12-04 | SIMULATION-TEST | I-1205, E-1203 | AC-07 |
| T12-006 | C12-04 | ACCEPTANCE-CRITERIA | U-1204, I-1206 | AC-08, AC-09 |

Every `U-`/`I-`/`E-` id of §7 appears in exactly one catalogue row of `TEST-PLAN.md` §5 and in
at least one row above; the closure criterion of `ACCEPTANCE-CRITERIA.md` §2 is cited by no task
row, and no test id outside that catalogue appears here.

## 5. Implementation Order

1. **Fixture class and pinned projects (step 1; platform prerequisite, owned by no chapter).**
   `tests/fixtures/class.ts` declares the seeded fixture class with fixed identifiers and a
   seeded student session; `playwright.config.ts` declares the three projects of decision 7 —
   Chrome ≥ 120, Edge ≥ 120, Android Chrome ≥ 120 (emulation profile) — against the local
   production build (`next build` + `next start`). `U-1202` asserts the project list and fails a
   project whose pinned major version is below the floor. The fixture class, the seeded session
   and the matrix configuration are the only shared prerequisites; the four chapters are
   otherwise independent.
2. **Accessibility harness (step 2; C12-01).** `scripts/a11y-audit.ts` walks the eight student
   routes of `ACCESSIBILITY-TEST.md` §1 (dashboard, module view, simulation page, assessment
   attempt, feedback, tutor panel, notes, flashcards) with the seeded student session, classifies
   every axe violation by impact and appends one row per route to audit report §1.
   `tests/e2e/accessibility/axe-scan.spec.ts` drives the same routes and fails on an open
   `critical` or `serious` violation (rows `A-01`..`A-04`). `U-1201` proves the triage: impacts
   map to the gate outcomes of decision 5 and a false-positive record without a rule id and a
   reason is rejected. The manual pass records rows `A-05`..`A-10` of `ACCESSIBILITY-TEST.md` §3
   with browser, assistive technology and date.
3. **Compatibility matrix (step 3; C12-02).** `tests/e2e/matrix/student-path.spec.ts` runs the
   six student journeys of `TEST-STRATEGY.md` §5 — Student join, Module read, Simulate, Assess,
   Feedback, Tutor — on all three projects; the Teacher review and Admin journeys of the same
   table stay the deploy gate's (M13). `scripts/compat-matrix.ts` transposes the three reports
   into audit report §2 rows (browser × journey × result).
4. **Security suite (step 4; C12-03).** `scripts/security-audit.ts` enumerates the 66 `SEC-*`
   ids of `SECURITY-CHECKLIST.md` §1–§11 and writes one row per id to audit report §3; `U-1203`
   fails on a missing id, a duplicated row or a status outside the §10 vocabulary of
   `GOVERNANCE.md`. `I-1201` executes the §1 and §3 rows and re-runs the M01 rows `A-01`..`A-12`
   of `AUTH-RBAC.md` §10 as evidence; `I-1202` executes the §2, §4, §5 and §6 rows and re-runs
   M11's `route-coverage.test.ts` (`I-1108`) and the `SEC-AZ-05` client-role grep; `I-1203`
   executes §7–§11 and re-runs M11's `scripts/secret-scan.ts` (`I-1102`) and the registry audit
   of `SEC-SC-06`. The adversarial fixtures are forged actor context, a foreign `Origin`, a
   tampered response body, a prompt-injection chunk, an oversized payload, an expired or revoked
   session triple and a cross-class export request.
5. **AI quality matrix (step 5; C12-04/T12-004).** `tests/fixtures/ai/` carries the seven
   fixtures of decision 9 (valid payload, missing mandatory field, score contradiction, embedded
   URL, extra unknown fields, injection chunk, no-chunk case); `I-1204` runs `AI-01`..`AI-05`
   (structured-output conformance), `AI-06`..`AI-10` (retrieval evaluation) and `AI-11`..`AI-14`
   (refusal, quota, timeout) through the stub adapter, with one fixture per
   `AI-EVALUATION-PLAN.md` §6 failure outcome (`schema_rejected`, `quota_blocked`,
   `provider_error`, `timeout`, `fallback_used`).
6. **Simulation pyramid (step 6; C12-04/T12-005).** The accepted M03 engine suite is re-run as
   the `SIM-01`..`SIM-10` evidence with
   `node --experimental-strip-types --test tests/unit/engine/*.test.ts` (13 files, 81 tests; the
   bare directory form fails on Windows — Node expands the directory as one test — so the glob is
   always written), and the command and its output are recorded. `I-1205` asserts `SIM-11`..
   `SIM-13` against the live catalog (`OP-SIM-01` parity, per-row `engine_version`, snapshot
   ≤ 8 KB); `E-1203` runs `SIM-14`..`SIM-18` (drag frame trace, keyboard-only control, mode
   switch and hazard announcement, boundary clamp, tutor snapshot handoff). The standards
   checklist of `SIMULATION-TEST.md` §6 records the IEC 60062 rows verbatim and the PUIL rows
   `BLOCKED` by `BLK-001`.
7. **Acceptance runbook (step 7; C12-04/T12-006).** `scripts/acceptance-runbook.ts` writes
   audit report §5 — one row per runbook step `AC-01`..`AC-08` of
   `docs/11-quality/ACCEPTANCE-CRITERIA.md` §2 with its evidence source (a test id or an
   artifact path) and its sign-off role. `U-1204` asserts the assembler fails on an ungraded row
   or a missing artifact and appends rather than rewrites on re-run; `I-1206` dry-runs the
   assembly on the fixture class with every row graded `PASS`/`FAIL`/`BLOCKED`/`WAIVED(owner,
   date)`, and a failing `MUST` row blocks.
8. **Audit report assembly (step 8).** `docs/13-reports/M12-AUDIT-REPORT.md` collects §1–§5;
   §4 carries both the AI quality rows and the simulation pyramid rows. A row never changes after
   it is written; a re-run appends a dated row group (`docs/11-quality/TEST-PLAN.md` §4).
9. **Quality-document closure (step 9).** The affected documents of `docs/11-quality/` receive
   their run rows and a refreshed `Last Updated:` (§9).
10. **Traceability check (step 10).** The seven M12 documents are walked against the invariants
    of the plan-set authoring basis; a violation is fixed in the document, never in the
    invariant.
11. **Closure (step 11).** `docs/13-reports/M12-TEST-REPORT.md` is written, `PROGRESS.md` §2
    gains the `G11 (M12)` row and `MILESTONE-ROADMAP.md` §15 is marked closed **only** after the
    closure report exists and the human approves closure (`GOVERNANCE.md` §4; `AGENTS.md` §13).
    M12 itself never edits `PROGRESS.md`, `TASKS.md` or the roadmap.

## 6. Files Expected

| File | Kind | Contents |
| :--- | :--- | :--- |
| `tests/fixtures/class.ts` | test | the seeded fixture class and the seeded student session every suite uses |
| `tests/fixtures/ai/` | test | the seven AI fixtures of decision 9, one per `AI-QUALITY-TEST.md` expectation family |
| `playwright.config.ts` | built | the three pinned projects of decision 7, with the config assertion `U-1202` |
| `scripts/a11y-audit.ts` | built | axe runner over the student routes of `ACCESSIBILITY-TEST.md` §1; one row per route into audit report §1 |
| `tests/e2e/accessibility/axe-scan.spec.ts` | test | `E-1201`; rows `A-01`..`A-04` |
| `tests/unit/audit/a11y-triage.test.ts` | test | `U-1201` (impact classification, false-positive record rule) |
| `scripts/compat-matrix.ts` | built | transposes the three Playwright reports into audit report §2 rows |
| `tests/e2e/matrix/student-path.spec.ts` | test | `E-1202`; the six student journeys of `TEST-STRATEGY.md` §5 |
| `tests/unit/audit/matrix-config.test.ts` | test | `U-1202` |
| `scripts/security-audit.ts` | built | enumerates the 66 `SEC-*` ids; one row per id into audit report §3 |
| `tests/unit/audit/security-row-coverage.test.ts` | test | `U-1203` |
| `tests/integration/security/` | test | `I-1201`..`I-1203`; re-runs `I-1102` and `I-1108` as evidence |
| `tests/integration/ai/quality-matrix.test.ts` | test | `I-1204` |
| `tests/integration/simulation/catalog-integrity.test.ts` | test | `I-1205` |
| `tests/e2e/simulation/interaction.spec.ts` | test | `E-1203`; `SIM-14`..`SIM-18` |
| `scripts/acceptance-runbook.ts` | built | audit report §5; one row per runbook step `AC-01`..`AC-08` of `docs/11-quality/ACCEPTANCE-CRITERIA.md` §2 |
| `tests/unit/audit/runbook-assembler.test.ts` | test | `U-1204` |
| `tests/integration/audit/runbook-dry-run.test.ts` | test | `I-1206` |
| `docs/13-reports/M12-AUDIT-REPORT.md` | doc | §1 accessibility rows, §2 compatibility matrix rows, §3 security rows, §4 AI and simulation quality rows, §5 acceptance-runbook rows |
| `docs/13-reports/M12-TEST-REPORT.md` | doc | created at closure, not by this plan |

## 7. Required Tests

Unit (`node --test tests/unit/audit/`, no network, no database; Vitest once the project tooling
exists): `U-1201` the axe triage classifier fails on `critical`/`serious` impact, records
`moderate`/`minor`, and rejects a false-positive record without a rule id and reason;
`U-1202` the matrix configuration lists exactly Chrome, Edge and Android Chrome and fails a
project below the ≥ 120 floor; `U-1203` the security-row accounting reads all 66 `SEC-*` ids and
fails on a missing id, a duplicate row or a status outside the vocabulary; `U-1204` the runbook
assembler emits one row per release-runbook step with an evidence source, fails on an ungraded
row or a missing artifact, and appends instead of rewriting.

Integration (Vitest + disposable Neon branch, seeded fixture class, fixed clock):
`I-1201` authentication and session rows (`SEC-AUTH-01`..`09`, `SEC-SESS-01`..`05`) with the M01
rows `A-01`..`A-12` re-run as evidence; `I-1202` authorization, validation, rate-limit and CSRF
rows (`SEC-AZ-01`..`07`, `SEC-VAL-01`..`05`, `SEC-RATE-01`..`05`, `SEC-CSRF-01`..`04`) with the
M11 re-runs `I-1108` and the `SEC-AZ-05` grep; `I-1203` secrets, AI security, data isolation,
audit and supply-chain rows (`SEC-SECR-01`..`05`, `SEC-AI-01`..`09`, `SEC-DATA-01`..`06`,
`SEC-AUDIT-01`..`05`, `SEC-SC-01`..`06`) with the M11 re-run `I-1102` and the `SEC-SC-06`
registry audit; `I-1204` the AI fixture matrix through the stub adapter; `I-1205` catalog and
version integrity (`SIM-11`..`SIM-13`); `I-1206` the acceptance-runbook dry run.

E2E (Playwright against the local production build, three pinned projects):
`E-1201` the axe scan of every student route with a seeded session reports zero open
`critical`/`serious` violations; `E-1202` the six student journeys of `TEST-STRATEGY.md` §5 pass
on Chrome ≥ 120, Edge ≥ 120 and Android Chrome ≥ 120; `E-1203` the simulation interaction run
`SIM-14`..`SIM-18`.

Re-runs recorded as evidence, never re-implemented: the M03 engine suite
(`node --experimental-strip-types --test tests/unit/engine/*.test.ts`, 13 files, 81 tests) for
`SIM-01`..`SIM-10`; M11's `I-1102` and `I-1108`; M01's `A-01`..`A-12`.

Counts: 4 unit, 6 integration, 3 e2e, 0 replaced — 13 new test rows, plus three re-run groups.
Every `U-`/`I-`/`E-` id appears in exactly one catalogue row of `TEST-PLAN.md` §5; the manual
`A-05`..`A-10` rows are recorded in the audit report, not numbered as tests. A failing `MUST`
requirement (`NFR-A11Y-001`, `NFR-COMPAT-001`, a failing `SECURITY-CHECKLIST.md` row) blocks the
milestone; a `SHOULD` failure is recorded with owner and date (`TEST-STRATEGY.md` §6,
`AGENTS.md` §9). A leg that cannot run is `BLOCKED` with its owner or `DEFERRED` with owner and
date, never `PASS` (`SUCCESS-METRICS.md` §3).

## 8. Definition of Done

- `U-1201`..`U-1204`, `I-1201`..`I-1206` and `E-1201`..`E-1203` green per status; every leg that
  cannot run recorded `BLOCKED` with its owner or `DEFERRED` with owner and date, never `PASS`.
- The M03 engine suite re-run green with its command and output recorded
  (`node --experimental-strip-types --test tests/unit/engine/*.test.ts`, 13 files, 81 tests).
- All 66 `SEC-*` rows of `SECURITY-CHECKLIST.md` are executed with `PASS`/`FAIL` recorded, or
  waived with owner, date and reason; no row is silently dropped.
- Zero open `critical` or `serious` automated WCAG 2.1 AA violations on the student routes
  (`SM-13`); rows `A-05`..`A-10` recorded with browser, assistive technology and date.
- The browser matrix is green on the three pinned projects (`SM-14`).
- `I-1204` green on the stub adapter with the stub boundary declared; `I-1205`, `E-1203` green or
  blocked with the M00/M03 owner named.
- `docs/13-reports/M12-AUDIT-REPORT.md` grades every row green or waived with owner and date, and
  the runbook dry run grades every step of `docs/11-quality/ACCEPTANCE-CRITERIA.md` §2 and blocks
  on an open `MUST` failure.
- `G11 (M12)` is passed; `PROGRESS.md` §2 gains the row; `MILESTONE-ROADMAP.md` §15 is marked
  closed; `docs/13-reports/M12-TEST-REPORT.md` exists.
- Deferred items are recorded with owner and date, and never block closure.

## 9. Documentation Updates

| Document | Change | Reason |
| :--- | :--- | :--- |
| `docs/10-tasks/milestones/M12/*` | this plan-set | the milestone's specification |
| `docs/11-quality/ACCESSIBILITY-TEST.md` §5 | append the M12 run rows (automated violations triaged, `A-05`..`A-10` results per browser and assistive technology) and refresh `Last Updated:` | roadmap §15 "Required documentation ... closed out" |
| `docs/11-quality/SECURITY-CHECKLIST.md` §1–§11 | record the per-row evidence for the 66 `SEC-*` ids | roadmap §15 "Required documentation ... closed out" |
| `docs/11-quality/AI-QUALITY-TEST.md` §7 | the offline stub-adapter run row | roadmap §15 "Required documentation ... closed out" |
| `docs/11-quality/SIMULATION-TEST.md` §2, §6 | the pyramid run rows and the standards-checklist rows (IEC 60062 verbatim, PUIL `BLOCKED`) | roadmap §15 "Required documentation ... closed out" |
| `docs/11-quality/TEST-PLAN.md` §2 | the M12 run row | roadmap §15 "Required documentation ... closed out" |
| `docs/13-reports/M12-AUDIT-REPORT.md` | created by this milestone's build | the audit report of roadmap §15 |
| `docs/13-reports/M12-TEST-REPORT.md`, `PROGRESS.md` §1/§2, `MILESTONE-ROADMAP.md` §15, `TASKS.md` §M12 | at closure only | the `G11 (M12)` decision artifacts |

---

Status: APPROVED (pending human decision on this proposal)
Owner: Research Student
Last Updated: 2026-12-11
