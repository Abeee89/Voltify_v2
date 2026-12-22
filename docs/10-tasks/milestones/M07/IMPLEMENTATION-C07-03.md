# C07-03 Implementation Report: Assessment Guardrail and Refusal Logging

**Chapter:** C07-03 (T07-003; `FR-AI-009`; `AI-SAFETY-GUARDRAILS.md` §3, §6; `AI-TUTOR-SPEC.md` §3, §6)
**Milestone:** M07 — AI Tutor
**Date:** 2026-12-22
**Status:** IMPLEMENTED locally — `tests/unit/tutor` is 5 files / 64 tests green (U-703, U-707, U-709
new); `tests/integration/tutor` is 5 files / 26 tests skipped on a disposable Neon branch
(`DATABASE_URL`/`AUTH_SECRET` absent, KI-2). C07-04 remains; M07 is not complete and G8 is not
raised; `TASKS.md` M07 rows stay `OPEN` (plan decision 2).

## 1. Summary

| Task | Delivered |
| :--- | :--- |
| T07-003 (guarded-output half) | `modules/ai-tutor/guardrail.ts`: `scanGuardedAnswer(text, labels)` — a whole-token, case-insensitive label match that never matches inside a longer number (`10 V` does not match `100 V`) — plus `guardedRefusalAnswer()` returning the fixed refusal followed by the deterministic `GUARDED_HINT`. The pipeline scans every sentence before it becomes a frame, so a label never reaches a frame, a stored row or a client |
| T07-003 (refusal half) | `classifyTutorQuestion({ question, guarded })` — deterministic keyword classification of the three question-triggered refusal cases of `AI-TUTOR-SPEC.md` §6 (`live_assessment_answer` only while an attempt is open, `other_student_data`, `outside_course`) — plus `refusalAnswer(reason)`; the pipeline adds `no_retrieval` when the page carries no section text and the retrieval returns nothing |
| T07-003 (logging half) | Every refusal and every guarded replacement is stored on the assistant row: `prompt_key`, `prompt_version`, `guarded_attempt_id`, the refusal text as `content`, and one `recordCall` with `outcome: 'fallback'` and the trigger as `errorCode`. No application log line carries chat text (`SEC-AUDIT-04`), and no new audit action or table is added (decision 16) |
| T07-003 (prompt-key state source) | `promptKeyFor`/`tutorModeFor` remain the single state source fed by `AssessmentPort.getOpenAttempt`; the guarded label set comes only from `getGuardedOptionLabels` and is threaded into the scan and into `assembleContext` |

## 2. Files created

| File | Purpose |
| :--- | :--- |
| `modules/ai-tutor/guardrail.ts` | `scanGuardedAnswer`, `guardedRefusalAnswer`, `classifyTutorQuestion`, `refusalAnswer`, `GUARDED_REFUSAL`, `GUARDED_HINT` |
| `tests/unit/tutor/guardrail.test.ts` | U-703 (3 cases), U-707 (4 cases), U-709 (4 cases) |
| `tests/integration/tutor/guardrail.test.ts` | I-705 (2 cases), I-706, I-716 (5 cases) |
| `docs/10-tasks/milestones/M07/IMPLEMENTATION-C07-03.md` | This report |

## 3. Files modified

| File | Change | Reason |
| :--- | :--- | :--- |
| `modules/ai-tutor/service.ts` | `TurnPlan.refusal` added; `beginTurn` classifies the question after retrieval and returns a refusal plan; `runTurnFrames` stores and emits a refusal without the provider; the sentence emitter runs the guarded scan and the guarded-violation ending stores the fixed refusal with `outcome: 'fallback'` | The guardrail and refusal legs of the pipeline |
| `modules/ai-tutor/frames.ts` | `TutorStreamOutcome`'s `done` variant admits `outcome: 'fallback'` | A refusal turn ends in a stored pair, not an error frame |
| `modules/ai-tutor/index.ts` | Exports the `guardrail.ts` surface | Public module entry |
| `tests/integration/tutor/fixtures.ts` | `TutorDepsOptions.pageWithoutSections` | A retrieval-empty turn with nothing on the page |
| `docs/10-tasks/PROGRESS.md` | M07 row and §3 C07-03 entry | Progress log |
| `docs/10-tasks/IMPLEMENTATION-LOG.md` | Appended L-026 | Chronological record |

## 4. Technical decisions

1. **The guarded scan runs per sentence, before the frame leaves.** `emit()` scans the sentence
   against the label set, then pushes it through `TutorStreamValidator`, then yields. A hit stops
   the stream, discards the offending sentence and every later one, and replaces the answer with the
   fixed refusal plus the hint — so neither a recorded frame nor a stored row can carry a label
   (`FR-AI-009`, `SEC-AI-09`).
2. **The label match is whole-token, not substring.** `containsLabel` anchors a word boundary only
   where the label begins or ends with a word character, so the option `10 V` never matches `100 V`
   while `20 v` still matches `20 V`. A naive `includes` would have produced false refusals on
   ordinary numeric prose.
3. **A guarded violation is a `fallback` turn, not an error.** The refusal text is stored as the
   assistant answer with `prompt_key='tutor-guarded'` and `guarded_attempt_id` set, and one
   `recordCall` carries `outcome: 'fallback'` with `errorCode: 'live_assessment_answer'`. That is
   the refusal log of decision 5: it lives on the stored row, never in an application log line
   (`SEC-AUDIT-04`), and adds no audit action or table (decision 16).
4. **Question refusals are deterministic keyword matches, never a model call.**
   `classifyTutorQuestion` normalises the question (lowercase, collapsed whitespace) and tests a
   fixed marker list per trigger. `live_assessment_answer` is only reachable while the prompt key is
   `tutor-guarded`; with no open attempt there is nothing to leak, so the same wording is answered
   normally.
5. **`no_retrieval` is decided by the pipeline, not by the classifier.** It fires only when the page
   has no section text *and* the retrieval returns no chunk, which is exactly the "answer from the
   page, or refuse beyond it" rule of `SDD.md` §8.5 and `RAG-ARCHITECTURE.md` §7. A page with text
   keeps answering from that text with `chunk_ids = {}` (`SM-03`).
6. **A refusal writes one pair and one call record like any other turn.** The text is fixed, so the
   turn skips the sentence splitter and the provider: one `delta` frame with the refusal, then the
   normal terminal `done` frame. `chat_messages.chunk_ids` keeps the retrieved ids (empty when the
   refusal came before retrieval produced anything).
7. **The refusal strings stay in one place.** `guardrail.ts` imports `tutorRefusal` from
   `@/platform/ai/fallback`; the four sentences exist once in the repository and `policy.ts`
   continues to re-export them as `TUTOR_REFUSAL_STRINGS` (`U-709`).

## 5. Tests executed

| Command | Result |
| :--- | :--- |
| `npx vitest run tests/unit/tutor` | **PASS** — 5 files / 64 tests (validation 13, context 18, session 10, frames 12, guardrail 11) |
| `npx vitest run tests/integration/tutor` | **BLOCKED** — 5 files / 26 tests skipped, self-skipping without `DATABASE_URL`/`AUTH_SECRET` (KI-2) |
| `npx eslint modules/ai-tutor tests/unit/tutor tests/integration/tutor` | **PASS** — exit 0, 0 problems |
| `npx tsc --noEmit` | **PARTIAL** — only the four pre-existing errors outside M07; `tsconfig.tsbuildinfo` reverted with `git checkout` |

## 6. Test results

| ID | Level | State | Evidence |
| :--- | :--- | :--- | :--- |
| U-703 | unit | **PASS** | `guardrail.test.ts`: `promptKeyFor` maps an open attempt to `tutor-guarded` and `null` to `tutor-socratic`; an open attempt reaches the provider as `tutor-guarded@1` with the labels fetched for that attempt and stored on the row; a submitted attempt (port returns `null`) yields `tutor-socratic` with no label fetch and a null `guarded_attempt_id` |
| U-707 | unit | **PASS** | `guardrail.test.ts`: whole-token matching (`10 V` hits, `100 V` does not, case-insensitive, empty set never fails); a leaking provider answer stops the stream, stores the refusal with the attempt id and never emits a label in any frame; the assembled context carries no label (a labelled page section and a labelled chunk are redacted/skipped) and keeps the clean chunk; with no attempt open a labelled answer passes untouched |
| U-709 | unit | **PASS** | `guardrail.test.ts`: the four strings are exported verbatim and `tutorRefusal` returns the same text; each trigger classifies deterministically (guarded live-answer, unguarded live-answer, other-student, outside-course, ordinary question); a guarded live-answer request and an outside-course request each answer from the fixed text with zero provider calls and the trigger as `errorCode` |
| I-705 | integration | **BLOCKED** | `guardrail.test.ts` written (open attempt ⇒ `prompt_key='tutor-guarded'`, `guarded_attempt_id` = attempt, leaking answer replaced by the refusal with the hint and no option label, `fallback` + `live_assessment_answer` recorded; a clean guarded hint passes with `outcome: 'success'`); needs DB (KI-2) |
| I-706 | integration | **BLOCKED** | `guardrail.test.ts` written (guarded turn, then a submitted attempt ⇒ the next turn is `tutor-socratic` with a null attempt id and the Socratic prompt key); needs DB |
| I-716 | integration | **BLOCKED** | `guardrail.test.ts` written (live-answer refusal with no provider call; outside-course and other-student refusals with their own texts; `no_retrieval` when the page has no text and retrieval is empty; `chunk_ids = []` for a page-only turn and ≥ 1 for a grounded turn; an injection-shaped question answered as an ordinary turn); needs DB |

## 7. Known issues

1. **`no_retrieval` fires on the page-empty case only.** A module whose page carries section text
   answers from that text with `chunk_ids = {}` — the "restricted to the module text already on the
   page" branch of `SDD.md` §8.5 — rather than refusing. That is the documented behaviour, not a
   gap, but it means the refusal is reachable only for a page with no section text.
2. **The refusal classifier is keyword-based.** It recognises the phrasings listed in
   `AI-TUTOR-SPEC.md` §6 in Indonesian and a small English set; an unusual paraphrase reaches the
   provider and is then bounded by the guarded scan and the validator instead. Deterministic and
   auditable, but not exhaustive — recorded as a limitation of the module-level guardrail.
3. **No real `AssessmentPort` adapter.** M05's `getOpenAttempt`/`getGuardedOptionLabels` are
   injected fakes; the adapter is still owed (`R-704`).
4. **Integration BLOCKED on KI-2** — `DATABASE_URL`/`AUTH_SECRET` absent; migration
   `0009_low_lethal_legion` still unapplied.
5. **No `app/**`, `components/tutor/**`, panel spec or `E-701..E-703`** — deferred with decision 14;
   C07-04 owns the panel contract.
6. **Four pre-existing `tsc` errors outside M07** remain untouched (listed in §5).

## 8. Documentation updates

Written now: this report; `docs/10-tasks/PROGRESS.md` M07 row and §3 entry;
`IMPLEMENTATION-LOG.md` L-026. `TASKS.md` M07 rows remain `OPEN` (plan decision 2). The plan's §9
documentation delta (`AI-TUTOR-SPEC.md` §3/§5 refusal-log rows, `DATABASE-CONSTRAINTS.md` `S-11`,
the panel spec) is not started and belongs to the milestone documentation pass.

## 9. Remaining tasks (M07)

| Chapter | Remaining |
| :--- | :--- |
| C07-04 | `getTutorPanelState`, deterministic suggestions export/use, `AI-TUTOR-PANEL-SPEC.md`, `U-712`, deferred `E-701..E-703` |
| Milestone | Documentation pass (step 9), apply `0009_low_lethal_legion` on a disposable branch and run the integration suite, M07 test report and closure, `G8` |

## 10. Recommended next step

**C07-04 — Panel contract and deferred UI** (T07-004). The pipeline, frames, guardrail and refusal
paths are in place; C07-04 adds `getTutorPanelState` over the same guardrail call and the same
last-six read, the deterministic suggestions, and the recorded deferrals.

---

Status: IMPLEMENTED locally — integration BLOCKED on KI-2; G8 not raised
Owner: Research Student
Last Updated: 2026-12-22
