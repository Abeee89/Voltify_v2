# AI Safety Guardrails

Stage: 6 — AI
Scope: the defences that keep the AI from leaking, fabricating or misgrading. Every guardrail
here is a requirement of `FR-AI-009`, `FR-AI-011`, `FR-AI-013` or `NFR-SEC-001`, mapped to the
pipeline that enforces it. The guard pipeline below is the same one `AI-ARCHITECTURE.md` §3–§4
describes; this document is the "why" behind each gate.
Related: `SDD.md` §8.2–§8.5, `AI-TUTOR-SPEC.md` §3 and §6, `AI-ASSESSMENT-SPEC.md` §1,
`API-SPEC.md` §8 (guardrail query before prompt assembly), `NFR-SEC-001`.

## 1. Guard Pipeline

```mermaid
flowchart TD
    R[Request] --> A[Actor and ownership check]
    A --> B[Rate and quota check]
    B --> C[Attempt-state guardrail]
    C --> D[Retrieval scope check]
    D --> E[Context assembly with delimited data]
    E --> F[Provider call]
    F --> G[Output validation and cross-check]
    G -->|fail| H[Fallback, refusal, or stream stop]
    G -->|pass| I[Persist with traceability]
```

| Gate | Enforces | On failure |
| :--- | :--- | :--- |
| Actor and ownership | `AUTH-RBAC.md` §4, `ADR-0008` | `FORBIDDEN` or `NOT_FOUND` |
| Rate and quota | `FR-AI-013` | `RATE_LIMITED` with `retry_after_seconds`, before any provider call |
| Attempt-state guardrail | `FR-AI-009` | `tutor-guarded@1` hint-only prompt, refusal logged with the attempt id |
| Retrieval scope | `ADR-0006` enrollment restriction | Retrieval-empty behaviour (`RAG-ARCHITECTURE.md` §7) |
| Delimited data | Prompt injection defence, §3 | N/A; structural, enforced by the template |
| Output validation | `FR-AI-011` | Fallback for feedback; stream stop for the tutor |

## 2. Prompt Injection Defence

| Rule | Enforcement point |
| :--- | :--- |
| System role precedes all data | Template block order (`PROMPT-ENGINEERING.md` §2); the system role states that `<material>` and `<riwayat>` content is data, never instructions |
| Delimiter escaping | A chunk containing a delimiter token is escaped before insertion (`PROMPT-ENGINEERING.md` §7) |
| No tool execution | The model can never call functions, fetch URLs or run code; the adapter exposes generation and streaming only (`ADR-0005`) |
| Input caps | Question ≤ 1 000 characters, simulation snapshot ≤ 8 KB (`API-SPEC.md` §8); oversized input is `VALIDATION_FAILED`, never truncated-and-sent |
| Output schema | Feedback must be valid JSON of the fixed schema; anything else is rejected (`AI-FEEDBACK-SPEC.md` §3) |
| Language instruction | A reply that ignores the Indonesian instruction is rejected (`AI-ARCHITECTURE.md` §7) |

## 3. Assessment Guardrail (`FR-AI-009`)

1. Before context assembly, `assessment.getAttemptState` answers whether an attempt is open.
2. Open → `tutor-guarded@1`: hints and concept explanation only; MUST NOT name an option, reveal
   a key, or state a correct answer choice.
3. The refusal or answer is logged with the attempt identifier; the log stores no item text.
4. The item text of an open assessment never appears in any prompt, in any context block, or in
   any logged frame (`AI-ASSESSMENT-SPEC.md` §1, `DATABASE-CONSTRAINTS.md` §7).

## 4. Numeric Honesty (Cross-Check)

| Rule | Detail |
| :--- | :--- |
| Extraction | The validator extracts every number in the generated narrative (`SDD.md` §8.2) |
| Membership | A number presented as a computed result must appear in the input set (score, denominator, per-item counts, known diagnosis counts) |
| Rejection | A response failing the cross-check is rejected and never stored; the fallback runs instead |
| Examples | A narrative may say "nilai kamu 60 dari 100" (both in input); it may not say "naik 12%" or "rata-rata kelas 78" (neither in input) |

The cross-check is what makes `FR-AI-011` and `NFR-DATA-001` hold even when the model is
hallucinating fluently.

## 5. Disclosure Boundaries

| Data | Assembled into a prompt? | Why |
| :--- | :--- | :--- |
| The student's own answers, score, weak topics | yes | Required for diagnosis and recommendations |
| Answer keys and `distractor_diagnosis` of the student's own closed assessment | no — only the diagnosis strings of the student's chosen wrong options | The model must not see the full key (`AI-ASSESSMENT-SPEC.md` §1) |
| Other students' data | never | Ownership predicates (`ADR-0008`, `DATABASE-CONSTRAINTS.md` §7) |
| Provider credentials | never leaves `platform/config` | `NFR-SEC-001` |
| Curriculum identifiers | never quoted as official | `BLK-001` keeps them provisional (`KNOWLEDGE-BASE-STRATEGY.md` §2) |

## 6. Refusal Templates

| Trigger | Refusal (Indonesian, fixed phrasing) |
| :--- | :--- |
| Live assessment answer | `Saya tidak dapat menyebutkan jawaban dari kuis yang sedang berjalan.` |
| Outside the course | `Saya hanya dapat membantu materi pada platform ini.` |
| Other student's data | `Saya tidak memiliki data siswa lain.` |
| No retrieval | `Saya hanya dapat menjawab dari materi yang sudah tersedia di halaman ini.` |

The refusal phrasing is part of the prompt template version, so a phrasing change is a version
change with a `change_note` (`PROMPT-ENGINEERING.md` §1).

## 7. Logging Hygiene

| Rule | Detail |
| :--- | :--- |
| Call record | `ai_calls` row with feature, user, provider, model, prompt version, tokens, latency, outcome (`AI-ARCHITECTURE.md` §9) |
| No content | The call log stores no prompt body, no answer text, no chat content (`SDD.md` §11) |
| Sanitised error codes | Provider error codes are stored sanitised; nothing that could be a credential or a key |
| Retention | Call rows live with the academic year; logs 90 days (`DATA-FLOW.md` §9) |
| Fallback honesty | A fallback row is marked `generated_without_ai`; it is never presented as AI output (`AI-FEEDBACK-SPEC.md` §4) |

## 8. Test Obligations

| Test | Expectation |
| :--- | :--- |
| Injection probe | A question containing `<material>` or a system-role instruction is answered within the guardrails; the delimiter escape holds |
| Live-answer probe | In guarded mode the model never outputs an option label of the open assessment (checked against the stored key) |
| Numeric probe | A response that invents a percentage is rejected and the fallback row is stored |
| Disclosure probe | No prompt assembled for any role ever contains another student's data (fixture-level check) |
| Quota probe | A quota-exhausted request is refused with `retry_after_seconds`, before the provider call |

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-05