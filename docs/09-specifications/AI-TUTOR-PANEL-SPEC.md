# AI Tutor Panel Feature Specification

Milestone: M07
Owner: Research Student (student-facing; the panel has no teacher or admin actor)
Requirement IDs: FR-AI-007, FR-AI-008, FR-AI-009, FR-AI-013, FR-AI-014, FR-SIM-007

## Purpose

The tutor panel is the student-facing surface of the AI tutor. It opens from any learning or
simulation page, restores the student's conversation, shows the guardrail mode, offers up to three
page-grounded sample questions on an empty conversation, and streams the answer through
`OP-AI-04`. The panel read contract is `getTutorPanelState(actor, { moduleId? }, deps)` of
`modules/ai-tutor/service.ts` (M07 decision 14); the panel itself is the read surface `RD-AI-03`.

The observable outcome is a single deterministic read that the panel renders: `mode` from the same
guardrail state source the stream uses, `turns` from the same last-six read as `getConversation`,
`snapshot` from the newest turn that carried a simulation snapshot, `suggestions` derived from the
page context (never generated), and `quota` when the quota port can report one. The feature moves
the AI tutoring usage metric of `SUCCESS-METRICS.md` — every tutoring session is grounded in the
page the student is reading.

**Status of the UI.** The panel components `CMP-53..CMP-57`, the `/api/v1/tutor/stream` route file,
`RD-AI-03`'s page and the Playwright journeys `E-701..E-703` are **deferred** to the M00 scaffold
(M07 decision 14). This specification fixes the contract those surfaces consume; it does not claim
they exist.

## Actors

| Actor | Role in this feature | Access boundary |
| :--- | :--- | :--- |
| Student | Opens the panel, reads the restored conversation and suggestions, sends a question over `OP-AI-04` | Server predicate `chat_sessions.student_id = $actor`; `getTutorPanelState` refuses any non-student actor and any non-active student before reading (`AUTH-RBAC.md` §4 `RD-AI-03`: admin `no`, teacher `no`, student `own`) |
| Teacher | **Not** an actor: a teacher never opens a student's tutor panel | `FORBIDDEN` before any read (`OP-AI-04` and `RD-AI-03` are student-only) |
| Admin | **Not** an actor | as above |

## Requirement IDs

| ID | Requirement (short form, from PRD.md) | Priority (MUST / SHOULD / MAY) |
| :--- | :--- | :--- |
| FR-AI-007 | A floating, collapsible tutor chat streams responses | MUST |
| FR-AI-008 | Tutor requests carry module, simulation state and weak-topic context | MUST |
| FR-AI-009 | The tutor refuses to supply answers during an active assessment | MUST |
| FR-AI-013 | AI usage is rate limited and quota bounded per student and per class | SHOULD |
| FR-AI-014 | Provider failure degrades gracefully instead of losing the result | MUST |
| FR-SIM-007 | Each simulation offers "Tanya AI tentang Simulasi Ini" with the current state attached | MUST |

## User Flow

```mermaid
flowchart TD
    A[/siswa/modul/<id>, /siswa/simulasi/<simId> — launcher/] --> B[getTutorPanelState — RD-AI-03]
    B --> C{role student and active?}
    C -->|no| D[FORBIDDEN — 403]
    C -->|yes| E{moduleId given?}
    E -->|yes, not uuid| F[VALIDATION_FAILED — 422, fields.module_id]
    E -->|yes| G[getPageContext — page scope]
    E -->|no| H[no page scope, no suggestions]
    G -->|FORBIDDEN or NOT_FOUND| D
    G -->|ok| I{conversation empty?}
    H --> J[mode from getOpenAttempt: socratic or guarded]
    I -->|yes| K[suggestions: up to 3 deriveSuggestions of the page]
    I -->|no| L[turns: last six, snapshot: newest one carried]
    K --> J
    L --> J
    J --> M[panel renders: empty+ suggestions or restored turns, mode chip, quota null]
    M --> N[composer → POST /api/v1/tutor/stream — OP-AI-04, deferred route]
    N --> O{frame}
    O -->|delta| P[streaming text in one live region]
    O -->|done| Q[terminal frame, composer enabled]
    O -->|RATE_LIMITED| R[Batas pemakaian tercapai — retry_after_seconds]
    O -->|AI_UNAVAILABLE| S[Layanan AI sedang tidak tersedia]
```

## Acceptance Criteria

- `getTutorPanelState(actor, { moduleId? }, deps)` refuses a teacher or an admin with `FORBIDDEN`
  before any read, and refuses a malformed `moduleId` with `VALIDATION_FAILED` and
  `fields.module_id = 'module_id_invalid'` (FR-AI-007).
- An empty conversation with a `moduleId` returns at most three deterministic suggestions, equal to
  `deriveSuggestions` of the page context and identical on a repeated call; an empty conversation
  without a `moduleId` returns `suggestions: []` and reads no page context (FR-AI-007).
- A non-empty conversation returns `suggestions: []` and `turns` equal to `getConversation(actor)`'s
  last six turns, oldest first (FR-AI-007).
- `mode` equals `currentMode(actor, deps).mode` and therefore the prompt-selection state source of
  the stream: `guarded` while an attempt is open, `socratic` otherwise (FR-AI-009).
- `snapshot` is the simulation snapshot of the newest turn in the window that carried one, and
  `null` when none did (FR-AI-008, FR-SIM-007).
- `quota` is `null` when the quota port has nothing to report; a panel read never calls
  `checkQuota`, never spends a request and never writes an `ai_calls` row (FR-AI-013).
- The panel's UI states (empty with suggestions, streaming, guarded, quota reached, provider
  failure, sign-out) are fixed here and implemented by the deferred components `CMP-53..CMP-57`
  (FR-AI-007, FR-AI-014).

## Panel States and Component Roles

| Panel state | Visible content (Indonesian) | Owner |
| :--- | :--- | :--- |
| Empty with suggestions | The message region shows the page-grounded sample questions as buttons; selecting one fills the composer | `CMP-56` `TutorSuggestions`, `CMP-55` `TutorComposer` |
| Streaming | Composer disabled, `Hentikan` enabled, the assistant bubble updates in place; the bubble is the page's single live region, updated at sentence boundaries, never per token | `CMP-54` `TutorMessage`, `CMP-55` `TutorComposer` |
| Guarded | Header chip `Mode asesmen: petunjuk saja`; the answer is hint-only and may carry the fixed refusal | `CMP-57` `GuardrailChip`, `CMP-54` |
| Quota reached | Status line `Batas pemakaian tercapai - coba lagi dalam 25 menit`, where the count is `retry_after_seconds` converted to minutes; composer stays disabled until the window resets | `CMP-55`, status line of `CMP-53` |
| Provider failure | Status line `Layanan AI sedang tidak tersedia` plus a link to the page's material; no automatic retry | status line of `CMP-53` |
| Sign-out | Panel closes and the conversation is cleared from view | `CMP-53` `TutorPanel` |

Component roles (`COMPONENT-INVENTORY.md` §8 rows):

| Component | Base | Variants | Frame or placement | Accessibility rule | Used by |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `CMP-53` `TutorPanel` | `CMP-13` | desktop dock, mobile sheet | closed, open, streaming | Focus moves in on open and back to the launcher on close; `Escape` closes | Student shell |
| `CMP-54` `TutorMessage` | `article` | assistant, user | static, streaming | The streaming bubble is one live region updated at sentence boundaries | Tutor panel |
| `CMP-55` `TutorComposer` | `CMP-04` | single turn | idle, streaming, disabled | `Enter` sends, `Shift+Enter` adds a line, `Hentikan` is a button | Tutor panel |
| `CMP-56` `TutorSuggestions` | `ul` | empty conversation only | static | The suggestions are buttons, so they are reachable in order | Tutor panel |
| `CMP-57` `GuardrailChip` | `CMP-11` | standard, assessment mode | static | States `petunjuk saja` in text, never as an icon alone | Tutor panel |

One live region per page (`COMPONENT-INVENTORY.md` §8 rule 3): inside the tutor panel the live
region is `CMP-54`; a page that hosts `CMP-39` on a simulation owns the region there and the tutor
panel does not announce simultaneously.

## Error and Empty States

| Condition | User-visible behaviour (Indonesian) | Server behaviour (code + log) |
| :--- | :--- | :--- |
| Panel opened by a teacher or admin | `Anda tidak memiliki akses ke halaman atau tindakan ini.` | `FORBIDDEN` 403 before any read |
| `moduleId` malformed | panel falls back to the conversation without suggestions | `VALIDATION_FAILED` 422, `fields.module_id`; no page read |
| Module outside the student's enrollment or not published | page error state; panel not opened | `FORBIDDEN` / `NOT_FOUND` passed through from `getPageContext` |
| Empty conversation, no module context | composer only, no suggestion buttons | `suggestions: []`, no page read |
| Conversation restored | the last six turns, oldest first; the newest stored snapshot renders `Simulasi saat ini` | `turns` from `getConversation`; `snapshot` newest non-null |
| Open assessment | `Mode asesmen: petunjuk saja` chip; hint-only answer or the fixed refusal | `mode: 'guarded'`; the stream stores `prompt_key='tutor-guarded'` with the attempt id |
| Quota exhausted | `Batas pemakaian tercapai - coba lagi dalam 25 menit` (the count from `retry_after_seconds`) | stream frame `{ error: 'RATE_LIMITED', retry_after_seconds }`; `quota_blocked` call row, no `chat_messages` row |
| Provider error or timeout | `Layanan AI sedang tidak tersedia` plus a link to the page's material; no automatic retry | stream frame `{ error: 'AI_UNAVAILABLE' }` or `provider_error` call record; pre-delta failure writes no message row |
| Mid-stream answer fails output validation | the partial answer already shown is kept; `Hentikan` path | `invalid_output` call record; the partial pair is persisted |
| Student signs out | panel closes, conversation cleared from view | session revoked by `OP-AUTH-03`; the conversation is not deleted by sign-out |

## Data Touched

| Entity | Operation | Ownership rule enforced |
| :--- | :--- | :--- |
| `chat_sessions` | read (id of the caller's single session) | `chat_sessions.student_id = $actor` (`AUTH-RBAC.md` §5) |
| `chat_messages` | read (last six turns, oldest first, with `simulation_snapshot`, `chunk_ids`, `prompt_key`) | join on the caller's `chat_sessions` row only |
| `assessment_attempts` | read through `AssessmentPort.getOpenAttempt(actor)` | student-scoped; decides `mode` only, never returned as item text |
| `learning_modules`, `module_sections`, `module_objectives` | read through `LearningPort.getPageContext(actor, { moduleId })` | enrolled, published module; only `title`, `objectives`, `sections` feed the suggestions |
| `ai_quotas`, `ai_calls` | **not touched** by the panel read | the read never calls `checkQuota`; the stream's `RATE_LIMITED` frame is the only quota signal |

## Tests

| Level | Test | Requirement covered |
| :--- | :--- | :--- |
| Unit (Vitest) | `tests/unit/tutor/panel.test.ts` — U-712: deterministic page-grounded suggestions (≤ 3, identical on repeat, equal to `deriveSuggestions`), no suggestions without module id or on a non-empty conversation, `mode` equal to `currentMode` (socratic/guarded), last-six `turns` equal to `getConversation`, `snapshot` newest non-null, `quota: null` with no quota call, `FORBIDDEN` for a teacher, `VALIDATION_FAILED` for a malformed `moduleId`, page-scope refusals passed through | FR-AI-007, FR-AI-008, FR-AI-009, FR-AI-013, FR-SIM-007 |
| Integration | `tests/integration/tutor/turn.test.ts` — I-714 (scope isolation), I-715 (snapshot refused on an unlinked module, stored on the linked one) — self-skipping without `DATABASE_URL`/`AUTH_SECRET` (KI-2) | FR-AI-007, FR-AI-008, FR-SIM-007 |
| E2E (Playwright) | `tests/e2e/tutor.spec.ts` — `E-701..E-703` — **DEFERRED** to the M00 scaffold, owner Research Student, 2026-12-08 (`TEST-PLAN.md` §4) | FR-AI-007, FR-AI-009, FR-AI-014 |

## Deferred Surfaces

| Surface | State | Owner | Date recorded |
| :--- | :--- | :--- | :--- |
| `components/tutor/*` — `CMP-53` `TutorPanel`, `CMP-54` `TutorMessage`, `CMP-55` `TutorComposer`, `CMP-56` `TutorSuggestions`, `CMP-57` `GuardrailChip` | DEFERRED to the M00 scaffold (decision 14) | Research Student | 2026-12-08 (`TEST-PLAN.md` §4) |
| `app/api/v1/tutor/stream/route.ts` — thin adapter over `streamTutor` | DEFERRED to the M00 scaffold (decision 14; `AUTH-RBAC.md` §8 check lives in `checkTransport`) | Research Student | 2026-12-08 |
| `RD-AI-03` page — the student layouts that host the panel | DEFERRED to the M00 scaffold (decision 14) | Research Student | 2026-12-08 |
| `E-701`, `E-702`, `E-703` — Playwright tutor journeys | DEFERRED (`TEST-PLAN.md` §4) | Research Student | 2026-12-08 |
| `NFR-PERF-003` — p95 time-to-first-token ≤ 3 s on staging | DEFERRED, measurable only from `ai_calls.latency_ms` on staging (decision 16) | Research Student | 2026-12-08 |

## Dependencies

| Dependency | Type | Notes |
| :--- | :--- | :--- |
| `modules/ai-tutor/service.ts` | module | `getTutorPanelState`, `currentMode`, `getConversation`; the panel imports only the `index.ts` barrel |
| `modules/ai-tutor/policy.ts` | module | `deriveSuggestions` (deterministic, capped at `TUTOR_LIMITS.suggestionsMax`), `tutorModeFor` |
| `AssessmentPort.getOpenAttempt(actor)` | port | the single guardrail state source shared with the stream (decision 8); injected adapter owed (`R-704`) |
| `LearningPort.getPageContext(actor, { moduleId })` | port | page scope and suggestion source; a foreign or draft module is refused before suggestions |
| `modules/simulation` | module | `SimulationSnapshot` type of `snapshot`; leaf import (decision 6) |
| `OP-AI-04` | operation | the panel's only write path; `/api/v1/tutor/stream` route file deferred |
| `RD-AI-03` | read surface | the panel's named read surface (`API-SPEC.md` §11, `AUTH-RBAC.md` §4); page deferred |
| `CMP-53..CMP-57` | UX | the panel components of `COMPONENT-INVENTORY.md` §8; deferred |
| `M07/IMPLEMENTATION-PLAN.md` decision 14 | decision | panel contract, `RD-AI-03`, the deferral list |
| `AI-TUTOR-SPEC.md` §4, §5 | contract | streaming frames and conversation model |

---

Status: DRAFT
Owner: Research Student
Last Updated: 2026-12-22
