# M12 — Quality and Security Audit Acceptance Criteria

Milestone: M12 — Quality and Security Audit (G11 at exit)
Stage: 9 — Implementation Planning (prompt `9_plan_implementation.md`)
Scope: the ten acceptance criteria `AC-01`..`AC-10` of M12 — each with its evidence test ids and
report rows — plus the definition of done and the blockers and partial legs of the milestone.
Related: `IMPLEMENTATION-PLAN.md` (this set, lead doc); `TEST-PLAN.md` §5;
`PRD.md` §4 (the NFR thresholds, verbatim); `SUCCESS-METRICS.md` §2, §3; `TEST-STRATEGY.md` §6;
`ACCESSIBILITY-TEST.md`; `SECURITY-CHECKLIST.md`; `AI-QUALITY-TEST.md`; `SIMULATION-TEST.md`;
`ACCEPTANCE-CRITERIA.md` of `docs/11-quality/` §2, §4, §5; `MILESTONE-ROADMAP.md` §15.

## 1. Criteria AC-01..AC-10

| ID | Criterion | Evidence | Requirement |
| :--- | :--- | :--- | :--- |
| AC-01 | Zero critical or serious automated WCAG 2.1 AA violations on every student route | `E-1201`, `U-1201`; audit report §1 rows `A-01`..`A-04`; `SM-13` measured | NFR-A11Y-001, SM-13 |
| AC-02 | The manual keyboard and screen-reader pass is executed and recorded for every `A-05`..`A-10` row with browser, assistive technology and date | audit report §1 manual rows; `ACCESSIBILITY-TEST.md` §3 | NFR-A11Y-001 |
| AC-03 | The browser matrix is green on the pinned floor: the student path passes on Chrome ≥ 120, Edge ≥ 120 and Android Chrome ≥ 120 | `E-1202`, `U-1202`; audit report §2 rows; `SM-14` measured | NFR-COMPAT-001, SM-14 |
| AC-04 | Every `SEC-*` row of `SECURITY-CHECKLIST.md` is executed with `PASS`/`FAIL` recorded, or waived with owner, date and reason; no row is silently dropped | `U-1203`; audit report §3 (66 rows) | SECURITY-CHECKLIST, `MILESTONE-ROADMAP.md` §15 |
| AC-05 | The adversarial security suite proves the eleven control sections, including cross-role denial, forged actor contexts, tampered responses, injection fixtures and header checks | `I-1201`, `I-1202`, `I-1203`; re-runs `I-1102`, `I-1108` | SECURITY-CHECKLIST §1–§11; NFR-SEC-001/002 |
| AC-06 | The AI quality suite is green on the stub adapter: structured-output conformance, retrieval evaluation, refusal behaviour and failure accounting | `I-1204`; audit report §4 | `AI-QUALITY-TEST.md` §2–§6 |
| AC-07 | The simulation pyramid is green end to end: the M03 engine suite re-run, catalog/version/snapshot integrity and the interaction journeys | the M03 suite re-run (`SIM-01`..`SIM-10`); `I-1205`; `E-1203` | `SIMULATION-TEST.md` §1, §4, §5; `SIMULATION-VALIDATION.md` §1 |
| AC-08 | The audit report grades every row green or waived with owner and date, and an open `MUST` failure blocks closure | `docs/13-reports/M12-AUDIT-REPORT.md`; `MILESTONE-ROADMAP.md` §15 Definition of Done | `ACCEPTANCE-CRITERIA.md` §5 of `docs/11-quality/` |
| AC-09 | The release runbook of `docs/11-quality/ACCEPTANCE-CRITERIA.md` §2 is assembled and executable: one row for each step `AC-01`..`AC-08` of that runbook (cited in the qualified form "the runbook step `AC-0n` of `docs/11-quality/ACCEPTANCE-CRITERIA.md` §2", never bare) with its evidence source, append-only | `U-1204`, `I-1206`; audit report §5 | `ACCEPTANCE-CRITERIA.md` §2, §4 of `docs/11-quality/` |
| AC-10 | The milestone closes at `G11 (M12)`: `docs/13-reports/M12-TEST-REPORT.md` exists, `PROGRESS.md` §2 gains the row, `MILESTONE-ROADMAP.md` §15 is marked closed, and `SM-13`/`SM-14` are reported with their measured value or `BLOCKED` | the closure report; `GOVERNANCE.md` §4 | `GOVERNANCE.md` §8, §10 |

Every cited test id exists in `TEST-PLAN.md` §5, and every criterion id appears in exactly one row
of this table. Criteria `AC-01`..`AC-09` also appear in the trace tables
(`IMPLEMENTATION-PLAN.md` §4, `TASK-BREAKDOWN.md` §3, `TEST-PLAN.md` §5); `AC-10` is cited by the
closure bullet of §2 only and by no task row. The milestone-local ids `AC-01`..`AC-10` are never
the release-runbook steps: wherever a step of the runbook of
`docs/11-quality/ACCEPTANCE-CRITERIA.md` §2 is meant, this set writes the qualified form "the
runbook step `AC-0n` of `docs/11-quality/ACCEPTANCE-CRITERIA.md` §2", so the milestone id and the
release-step id stay unambiguous.

## 2. Definition of Done

Restates `IMPLEMENTATION-PLAN.md` §8:

- `U-1201`..`U-1204`, `I-1201`..`I-1206` and `E-1201`..`E-1203` green per status; every leg that
  cannot run recorded `BLOCKED` with its owner or `DEFERRED` with owner and date, never `PASS`.
- The M03 engine suite re-run green with its command and output recorded
  (`node --experimental-strip-types --test tests/unit/engine/*.test.ts`, 13 files, 81 tests).
- All 66 `SEC-*` rows of `SECURITY-CHECKLIST.md` executed with `PASS`/`FAIL` recorded, or waived
  with owner, date and reason; no row silently dropped.
- Zero open critical or serious automated WCAG 2.1 AA violations on the student routes
  (`SM-13`); rows `A-05`..`A-10` recorded with browser, assistive technology and date.
- The browser matrix green on the three pinned projects (`SM-14`).
- `I-1204` green on the stub adapter with the stub boundary declared; `I-1205` and `E-1203` green
  or blocked with the M00/M03 owner named.
- `docs/13-reports/M12-AUDIT-REPORT.md` grades every row green or waived with owner and date, and
  the runbook dry run grades every step of the runbook of
  `docs/11-quality/ACCEPTANCE-CRITERIA.md` §2 and blocks on an open `MUST` failure.
- `G11 (M12)` is passed; `PROGRESS.md` §2 gains the row; `MILESTONE-ROADMAP.md` §15 is marked
  closed; `docs/13-reports/M12-TEST-REPORT.md` exists (`AC-10`).
- Deferred items are recorded with owner and date, and never block closure.

## 3. Blockers and Partial Legs

| Row | Status | Note |
| :--- | :--- | :--- |
| `U-1201`..`U-1204`, `I-1201`..`I-1206`, `E-1201`..`E-1203` | `NOT RUN` | no `package.json`, no Playwright/Vitest toolchain and no Neon connection string at plan time (2026-12-11) |
| `A-01`..`A-04`, `A-05`..`A-10`, `E-1201` | `BLOCKED` | owner M00/M03: no scaffold and no M03 UI chapters, so no student route renders |
| `E-1202` and the real-device matrix | `DEFERRED` | owner M13, 2026-12-11: the staging deploy gate runs it (`TEST-PLAN.md` §1) |
| `I-1201`..`I-1206`, `U-1203` | `BLOCKED` | owner M01–M07: the modules, guards and `ai_calls` writers do not exist yet |
| `SIM-01`..`SIM-10` | runnable now | re-run of the accepted M03 suite; the only leg with executed evidence at build start |
| `SIM-14`..`SIM-18`, `E-1203` | `BLOCKED` | owner M00/M03: the interaction journeys need the simulation UI |
| the PUIL/MCB rows of the standards checklist | `BLOCKED` | `BLK-001`; reported `BLOCKED`, never `PASS` (`R-1209`) |
| `SEC-*` rows whose verification needs the assembled app | `BLOCKED` | the owning milestone is named per row; never silently dropped (`R-1206`) |
| `BLK-001`, `BLK-002`, `BLK-003` | no M12-wide effect | verified in `RISKS-AND-BLOCKERS.md` §2 |

Closure is blocked only by a failing `MUST` criterion with no `PARTIAL` or `DEFERRED` record;
`SHOULD` failures are recorded with owner and date (`TEST-STRATEGY.md` §6).

---

Status: APPROVED (pending human decision on this proposal)
Owner: Research Student
Last Updated: 2026-12-11
