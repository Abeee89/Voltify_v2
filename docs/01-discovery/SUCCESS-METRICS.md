# Success Metrics

Stage: 1 — Discovery
Rule: a metric is accepted only when its measurement method is stated and reproducible from
stored data. Targets below are fixed values for v1, not ranges to be negotiated after the fact.

## 1. Product and Research Outcomes

| ID | Metric | Target | Measurement |
| :--- | :--- | :--- | :--- |
| SM-01 | Assessment completion rate per quiz | ≥ 80 % of enrolled students submit the quiz | Submitted attempts divided by active enrollments for the class, read from the attempt table behind `FR-ANALYTICS-004` |
| SM-02 | AI feedback generation success | ≥ 98 % of attempts that need feedback receive AI-generated prose; a fallback response counts as failure | Evaluations with AI-generated content divided by attempts with at least one wrong answer, excluding `FR-AI-014` fallback rows |
| SM-03 | Tutor answer grounded rate | ≥ 90 % of reviewed answers cite approved material and contain no unsupported curriculum claim | Manual rubric review of a fixed 30-answer sample, each answer checked against the chunk identifiers stored by `FR-AI-003` |
| SM-04 | Normalized gain pretest → posttest | N-Gain ≥ 0.3 (medium category) for the research class | Per-student N-Gain from pretest and posttest scores exported through `FR-ANALYTICS-004` |
| SM-05 | Teacher dashboard weekly active rate | ≥ 60 % of teachers open the diagnostic dashboard in a teaching week | Distinct teacher accounts with a dashboard view per week, from `FR-ANALYTICS-002` access records |
| SM-06 | Simulation engagement per module visit | ≥ 70 % of students perform at least one simulation interaction per module visit | Sessions containing a parameter change divided by module visits, from the log written by `FR-ANALYTICS-003` |
| SM-07 | Thesis acceptance | 100 % of `MUST` requirements pass their PRD acceptance criteria | Requirement-by-requirement acceptance review against `PRD.md` §3; any failing `MUST` requirement blocks acceptance |

## 2. Non-Functional Gates

These gates are pass/fail: a single observed breach fails the gate for that release.

| ID | Gate | Target | Requirement |
| :--- | :--- | :--- | :--- |
| SM-08 | Student page load | LCP ≤ 2.5 s at p75 on the school 10 Mbps link | NFR-PERF-001 |
| SM-09 | Simulation responsiveness | Input-to-frame ≤ 16 ms at p95 on a mid-range Android phone | NFR-PERF-002 |
| SM-10 | Tutor responsiveness | First streamed token ≤ 3 s at p95 | NFR-PERF-003 |
| SM-11 | Credential exposure | Zero provider keys or secrets in client bundles, HTML or responses | NFR-SEC-001 |
| SM-12 | Authorization coverage | Zero endpoints or actions relying on client-side role state | NFR-SEC-002 |
| SM-13 | Accessibility | Zero critical or serious WCAG 2.1 AA violations on student-facing pages | NFR-A11Y-001 |
| SM-14 | Browser support | Student path passes on Chrome/Edge ≥ 120 and Android Chrome ≥ 120 | NFR-COMPAT-001 |
| SM-15 | AI observability | 100 % of AI calls log provider, model, prompt version, token counts and latency | NFR-OBS-001 |
| SM-16 | Score integrity | Zero client-derived scores; every displayed score equals the stored value | NFR-DATA-001 |

## 3. Measurement Discipline

1. Every metric is computed from stored application data or from a recorded manual review; no
   metric is estimated by inspection.
2. SM-01, SM-02, SM-04 and SM-06 are computed after the posttest window closes, once, on the
   frozen dataset used in the thesis.
3. SM-03 requires the review rubric to be written before the sample is drawn, so the sample
   cannot be selected to fit the result.
4. A metric that cannot be measured because a blocker is open (`BLK-001`–`BLK-003`) is reported
   as `BLOCKED`, never as passed or as deferred without a reason.
5. Thresholds are not edited to match an observed result. If a target proves wrong, the change
   is an approved revision of this document with the reason recorded.

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-05