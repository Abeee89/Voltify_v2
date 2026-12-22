# C07-01 Implementation Report: Tutor Service, Context Assembly and Conversation Persistence

**Chapter:** C07-01 (T07-001, T07-005, T07-006; `FR-AI-007`, `FR-AI-008`, `FR-SIM-007`; AC-01, AC-02, AC-06, AC-07, AC-08, AC-09)
**Milestone:** M07 — AI Tutor
**Date:** 2026-12-22
**Status:** IMPLEMENTED locally — `tests/unit/tutor` is 3 files / 41 tests green (U-701, U-704,
U-705, U-706, U-710, U-711); `tests/integration/tutor` (I-701, I-702, I-703, I-704, I-709, I-710,
I-714, I-715) is written and **BLOCKED** on a disposable Neon branch (`DATABASE_URL`/`AUTH_SECRET`
absent, KI-2). C07-02..C07-04 remain; M07 is not complete and G8 is not raised; `TASKS.md` M07
rows stay `OPEN` (plan decision 2).

## 1. Summary

| Task | Delivered |
| :--- | :--- |
| T07-006 (schema half) | `platform/db/schema/ai-tutor.ts`: `chat_role` enum, `chat_sessions` (unique `student_id`, index `(student_id, last_message_at desc)`, cascade FK to `users`, set-null FK to `learning_modules`), `chat_messages` (partial unique `(session_id, client_message_id) where client_message_id is not null`, index `(session_id, id)`, cascade FK to `chat_sessions`, set-null FK to `assessment_attempts`, checks for prompt-version floor, guarded-attempt record and client-id length). Migration `0009_low_lethal_legion.sql` generated; `platform/db/schema/index.ts` re-exports the tables and types |
| T07-001 (ports half) | `modules/ai-tutor/ports.ts`: the four injected seams `AssessmentPort`, `AiCorePort`, `LearningPort`, `ProgressPort`, with payload types (`OpenAttempt`, `QuotaDecision`, `RetrievedTutorChunk`, `TutorUsage`, `TutorProviderEvent`, `TutorCallOutcome`, `RecordTutorCallInput`, `PageContext`, `PageContextResult`, `WeakTopic`, `TutorDeps`, `TutorTransaction`) and no foreign-table SQL |
| T07-001 (assembly half) | `modules/ai-tutor/context.ts`: `assembleContext`, `BLOCK_ORDER` (instruction → page → chunks → history → question), `capTokens`, `windowHistory` (last six turns, 1 200-token truncation from the oldest end), `redactLabels`, the `Kelemahan: …` line inside the page block, `<material>`/`<riwayat>` delimited blocks, drop order chunks → history with instruction/page/question never dropped, guarded-label exclusion and redaction; `policy.ts`: prompt-key selection (`promptKeyFor`, `tutorModeFor`), caps/limits, refusal re-export, `validateTutorQuestion`, `sanitizeQuestion`, `deriveSuggestions` |
| T07-005 | `modules/ai-tutor/snapshot.ts`: `acceptSnapshot` over the leaf `modules/simulation` import — key ∈ `Object.keys(BOUNDARIES)`, plain-object/array structural rebuild ≤ 3 levels, ≤ 200-char strings, ≤ 40 keys/object, finite primitives only, optional `engineVersion` equality, canonical `snapshotBytes` ≤ `SNAPSHOT_MAX_BYTES`, machine reasons |
| T07-006 (session half) | `modules/ai-tutor/service.ts`: `askTutor` (role gate, body validation, snapshot acceptance gated on `page.simulationLinked`, session resolution with the one-session-per-student uniqueness, replay on `(session_id, client_message_id)`, guardrail before quota, weak topics, retrieval, assembly, provider stream, one transaction for the user row + assistant row + `last_message_at` + one call record), `getConversation` (last six turns, oldest first, ownership-scoped), `appendMessage` (the only partial-turn writer), `currentMode`, `listSessionMessages` |
| Public surface | `modules/ai-tutor/index.ts` exports the four operations, the policy/context/snapshot helpers and the port types; no `server-only` marker on the barrel, `service.ts` carries it |

## 2. Files created

| File | Purpose |
| :--- | :--- |
| `platform/db/schema/ai-tutor.ts` | `chat_role`, `chat_sessions`, `chat_messages` and their row types |
| `platform/db/migrations/0009_low_lethal_legion.sql` (and `meta/0009_snapshot.json`) | Generated migration for the three objects |
| `modules/ai-tutor/ports.ts` | The four port contracts |
| `modules/ai-tutor/policy.ts` | Prompt keys, caps/limits, validation predicates, refusal re-export, suggestions |
| `modules/ai-tutor/snapshot.ts` | `acceptSnapshot` |
| `modules/ai-tutor/context.ts` | The five-block fixed-order assembler |
| `modules/ai-tutor/service.ts` | `askTutor`, `getConversation`, `appendMessage`, `currentMode`, `listSessionMessages` |
| `modules/ai-tutor/index.ts` | Module public entry |
| `tests/unit/tutor/validation.test.ts` | U-701 (6 cases) and U-706 (7 cases) |
| `tests/unit/tutor/context.test.ts` | U-704 (12 cases), U-705 (3 cases) and 3 helper cases |
| `tests/unit/tutor/session.test.ts` | U-711 (4 cases), U-710 (2 cases) and 4 resume cases over the in-memory fake DB |
| `tests/unit/tutor/fixtures.ts` | Recording fake ports for the unit suites |
| `tests/integration/tutor/fixtures.ts` | Fixture rows and fake ports over the real DB, plus teardown |
| `tests/integration/tutor/schema.test.ts` | I-701, I-702 |
| `tests/integration/tutor/turn.test.ts` | I-703, I-704, I-709, I-714, I-715 |
| `tests/integration/tutor/session.test.ts` | I-710 and the one-session invariant |
| `docs/10-tasks/milestones/M07/IMPLEMENTATION-C07-01.md` | This report |

## 3. Files modified

| File | Change | Reason |
| :--- | :--- | :--- |
| `platform/db/schema/index.ts` | Appended the `chat_sessions`/`chat_messages` export block | Barrel export of the new schema module |
| `platform/db/migrations/meta/_journal.json` | Added journal entry idx 9 (`0009_low_lethal_legion`) | Generated migration registration |
| `docs/10-tasks/PROGRESS.md` | M07 row updated to IN PROGRESS (C07-01 implemented, 1 of 4 chapters); §3 C07-01 entry; date 2026-12-22 | Progress log |
| `docs/10-tasks/IMPLEMENTATION-LOG.md` | Appended L-024 | Chronological record |

## 4. Technical decisions

1. **Refusal strings are re-exported, not duplicated.** `policy.ts` imports `TUTOR_REFUSALS`,
   `tutorRefusal` and `TutorRefusalReason` from `@/platform/ai/fallback` and re-exports them as
   `TUTOR_REFUSAL_STRINGS`; the only copy stays in `platform/ai/fallback.ts`. R-711's drift check
   runs between that file and the M04 prompt templates when they land (C07-03's U-709 pins it).
2. **Guarded labels are excluded and redacted inside `assembleContext`.** `AssemblyInput.guardedLabels`
   drives a chunk skip (`containsAnyLabel`) and a `redactLabels` pass (`[disembunyikan]`) over the
   instruction, page text, snapshot JSON, history and question. The guardrail is enforced by the
   one assembly function rather than by the caller.
3. **Snapshot acceptance is gated on the page's simulation link.** `askTutor` accepts a `simulation`
   payload only when `LearningPort.getPageContext` returns `simulationLinked: true`; otherwise it
   refuses `FORBIDDEN` before any quota, retrieval or provider call (plan §5 step 4; `I-715`).
   The link is never read by SQL to a foreign table.
4. **Weak topics ride in the page block.** The `Kelemahan: tag1, tag2` line is capped at 150 tokens
   and omitted when the list is empty, as decision 11 fixes. `ProgressPort` is a fake until M08
   lands (decision 15), so `FR-AI-008`'s weak-topic leg is PARTIAL with owner M08.
5. **One write path per persisted turn.** `askTutor` runs `persistTurn` (user row + assistant row +
   `last_message_at`) and the exactly-one `recordCall` inside one `db.transaction`, and records no
   call when that transaction fails; `appendMessage` writes only an assistant row and refuses a
   foreign session with `NOT_FOUND`. Replay on `(session_id, client_message_id)` returns the stored
   content with zero provider calls and zero writes; only the assistant row carries
   `client_message_id`.
6. **Outcome mapping implemented at C07-01 level:** an empty accumulated answer ⇒
   `recordCall(outcome: 'provider_error')` and `{ ok: false, code: 'AI_UNAVAILABLE' }` with no
   `chat_messages` row; a non-empty answer that ends in a provider error stores the partial pair
   and records `provider_error`; a quota refusal records `quota_blocked` and writes no row. The
   frame shapes and the ordered transport surface are C07-02's (`frames.ts` is not created here).
7. **`getConversation` reads the newest 12 rows and reverses them** (`TURN_WINDOW = historyTurns * 2`)
   rather than issuing a windowed sub-select — keeps the fake-DB surface small and matches the
   fake unit suite.

## 5. Tests executed

| Command | Result |
| :--- | :--- |
| `npx vitest run tests/unit/tutor` | **PASS** — 3 files / 41 tests (validation 13, context 18, session 10) |
| `npx vitest run tests/unit/tutor tests/integration/import-boundary.test.ts` | **PASS** — 4 files / 42 tests (boundary check confirms `platform/**` imports no `modules/**`/`app/**`) |
| `npx vitest run tests/integration/tutor` | **BLOCKED** — 3 files / 10 tests skipped, self-skipping without `DATABASE_URL`/`AUTH_SECRET` (KI-2) |
| `npx tsc --noEmit` | **PARTIAL** — only the four pre-existing errors outside M07 (`app/(student)/siswa/simulasi/[simId]/actions.ts`, `modules/simulation/service.ts`, `platform/db/seed/reference.ts` ×3); `tsconfig.tsbuildinfo` reverted with `git checkout` |
| `npx eslint modules/ai-tutor tests/unit/tutor tests/integration/tutor` | **PASS** — exit 0, 0 problems |
| `npm run db:generate` | **PASS** — generated `0009_low_lethal_legion` (earlier in this chapter); no further drift |

## 6. Test results

| ID | Level | State | Evidence |
| :--- | :--- | :--- | :--- |
| U-701 | unit | **PASS** | `validation.test.ts`: trimmed question, control-char strip, empty-after-trim rejected, cap refused not truncated, `client_message_id` 16..64, malformed/absent `module_id` |
| U-704 | unit | **PASS** | `context.test.ts`: frozen block order, position of each block in the text, caps (page 2 000, chunks 1 500 / 300 each, history 1 200, snapshot 800), `Kelemahan:` line present/absent, instruction/page/question never dropped, delimiter escaping, guarded-label redaction and chunk skip, page-absent reduction |
| U-705 | unit | **PASS** | `context.test.ts`: last six turns in order, 1 200-token truncation from the oldest end, empty conversation yields no history block, no `<riwayat>` |
| U-706 | unit | **PASS** | `validation.test.ts`: `toSnapshot()` shape accepted, missing `engineVersion` stamped, unknown key refused, mismatched version refused, non-plain/NaN/Infinity/over-long/function/Date refused, depth > 3 and > 40 keys refused, canonical > 8 KB refused |
| U-710 | unit | **PASS** | `session.test.ts`: replay returns stored content and id with `replayed: true`, zero `streamTutorReply` calls, zero new rows; a different `client_message_id` is a new turn |
| U-711 | unit | **PASS** | `session.test.ts`: one session row per student reused across turns and modules, `last_message_at` monotonic per persisted turn, one user + one assistant row per turn |
| I-701 | integration | **BLOCKED** | `schema.test.ts` written (enum values, both tables' exact columns/nullability/defaults, four indexes with the partial predicate and `desc`, three checks, four FKs with delete rules); needs `DATABASE_URL`/`AUTH_SECRET` (KI-2) |
| I-702 | integration | **BLOCKED** | `schema.test.ts` written (`tutor-guarded` with null attempt ⇒ 23514, second session ⇒ 23505, short client id ⇒ 23514, duplicate pair ⇒ 23505, unkeyed rows allowed, valid guarded row with attempt accepted); same blocker |
| I-703 | integration | **BLOCKED** | `turn.test.ts` written (one pair, one `recordCall` with feature/prompt key/version, non-empty `chunk_ids`, `last_message_at` advanced); same blocker |
| I-704 | integration | **BLOCKED** | `turn.test.ts` written (page title, `Kelemahan:` present/absent, snapshot stored on the assistant row, `Simulasi saat ini:` in context); same blocker |
| I-709 | integration | **BLOCKED** | `turn.test.ts` written (replay: zero stream, zero recordCall, two stored rows only); same blocker |
| I-710 | integration | **BLOCKED** | `session.test.ts` written (last six turns in order, partial turn appended and returned, foreign student `{ sessionId: null, turns: [] }`, teacher `FORBIDDEN`); same blocker |
| I-714 | integration | **BLOCKED** | `turn.test.ts` written (draft module ⇒ `NOT_FOUND`, forbidden page ⇒ `FORBIDDEN`, zero provider calls); same blocker |
| I-715 | integration | **BLOCKED** | `turn.test.ts` written (unlinked module with snapshot ⇒ `FORBIDDEN`, linked module stores `{ key: 'ohm-law' }` exposed via `getConversation`); same blocker |

## 7. Known issues

1. **Migration unapplied** — `0009_low_lethal_legion` is generated but no Neon branch is reachable
   from this environment (KI-2). It must be applied **twice** on a disposable branch (`I-701`).
2. **`ProgressPort` is a fake** — M08's `student_progress` aggregate is not built; `FR-AI-008`'s
   weak-topic leg is PARTIAL with owner M08 (decision 15).
3. **No cross-module adapters yet** — `modules/assessment`, `modules/ai-core`, `modules/learning`
   and the M08 progress surface are injected as ports; C07-02/C07-03/C07-04 later need real
   adapters or the injected fakes as the plan allows (`R-701`, `R-704`).
4. **Core portal list excluded from C07-01** — frame emission, the decision-7 transport surface and
   quota refusal frame are C07-02; guarded-output scan, refusal logging and U-707/U-709 are C07-03;
   `getTutorPanelState`, deterministic suggestions export and the `AI-TUTOR-PANEL-SPEC.md` instance
   are C07-04. No `app/**` or `components/tutor/**` file was created; `E-701..E-703` stay DEFERRED
   (decision 14).
5. **Four pre-existing `tsc` errors outside M07** remain untouched (listed in §5).
6. **`deriveSuggestions` is written but not yet tested** — it is C07-04's U-712 surface (decision
   14); its export from `policy.ts`/`index.ts` is in place so C07-04 needs no rework.

## 8. Documentation updates

Written now: this report; `docs/10-tasks/PROGRESS.md` M07 row and §3 entry; `IMPLEMENTATION-LOG.md`
L-024. `TASKS.md` M07 rows remain `OPEN` (plan decision 2). The plan's §9 documentation delta
(`DATA-DICTIONARY.md` §7, `DATABASE-CONSTRAINTS.md` §5/§8 `S-11`, `API-SPEC.md` §8, `MODULE-MAP.md`
§3, etc.) is not started and belongs to the milestone documentation pass (step 9).

## 9. Remaining tasks (M07)

| Chapter | Remaining |
| :--- | :--- |
| C07-02 | `frames.ts`, the decision-7 ordered pipeline in `service.ts`, transport guards, quota-refusal frame, partial/validation/provider failure legs, `U-702`, `U-708`, `I-705`, `I-706`, `I-707`, `I-708`, `I-711`, `I-712`, `I-713`, `I-716` |
| C07-03 | `guarded_attempt_id` on every guarded turn, no option label in a guarded answer, the six refusal cases of `AI-TUTOR-SPEC.md` §6, refusal logging; `U-703`, `U-707`, `U-709`, `I-705`, `I-706`, `I-716` |
| C07-04 | `getTutorPanelState`, deterministic suggestions export/use, `AI-TUTOR-PANEL-SPEC.md`, `U-712`, deferred `E-701..E-703` |
| Milestone | Documentation pass (step 9), apply `0009_low_lethal_legion` on a disposable branch and run the integration suite, M07 test report and closure, `G8` |

## 10. Recommended next step

**C07-02 — Streaming contract and transport guards** (T07-002), not another milestone and not M07
closure. The port bundle, the assembly and the persistence helper C07-02 builds on are in place.

---

Status: IMPLEMENTED locally — integration BLOCKED on KI-2; G8 not raised
Owner: Research Student
Last Updated: 2026-12-22
