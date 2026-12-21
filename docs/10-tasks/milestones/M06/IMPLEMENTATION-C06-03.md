# C06-03 Implementation Report: Remedial Set Lifecycle and Micro-Quiz Serving

**Chapter:** C06-03 (T06-003; `FR-AI-010`, `FR-AI-014`; AC-03, AC-04, AC-07)
**Milestone:** M06 — AI Diagnostic Feedback
**Date:** 2026-12-21
**Status:** IMPLEMENTED locally — U-607 service/predicate tests PASS and the feedback unit suite
is green (5 files, 70 tests). I-608/I-609/I-610/I-613/I-614 are written but **BLOCKED** on a
disposable Neon branch (`DATABASE_URL`/`AUTH_SECRET` absent, KI-2). M06 is not complete; G7 is
not raised; `TASKS.md` §M06 rows stay `OPEN` (plan decision 2).

## 1. Implementation summary

| Task | Delivered |
| :--- | :--- |
| T06-003 (decision half) | `policy.ts` adds the pure lifecycle predicates `canDecide(status)` (`status === 'proposed'`), `canComplete(status)` (`status === 'approved'`), `canDecideRemedialSet(actor, target)` (owning teacher) and `canViewRemedialQuiz(actor, studentId)` (own student), plus the `RemedialStatus` type. `service.ts` adds `approveRemedialSet` (`OP-AI-02`) and `rejectRemedialSet` (`OP-AI-03`) over one shared private `decideRemedialSet` path |
| T06-003 (serving half) | `service.ts` adds `getRemedialQuiz` (`RD-AI-02` backing) and `submitRemedialQuiz` (`OP-AI-05`) |
| Ports | `ports.ts` adds two members to `AssessmentPort` (`getRemedialSetForActor`, `getRemedialQuizItems`) and the `RemedialSetTarget`, `QuizQuestion`, `QuizOption` types |
| Public surface | `index.ts` exports the four new functions, their input/result types and the lifecycle predicates |

## 2. Files created

| File | Purpose |
| :--- | :--- |
| `tests/unit/feedback/lifecycle.test.ts` | U-607 (forward-only predicates, ownership, `CONFLICT`/`NOT_FOUND`, audit-once, reason handling, approval notification, audit/notification rollback, key-free projection, empty items while not approved, completion) — 18 tests |
| `tests/integration/feedback/remedial.test.ts` | I-608, I-609, I-610, I-613, I-614 against a disposable Neon branch; self-skips without `DATABASE_URL`/`AUTH_SECRET` |
| `docs/10-tasks/milestones/M06/IMPLEMENTATION-C06-03.md` | This report |

## 3. Files modified

| File | Change | Reason |
| :--- | :--- | :--- |
| `modules/ai-feedback/policy.ts` | Extracted private `isOwningTeacher` (reused by `canRegenerateEvaluation` and `canDecideRemedialSet`); added `RemedialStatus`, `canDecide`, `canComplete`, `canDecideRemedialSet`, `canViewRemedialQuiz` | Plan step 7 predicates; no behaviour change to the existing predicate |
| `modules/ai-feedback/ports.ts` | Added `QuizOption`, `QuizQuestion`, `RemedialSetTarget`; added `getRemedialSetForActor` and `getRemedialQuizItems` to `AssessmentPort` | The class ownership of the set's student and the key-free item projection are foreign data; `MODULE-MAP.md` §4.1 forbids direct SQL on those tables |
| `modules/ai-feedback/service.ts` | Added the four C06-03 functions and their private normalizers; extended the policy import | Chapter deliverable |
| `modules/ai-feedback/index.ts` | Exported the four functions, result types, predicates and new port types | Public module surface |
| `tests/unit/feedback/service.test.ts` | Added the two new port members to the fake | The extended `AssessmentPort` |
| `tests/integration/feedback/evaluation.test.ts` | Added the two new port members to the fake | The extended `AssessmentPort` |

## 4. Technical decisions

### 4.1 The approval notification reuses `notifyFeedbackReady` (no new port member, no fourth ADR-0009 event)

Plan decision 13 says approval "notifies the student (`OP-AI-02`, `FR-AI-010`)", but
`ADR-0009` and `PRD.md` restrict notifications to exactly three events and `M06`'s `NotificationsPort`
declares only `notifyFeedbackReady(tx, { studentId, attemptId })`. `M10/IMPLEMENTATION-PLAN.md`
§6 already resolves the tension: `R-1004` records that the approval replay hits the same
`ai_feedback_ready:<attemptId>:<studentId>` dedupe key as the evaluation write and is therefore
a no-op, "not a fourth event". `approveRemedialSet` therefore calls
`deps.notifications.notifyFeedbackReady(tx, { studentId, attemptId })` inside the decision
transaction, using the set's evaluation's attempt. A student who already has the feedback row gets
no duplicate; `notifyFeedbackReady` remains the single M10 writer. **No change to `NotificationsPort` or to ADR-0009.**

### 4.2 `AssessmentPort` gained two members (contract delta)

`remedial_sets` carries `student_id` but no `class_id`, and the quiz projection needs
`questions`/`question_options`, both owned by `assessment`. `MODULE-MAP.md` §4.1 forbids M06 from
reading those tables directly, so the read goes through the injected port:

- `getRemedialSetForActor(actor, { setId }) → RemedialSetTarget | null` — returns the set identity
  (`setId`, `evaluationId`, `attemptId`, `studentId`, `classId`, `topicTag`, `status`,
  `approvedAt`, `completedAt`) plus the class owner (`teacherId`/`classTeacherId`), or `null` when
  missing **or** not permitted. The service repeats the ownership predicate from the returned
  target (`canDecideRemedialSet` / `canViewRemedialQuiz`), so the port's own visibility filtering
  and the service's policy agree.
- `getRemedialQuizItems({ setId }) → readonly QuizQuestion[]` — the stored questions in
  `remedial_items.order_index` order, projected to `{ questionId, stemMarkdown, options: [{ label, textMarkdown }] }`.
  The type has no `is_correct` or `distractor_diagnosis` field, and the service's `toQuizItems`
  rebuilds every object from those fields only, so a wider row cannot leak a key.

`MODULE-MAP.md` §3 still lists the ai-feedback contract without these two reads; the contract
documentation pass (plan step 9) must add them. Recorded as a contract addition; no adapter in
`modules/assessment` was written (M06 plan decision 5: other-module adapters are written by the
owning module / when it exists).

### 4.3 Forward-only transitions and conflict handling

- `proposed → approved`, `proposed → rejected`, `approved → completed`. `completed` and `rejected`
  are terminal.
- The decision path reads the set, screens ownership (`NOT_FOUND`), screens `canDecide(status)`
  (`CONFLICT`), then updates with `WHERE id = $setId AND status = 'proposed'`; zero updated rows
  is `CONFLICT`. This guards against two concurrent decisions.
- Both approval and rejection write `status`, `approved_by = actor.userId`, `approved_at = now()`
  — the decision record required by the `remedial_sets_decision_record` check for any
  non-`proposed` state.
- Rejection's optional `reason`: trimmed; blank → omitted from metadata; > 300 characters →
  `VALIDATION_FAILED { reason }` (the only documented bound in the API spec, `OP-ASSESS-10`). It
  never enters `remedial_sets` (no column) and is written only into the audit metadata.

### 4.4 Audit and missing-audit policy

- Exactly one `AuditPort.record(tx, { actorUserId, action: 'remedial.decide', entity: 'remedial_set', entityId, metadata: { decision, reason? } })`
  per decision, inside the same transaction. `SEC-AUDIT-01` requires one row per decision, so a
  missing `deps.audit` throws `INTERNAL` **before** any write rather than silently skipping the
  audit leg. `FeedbackDeps.audit` remains optional in the type (existing C06-01 callers), but
  the two decision functions require it at runtime. Note `audit_logs` does not exist yet in this
  repository (F-126), so an M01 audit adapter will write through `AuditPort` once it lands; until
  then callers must inject an implementation (I-610 supplies an in-memory one).
- No option text, answer key or diagnosis enters the metadata.

### 4.5 Serving and completion

- Visibility for both `getRemedialQuiz` and `submitRemedialQuiz`: the set's own student only
  (`canViewRemedialQuiz`). A teacher, a foreign student, a malformed id and a never-existing id
  all yield `AppError('NOT_FOUND')` with the identical frozen `ERROR_CATALOGUE.NOT_FOUND` body.
- `getRemedialQuiz` serves items for `approved` **and** `completed` (the plan says items are empty
  "while the set is not `approved`"; `I-613` says the same items stay referenced after
  completion, so a completed set keeps returning them). While `proposed` or `rejected` the payload
  is `{ set: { setId, topicTag, status, approvedAt, completedAt }, items: [] }`.
- `submitRemedialQuiz` requires `approved` (`canComplete`), moves to `completed`, sets
  `completed_at = now()`, returns `{ ok: true, completedAt }`. It scores nothing and writes no
  `student_answers` row (practice completion only). The update repeats `status = 'approved'` so a
  concurrent completion cannot overwrite `completed_at`.

### 4.6 Reading of `items` after completion

Plan decision 14 says items are emptied "while the set is not `approved`" and `I-613` says
"`submitRemedialQuiz` sets `completed` with `completed_at` and the same items stay referenced."
Implemented as `status === 'approved' || status === 'completed'` → items served; `proposed` and
`rejected` → empty. Documented here as the chosen reading so the spec pass can align wording.

## 5. Tests executed

| Command | Result |
| :--- | :--- |
| `npx vitest run tests/unit/feedback --reporter=verbose` | **PASS** — 5 files / 70 tests (policy 9, fallback 7, service 11, validators 26, lifecycle 18) |
| `npx vitest run tests/integration/feedback tests/integration/import-boundary.test.ts` | **PASS** for `import-boundary.test.ts` (1); feedback integration files **BLOCKED** — skipped without `DATABASE_URL`/`AUTH_SECRET` (13 skipped) |
| `npx eslint modules/ai-feedback tests/unit/feedback tests/integration/feedback` | **PASS** — exit 0, no warnings |
| `npx tsc --noEmit` | **PARTIAL** — only pre-existing errors outside M06 (`app/(student)/siswa/simulasi/[simId]/actions.ts`, `modules/simulation/service.ts`, `platform/db/seed/reference.ts`) |
| `npm run db:generate` | **PASS** — "No schema changes, nothing to migrate"; no migration touched |

## 6. Test results

| ID | Level | State | Evidence |
| :--- | :--- | :--- | :--- |
| U-607 | unit | **PASS** | `lifecycle.test.ts`: forward-only predicates, ownership, `CONFLICT` on decided, `NOT_FOUND` on foreign/malformed, audit once with no key, reason handling, notification on approve only, rollback on audit/notification throw, key-free quiz, empty while proposed, completion with `completed_at` |
| I-608 | integration | **BLOCKED** | `remedial.test.ts` written; needs `DATABASE_URL`/`AUTH_SECRET` (KI-2) |
| I-609 | integration | **BLOCKED** | same |
| I-610 | integration | **BLOCKED** | same |
| I-613 | integration | **BLOCKED** | same |
| I-614 | integration | **BLOCKED** | same |

## 7. Known issues and contract deltas

1. **`AssessmentPort` gained `getRemedialSetForActor` and `getRemedialQuizItems`** — `MODULE-MAP.md`
   §3, `API-SPEC.md` §8 and the feature specs need the matching rows in the documentation pass
   (plan step 9). No `modules/assessment` adapter exists yet; the M06 tests inject fakes.
2. **`audit_logs` absent (F-126, pre-existing)** — `AuditPort.record` is injected; the real audit
   table/adapter is M01/M12 work. M06's decision path refuses to run without an audit port
   (`INTERNAL`) rather than silently skipping the audit leg.
3. **`remedial_offer` / `FR-AI-014` on the C06-03 surface** — the deterministic proposal and
   fallback offer were delivered by C06-01/C06-05; C06-03 only serves and completes the set.
   `FR-AI-014` is re-cited in the chapter map as a scope reference; no new fallback code.
4. **`AppError` `INTERNAL` when audit missing** — documented in §4.4; callers must inject an
   `AuditPort`. The unit test covers the refusal.
5. Integration I-608/I-609/I-610/I-613/I-614 remain BLOCKED on a disposable Neon branch (KI-2).
6. The micro-quiz page (`RD-AI-02`) and the feedback page (`RD-ASSESS-04`) remain **DEFERRED**
   with the M00 scaffold (M06 plan decision 17); no `app/**` or `components/feedback/**` file was
   created.

## 8. Documentation updates

Written now: this report; `PROGRESS.md` M06 row and §3 entry; `IMPLEMENTATION-LOG.md` L-023.

Remaining for the documentation half of M06 (plan step 9, **not started**, owned by the next
session/human): `AI-FEEDBACK-VIEW-SPEC.md`, `AI-REMEDIAL-QUIZ-SPEC.md`, `DATA-DICTIONARY.md` §7,
`DATABASE-CONSTRAINTS.md` §5, `API-SPEC.md` §8 (`OP-AI-05`), `API-ENDPOINT-MAP.md`
(`OP-AI-05`, `RD-AI-02`, counts), `AUTH-RBAC.md` §4/§5/§8/§9, `SITEMAP.md` §1/§3,
`MODULE-MAP.md` §1/§2/§3 (including the two new `AssessmentPort` reads), `TEST-PLAN.md` §2 and
`SECURITY-CHECKLIST.md` §6 if applicable; then closure preparation (plan step 10) with the M06
test report and the human G7 gate.

## 9. Remaining tasks

- Documentation pass (plan step 9) and M06 closure report (`docs/13-reports/M06-TEST-REPORT.md`).
- Integration run on a disposable Neon branch once `DATABASE_URL`/`AUTH_SECRET` is available.
- `modules/assessment` adapter for the two new `AssessmentPort` reads (when that module lands its
  cross-module adapter layer) and M01/M12 audit table wiring.
- Raise G7 for the human owner after the above.

## 10. Recommended next step

Run plan step 9 (the M06 documentation half) and then plan step 10 (closure preparation, M06
test report, raise G7); do not start another milestone.

---

Status: IMPLEMENTED locally — integration BLOCKED on KI-2; G7 not raised
Owner: Research Student
Last Updated: 2026-12-21
