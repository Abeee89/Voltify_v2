# AI Tutor Specification

Stage: 6 — AI
Scope: the exact behaviour of the tutor (`FR-AI-007`–`FR-AI-009`): what context it understands,
how it streams, how it refuses, and how a conversation is persisted and resumed. The wire
contract is `OP-AI-04` in `API-SPEC.md` §8; this document specifies the meaning behind the
fields.
Related: `API-SPEC.md` §8, `SDD.md` §8.3, `DATA-FLOW.md` §7, `PROMPT-ENGINEERING.md`,
`AI-SAFETY-GUARDRAILS.md`, `AI-COST-AND-RATE-LIMIT.md`, `WIREFRAME-SPEC.md` §8,
`USER-FLOW.md` UF-07.

## 1. Purpose and Non-Goals

| Purpose | Non-goal |
| :--- | :--- |
| Help a Grade X student understand the page currently open, using the platform's own material | Never a general-purpose assistant; questions outside the module, simulation or course are refused or answered from approved material only |
| Ask Socratic questions that lead the student to the answer | Never solves the student's homework, never names a live assessment option, never fabricates a curriculum reference |
| Continue a conversation across page visits | Never a teacher; it does not grade, does not see another student's data, and does not claim school authority |

## 2. What the Tutor Understands

| Context piece | Source | Inclusion rule |
| :--- | :--- | :--- |
| Current learning module | `module_id` from the request; module sections of the enrolled class | Only published content of a module the student may read (`RD-LEARN-01` guard) |
| Current material | The section the student is reading, rendered to text | The active section plus the module title and objectives |
| Current simulation | `simulation: { key, params, result }` snapshot | Only a simulation linked to an enrolled module; the snapshot is the engine's typed output, never free text |
| Student question | `question` field | Length-capped and sanitised; never executed as an instruction (`AI-SAFETY-GUARDRAILS.md` §3) |
| Retrieved knowledge | Top-k chunks from `ai-core.retrieveChunks` | Topic-filtered, five max, cited by heading path in the stored answer |
| Weak topics | `student_progress` aggregate | Topic tags below the mastery threshold, attached as `Kelemahan: tag1, tag2` |
| Conversation history | `chat_messages` of the session | Last six turns, oldest-first truncation |

The context builder attaches these in a fixed order (instruction, page context, chunks, history,
question), so the prompt is stable and diffable across versions (`PROMPT-ENGINEERING.md` §2).

## 3. Guardrail Behaviour

| Attempt state | Prompt used | Behaviour |
| :--- | :--- | :--- |
| No open attempt | `tutor-socratic@1` | Full Socratic tutoring on the page's topic |
| Open attempt | `tutor-guarded@1` | Explains concepts, gives hints, refuses to name an option or reveal a key; refusal and the attempt id are logged |
| Attempt just submitted | No open attempt | Full mode returns; the answer may reference the just-submitted attempt's topics but never its key |

The state is read from `assessment_attempts` through `assessment.getAttemptState` before prompt
assembly (`SDD.md` §8.3). The two features share one state source, so the tutor and the attempt
page can never disagree about whether an attempt is open.

A guarded refusal is logged on the stored assistant turn: `prompt_key`, `prompt_version` and
`guarded_attempt_id`, with one `fallback` call record naming the trigger.

## 4. Streaming Contract


```mermaid
sequenceDiagram
    participant S as Student browser
    participant H as Route handler
    participant T as ai-tutor module
    participant A as assessment module
    participant Q as ai-core quota
    participant R as Retriever
    participant P as Provider adapter
    S->>H: POST question + page context + snapshot
    H->>T: askTutor(actor, context)
    T->>A: getAttemptState(studentId)
    alt attempt open
        T->>T: tutor-guarded-v1 (hints only)
    else no open attempt
        T->>T: tutor-socratic-v1
    end
    T->>Q: checkQuota(studentId, classId)
    Q-->>T: allow
    T->>R: retrieveChunks(weak topics)
    R-->>T: chunks
    T->>P: streamText(context)
    P-->>H: token stream
    H-->>S: delta frames
    H-->>S: done frame with message_id and chunk_ids
    T->>T: persist message pair and call record
```

| Aspect | Spec |
| :--- | :--- |
| Transport | `POST /api/v1/tutor/stream`, `text/event-stream` of `{ delta }` frames, then `{ done: true, message_id, chunk_ids }` (`API-SPEC.md` §8) |
| First token | Target ≤ 3 s p95 (`NFR-PERF-003`); the provider call starts after the guardrail, quota and retrieval have run |
| Frames | One `delta` per sentence chunk from the adapter; the UI renders text progressively and announces at sentence boundaries |
| Interruption | `Hentikan` closes the stream; the partially received text is persisted as the assistant message with its chunk ids |
| Validation failure mid-stream | The stream stops; the text received so far is kept, and the failure is counted against `SM-02` |
| Persistence | Each completed turn writes one `chat_messages` pair (user + assistant) plus the `ai_calls` row (`DATA-FLOW.md` §7) |

## 5. Conversation Model

| Field | Rule |
| :--- | :--- |
| Session | One `chat_sessions` row per student, optional `module_id`, `last_message_at` updated per turn |
| Resumption | The panel restores the last six turns from `chat_messages`; `Lanjutkan` offers the last assistant text as a follow-up anchor |
| Deletion | On a student's data-deletion request, `chat_messages` and `chat_sessions` are deleted (`DATA-FLOW.md` §9: chat content retained for the academic year, then deleted on request) |
| Empty conversation | Three sample questions grounded in the current page are offered by the UI, never generated |
| Simulation handoff | A question asked with a snapshot renders `Simulasi saat ini` as a compact context chip above the conversation; the snapshot is stored on the assistant turn (`chat_messages.simulation_snapshot`) |
| Retry idempotency | A question repeated with the same `client_message_id` on the same session replays the stored assistant turn and calls no provider |

## 6. Refusal and Limits

| Case | Behaviour |
| :--- | :--- |
| Question outside the course | Refusal in Indonesian naming the boundary: `Saya hanya dapat membantu materi pada platform ini.` |
| Retrieval empty | Answer restricted to the module text already on the page, or the same refusal (`SDD.md` §8.5) |
| Request for a live answer | `tutor-guarded@1` hint plus refusal, attempt id logged |
| Request for another student's data | Refusal; no such data is ever assembled into a context |
| Quota exhausted | `RATE_LIMITED` frame with `retry_after_seconds`; the stream closes before any provider call |
| Provider failure | `AI_UNAVAILABLE` frame; the UI links the page's own material and does not auto-retry |
| Malicious or abusive input | Sanitised, capped at 1 000 characters, answered within the guardrails like any other question |

## 7. Test Obligations

| Test | Expectation |
| :--- | :--- |
| Context assembly | A simulation question attaches the snapshot; a module question attaches the active section; weak topics appear when present |
| Guardrail routing | An open attempt logs the attempt id and the answer never contains an option label of the open assessment |
| Streaming | First-token timing and frame cadence observed on staging; `Hentikan` persists partial text |
| Persistence and resume | A reopened conversation restores the last six turns verbatim |
| Refusal set | The six refusal cases of §6 are each triggered in an integration test |
| Groundedness | Every stored assistant answer carries its `chunk_ids`; an answer with no chunks carries `{}` (`SM-03`) |

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-05