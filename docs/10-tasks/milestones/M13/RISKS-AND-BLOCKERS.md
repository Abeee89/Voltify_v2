# M13 — Deployment Readiness Risks and Blockers

Milestone: M13 — Deployment Readiness (G11 at exit)
Stage: 9 — Implementation Planning (prompt `9_plan_implementation.md`)
Scope: the seven milestone risks `R-1301`..`R-1307`, the three numbered blockers with the
unnumbered environment row and their effect on this milestone, and the escalation rows that need a
human decision before the affected work runs.
Related: `IMPLEMENTATION-PLAN.md` (this set, lead doc); `TASK-BREAKDOWN.md` §2;
`ACCEPTANCE-CRITERIA.md` §3; `docs/00-governance/BLOCKERS.md`; `docs/10-tasks/BLOCKERS.md`;
`MILESTONE-ROADMAP.md` §16; `GOVERNANCE.md` §4, §8, §10; `docs/11-quality/TEST-STRATEGY.md` §6;
`DEPLOYMENT.md`; `ENVIRONMENT-VARIABLES.md`; `DATABASE-MIGRATION.md`; `BACKUP-RESTORE.md`;
`MONITORING.md`; `RUNBOOK.md`; `SEED-DATA-STRATEGY.md` §7, §9; `SUCCESS-METRICS.md` §2, §3.

## 1. Milestone Risks R-1301..R-1307

| ID | Risk | Likelihood / Impact | Effect on gate | Mitigation |
| :--- | :--- | :--- | :--- | :--- |
| R-1301 | The environments do not exist: the unnumbered `Environment readiness` row of `docs/10-tasks/BLOCKERS.md` records that the Vercel account and Neon project are not provisioned | Certain at plan time / High for the drills, none for the documents | The plan set is not blocked; every drill row is `BLOCKED` with that row as owner | Write the config, scripts, workflow and documentation now; the drill becomes verification, not design |
| R-1302 | A drill run against a real branch can damage data | Medium / High (a destroyed branch loses school data) | No gate effect while drills use scratch branches | Drills run only on scratch branches; `prod` is touched only by a promotion; the demo seed refuses `NODE_ENV = production` (`SEED-DATA-STRATEGY` §7) |
| R-1303 | One timed run is quoted as a guarantee | Medium / Medium (an unreproducible readiness claim) | No gate effect — the measured value is evidence, not a threshold | Record the duration with date and machine; a miss against `RTO` ≤ 1 hour is recorded, never rounded or averaged |
| R-1304 | A secret reaches the repository through a `.env` file or an example | Low / High (`SM-11` breach) | Pass/fail: `SM-11` forbids any committed secret | Only `.env.example` is committed; `.gitignore` already ignores `.env` and `.env.*`; the secret scan is the `SM-11` gate |
| R-1305 | The three environments drift in their variable keys | Medium / High (a deploy that works on staging fails on prod) | Pass/fail: the parity rule | Parity by construction: one schema, three manifests, `U-1301` and `I-1303` |
| R-1306 | The seed's curriculum rows are `provisional` under `BLK-001` and a drill strips the marker | Certain while `BLK-001` is open / Medium | Does not block: the rows stay marked and `cp_mappings` updates only while provisional | `SEED-DATA-STRATEGY` §9 governs the marker; `I-1302` asserts counts, never official CP codes |
| R-1307 | The eight catalog simulation rows are M14's `T14-002`; before that the seed has no catalog | Certain at plan time / Medium (a `DV-03` assertion without data) | The catalog count reports `BLOCKED` naming M14, never `PASS` | Seed platform-authored reference rows only; record the catalog check as `BLOCKED` with `T14-002` as owner |

Every `R-130n` cited in `TASK-BREAKDOWN.md` §2 exists here, and every risk above is cited by at
least one task of that section.

## 2. Project Blockers

| ID | Blocker | Effect on M13 |
| :--- | :--- | :--- |
| `BLK-001` | The official Fase E CP/ATP document has not been supplied | Seed curriculum rows stay `provisional`; no test asserts an official CP code (R-1306) |
| `BLK-002` | School materials for the RAG corpus have not been supplied | **No effect.** The drill seeds platform-authored content only (`SEED-DATA-STRATEGY` §9) |
| `BLK-003` | The provider account, keys and budget are undecided | `AI_PROVIDER_ACTIVE=stub` in all three environments; no provider key is committed; production key rotation stays deferred |
| Environment readiness (unnumbered, `docs/10-tasks/BLOCKERS.md` row 4) | The Vercel account and Neon project are not provisioned | `T13-002`'s staging promotion, `T13-003`'s fresh branch and `T13-005`'s drills are `BLOCKED` until they exist; the document set is written without credentials |

## 3. Escalation

| # | Decision needed | Options | Recommended | Status |
| :--- | :--- | :--- | :--- | :--- |
| 1 | Drill timing versus environment provisioning | (a) approve the plan set now and record every drill `BLOCKED` until the environments exist; (b) postpone M13 planning until they do | (a) | Pending human confirmation at build time |
| 2 | Data safety during the drills | (a) scratch branches only; (b) rehearse the restore on the `prod` branch outside school hours | (a) | Pending human confirmation at build time |
| 3 | `RTO` evidence for the restore drill | (a) record the measured duration with date and machine; (b) treat ≤ 1 hour as a documented target without measurement | (a) | Pending human confirmation at build time |
| 4 | The example environment file | (a) `.env.example` with placeholders only; (b) a filled example for operator convenience | (a) | Fixed decision of this plan-set (decision 1) |

Approval of this plan set is the single `G10 (M13)` decision; the three pending rows above are the
only topics that need a further human word during the build, and each of them is already
recommended in the direction the fixed decisions take.

---

Status: APPROVED (pending human decision on this proposal)
Owner: Research Student
Last Updated: 2026-12-12
