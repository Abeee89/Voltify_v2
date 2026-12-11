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
