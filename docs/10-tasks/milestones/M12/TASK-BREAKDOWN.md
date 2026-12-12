# M12 — Quality and Security Audit Task Breakdown

Milestone: M12 — Quality and Security Audit (G11 at exit)
Stage: 9 — Implementation Planning (prompt `9_plan_implementation.md`)
Scope: the register, detail, trace and status of the six M12 tasks `T12-001`..`T12-006` — the
break points, the tests that turn each green, and the delivered files per task.
Related: `TASKS.md` §M12 (titles verbatim); `MILESTONE-ROADMAP.md` §15;
`IMPLEMENTATION-PLAN.md` (this set, lead doc); `PRD.md` §4; `SUCCESS-METRICS.md` §2, §3;
`TEST-STRATEGY.md` §5; `ACCESSIBILITY-TEST.md`; `SECURITY-CHECKLIST.md`; `AI-QUALITY-TEST.md`;
`SIMULATION-TEST.md`; `ACCEPTANCE-CRITERIA.md`; `AUTH-RBAC.md` §10; `API-ENDPOINT-MAP.md` §2, §6;
`SIMULATION-MODULES.md` §6; `PROJECT-STRUCTURE.md` §5.

## 1. Task Register

Chapter ↔ task statement (byte-identical in `IMPLEMENTATION-PLAN.md` §3 and
`CHAPTER-MAP.md` §1):

> `C12-01` Accessibility audit ← T12-001 | `C12-02` Compatibility smoke ← T12-002 | `C12-03` Security tests ← T12-003 | `C12-04` AI and simulation quality tests ← T12-004, T12-005, T12-006

| Task | Chapter | Title (from `TASKS.md` §M12) | Requirement | Dependencies | Deliverables |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `T12-001` | `C12-01` | WCAG 2.1 AA audit (axe + manual) | NFR-A11Y-001 | M00 scaffold; M02 module view, M03 simulation page, M05 attempt, M06 feedback, M07 tutor panel, M09 notes/flashcards | `scripts/a11y-audit.ts`; `tests/e2e/accessibility/axe-scan.spec.ts`; `U-1201`, `E-1201`; manual rows `A-05`..`A-10`; audit report §1 |
| `T12-002` | `C12-02` | Browser-matrix smoke (Chrome/Edge/Android ≥ 120) | NFR-COMPAT-001 | M00 scaffold; the student journeys of `TEST-STRATEGY.md` §5 | three pinned Playwright projects; `tests/e2e/matrix/student-path.spec.ts`; `U-1202`, `E-1202`; audit report §2 |
| `T12-003` | `C12-03` | Security test suite (adversarial) | SECURITY-CHECKLIST | M01 entry points and guards; M04/M05/M07 AI and assessment paths; M11 `I-1102`, `I-1108` | `scripts/security-audit.ts`; `tests/integration/security/`; `U-1203`, `I-1201`..`I-1203`; audit report §3 |
| `T12-004` | `C12-04` | AI quality evaluation | AI-QUALITY-TEST | M04 stub adapter and RAG; M06 evaluation; M07 tutor | `tests/integration/ai/quality-matrix.test.ts`; `tests/fixtures/ai/`; `I-1204`; audit report §4 |
| `T12-005` | `C12-04` | Simulation interaction test run | SIMULATION-TEST | M03 engine suite (accepted); M00 scaffold for the UI journeys | `tests/integration/simulation/catalog-integrity.test.ts`; `tests/e2e/simulation/interaction.spec.ts`; `I-1205`, `E-1203`; audit report §4 |
| `T12-006` | `C12-04` | Acceptance-criteria runbook | ACCEPTANCE-CRITERIA | the four audit sections above | `scripts/acceptance-runbook.ts`; `U-1204`, `I-1206`; audit report §5 |

The six tasks are buildable in the plan-set order of `IMPLEMENTATION-PLAN.md` §5; only the shared
fixture class, the seeded student session and the pinned browser projects (step 1) precede them,
and steps 2–7 are independent of each other once step 1 lands. The titles and requirement cells
above are copied verbatim from `TASKS.md` §M12 (`:110-115`); no task is added, removed, split or
renumbered (decision 2).

## 2. Task Detail

### T12-001 — WCAG 2.1 AA audit (axe + manual) → C12-01

**Sub-steps:**

1. `scripts/a11y-audit.ts` scans every student route of `ACCESSIBILITY-TEST.md` §1 (dashboard,
   module view, simulation page, assessment attempt, feedback, tutor panel, notes, flashcards)
   with a seeded student session, classifies each violation by impact and appends one row per
   route to audit report §1.
2. `tests/e2e/accessibility/axe-scan.spec.ts` drives the routes and fails on an open
   `critical`/`serious` violation (rows `A-01`..`A-04`).
3. `U-1201` asserts the triage: the classifier maps impacts to gate outcomes and rejects a
   false-positive record without a rule id and reason.
4. The manual pass records `A-05`..`A-10` with browser, assistive technology and date.

**Tests that turn green:** `U-1201`, `E-1201`; manual rows `A-05`..`A-10` (their own `A-` ids).

**Files touched:** `scripts/a11y-audit.ts`, `tests/e2e/accessibility/axe-scan.spec.ts`,
`tests/unit/audit/a11y-triage.test.ts`, `docs/13-reports/M12-AUDIT-REPORT.md` §1.

**Documentation touched:** `ACCESSIBILITY-TEST.md` §5 (run rows appended).

**Risks:** `R-1202`, `R-1203`, `R-1204`.

### T12-002 — Browser-matrix smoke (Chrome/Edge/Android ≥ 120) → C12-02

**Sub-steps:**

1. Pin the three projects in `playwright.config.ts` (Chrome ≥ 120, Edge ≥ 120, Android Chrome
   ≥ 120 emulation) against `next build`/`next start`.
2. `U-1202` asserts the project list and fails a project below the floor.
3. `E-1202` runs the student journeys of `TEST-STRATEGY.md` §5 — Student join, Module read,
   Simulate, Assess, Feedback, Tutor — on all three projects, and records that the Teacher review
   and Admin journeys of the same table stay the deploy gate's.
4. `scripts/compat-matrix.ts` transposes the three reports into audit §2 rows (browser × journey
   × result).

**Tests that turn green:** `U-1202`, `E-1202`.

**Files touched:** `playwright.config.ts`, `tests/e2e/matrix/student-path.spec.ts`,
`tests/unit/audit/matrix-config.test.ts`, `scripts/compat-matrix.ts`,
`docs/13-reports/M12-AUDIT-REPORT.md` §2.

**Documentation touched:** `TEST-PLAN.md` §2 of `docs/11-quality/` (M12 run row),
`RESPONSIVE-DESIGN.md` §1 matrix confirmed unchanged.

**Risks:** `R-1201`, `R-1205`.

### T12-003 — Security test suite (adversarial) → C12-03

**Sub-steps:**

1. `scripts/security-audit.ts` enumerates the 66 `SEC-*` ids, writes one row per id to audit
   report §3 and fails on a missing or duplicated id (`U-1203`).
2. `I-1201` executes the §1 and §3 rows (`SEC-AUTH-01`..`09`, `SEC-SESS-01`..`05`) and re-runs the
   M01 rows `A-01`..`A-12` of `AUTH-RBAC.md` §10 as evidence.
3. `I-1202` executes the §2, §4, §5 and §6 rows (`SEC-AZ-01`..`07`, `SEC-VAL-01`..`05`,
   `SEC-RATE-01`..`05`, `SEC-CSRF-01`..`04`), re-uses M11's
   `tests/integration/security/route-coverage.test.ts` (`I-1108`) and the `SEC-AZ-05`
   client-role grep.
4. `I-1203` executes §7–§11 rows (`SEC-SECR-01`..`05`, `SEC-AI-01`..`09`, `SEC-DATA-01`..`06`,
   `SEC-AUDIT-01`..`05`, `SEC-SC-01`..`06`) and re-runs M11's `scripts/secret-scan.ts` (`I-1102`)
   and the registry audit of `SEC-SC-06`.
5. Adversarial fixtures: forged actor context, foreign `Origin`, tampered response body,
   prompt-injection chunk, oversized payload, expired/revoked session triple, cross-class export
   request.

**Tests that turn green:** `U-1203`, `I-1201`, `I-1202`, `I-1203`; re-runs `I-1102`, `I-1108`.

**Files touched:** `scripts/security-audit.ts`, `tests/integration/security/`,
`tests/unit/audit/security-row-coverage.test.ts`, `docs/13-reports/M12-AUDIT-REPORT.md` §3.

**Documentation touched:** `SECURITY-CHECKLIST.md` §1–§11 (evidence per executed row).

**Risks:** `R-1206`, `R-1207`.

### T12-004 — AI quality evaluation → C12-04

**Sub-steps:**

1. Fixtures under `tests/fixtures/ai/` (valid payload, missing mandatory field, score
   contradiction, embedded URL, extra fields, injection chunk, no-chunk case).
2. `I-1204` runs `AI-01`..`AI-05` (structured output conformance), `AI-06`..`AI-10` (retrieval
   evaluation), `AI-11`..`AI-14` (refusal, quota, timeout) through the stub adapter.
3. The failure-accounting outcomes (`schema_rejected`, `quota_blocked`, `provider_error`,
   `timeout`, `fallback_used`) each carry a fixture.
4. Rows land in audit report §4.

**Tests that turn green:** `I-1204`.

**Files touched:** `tests/integration/ai/quality-matrix.test.ts`, `tests/fixtures/ai/`,
`docs/13-reports/M12-AUDIT-REPORT.md` §4.

**Documentation touched:** `AI-QUALITY-TEST.md` §7 (offline run row).

**Risks:** `R-1208`.

### T12-005 — Simulation interaction test run → C12-04

**Sub-steps:**

1. Re-run the accepted M03 engine suite as the `SIM-01`..`SIM-10` evidence with
   `node --experimental-strip-types --test tests/unit/engine/*.test.ts` (13 files, 81 tests; the
   bare directory form fails on Windows — Node expands the directory as one test — so the glob is
   always written) and record the command and its output.
2. `I-1205` asserts `SIM-11`..`SIM-13` against the live catalog (`OP-SIM-01` parity, per-row
   `engine_version`, snapshot ≤ 8 KB).
3. `E-1203` runs `SIM-14`..`SIM-18` (drag/frame trace, keyboard-only control, mode switch and
   hazard announcement, boundary clamp, tutor snapshot handoff).
4. The standards checklist of `SIMULATION-TEST.md` §6 records IEC 60062 rows verbatim and PUIL
   rows `BLOCKED` by `BLK-001`.

**Tests that turn green:** `I-1205`, `E-1203`; re-run of the M03 suite.

**Files touched:** `tests/integration/simulation/catalog-integrity.test.ts`,
`tests/e2e/simulation/interaction.spec.ts`, `docs/13-reports/M12-AUDIT-REPORT.md` §4.

**Documentation touched:** `SIMULATION-TEST.md` §2, §6 (run rows).

**Risks:** `R-1205`, `R-1209`.

### T12-006 — Acceptance-criteria runbook → C12-04

**Sub-steps:**

1. `scripts/acceptance-runbook.ts` writes audit report §5 — one row per runbook step
   `AC-01`..`AC-08` of `docs/11-quality/ACCEPTANCE-CRITERIA.md` §2 with its evidence source (a
   test id or an artifact path) and its sign-off role.
2. `U-1204` asserts the assembler fails on a missing artifact or an ungraded row and that a
   re-run appends rather than rewrites.
3. `I-1206` dry-runs the assembly on the fixture class with every row graded
   `PASS`/`FAIL`/`BLOCKED`/`WAIVED(owner, date)`, and a failing `MUST` row blocks.

**Tests that turn green:** `U-1204`, `I-1206`.

**Files touched:** `scripts/acceptance-runbook.ts`,
`tests/unit/audit/runbook-assembler.test.ts`,
`tests/integration/audit/runbook-dry-run.test.ts`, `docs/13-reports/M12-AUDIT-REPORT.md` §5.

**Documentation touched:** `ACCEPTANCE-CRITERIA.md` §5 of `docs/11-quality/` (honesty rules
restated as the runbook's contract).

**Risks:** `R-1201`, `R-1207`.

## 3. Task Summary

| Task | Chapter | Requirement | Tests | Criterion |
| :--- | :--- | :--- | :--- | :--- |
| T12-001 | C12-01 | NFR-A11Y-001 | U-1201, E-1201 | AC-01, AC-02 |
| T12-002 | C12-02 | NFR-COMPAT-001 | U-1202, E-1202 | AC-03 |
| T12-003 | C12-03 | SECURITY-CHECKLIST | U-1203, I-1201, I-1202, I-1203 | AC-04, AC-05 |
| T12-004 | C12-04 | AI-QUALITY-TEST | I-1204 | AC-06 |
| T12-005 | C12-04 | SIMULATION-TEST | I-1205, E-1203 | AC-07 |
| T12-006 | C12-04 | ACCEPTANCE-CRITERIA | U-1204, I-1206 | AC-08, AC-09 |

Counts: 4 unit tests (`U-1201`..`U-1204`), 6 integration tests (`I-1201`..`I-1206`), 3 e2e tests
(`E-1201`..`E-1203`), 0 replaced — 13 new test rows, plus three re-run groups (the M03 engine
suite for `SIM-01`..`SIM-10`, M11's `I-1102` and `I-1108`, M01's `A-01`..`A-12`). Every
`U-`/`I-`/`E-` id appears in exactly one catalogue row of `TEST-PLAN.md` §5 and in at least one
row above; every criterion id `AC-01`..`AC-09` appears above, and no task row cites the closure
criterion (itself recorded in `ACCEPTANCE-CRITERIA.md` §1). No re-run is re-implemented; each is
recorded with its command and output.

## 4. Task Status

| Task | Status |
| :--- | :--- |
| `T12-001` WCAG 2.1 AA audit (axe + manual) | OPEN |
| `T12-002` Browser-matrix smoke (Chrome/Edge/Android ≥ 120) | OPEN |
| `T12-003` Security test suite (adversarial) | OPEN |
| `T12-004` AI quality evaluation | OPEN |
| `T12-005` Simulation interaction test run | OPEN |
| `T12-006` Acceptance-criteria runbook | OPEN |

All six tasks open: this plan-set is the G10 entry decision for M12; nothing of the milestone is
implemented yet. Statuses are updated in `PROGRESS.md` §1 as the build proceeds — M12 itself
never edits that file.

---

Status: APPROVED (pending human decision on this proposal)
Owner: Research Student
Last Updated: 2026-12-11
