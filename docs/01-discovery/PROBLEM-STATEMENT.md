# Problem Statement

Stage: 1 — Discovery
Source of field evidence: `Resume_Pengembangan_E-Learning_Dasar_Listrik_AI.md` §1 (thesis
design reference). No independent school survey data exists in the repository; every problem
below is therefore stated as a design premise of the thesis, not as a measured finding.

## 1. Problem List

| ID | Problem | Affected actor | Evidence source | Addressed by |
| :--- | :--- | :--- | :--- | :--- |
| PR-01 | Multiple-choice assessment returns only a numeric score. A student who answers four of ten items wrongly learns that they scored six, not which concept they misunderstood or why the chosen option was wrong. The teacher receives the same undifferentiated score and cannot locate a class-wide misconception. | Student, Teacher | `Resume` §1, row 1 | Distractor-metadata diagnosis (`FR-ASSESS-002`), deterministic scoring (`FR-ASSESS-006`), AI diagnostic feedback (`FR-AI-004`, `FR-AI-005`), misconception heatmap (`FR-ANALYTICS-002`), remedial micro-quiz (`FR-AI-010`) |
| PR-02 | Abstract electrical relationships — how a resistor value changes current, why a bimetal strip bends, how a cable overheats — are carried by static images and text. A Grade X student cannot observe the causal link between a parameter change and its physical consequence, so the formula is memorized instead of understood. | Student | `Resume` §1, row 2 | Deterministic simulation engine (`FR-SIM-001`), four core simulations (`FR-SIM-002`–`FR-SIM-005`), motion-linked parameter controls (`FR-SIM-006`), AI tutor on the live simulation state (`FR-SIM-007`) |
| PR-03 | Independent study at home happens without the teacher. When a student is stuck at 20:00 there is no one to ask, and a search engine returns material that is not aligned with the school's curriculum or with Indonesian installation rules. | Student | `Resume` §1, row 3 | Context-aware Socratic tutor (`FR-AI-007`, `FR-AI-008`), RAG over teacher-approved material (`FR-AI-003`), page-context handoff (`FR-SIM-007`) |
| PR-04 | AI use in the school is confined to teachers generating teaching content. It never reaches the student as adaptive evaluation or as individual tutoring, so the technology does not touch the learning gap it is capable of closing. | Student, Teacher | `Resume` §1, row 4 | Adaptive evaluation pipeline (`FR-AI-004`–`FR-AI-006`), personalized recommendations (`FR-AI-010`), teacher analytics (`FR-ANALYTICS-002`), AI usage monitoring (`FR-ADMIN-004`) |

## 2. Problem → Component Chain

```mermaid
flowchart LR
    PR01[PR-01 Score-only feedback] --> D1[Distractor diagnosis<br/>FR-ASSESS-002]
    PR01 --> D2[AI narrative feedback<br/>FR-AI-005]
    PR01 --> D3[Teacher heatmap<br/>FR-ANALYTICS-002]
    PR02[PR-02 Abstract concepts] --> D4[Deterministic simulations<br/>FR-SIM-001..005]
    PR03[PR-03 No home tutoring] --> D5[Socratic tutor + RAG<br/>FR-AI-003, FR-AI-007]
    PR04[PR-04 AI limited to content creation] --> D6[Adaptive evaluation<br/>FR-AI-010]
    PR04 --> D7[Class analytics<br/>FR-ANALYTICS-002]
```

## 3. Consequences If Unaddressed

1. The thesis cannot claim an effect on conceptual understanding: with a score-only instrument
   there is no diagnostic variable to analyze beyond the score itself, so the N-Gain outcome in
   `SUCCESS-METRICS.md` would measure recall, not misconception repair.
2. Simulation-free delivery keeps electricity as a memorization subject, which contradicts the
   vocational competence the school is accountable for.
3. An ungrounded chatbot would introduce a new problem — confident, curriculum-inaccurate
   answers — so tutoring is only acceptable with retrieval over approved material and the
   guardrail in `FR-AI-009`.

## 4. Out of Scope for This Statement

Problem causes that require organizational change (teacher workload, laboratory equipment
budget, class size) are recorded but not solved by the product; they are not requirements and
MUST NOT be presented as if the platform resolves them.

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-05