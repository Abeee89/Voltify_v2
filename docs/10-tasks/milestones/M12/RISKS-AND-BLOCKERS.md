# M12 — Quality and Security Audit Risks and Blockers

Milestone: M12 — Quality and Security Audit (G11 at exit)
Stage: 9 — Implementation Planning (prompt `9_plan_implementation.md`)
Scope: the nine milestone risks `R-1201`..`R-1209`, the three project-wide blockers and their
effect on this milestone, and the escalation rows that need a human decision before the affected
work runs.
Related: `IMPLEMENTATION-PLAN.md` (this set, lead doc); `docs/00-governance/BLOCKERS.md`;
`docs/10-tasks/BLOCKERS.md`; `MILESTONE-ROADMAP.md` §15; `PRD.md` §4; `SUCCESS-METRICS.md` §2, §3;
`TEST-STRATEGY.md` §1, §6; `ACCESSIBILITY-TEST.md`; `SECURITY-CHECKLIST.md`;
`AI-QUALITY-TEST.md`; `SIMULATION-TEST.md`; `ACCEPTANCE-CRITERIA.md`; `TEST-PLAN.md` §1;
`GOVERNANCE.md` §4; `TASKS.md` §M12; the M01 plan set (the `A-02`/`A-03` precedent).

## 1. Milestone Risks R-1201..R-1209

| ID | Risk | Likelihood / Impact | Effect on gate | Mitigation |
| :--- | :--- | :--- | :--- | :--- |
| R-1201 | The audit cannot execute at plan time: no scaffold, no `package.json`, no Neon branch, no staging deploy | Certain at plan time / Low (the plan and harnesses are the deliverable now) | Does not block the plan-set; every leg is `NOT RUN`/`BLOCKED` with an owner | Plan now, execute with M00–M11; each blocked row names its owning milestone and its missing input |
| R-1202 | A route that cannot render (missing seed, session or fixture class) yields a meaningless axe result | Medium / High (an unrendered page cannot be scanned) | The row is `BLOCKED`, never `PASS` | One seeded fixture class and a seeded student session per `TEST-PLAN.md` §2; a non-rendering route is recorded with the missing input |
| R-1203 | Automated axe coverage is partial, so a green scan is mistaken for full conformance | High (axe detects a subset of WCAG failures) / High (SM-13 is pass/fail) | No gate effect — the manual pass is mandatory | Rows `A-05`..`A-10` executed and recorded per `ACCESSIBILITY-TEST.md` §3; the report states the tooling boundary |
| R-1204 | The manual pass depends on one operator's environment and browser versions | Medium / Medium (a non-reproducible claim) | No gate effect | Each row records browser, assistive technology and date; rows re-run on the pinned versions of decision 7 |
| R-1205 | Android Chrome ≥ 120 emulation is not a real device | High / Medium (device-only defects survive emulation) | No gate effect — the boundary is stated | The matrix records the emulation profile; the real-device smoke stays the M13 staging deploy gate |
| R-1206 | Security rows needing the assembled app cannot run before M00–M05 land | Certain at plan time / Medium (a silently skipped row weakens the gate) | Does not block: those rows are `BLOCKED` with the owning milestone named | `U-1203` fails on a dropped row; every blocked row names its missing input, mirroring the M01 `A-02`/`A-03` precedent |
| R-1207 | A waived row silently relaxes the gate | Medium / High (a waiver is invisible unless recorded) | A waiver never covers `SM-13`/`SM-14`, which are pass/fail | `WAIVED` requires owner, date and reason; `U-1203`/`U-1204` fail on a row without them; `ACCEPTANCE-CRITERIA.md` §5 honesty rules apply |
| R-1208 | The stub-adapter AI suite passes while production behaviour differs | Medium / Medium (`BLK-003` keeps the provider open) | No gate effect — the stub boundary is declared | The audit report names the stub boundary; the production re-run belongs to M13 with the selected provider (`AI-QUALITY-TEST.md` §1) |
| R-1209 | The PUIL KHA/voltage-drop and MCB B-curve values carry `REQUIRING SCHOOL VALIDATION` while `BLK-001` is open, so `SIM-05`, `SIM-06` and the §6 checklist rows cannot be graded | Certain while `BLK-001` is open / Medium | Does not block: those rows are `BLOCKED` by `BLK-001` | `SIMULATION-TEST.md` §2, §6: a `REQUIRING SCHOOL VALIDATION` value is reported `BLOCKED`, never `PASS` |

Every risk above is cited by at least one task of `TASK-BREAKDOWN.md` §2, and every `R-120n` cited
there exists here.

## 2. Project Blockers

| ID | Blocker | Effect on M12 |
| :--- | :--- | :--- |
| BLK-001 | The official Fase E CP/ATP document has not been supplied | The PUIL KHA/voltage-drop and MCB B-curve values and the CP-derived rows stay `REQUIRING SCHOOL VALIDATION`, so `SIM-05`, `SIM-06` and the §6 checklist rows report `BLOCKED` (never `PASS`) |
| BLK-002 | School materials for the RAG corpus have not been supplied | **No effect.** `docs/10-tasks/BLOCKERS.md` records that the AI acceptance uses the platform corpus, so the stub-adapter matrix runs |
| BLK-003 | The provider account and budget are undecided | **No effect.** No M12 test calls a paid provider and the secret scan greps the configured prefixes regardless of provider (`AI-QUALITY-TEST.md` §1) |

No other open blocker of `docs/00-governance/BLOCKERS.md` touches M12, and
`docs/10-tasks/BLOCKERS.md` is current.

## 3. Escalation

| # | Decision needed | Options | Recommended | Status |
| :--- | :--- | :--- | :--- | :--- |
| 1 | Audit execution timing | (a) approve the plan-set now and record every audit leg `NOT RUN`/`BLOCKED` with owners until M00–M11 land; (b) postpone the M12 plan-set until after M11's build | (a) — prompt 9's plan-set is the G10 decision record, and the M10/M11 sets were approved ahead of their dependencies | Pending human confirmation at build time |
| 2 | Android coverage | (a) emulation profile in CI plus the real-device smoke at M13's staging gate; (b) require a physical Android device for M12 | (a) — decision 7; the staging deploy gate owns the device smoke (`R-1205`) | Pending human confirmation at build time |
| 3 | Waivers | (a) `WAIVED` requires owner, date and reason and never covers `SM-13`/`SM-14`; (b) the Research Student may waive any row | (a) — roadmap §15 "waived rows must name the owner and the date"; `SUCCESS-METRICS.md` §3 | Fixed decision of this plan-set (decision 8) |
| 4 | Manual accessibility environment | (a) Chrome + NVDA on Windows and Safari + VoiceOver on macOS as `ACCESSIBILITY-TEST.md` §3 states; (b) automated scan only | (a) — decision 6; an automated-only pass cannot claim `SM-13` | Fixed decision of this plan-set (decision 6) |
| 5 | Milestone criteria ids | (a) keep the milestone-local `AC-01`..`AC-10` and disambiguate the release runbook by qualification; (b) renumber the milestone ids | (a) — every sibling set uses milestone-local `AC-0n`, and `ACCEPTANCE-CRITERIA.md` §2 of `docs/11-quality/` owns the release runbook ids | Fixed decision of this plan-set (decision 11) |

Escalations 1–2 are recorded for build-time confirmation; escalations 3–5 are fixed decisions of
this plan-set. Approval of the plan-set is the single G10 decision for M12, and any change to
decisions 1–13 of `IMPLEMENTATION-PLAN.md` must be recorded in
`docs/13-reports/M12-TEST-REPORT.md` and on this table before the affected work runs.

---

Status: APPROVED (pending human decision on this proposal)
Owner: Research Student
Last Updated: 2026-12-11
