# Acceptance Criteria

Stage: 8 — Quality and Deployment Planning
Scope: the measurable acceptance criteria that gate version 1 release. Every `MUST`
requirement of `PRD.md` §3 passes its acceptance criterion (SM-07), every non-functional
threshold of `SUCCESS-METRICS.md` §2 is measured, and the runbook below is how a human signs
release. This file is the executable acceptance plan of prompt `8` ("Define measurable
acceptance criteria").
Related: `PRD.md`, `SUCCESS-METRICS.md`, `TEST-STRATEGY.md`, `TEST-PLAN.md`,
`docs/10-tasks/MILESTONE-ROADMAP.md` M15, `docs/13-reports/`.

## 1. Requirement Acceptance Model

A requirement is accepted when its PRD acceptance criterion is verified by the named method:

| Class | Count | Verified by | Fails on |
| :--- | :--- | :--- | :--- |
| `MUST` FRs | 71 × priority | Requirement-by-requirement acceptance review | Any failing `MUST` blocks release (SM-07) |
| `SHOULD` / `MAY` FRs | remainder | Same review, severity recorded | Waived only with an owner and date |
| NFRs (9) | 9 thresholds | The gate run of `SUCCESS-METRICS.md` §2 | A single observed breach fails the gate for that release |
| Success metrics | SM-01..SM-16 | Measurement from stored data / recorded review | Threshold not met → release is `NOT ACCEPTED` |

## 2. Acceptance Runbook (M15, G14)

| Step | Action | Evidence | Sign-off |
| :--- | :--- | :--- | :--- |
| AC-01 | Full e2e regression on staging with the fixture class | Playwright report, all journeys green | Research Student |
| AC-02 | Requirement-by-requirement review of `PRD.md` §3 | The review table: every FR row with PASS/FAIL and the test id | Research Student |
| AC-03 | NFR gate readout (`SUCCESS-METRICS.md` §2) | Per-gate measurement; SM-08..SM-16 rows | Research Student |
| AC-04 | Success-metric computation on the frozen thesis dataset | SM-01..SM-07 rows with the measurement method named | Research Student |
| AC-05 | Accessibility and compatibility gates | `ACCESSIBILITY-TEST.md` and matrix smoke rows | Research Student |
| AC-06 | Security checklist final pass | `SECURITY-CHECKLIST.md` rows at G11 all green or waived with owner/date | Research Student |
| AC-07 | Thesis readiness check | SM-04 N-Gain report, export files, thesis annex list | Research Student |
| AC-08 | Release decision | This runbook signed `ACCEPTED` / `NOT ACCEPTED` with findings | Human owner |

## 3. Measurable Criteria per Capability (excerpt)

| Capability | Criterion (measurable) | Source |
| :--- | :--- | :--- |
| Authentication | A valid pair creates a server session; five failures lock for 10 minutes; logout revokes | `PRD.md` FR-AUTH-001/004/007 |
| Class join | A valid code creates exactly one enrollment; expired code refused with the Indonesian message | FR-AUTH-003, FR-CLASS-002 |
| Modules | Six topics reachable; unpublished never listed; completion marks once | FR-LEARN-001/005/006 |
| Simulation | 8 catalog rows render; fixtures exact; frame trace ≤ 16 ms p95; snapshot ≤ 8 KB | FR-SIM-001/006, P-02, SIM-13 |
| Assessment | Score = correct/total recomputable from stored rows; review hides keys pre-close | FR-ASSESS-006/007 |
| AI feedback | ≥ 98 % of needy attempts get AI prose (SM-02); fallback counts as failure | SM-02 |
| AI tutor | First token ≤ 3 s p95; refusal on live attempt logged | FR-AI-009, P-03 |
| Analytics | Export one row per attempt with header; heatmap totals equal submissions | FR-ANALYTICS-002/004 |

## 4. Release Gates

| Gate | Pass condition |
| :--- | :--- |
| G11 per milestone | Milestone test report green; SEC-* rows due green |
| G13 (audit) | WCAG AA, matrix, security and AI/simulation suites green |
| G14 (deployment readiness) | Drill logs recorded; ops docs complete |
| G15 (content) | Seed loads on a fresh branch; traceability script green; BLK-001 markers honest |
| G16 (acceptance) | This runbook signed; SM-01..SM-16 reported; no open `MUST` failure |

## 5. Honesty Rules

- A criterion is met only when the named method observed it; `SUCCESS-METRICS.md` §3 forbids
  estimation by inspection.
- An open blocker (`BLK-001`–`BLK-003`) reports the affected metric as `BLOCKED`, never as
  passed.
- A threshold is never edited to match a result; a wrong target is an approved revision of the
  owning document with the reason recorded.

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-06