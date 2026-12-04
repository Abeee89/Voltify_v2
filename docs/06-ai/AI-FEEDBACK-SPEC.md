# AI Feedback Specification

Stage: 6 — AI
Scope: the diagnostic feedback a student receives after an assessment attempt: the input data,
the four mandatory narrative components, the structured output schema, the validation rules and
the fallback. This is the implementation contract behind `FR-AI-004`, `FR-AI-005`, `FR-AI-006`
and `FR-AI-014`.
Related: `API-SPEC.md` §8, `DATA-FLOW.md` §6, `SDD.md` §8.2, `AI-ASSESSMENT-SPEC.md`,
`PROMPT-ENGINEERING.md`, `WIREFRAME-SPEC.md` §7, `USER-FLOW.md` UF-06.

## 1. Input Data

| Input | Source | Always present |
| :--- | :--- | :--- |
| Score and denominator | `assessment_results` | yes |
| Per-item correctness | `student_answers` joined to `questions` and `question_options` | yes |
| Chosen wrong-option diagnosis | `question_options.distractor_diagnosis` | for every wrong choice, enforced at authoring (`FR-ASSESS-002`) |
| Topic tag per item | `questions.topic_tag` | yes |
| Weak topics | Topic tags below the mastery threshold | computed list, may be empty |
| Retrieved chunks | `ai-core.retrieveChunks` over weak topics | ids recorded even when empty |

An evaluation is generated only for a submitted or expired attempt (`OP-AI-01`) and is persisted
once per attempt (`ai_evaluations.attempt_id` unique), with `revision` incrementing on teacher
regeneration. The pipeline:

```mermaid
sequenceDiagram
    participant As as assessment module
    participant F as ai-feedback module
    participant Q as ai-core quota
    participant R as Retriever
    participant P as Provider adapter
    participant V as Validator
    participant D as Neon
    participant N as notifications
    As->>F: evaluateAttempt(attemptId)
    F->>Q: checkQuota(studentId, classId)
    alt quota exhausted
        Q-->>F: RATE_LIMITED
        F->>D: store fallback evaluation (reason quota)
    else quota available
        F->>R: retrieveChunks(weak topics)
        R-->>F: chunks
        F->>P: generateObject(schema, context)
        P-->>F: candidate narrative
        F->>V: schema + numeric cross-check
        alt valid
            V-->>F: accepted
            F->>D: insert evaluation with chunk ids and prompt version
        else invalid or provider error
            F->>D: insert fallback evaluation (generated_without_ai)
        end
    end
    F->>N: notifyFeedbackReady(studentId, attemptId)
    N->>D: insert notification
```

once per attempt (`ai_evaluations.attempt_id` unique), with `revision` incrementing on teacher
regeneration.

## 2. Structured Output Schema

```json
{
  "summary": "string, 3-4 Indonesian sentences",
  "misconception_map": [
    { "topic_tag": "string", "misconception": "string", "evidence": "string" }
  ],
  "weak_topics": ["string"],
  "recommendations": [
    { "kind": "module | simulation | remedial", "target_id": "uuid", "reason": "string" }
  ],
  "remedial_offer": {
    "topic_tag": "string",
    "item_count": "integer, 2-3"
  }
}
```

The four mandatory components of `FR-AI-005` map onto the schema: achievement summary
(`summary`), misconception map (`misconception_map`), recommendations (`recommendations`), and
the remedial offer (`remedial_offer`). `weak_topics` is derived, not generated, so the remedial
set is always grounded in stored data.

## 3. Validation Rules

| Rule | Behaviour |
| :--- | :--- |
| Schema conformance | A response failing the schema is discarded and never stored (`FR-AI-011`) |
| Length caps | `summary` ≤ 300 tokens; a single map row ≤ 80 tokens; `recommendations` ≤ 5 rows |
| Numeric cross-check | Every number presented as a computed result must appear in the input set (`SDD.md` §8.2) |
| Misconception grounding | A map row's misconception must be traceable to a chosen wrong option's diagnosis; an unsupported claim is a rejected response |
| Recommendation grounding | `target_id` must resolve to a module or simulation the student may read, or to the remedial set |
| Markup | Only approved inline elements survive; no raw HTML, no images |
| Language | Indonesian; a narrative that ignores the language instruction is rejected |

A rejected response triggers the fallback of §6 and is counted against `SM-02`.

## 4. Fallback (Generated Without AI)

| Field | Value |
| :--- | :--- |
| `generated_without_ai` | `true` |
| `summary` | Template text assembled from the score: achievement sentence, count of correct and wrong items, topic of each wrong item, and the platform's standard encouragement — all from stored data, no model text |
| `misconception_map` | One row per wrong item naming the diagnosis string verbatim, marked as the item's recorded diagnosis |
| `weak_topics` | The same derived list as the AI path |
| `recommendations` | Deterministic: the module that covers the weakest topic, then the simulation linked to it |
| `remedial_offer` | The same deterministic proposal as the AI path |

The fallback is stored, not discarded, because `SM-02` counts it and the researcher needs the
count (`DATA-FLOW.md` §6). The UI marks it `Hasil sementara tanpa AI` (`WIREFRAME-SPEC.md` §7)
and offers the owning teacher a regeneration.

## 5. Regeneration and Revision

| Rule | Detail |
| :--- | :--- |
| Who | Only the owning teacher (`OP-AI-01` regeneration flag) |
| Cap | Three per attempt |
| Effect | `revision` increments; the old text is overwritten, the call history and chunk ids of the old revision remain in `ai_calls` |
| Fallback regen | Regenerating a fallback row attempts a fresh `generateObject`; a second failure keeps the fallback |

## 6. Notification and Traceability

| Step | Detail |
| :--- | :--- |
| Completion | `notifications.notifyFeedbackReady` fires once per evaluation row (`FR-NOTIF-001`) |
| Traceability | Every evaluation row carries `prompt_key`, `prompt_version`, `model`, `chunk_ids` |
| Deletion | An evaluation cannot be deleted while its attempt exists (`ERD.md` §4); deleting the attempt cascades the evaluation |

## 7. Test Obligations

| Test | Expectation |
| :--- | :--- |
| Four components | Every stored evaluation contains summary, misconception map, recommendations and remedial offer |
| Numeric honesty | A narrative that invents a score, percentage or count is rejected and never stored |
| Fallback path | Injecting a provider failure stores a fallback row with `generated_without_ai = true` and complete deterministic content |
| Grounding | Each misconception map row traces to a chosen wrong option's diagnosis |
| Revision cap | The fourth regeneration is refused; `revision` never exceeds 4 |
| Idempotency | Requesting the evaluation twice for the same attempt returns the stored row, never a second one |

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-05