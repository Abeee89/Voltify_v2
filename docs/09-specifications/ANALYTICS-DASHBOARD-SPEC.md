# Analytics Dashboard Specification (C08-01 progress view)

Status: DRAFT — C08-01 implemented the progress read contract; surfaces are deferred to the M00
scaffold (plan decision 18)
Owner: Research Student
Last Updated: 2026-12-23

## 1. Scope

`FR-ANALYTICS-001` student progress view, backed by `modules/analytics` (`getStudentProgress`)
and the `student_progress`/`learning_events` tables. The misconception heatmap, CSV export and
admin usage view belong to `ANALYTICS-EXPORT-SPEC.md` (C08-02/C08-03/C08-05); the evaluation
history view belongs to C08-04 and is not specified here yet.

## 2. Read contract (`getStudentProgress`)

- Actor: student only; any other role is `FORBIDDEN` before any query.
- Every source read is actor-scoped: the student's own `student_progress` and
  `learning_events` rows, the live enrollments from `ClassesPort.getEnrollments`, the class
  modules from `LearningPort.listModulesForStudent`, consultation counts from
  `AiTutorPort.getConsultationCounts`, and `submitted`/`expired` attempt facts from
  `AssessmentPort.getClassAttemptFacts`. A foreign-student fact row returned by a hostile port
  is filtered before it can appear in the response.
- Modules are ordered by `orderIndex` then `moduleId` and deduplicated by `moduleId`. Each
  module reports `status`, `readingSeconds`, `firstOpenedAt`, `completedAt`,
  `simulationInteractions` (count of the student's `simulation_interaction` events for the
  module) and `tutorQuestions` (consultation count for non-null module ids).
- Attempts include `submitted` and `expired` rows, newest `submittedAt` first with `attemptId`
  as the tie-break; an attempt without `submittedAt` (expired) sorts last.
- Totals: `modulesCompleted`, summed `readingSeconds`, summed `simulationInteractions`,
  `attemptsSubmitted` (submitted only), and `averagePercentage` over submitted attempts only,
  rounded to two decimals (0 when none).

## 3. Event ingestion feed (C08-01)

`recordEvent` accepts the eight `event_type` literals with the decision-9 field rules
(`module_id` required for the four module-scoped types, `simulation_key` required only for
`simulation_interaction`, `duration_seconds` 0..86400, payload bounded to 8 keys / 256-character
strings / 2 KB, no client `class_id`). `class_id` resolves to the single live enrollment whose
class teaches the module, otherwise `null`. Rate limiting crosses `RateLimitPort` (60 events per
60 seconds); the persisted counter is owned by M11 (`R-805`).

## 4. Weak topics seam (decision 15)

`getWeakTopics(actor, { studentId, classId }, deps)` serves M07's tutor context: a student reads
only their own id; a teacher must own the class via `ClassesPort.getClassScope`; an admin is
refused. Mastery is `round(correct / answered * 100)` over `submitted`/`expired` attempts, and a
tag is weak when mastery is below 75% with at least three answered items, ordered by mastery
ascending then tag.

## 5. Deferred surfaces (owner M00 scaffold, recorded 2026-12-08)

- `/siswa` progress section and `CMP-62..CMP-66` components.
- Evaluation history page (`/siswa/umpan-balik`, C08-04) and its `RD-ANALYTICS-01` read.
- E2E `E-801` (Playwright).
- Production port adapters over the owning modules' exported functions.
