# M12 — Quality and Security Audit Dependency Map

Milestone: M12 — Quality and Security Audit (G11 at exit)
Stage: 9 — Implementation Planning (prompt `9_plan_implementation.md`)
Scope: what M12 receives, what it builds internally, what it hands out, and the verification gate
of the milestone — the audit evidence the platform owes at its closure: the accessibility,
compatibility, security and quality rows of the audit report, and the runbook assembler that
transposes them into the release runbook.
Related: `IMPLEMENTATION-PLAN.md` (this set, lead doc); `MILESTONE-ROADMAP.md` §15;
`TASKS.md` §M12; `GOVERNANCE.md` §4, §10; `docs/00-governance/BLOCKERS.md`;
`docs/10-tasks/BLOCKERS.md`; `TEST-STRATEGY.md` §7; `TEST-PLAN.md`; `ACCESSIBILITY-TEST.md`;
`SECURITY-CHECKLIST.md`; `AI-QUALITY-TEST.md`; `SIMULATION-TEST.md`; `ACCEPTANCE-CRITERIA.md`;
`PROJECT-STRUCTURE.md` §5; `API-ENDPOINT-MAP.md` §2, §6; the M11 plan set; the M03 engine record.

## 1. Inbound Dependencies

| Dependency | Source | Used for | Status at plan time |
| :--- | :--- | :--- | :--- |
| the M11 audit harnesses (`scripts/secret-scan.ts`, `tests/integration/security/route-coverage.test.ts`, the budget gates) | the M11 plan set and its closure evidence | the re-runs `I-1102` and `I-1108`, cited as security evidence | planned, not built |
| the M03 engine suite (`tests/unit/engine/`, 13 files, 925 lines) | M03, accepted at the human G4 decision 2026-12-07 | the `SIM-01`..`SIM-10` evidence of the pyramid | **built, green** (81 tests, 2026-12-11) |
| the M00 scaffold, `package.json`, `tsconfig.json` and `playwright.config.ts` | M00 (C00-01) | the three pinned projects, every e2e journey and every unit run | planned; absent at plan time |
| the M01–M10 modules, guards and entry points; the 50 `OP-` rows of `API-ENDPOINT-MAP.md` §2 and the 13 `RD-` rows of §6 | M01..M10 | the 66 `SEC-*` rows and the adversarial suite: the subjects under audit | not built at plan time |
| the `docs/11-quality/` specification set (all seven files, APPROVED 2026-12-05/06) | stage 8 (`G9`) | the audit rows, thresholds, id families and status vocabulary M12 distributes over its chapters | present |
| the M03 UI chapters (C03-03..C03-05) | M03, deferred to the M00 scaffold | the rendered student routes the axe scan and the interaction journeys need | deferred, owner M00/M03 |
| `docs/13-reports/` | none yet | the audit report and the closure report | **absent — created by this milestone's build** |
| a disposable Neon branch | M13 environment provisioning; a branch per integration run | the integration suites of `C12-03` and `C12-04` | absent |
| a seeded fixture class with a student session | this milestone (step 1) | the isolation contract of every suite | absent at plan time |
| the staging deploy | M13 | the deferred matrix and device legs, and the production provider re-run | absent, owner M13 |

## 2. Intra-M12 Dependencies

| From | To | Edge |
| :--- | :--- | :--- |
| the fixture class and the seeded student session (step 1) | every audit suite (steps 2–7) | one seeded class and session; no suite derives its own |
| the axe runner (step 2) | audit report §1 | one row per student route, classified by impact |
| the pinned Playwright projects (step 3) | the matrix spec and the interaction spec | the three projects are the only browsers the e2e rows run on |
| the security row accounting (step 4) | audit report §3 | one row per `SEC-*` id; the accounting fails on a dropped row |
| the stub-adapter fixtures (step 5) | the AI matrix | one fixture per expectation family and per failure outcome |
| the M03 suite re-run (step 6) | audit report §4 | the pyramid evidence with its command and output |
| the four audit sections (steps 2–6) | the runbook assembler (step 7) | the assembler transposes each section into its runbook row |
| the runbook (step 7) | the closure report | the closure report cites the assembled rows and their sign-off roles |

The four chapters are otherwise independent: once step 1 lands, steps 2–7 may run in any order.
Only the fixture class, the seeded session and the pinned matrix configuration precede them.

## 3. Outbound Dependencies

| Dependency | Consumer | Note |
| :--- | :--- | :--- |
| the audit report `docs/13-reports/M12-AUDIT-REPORT.md` | M13 (the deploy gate re-runs the matrix and the device smoke on staging), M15 (the release runbook steps of `docs/11-quality/ACCEPTANCE-CRITERIA.md` §2 and the thesis annex), and every later milestone's review | the audit evidence of roadmap §15 |
| the security row evidence | the `SECURITY-CHECKLIST.md` rows due at `G11` | each executed row carries its evidence per the checklist |
| the simulation pyramid evidence | the M03 record (`T03-014`'s page-level leg stays where `TASKS.md` put it) | the pyramid runs against the accepted engine suite; M12 does not re-open the deferred leg |
| the axe harness and the pinned matrix configuration | the M13 deploy gate | re-used there for the staging and device legs |
| the runbook assembler | M15's human sign-off | the release run is assembled here and signed there |
| the audit report's `SM-13` and `SM-14` rows | the M15 success-metric readout | the two pass/fail metrics of this milestone |

## 4. Verification Gate

Before `G11 (M12)` is raised, each row of this gate must hold, proven by the artifact named in
`TEST-PLAN.md` §3 — `docs/13-reports/M12-AUDIT-REPORT.md` plus the closure report:

1. The fixture class and the seeded student session exist and are asserted by every suite.
2. `U-1201`..`U-1204` are green.
3. `E-1201` reports zero open `critical` or `serious` violations on every student route, or the
   milestone does not close.
4. `E-1202` is green on the three pinned projects (Chrome ≥ 120, Edge ≥ 120, Android Chrome
   ≥ 120).
5. Each of the 66 `SEC-*` rows carries `PASS`/`FAIL` or `WAIVED(owner, date, reason)`, with
   `I-1201`..`I-1203` and the re-runs `I-1102`, `I-1108` as evidence.
6. `I-1204` is green with the stub boundary declared.
7. The M03 suite re-run is green and `I-1205`, `E-1203` are green or blocked with the M00/M03
   owner named.
8. Rows `A-05`..`A-10` are recorded with browser, assistive technology and date.
9. `docs/13-reports/M12-AUDIT-REPORT.md` grades every row and `I-1206`'s dry run blocks on an
   open `MUST` failure.
10. `BLK-001`, `BLK-002` and `BLK-003` effects are verified as in §2 of
    `RISKS-AND-BLOCKERS.md`, and `PROGRESS.md` §2 gains the `G11 (M12)` row at closure only —
    M12 never edits that file.

---

Status: APPROVED (pending human decision on this proposal)
Owner: Research Student
Last Updated: 2026-12-11
