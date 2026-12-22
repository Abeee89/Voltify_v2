# C07-04 Implementation Report: Panel Contract and Deferred UI

**Chapter:** C07-04 (T07-004; `FR-AI-007`, `FR-AI-008`, `FR-AI-013`; `AI-TUTOR-SPEC.md` §4, §5; `WIREFRAME-SPEC.md` §8; `COMPONENT-INVENTORY.md` §8)
**Milestone:** M07 — AI Tutor
**Date:** 2026-12-22
**Status:** IMPLEMENTED locally — `tests/unit/tutor` is 6 files / 73 tests green (U-712 new, 9
tests); `tests/integration/tutor` is 5 files / 26 tests skipped on a disposable Neon branch
(`DATABASE_URL`/`AUTH_SECRET` absent, KI-2). C07-01..C07-04 are implemented; M07 is not complete,
G8 is not raised, and `TASKS.md` M07 rows stay `OPEN` (plan decision 2).

## 1. Summary

| Task | Delivered |
| :--- | :--- |
| T07-004 (panel read contract) | `modules/ai-tutor/service.ts` adds `getTutorPanelState(actor, { moduleId? }, deps)` returning the decision-14 shape `{ mode, turns, snapshot, suggestions, quota }`, plus the exported `TutorPanelState` and `TutorPanelQuota` types. A non-student actor is `FORBIDDEN`; a non-uuid `moduleId` is `VALIDATION_FAILED { module_id }`; a `moduleId` whose page scope is refused propagates `FORBIDDEN`/`NOT_FOUND` through `pageOrThrow` |
| T07-004 (mode and turns) | `mode` comes from `currentMode(actor, deps)` — the same `AssessmentPort.getOpenAttempt` call the pipeline uses, now via `tutorModeFor` (identical behaviour: `guarded` with an open attempt, `socratic` otherwise). `turns` is the same last-six read as `getConversation`, oldest first. `snapshot` is the newest turn in that window that carried a `simulationSnapshot`, else `null` |
| T07-004 (deterministic suggestions) | `suggestions` is `deriveSuggestions({ title, objectives, sections })` of `LearningPort.getPageContext(actor, { moduleId })`, capped at `TUTOR_LIMITS.suggestionsMax` (3), returned only when the conversation is empty and a `moduleId` was given; otherwise `[]` (no page read without a module id, never generated) |
| T07-004 (quota) | `quota` is `null`: the only quota member of the frozen `AiCorePort` is `checkQuota`, an admission guard that reserves a request on every admitted call and writes a `quota_blocked` call row on refusal. A page load must not spend the student's budget, so the read reports nothing to report (plan §5 step 8) and the panel learns of an exhausted quota from the stream's `RATE_LIMITED` frame |
| T07-004 (public surface) | `modules/ai-tutor/index.ts` exports `getTutorPanelState`, `TutorPanelState`, `TutorPanelQuota`; the header records C07-04 |
| T07-004 (deferred UI recorded) | `docs/09-specifications/AI-TUTOR-PANEL-SPEC.md` (`DRAFT`) fixes the panel states (empty/suggestions, streaming, guarded, quota reached, provider failure, sign-out), the `CMP-53..CMP-57` roles, the one-live-region rule (`COMPONENT-INVENTORY.md` §8 rule 3), and the deferred surfaces (`CMP-53..CMP-57`, `/api/v1/tutor/stream` route file, `RD-AI-03` page, `E-701..E-703`, `NFR-PERF-003`; owner Research Student, recorded 2026-12-08) |
| T07-004 (plan §9 delta) | Applied in one pass: `DATA-DICTIONARY.md` §7, `DATABASE-CONSTRAINTS.md` §3/§4/§5/§8, `API-SPEC.md` §8/§11, `API-ENDPOINT-MAP.md` §1/§6 (read surfaces 13 → 14, entries 63 → 64), `AUTH-RBAC.md` §4/§5, `MODULE-MAP.md` §1/§2/§3, `SITEMAP.md` §3, `AI-TUTOR-SPEC.md` §3/§5, `TEST-PLAN.md` §2 |

## 2. Files created

| File | Purpose |
| :--- | :--- |
| `tests/unit/tutor/panel.test.ts` | U-712 (9 tests): deterministic suggestions, empty/non-empty conversation, mode parity with `currentMode`, the last-six window, snapshot exposure, no quota spend, actor and `moduleId` refusals, page-scope refusals |
| `docs/09-specifications/AI-TUTOR-PANEL-SPEC.md` | FEATURE-SPEC instance for the panel (decision 14; plan §5 step 9) |
| `docs/10-tasks/milestones/M07/IMPLEMENTATION-C07-04.md` | This report |

## 3. Files modified

| File | Change | Reason |
| :--- | :--- | :--- |
| `modules/ai-tutor/service.ts` | Imports `deriveSuggestions`, `tutorModeFor`, `TutorMode`; adds `TutorPanelQuota`, `TutorPanelState`, `latestSnapshot`, `getTutorPanelState`; `currentMode` returns `{ mode: TutorMode; attemptId }` via `tutorModeFor` | The panel read contract |
| `modules/ai-tutor/index.ts` | Exports `getTutorPanelState`, `TutorPanelState`, `TutorPanelQuota`; header records C07-04 | Public module entry |
| `tests/integration/tutor/turn.test.ts` | I-715 also asserts `getTutorPanelState(...).snapshot`, `.turns` and `.suggestions` after the linked-module turn | Plan §5 step 8 exit evidence (`I-715`) |
| `docs/03-data/DATA-DICTIONARY.md` | §7 `chat_sessions.last_message_at` note "Updated per turn"; `chat_messages` rows for `client_message_id` and `guarded_attempt_id` | Plan §9 (decisions 5, 13) |
| `docs/03-data/DATABASE-CONSTRAINTS.md` | §3 FK row `chat_messages.guarded_attempt_id` (set null); §4 `chat_sessions_student_key`, `chat_messages_client_key`; §5 the three `chat_messages` checks; §8 `S-11` | Plan §9 (decisions 4, 5) |
| `docs/04-api/API-SPEC.md` | §8 replay sentence after the `OP-AI-04` paragraph; §11 `RD-AI-03` row | Plan §9 (decisions 13, 14) |
| `docs/04-api/API-ENDPOINT-MAP.md` | §1 read-surface count 13 → 14 and "sixty-four indexed entries"; §2 and §6 `RD-AI-03` rows; §7 rule 3 count text | Plan §9; recomputed from the file (`RD-AI-02` has not landed in `API-SPEC.md`/`API-ENDPOINT-MAP.md`, so 13 → 14) |
| `docs/04-api/AUTH-RBAC.md` | §4 `RD-AI-03` row (`no`/`no`/`own`); §5 predicate `chat_sessions.student_id = $actor` | Plan §9 |
| `docs/02-architecture/MODULE-MAP.md` | §1 `ai-tutor` depends on `simulation` (leaf import); §2 edge `aiTutor --> simulation` and amended leaf sentence; §3 `getOpenAttempt()`/`getGuardedOptionLabels()` on `assessment`, `getTutorPanelState()`/`streamTutor()`/`acceptSnapshot()` on `ai-tutor`, `getWeakTopics()` on `analytics` | Plan §9 (decisions 6, 8, 15) |
| `docs/05-ux/SITEMAP.md` | §3 tutor panel row (`OP-AI-04`, read source `getTutorPanelState` of `RD-AI-03`) | Plan §9 |
| `docs/06-ai/AI-TUTOR-SPEC.md` | §3 refusal-log row; §5 retry-idempotency row | Plan §9 (decisions 8, 13) |
| `docs/11-quality/TEST-PLAN.md` | §2 M07 suite row → "tutor context assembly, guard pipeline and streaming contract" | Plan §9 (scope) |
| `docs/10-tasks/PROGRESS.md` | §1 M07 row; §3 C07-04 entry | Progress log |

## 4. Technical decisions

1. **The read reuses the pipeline's own sources, never a second copy.** `mode` is `currentMode`'s
   `tutorModeFor(open?.attemptId ?? null)`; `turns` is `getConversation(actor)`; the snapshot is the
   newest `simulationSnapshot` among those turns. The panel and the stream therefore cannot disagree
   about the guardrail state or the restored window (decision 14, `FR-AI-009`).
2. **`quota` is `null`, and the read never calls `checkQuota`.** `AiCorePort.checkQuota` (frozen by
   decision 6) is an admission guard: the real `modules/ai-core/quota.ts` adapter inserts or updates
   `ai_quotas` and increments `requests_used` on `allowed: true`, and writes an `ai_calls`
   `quota_blocked` row on refusal. It returns no `remaining` figure. Calling it from a page load
   would spend the student's budget and mutate the ledger. Plan §5 step 8 allows "`quota` is `null`
   when the quota port returns nothing to report", so the read returns `quota: null`; the panel
   shows the quota state from the stream's `RATE_LIMITED` frame (`retry_after_seconds`). A future
   read member of `ai-core` (for example `getQuotaState`) can fill the field without a port change
   here — recorded as a known issue, not M07 scope.
3. **`TutorPanelQuota` keeps the decision-14 shape.** `{ remaining: number; resetAt: string }` stays
   exported and documented so the contract is explicit; `resetAt` is an ISO-8601 UTC instant when a
   reader exists. Nothing in this chapter constructs one.
4. **Suggestions are page-grounded, deterministic and empty-conversation-only.** The read calls
   `LearningPort.getPageContext(actor, { moduleId })` only when `moduleId` is given; a refused page
   scope (`FORBIDDEN`/`NOT_FOUND`) propagates, so a foreign or draft module never yields
   suggestions. `deriveSuggestions` caps the list at three and dedupes; identical inputs return an
   identical list (U-712 asserts equality with a direct `deriveSuggestions` call and across two
   reads).
5. **Validation order: actor, `moduleId` shape, then reads.** A teacher or admin is `FORBIDDEN`
   before any query; a non-uuid `moduleId` is `VALIDATION_FAILED { module_id }` before the session
   read; the page scope is checked on every read that names a module, including a non-empty
   conversation, so an unauthorised page identifier is never silently ignored.
6. **`currentMode` keeps its exported signature intent but uses `tutorModeFor`.** The return type is
   now `{ mode: TutorMode; attemptId: string | null }`; `tutorModeFor` is the single mapping from
   the open attempt to the prompt key's mode, so the panel and the stream share one function
   (`U-703` and `U-712`).
7. **`index.ts` exports the panel types, not the helper.** `latestSnapshot` stays private;
   `getTutorPanelState` on `service.ts` carries `server-only`, so the barrel stays free of it and a
   client import still fails the build (module header).
8. **The panel spec is `DRAFT` and the deferred surfaces are recorded, not built.** No `app/**`, no
   `components/tutor/**` and no `tests/e2e/tutor.spec.ts` file exists after this chapter (decision
   14); `RD-AI-03` is the only new identifier.

## 5. Tests executed

| Command | Result |
| :--- | :--- |
| `npx vitest run tests/unit/tutor` | **PASS** — 6 files / 73 tests (validation 13, context 18, session 10, frames 12, guardrail 11, panel 9) |
| `npx vitest run tests/integration/tutor` | **BLOCKED** — 5 files / 26 tests skipped, self-skipping without `DATABASE_URL`/`AUTH_SECRET` (KI-2) |
| `npx eslint modules/ai-tutor tests/unit/tutor tests/integration/tutor` | **PASS** — exit 0, 0 problems |
| `npx tsc --noEmit` | **PARTIAL** — only the four pre-existing errors outside M07 (`app/(student)/siswa/simulasi/[simId]/actions.ts`, `modules/simulation/service.ts`, `platform/db/seed/reference.ts` ×3); `tsconfig.tsbuildinfo` reverted with `git checkout` |

## 6. Test results

| ID | Level | State | Evidence |
| :--- | :--- | :--- | :--- |
| U-712 | unit | **PASS** | `tests/unit/tutor/panel.test.ts` (9 tests): empty conversation + `moduleId` → ≤ 3 suggestions equal to `deriveSuggestions` and identical on repeat, `turns: []`, `snapshot: null`, `mode: 'socratic'`, `quota: null`; no `moduleId` → `suggestions: []` and no `getPageContext` call; after a turn → `suggestions: []`; open attempt → `mode: 'guarded'` equal to `currentMode`; 7 turns → `turns` equals `getConversation().turns` (12 rows, oldest first); snapshot on the stored assistant turn → `state.snapshot` matches and `null` when no turn carried one; teacher → `FORBIDDEN`; malformed `moduleId` → `VALIDATION_FAILED { module_id: 'module_id_invalid' }`; page scope `FORBIDDEN`/`NOT_FOUND` propagates; no `checkQuota`, `retrieveChunks` or `streamTutorReply` call on a read |
| I-714 | integration | **BLOCKED** | `tests/integration/tutor/turn.test.ts` written (scope isolation incl. draft module and foreign student); needs DB (KI-2) |
| I-715 | integration | **BLOCKED** | `tests/integration/tutor/turn.test.ts` written and extended: unlinked module refuses a snapshot; linked module stores it; `getTutorPanelState` then returns that snapshot, the same `turns` as `getConversation` and `suggestions: []`; needs DB (KI-2) |
| E-701..E-703 | e2e | **DEFERRED** | `tests/e2e/tutor.spec.ts` not written (decision 14); owner Research Student, recorded 2026-12-08 (`TEST-PLAN.md` §4) |

## 7. Known issues

1. **`quota` is always `null` on the panel read.** The frozen `AiCorePort` exposes only the
   admitting `checkQuota`; a read member that reports `remaining`/`resetAt` without spending budget
   is owed by `ai-core` (future milestone). The panel's quota-reached state is driven by the
   stream's `RATE_LIMITED` frame until then. Documented in `AI-TUTOR-PANEL-SPEC.md` and the service
   doc comment.
2. **Deferred UI surfaces (decision 14).** `CMP-53..CMP-57` (`components/tutor/*`),
   `app/api/v1/tutor/stream/route.ts`, the `RD-AI-03` page and `E-701..E-703` are `DEFERRED` to the
   M00 scaffold with owner Research Student and date 2026-12-08. The panel renders nothing yet.
3. **Integration BLOCKED on KI-2** — `DATABASE_URL`/`AUTH_SECRET` absent; migration
   `0009_low_lethal_legion` still unapplied. I-701..I-716 (including I-714, I-715) are BLOCKED.
4. **No real port adapters.** `AssessmentPort.getOpenAttempt`/`getGuardedOptionLabels`,
   `LearningPort.getPageContext` and `ProgressPort.getWeakTopics` are fakes in tests (`R-704`);
   `FR-AI-008`'s weak-topic leg stays `PARTIAL` with owner M08 (decision 15).
5. **`RD-AI-02` has not landed in `API-SPEC.md`/`API-ENDPOINT-MAP.md`** (M06's documentation pass
   is pending), so the read-surface count moved 13 → 14 and the entries sentence 63 → 64; when M06's
   delta lands it must move 14 → 15 (plan §9 anticipated this).
6. **`MODULE-MAP.md` §3 lists port functions that are not yet exported from the target modules'
   barrels** (`getOpenAttempt`, `getGuardedOptionLabels`, `getPageContext`, `getWeakTopics`): they
   are declared in `modules/ai-tutor/ports.ts` and injected; their owning modules' public exports
   land with the adapters. `getTutorPanelState`, `streamTutor` and `acceptSnapshot` are exported
   from `modules/ai-tutor/index.ts` now.
7. **`NFR-PERF-003` remains `DEFERRED`** (staging measurement, decision 16).
8. **Four pre-existing `tsc` errors outside M07** remain untouched (listed in §5).

## 8. Documentation updates

Written now: this report; `docs/09-specifications/AI-TUTOR-PANEL-SPEC.md`;
`docs/10-tasks/PROGRESS.md` §1 M07 row and §3 C07-04 entry; `IMPLEMENTATION-LOG.md` L-027; and the
plan §9 contract rows listed in §3 (`DATA-DICTIONARY.md`, `DATABASE-CONSTRAINTS.md`, `API-SPEC.md`,
`API-ENDPOINT-MAP.md`, `AUTH-RBAC.md`, `MODULE-MAP.md`, `SITEMAP.md`, `AI-TUTOR-SPEC.md`,
`TEST-PLAN.md`). `TASKS.md` M07 rows remain `OPEN` (plan decision 2). The `AC-11` byte-identical
documents were not touched.

## 9. Remaining tasks (M07)

| Chapter | Remaining |
| :--- | :--- |
| C07-01..C07-04 | none — all four chapters are implemented locally |
| Milestone (plan step 10) | apply `0009_low_lethal_legion` on a disposable Neon branch and run the §7 integration suite, write `docs/13-reports/M07-TEST-REPORT.md` with one row per test id, append the `TASKS.md` §M07 status column and the `PROGRESS.md` §2 `G8` row, then raise `G8` for the human (`AC-11`, `AC-12`); `E-701..E-703` and the deferred surfaces stay `DEFERRED` |

## 10. Recommended next step

**M07 closure preparation (plan step 10)** — not a new chapter. With C07-01..C07-04 implemented,
the remaining M07 work is the milestone test report and the human gate: run the full §7 suite on a
disposable Neon branch once `DATABASE_URL`/`AUTH_SECRET` are available (KI-2), record PASS/BLOCKED
per test id in `docs/13-reports/M07-TEST-REPORT.md`, then raise `G8`. The deferred panel
components, route file and Playwright journeys wait for the M00 scaffold.

---

Status: IMPLEMENTED locally — integration BLOCKED on KI-2; G8 not raised
Owner: Research Student
Last Updated: 2026-12-22
