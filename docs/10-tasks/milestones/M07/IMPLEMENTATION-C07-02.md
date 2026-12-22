# C07-02 Implementation Report: Streaming Contract and Transport Guards

**Chapter:** C07-02 (T07-002; `FR-AI-007`; `AUTH-RBAC.md` §8; `API-ERROR-HANDLING.md` §9)
**Milestone:** M07 — AI Tutor
**Date:** 2026-12-22
**Status:** IMPLEMENTED locally — `tests/unit/tutor` is 4 files / 53 tests green (U-702, U-708 new);
`tests/integration/tutor` is 4 files / 18 tests skipped on a disposable Neon branch
(`DATABASE_URL`/`AUTH_SECRET` absent, KI-2). C07-03 and C07-04 remain; M07 is not complete and G8
is not raised; `TASKS.md` M07 rows stay `OPEN` (plan decision 2).

## 1. Summary

| Task | Delivered |
| :--- | :--- |
| T07-002 (frames half) | `modules/ai-tutor/frames.ts` (pure, no `server-only`): `TUTOR_STREAM_MEDIA_TYPE`, `TUTOR_REQUEST_MEDIA_TYPE`, the four frame shapes of decision 9 (`DeltaFrame`, `DoneFrame`, `RateLimitedFrame`, `UnavailableFrame`, `TutorFrame`, `TutorStreamOutcome`, `TutorFrameStream`), the four builders, `isErrorFrame`, `encodeFrame` (`data: ${JSON.stringify(frame)}\n\n`), `TutorSentenceSplitter`, the three-way `TransportInput`/`TransportVerdict` and `checkTransport` |
| T07-002 (pipeline half) | `modules/ai-tutor/service.ts`: the ordered pipeline of decision 7 extracted into `beginTurn` (body validation → replay → session resolution → page scope → snapshot link gate → guardrail → quota → weak topics → retrieval → assembly) and `runTurnFrames` (provider stream → sentence split → incremental validation → persistence → terminal frame); `streamTutor` applies actor role and transport guards before any port; `askTutor` kept as the frame-drained wrapper with its C07-01 result shape |
| T07-002 (transport) | `checkTransport` order content type → origin → session; `application/json` base type before `;`, origin normalized (trim, trailing slash, lowercase), missing/empty origin `FORBIDDEN`; every failure throws the `API-ERROR-HANDLING.md` §9 code (`BAD_REQUEST` / `FORBIDDEN` / `AUTH_REQUIRED`) before a port is touched |
| T07-002 (endings) | `Hentikan` via `AbortSignal` races the provider iterator's `next()` so an abort lands while the provider is suspended; the partial text is persisted with its received sentence text, one pair and one `recordCall`; mid-stream validation failure stops the stream, keeps the received text and records `invalid_output`; provider failure before the first delta writes no row, records `provider_error` and yields `AI_UNAVAILABLE`; after the first delta the partial pair is stored; quota refusal records `quota_blocked`, writes no row and yields `RATE_LIMITED` with `retry_after_seconds`; replay yields the stored terminal `done` frame with zero deltas, no provider call and no write |
| Public surface | `index.ts` exports `streamTutor`, `StreamTutorInput` and the whole `frames.ts` surface |

## 2. Files created

| File | Purpose |
| :--- | :--- |
| `modules/ai-tutor/frames.ts` | Frame shapes/builders, `encodeFrame`, `TutorSentenceSplitter`, `checkTransport` |
| `tests/unit/tutor/frames.test.ts` | U-702 (transport guards, 6 cases), U-708 (frame mapping, 6 cases) |
| `tests/unit/tutor/fake-db.ts` | Shared in-memory Drizzle fake extracted from the C07-01 `session.test.ts` |
| `tests/integration/tutor/transport.test.ts` | I-707, I-708, I-705, I-706, I-711, I-712, I-713, I-716 and the frame-path replay (I-703) |
| `docs/10-tasks/milestones/M07/IMPLEMENTATION-C07-02.md` | This report |

## 3. Files modified

| File | Change | Reason |
| :--- | :--- | :--- |
| `modules/ai-tutor/service.ts` | Pipeline split into `beginTurn` + `runTurnFrames`; `streamTutor` added; `askTutor` reduced to the draining wrapper; `StreamTutorInput` exported | C07-02 pipeline and transport surface |
| `modules/ai-tutor/index.ts` | Re-exports `streamTutor`, `StreamTutorInput` and the `frames.ts` surface; header comment updated | Public module entry |
| `tests/unit/tutor/session.test.ts` | Uses `./fake-db` instead of its inline fake (same behaviour, `fakeState`/`resetFakeState`) | One fake instead of two copies |
| `tests/integration/tutor/fixtures.ts` | `TutorDepsOptions` gains `deltas`, `failAfterDeltas`, `hangAfterDeltas` | Mid-stream failure, multi-sentence and interruption legs |
| `docs/10-tasks/PROGRESS.md` | M07 row and §3 C07-02 entry | Progress log |
| `docs/10-tasks/IMPLEMENTATION-LOG.md` | Appended L-025 | Chronological record |

## 4. Technical decisions

1. **`streamTutor` is the route-facing generator; `askTutor` is the frame-drained wrapper.**
   `askTutor` keeps its C07-01 signature and result shape (it drains `runTurnFrames` and maps a
   refused outcome to `TutorRefusalResult`), so the existing C07-01 unit/integration suites need no
   re-pin. The deferred route file maps one thrown `AppError` code to one HTTP status and adds no
   logic.
2. **Pre-stream refusals throw; in-stream refusals are frames.** Actor role and transport guards
   throw `AppError('FORBIDDEN' | 'BAD_REQUEST' | 'AUTH_REQUIRED')` from `streamTutor` before the
   generator body runs. Body validation throws `VALIDATION_FAILED` on the first `next()`. Quota and
   provider failures yield their decision-9 frame and close the stream.
3. **Output validation is incremental on sentences, not on provider chunks.** The provider stream
   is split by `TutorSentenceSplitter` (`/[.!?…]+(?=\s|$)/`, tail flushed at completion) so one
   `{ delta }` frame is emitted per sentence even when the provider tokenises; each sentence is
   pushed through the existing `TutorStreamValidator` before it is yielded. `finalize()` (the
   Indonesian-language check) runs only when the stream completed normally — an interrupted turn is
   not re-classified as invalid.
4. **A rejected first sentence records `invalid_output`, not `provider_error`.** When the validator
   refuses the very first sentence there is no text to keep; the turn is still recorded as
   `invalid_output` (`SM-02`) and the stream closes with `AI_UNAVAILABLE`, no row. With received
   text the partial pair is stored and the terminal frame is `done`.
5. **`Hentikan` races the iterator.** The abort path awaits `Promise.race([iterator.next(),
   abortPromise])` and calls `iterator.return()` in `finally`, so an abort takes effect while the
   provider is suspended mid-stream rather than only between events.
6. **Replay in the frame path yields exactly one terminal `done` frame** carrying the stored
   `message_id` and `chunk_ids`, with zero deltas, zero provider calls and zero writes (decision 13).
7. **No port order change.** `beginTurn` is the C07-01 sequence moved verbatim; guardrail stays
   before quota, retrieval and assembly.

## 5. Tests executed

| Command | Result |
| :--- | :--- |
| `npx vitest run tests/unit/tutor` | **PASS** — 4 files / 53 tests (validation 13, context 18, session 10, frames 12) |
| `npx vitest run tests/integration/tutor` | **BLOCKED** — 4 files / 18 tests skipped, self-skipping without `DATABASE_URL`/`AUTH_SECRET` (KI-2) |
| `npx eslint modules/ai-tutor tests/unit/tutor tests/integration/tutor` | **PASS** — exit 0, 0 problems |
| `npx tsc --noEmit` | **PARTIAL** — only the four pre-existing errors outside M07; `tsconfig.tsbuildinfo` reverted with `git checkout` |

## 6. Test results

| ID | Level | State | Evidence |
| :--- | :--- | :--- | :--- |
| U-702 | unit | **PASS** | `frames.test.ts`: non-JSON content type, absent content type, `application/json; charset=utf-8` accepted; cross-origin, absent origin, trailing slash, uppercase, suffix-lookalike origin; missing session; non-student actor before transport — each refusal asserts zero quota/page/stream port calls |
| U-708 | unit | **PASS** | `frames.test.ts`: one delta per sentence from token-level provider output, exactly one `done` with `message_id`/`chunk_ids` last; first frame emitted before the provider completes (structural, explicitly not timing); `RATE_LIMITED` with `retry_after_seconds` and one `quota_blocked`; `AI_UNAVAILABLE` before first delta with one `provider_error`; `encodeFrame`; splitter tail/flush |
| I-705 | integration | **BLOCKED** | `transport.test.ts` written (open attempt ⇒ `prompt_key='tutor-guarded'`, `guarded_attempt_id` = attempt, provider prompt key); needs DB (KI-2). Option-label exclusion is C07-03's U-703 |
| I-706 | integration | **BLOCKED** | `transport.test.ts` written (submitted attempt ⇒ `prompt_key='tutor-socratic'`, `guarded_attempt_id` null on the next turn); needs DB |
| I-707 | integration | **BLOCKED** | `transport.test.ts` written (`BAD_REQUEST`, `FORBIDDEN`, `AUTH_REQUIRED` before any port, no `recordCall`, no session/message row); needs DB |
| I-708 | integration | **BLOCKED** | `transport.test.ts` written (`RATE_LIMITED` frame with `retry_after_seconds: 1500`, zero stream/retrieval calls, one `quota_blocked`, no row); needs DB |
| I-711 | integration | **BLOCKED** | `transport.test.ts` written (abort after first delta ⇒ partial text stored with chunk ids, `prompt_key`/`prompt_version`, one pair, one call record); needs DB |
| I-712 | integration | **BLOCKED** | `transport.test.ts` written (disallowed-markup delta stops the stream, stored text is the received sentence, outcome `invalid_output`); needs DB |
| I-713 | integration | **BLOCKED** | `transport.test.ts` written (before first delta ⇒ `AI_UNAVAILABLE`, no row, `provider_error`; after first delta ⇒ partial pair stored, `done` frame, `provider_error`); needs DB |
| I-716 | integration | **BLOCKED (framing only)** | `transport.test.ts` written (retrieval-empty stores `chunk_ids: []`, grounded stores ≥ 1). The six refusal cases of `AI-TUTOR-SPEC.md` §6 are C07-03's; see §7 |
| I-703 | integration | **BLOCKED (frame replay)** | `transport.test.ts` written (replay yields the single stored `done` frame with the same `message_id`, zero provider calls, zero writes); needs DB |

## 7. Known issues

1. **Shared IDs with C07-03** — I-705's "no option label in the stored answer / hint present",
   I-706's mode-flip assertions beyond the stored `prompt_key`, and the six refusal cases of I-716
   belong to C07-03 (guarded-output label scan, `TUTOR_REFUSALS` emission). This chapter pins only
   the pipeline legs it owns.
2. **No real adapters** — the four ports are injected fakes; the route file that sets
   `TransportInput` (content type, `Origin`, session presence, deployment origin) is deferred with
   `app/**` (decision 14), so the guards are proven at `streamTutor` only.
3. **Integration BLOCKED on KI-2** — `DATABASE_URL`/`AUTH_SECRET` absent; migration
   `0009_low_lethal_legion` still unapplied.
4. **First-frame-before-completion is structural** — it proves no whole-answer buffering; it does
   not measure `NFR-PERF-003` (stays DEFERRED).
5. **Four pre-existing `tsc` errors outside M07** remain untouched (listed in §5).
6. **`format`/`sanitizeGeneratedText` applied at persistence** — the stored answer is trimmed and
   markup-stripped; the frames carry the sentence text as validated.

## 8. Documentation updates

Written now: this report; `docs/10-tasks/PROGRESS.md` M07 row and §3 entry;
`IMPLEMENTATION-LOG.md` L-025. `TASKS.md` M07 rows remain `OPEN` (plan decision 2). The plan's §9
documentation delta is not started (milestone documentation pass).

## 9. Remaining tasks (M07)

| Chapter | Remaining |
| :--- | :--- |
| C07-03 | Guarded-output label scan, six refusal cases of `AI-TUTOR-SPEC.md` §6, refusal logging, `guarded_attempt_id` on every guarded turn, `U-703`, `U-707`, `U-709`, I-705/I-706/I-716 completion |
| C07-04 | `getTutorPanelState`, deterministic suggestions export/use, `AI-TUTOR-PANEL-SPEC.md`, `U-712`, deferred `E-701..E-703` |
| Milestone | Documentation pass (step 9), apply `0009_low_lethal_legion` on a disposable branch and run the integration suite, M07 test report and closure, `G8` |

## 10. Recommended next step

**C07-03 — Assessment guardrail and refusal logging** (T07-003). The pipeline, frames and
sentence-level validation are in place; C07-03 adds the label scan, the six refusal cases and their
logging on top of `beginTurn`/`runTurnFrames`.

---

Status: IMPLEMENTED locally — integration BLOCKED on KI-2; G8 not raised
Owner: Research Student
Last Updated: 2026-12-22
