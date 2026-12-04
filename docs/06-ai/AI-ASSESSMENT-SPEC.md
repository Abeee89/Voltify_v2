# AI Assessment Specification

Stage: 6 — AI
Scope: how the AI relates to assessment without ever becoming the scorer. Scoring is
deterministic TypeScript over stored answer rows (`FR-ASSESS-006`, `NFR-DATA-001`); the AI
consumes the score and the distractor metadata after the fact. This document fixes that boundary
and the two teacher-facing AI flows: evaluation generation and remedial-set approval.
Related: `API-SPEC.md` §7–§8, `SDD.md` §9, `DATA-FLOW.md` §4–§6, `AUTH-RBAC.md` §4,
`AI-FEEDBACK-SPEC.md`, `AI-SAFETY-GUARDRAILS.md`.

## 1. The Boundary

| Concern | Owner | AI role |
| :--- | :--- | :--- |
| Correct option and answer key | Stored in `question_options.is_correct` | Never in any prompt, context or response payload |
| Score | `assessment.scoreAttempt()` over `student_answers` | Receives the score as a number; may not compute or claim one |
| Per-item correctness | Stored in `student_answers` and the result | Receives it as a boolean list; never invented |
| Distractor diagnosis | `question_options.distractor_diagnosis` | Receives the diagnosis strings of the chosen wrong options; may paraphrase, never contradict |
| Open attempt state | `assessment_attempts` | Read for the tutor guardrail only; item text is never assembled while open |

The validator's numeric cross-check (`SDD.md` §8.2) enforces this at the output: every number in
the narrative that is presented as a result must appear in the input set. An invented score,
percentage or count is a rejected response.

## 2. Evaluation Generation (`OP-AI-01`)

| Input | Source | Output |
| :--- | :--- | :--- |
| Attempt | `assessment_attempts` (submitted or expired) | Evaluation row keyed by the attempt |
| Score and denominator | `assessment_results` | Narrative and `SM-02` accounting |
| Per-item correctness | `student_answers` joined to options | Misconception map input |
| Chosen wrong-option diagnoses | `question_options.distractor_diagnosis` | Misconception map evidence |
| Weak topics | Topic tags of wrong answers below the mastery threshold | `weak_topics` list |
| Retrieved chunks | `ai-core.retrieveChunks` on the weak topics | Citations and recommendations |

Ownership: a teacher may generate or regenerate for any attempt of their class; a student only
for their own attempt, and regeneration is teacher-only (`OP-AI-01`, `AUTH-RBAC.md` §4).
`regenerate` increments `ai_evaluations.revision` and is capped at three per attempt.

## 3. Remedial Micro-Quiz

| Step | Actor | Rule |
| :--- | :--- | :--- |
| Proposal | `ai-feedback` | 2–3 existing items sharing the weakest topic tag, never generated items (`remedial_items.question_id` FK to `questions`) |
| Approval | Teacher (`OP-AI-02`) | Only a `proposed` set of a student of the teacher's class; notifies the student |
| Rejection | Teacher (`OP-AI-03`) | `proposed` only; optional reason; audited |
| Completion | Student | The set's items are served as a micro-quiz; `remedial_status` moves `approved` → `completed` when the attempt is submitted |

A rejected or expired proposal is never re-proposed automatically for the same evaluation and
topic; a new evaluation (new attempt) starts a fresh proposal. Items are reused, never generated,
so the answer key of a remedial item is exactly the key the teacher authored (`FR-AI-010`,
`FR-ASSESS-002`).

## 4. Teacher-Facing AI Views

| View | Data shown | AI role |
| :--- | :--- | :--- |
| Misconception heatmap (`RD-AI-01`) | Topic × wrong-answer shares from stored answers | None; deterministic aggregation |
| Evaluation list per attempt | Narrative, weak topics, recommendations, revision count | Displays stored evaluation rows |
| Regeneration | Three per attempt, teacher-only | New `generateObject` call with the same inputs |

The heatmap never includes AI text; it is computed from `student_answers` so a teacher can trust
it even when every evaluation is fallback.

## 5. Determinism Rules

1. The score shown on any page is the stored `assessment_results` value; nothing recomputes it
   from the narrative (`SM-16`).
2. The narrative may only cite numbers from its input set; the cross-check rejects anything else.
3. A remedial set is deterministic: same evaluation, same weak topic → the same ordered items,
   derived from `remedial_items` by topic and question order.
4. The misconception map may name only misconceptions that have a diagnosis string in the input;
   an unsupported claim is a rejected response (`FR-AI-011`).

## 6. Test Obligations

| Test | Expectation |
| :--- | :--- |
| Key never leaks | An open-attempt projection contains no `is_correct` or `distractor_diagnosis`; asserted at the query layer, not the component (`DATABASE-CONSTRAINTS.md` §7) |
| Score boundary | Injecting a provider response that claims a different score is rejected by the numeric cross-check |
| Ownership | A foreign attempt yields `NOT_FOUND`; a non-owning teacher cannot regenerate |
| Remedial lifecycle | `proposed` → `approved` → `completed` is the only forward path; rejection is final for that evaluation and topic |
| Determinism | Two generations with the same inputs and the stub adapter produce byte-identical narratives |
| Revision cap | A fourth regeneration is refused with `RATE_LIMITED` |

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-05