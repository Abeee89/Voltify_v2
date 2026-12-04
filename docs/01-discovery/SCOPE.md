# Scope

Stage: 1 — Discovery
Boundary: version 1 of the platform, delivered as the thesis artefact for SMK Nasional Berbah.

## 1. In Scope (v1)

Every bullet ends with the requirement identifiers that implement it, so the boundary is
traceable rather than asserted.

- Three roles with server-enforced separation: `FR-AUTH-001`, `FR-AUTH-002`, `FR-AUTH-004`, `FR-AUTH-005`, `FR-AUTH-007`, `FR-ADMIN-001`, `FR-ADMIN-002`, `FR-ADMIN-003`.
- Class-code enrollment, roster management and code lifecycle: `FR-AUTH-003`, `FR-AUTH-006`, `FR-CLASS-001`, `FR-CLASS-002`, `FR-CLASS-003`, `FR-CLASS-004`, `FR-CLASS-005`, `FR-CLASS-006`, `FR-CLASS-007`.
- Six curriculum topics delivered as ordered modules with objectives, multimedia and embedded simulations: `FR-LEARN-001`, `FR-LEARN-002`, `FR-LEARN-003`, `FR-LEARN-004`, `FR-LEARN-005`, `FR-LEARN-006`, `FR-LEARN-007`.
- Four core simulations on one deterministic engine, with controls, formula panels and a tutor handoff: `FR-SIM-001`, `FR-SIM-002`, `FR-SIM-003`, `FR-SIM-004`, `FR-SIM-005`, `FR-SIM-006`, `FR-SIM-007`.
- Three enrichment simulations (multimeter, single-phase wiring, power and kWh meter): `FR-SIM-008`, `FR-SIM-009`, `FR-SIM-010`.
- Multiple-choice assessment with authoring, distractor diagnosis, three assessment types, publication, attempts, deterministic scoring, review and class item analysis: `FR-ASSESS-001`, `FR-ASSESS-002`, `FR-ASSESS-003`, `FR-ASSESS-004`, `FR-ASSESS-005`, `FR-ASSESS-006`, `FR-ASSESS-007`, `FR-ASSESS-008`, `FR-ASSESS-009`, `FR-ASSESS-010`.
- AI layer, diagnostic feedback, tutor, retrieval grounding, guardrails, validation, prompt versioning, quotas and graceful degradation: `FR-AI-001`, `FR-AI-002`, `FR-AI-003`, `FR-AI-004`, `FR-AI-005`, `FR-AI-006`, `FR-AI-007`, `FR-AI-008`, `FR-AI-009`, `FR-AI-010`, `FR-AI-011`, `FR-AI-012`, `FR-AI-013`, `FR-AI-014`, plus AI usage monitoring `FR-ADMIN-004`.
- Student progress, teacher misconception heatmap, learning-activity log, CSV export for the research analysis and evaluation history: `FR-ANALYTICS-001`, `FR-ANALYTICS-002`, `FR-ANALYTICS-003`, `FR-ANALYTICS-004`, `FR-ANALYTICS-005`.
- Notes, flashcards, competence badges and the K3 safe/hazard simulation mode: `FR-EXTRA-001`, `FR-EXTRA-002`, `FR-EXTRA-003`, `FR-EXTRA-004`.
- In-app notifications for exactly three events: `FR-NOTIF-001`, `FR-NOTIF-002`, `FR-NOTIF-003`.

Summary: 71 functional requirements, 9 non-functional requirements, one school, one academic
year, Indonesian user-facing content.

## 2. Out of Scope (v1)

| Excluded item | Reason |
| :--- | :--- |
| Native iOS or Android applications | Responsive web application only; no store distribution. |
| Offline mode | Sessions and assessment state require a network connection. |
| Video conferencing or live classes | No media infrastructure in the thesis scope. |
| Payment, subscription or billing | School-funded single deployment; no billing requirement. |
| Multi-school tenancy | One school, one academic year in v1. |
| SCORM or third-party LMS import/export | No external LMS integration is required. |
| Non-electrical vocational subjects | Subject scope is the six listed areas. |
| Free-text or essay questions | Scoring must stay deterministic (AGENTS.md §3). |
| Parent or guardian portal | Prompt `1` defines exactly three roles. |
| Native push notifications | Notification channels are in-app only. |

## 3. Boundary Rules

1. An out-of-scope item is never restated as a requirement; if it is later needed, it enters
   through a revised `PRD.md` and an approved revision of this file, not through a comment in
   code.
2. A requirement that cannot be verified without a blocker stays in scope but cannot be marked
   accepted until the blocker closes; `BLK-001`, `BLK-002` and `BLK-003` are the current ones.
3. Priority does not change the boundary: a `SHOULD` requirement is inside v1 and may not be
   dropped silently. Dropping one requires an approved scope revision naming the identifier.
4. The three enrichment simulations (`FR-SIM-008`–`FR-SIM-010`) are `SHOULD`. If the thesis
   needs them as a graded deliverable, their priority is raised in `PRD.md` by an approved
   change, and `SUCCESS-METRICS.md` gains their acceptance row; they are not removed instead.

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-05