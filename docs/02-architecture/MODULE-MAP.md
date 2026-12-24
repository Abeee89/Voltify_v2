# Module Map

Stage: 2 — Architecture
Purpose: fix the module boundaries, the public contract of each module, the tables it owns and
the dependencies it may declare. `SDD.md` §5 states the dependency rule; this document applies
it module by module.

## 1. Modules

| Module | Responsibility | Owned tables | Depends on | Requirements |
| :--- | :--- | :--- | :--- | :--- |
| `identity` | Account lifecycle, credential verification, session issue and revocation, role guards, login throttling | `users`, `sessions`, `accounts`, `login_attempts` | `platform/auth`, `platform/db` | `FR-AUTH-001`, `FR-AUTH-002`, `FR-AUTH-004`, `FR-AUTH-005`, `FR-AUTH-006`, `FR-AUTH-007`, `FR-ADMIN-001`, `FR-ADMIN-002` |
| `classes` | Class creation, join-code lifecycle, enrollment, roster | `classes`, `class_codes`, `class_enrollments` | `identity` | `FR-CLASS-001`–`FR-CLASS-007`, `FR-AUTH-003` |
| `learning` | Module authoring, publication, ordering, objectives, section rendering input | `learning_modules`, `module_sections`, `module_objectives` | `admin` (CP rows), `classes` (enrollment checks) | `FR-LEARN-001`–`FR-LEARN-007` |
| `simulation` | Pure electrical engine, parameter clamping, formula output, snapshot serialization | none (stateless) | nothing outside its own folder | `FR-SIM-001`–`FR-SIM-010`, `FR-EXTRA-004` |
| `assessment` | Item authoring, distractor diagnosis, assessment publication, attempts, scoring, review, retake approval | `assessments`, `questions`, `question_options`, `question_indicators`, `assessment_attempts`, `student_answers`, `assessment_results`, `retake_approvals` | `classes`, `learning` | `FR-ASSESS-001`–`FR-ASSESS-010` |
| `ai-core` | Provider registry and adapters, prompt registry, retrieval, validation, quotas, call log | `ai_calls`, `ai_prompts`, `ai_quotas`, `material_chunks` | `learning` (source content) | `FR-AI-001`, `FR-AI-002`, `FR-AI-003`, `FR-AI-011`, `FR-AI-012`, `FR-AI-013`, `FR-AI-014` |
| `ai-feedback` | Diagnostic evaluation orchestration, persistence, remedial set proposal | `ai_evaluations`, `remedial_sets`, `remedial_items` | `assessment`, `ai-core` | `FR-AI-004`, `FR-AI-005`, `FR-AI-006`, `FR-AI-010` |
| `ai-tutor` | Context assembly, streaming, assessment guardrail | `chat_sessions`, `chat_messages` | `ai-core`, `assessment` (attempt state), `learning`, `simulation` (leaf import) | `FR-AI-007`, `FR-AI-008`, `FR-AI-009` |
| `analytics` | Progress projection, misconception heatmap, activity log, CSV export | `learning_events`, `student_progress` | `assessment`, `learning`, `ai-feedback`, `ai-tutor`, `classes` | `FR-ANALYTICS-001`–`FR-ANALYTICS-005` |
| `engagement` | Notes, flashcards, badge awards | `notes`, `flashcards`, `flashcard_reviews`, `student_badges` | `learning`, `assessment` | `FR-EXTRA-001`, `FR-EXTRA-002`, `FR-EXTRA-003` |
| `notifications` | Three-event notification records and read state | `notifications` | `assessment`, `ai-feedback`, `classes` | `FR-NOTIF-001`, `FR-NOTIF-002`, `FR-NOTIF-003` |
| `admin` | Account lifecycle (create a teacher or administrator, activate/deactivate, reset a credential) — `FR-ADMIN-001`/`FR-ADMIN-002` as built in C01-05 — plus academic years, class master data, CP mapping and the AI usage view of M02 | writes `users`, `accounts`, `sessions` (the direct write recorded as F-137); `academic_years`, `cp_mappings` | `identity` (guards, `secretPolicyOf`, hashing); reads `classes` and `class_enrollments` directly for the teacher scope of a reset (F-137), and `ai-core` (read) in M02 | `FR-ADMIN-001`, `FR-ADMIN-002`, `FR-ADMIN-003`, `FR-ADMIN-004` |

## 2. Dependency Graph

```mermaid
flowchart TD
    identity
    classes --> identity
    admin --> identity
    learning --> admin
    learning --> classes
    assessment --> classes
    assessment --> learning
    aiCore[ai-core] --> learning
    aiFeedback[ai-feedback] --> assessment
    aiFeedback --> aiCore
    aiTutor[ai-tutor] --> aiCore
    aiTutor --> assessment
    aiTutor --> learning
    aiTutor --> simulation
    analytics --> assessment
    analytics --> classes
    analytics --> learning
    analytics --> aiFeedback
    analytics --> aiTutor
    engagement --> learning
    engagement --> assessment
    notifications --> assessment
    notifications --> aiFeedback
    notifications --> classes
    simulation
```

The graph is acyclic by construction. `simulation` has no edges: it is a leaf module that the
`app` layer imports directly and `ai-tutor` imports leaf-wise for the snapshot (decision 6),
which is what keeps `FR-SIM-001` honest.

## 3. Public Contracts

Each module exposes a small surface from `modules/<name>/index.ts`; everything else is private.

| Module | Public functions (signature intent) |
| :--- | :--- |
| `identity` | `requireRole(role)`, `getSession()`, `signInWithCredentials()`, `resetCredential()`, `setCredentialPolicy()` — as built: `requireRole`, `requireSession`, `requireSessionActor` (guards), `signInStudent`, `signInStaff` (OP-AUTH-01/02), `signOut` (OP-AUTH-03), `requestReset`, `confirmReset` (OP-AUTH-04/05), `changeCredential` (OP-AUTH-06), `assertSignInAllowed`, `assertResetRequestAllowed`, `actorFromSession`, `homePathForRole`, `CHANGE_CREDENTIAL_PATH`, `RESET_CREDENTIAL_PATH` |
| `classes` | `createClass()`, `rotateJoinCode()`, `joinByCode()`, `listRoster()`, `removeEnrollment()`, `isEnrolled(studentId, classId)` — as built (C01-04, frozen operation ids of `API-SPEC.md` §4): `createClass` (OP-CLASS-01, an admin call names the owning teacher — F-125), `updateClass` (OP-CLASS-02), `archiveClass` (OP-CLASS-03, revokes the live code in the same transaction), `issueCode` with `rotate: true` (OP-CLASS-04), `revokeCode` (OP-CLASS-05), `joinClass` (OP-CLASS-06), `addStudent` (OP-CLASS-07), `removeStudent` (OP-CLASS-08), the read surface `listClassesForTeacher`, `getClassForTeacher`, `listRoster` (RD-CLASS-01) and `isEnrolled(studentId, classId)`, plus `enrolledSubjectIds(studentId)` added by C02-01 for `learning`'s reachability predicate and `taughtSubjectIds(teacherId)` added by C02-03 for its subject-teacher read branch (F-149), so the enrollment and ownership joins stay in this module (§4 rule 1); `mintClassCode()` and the schemas/limits of `modules/classes/schema.ts` are exported too. The intent names `rotateJoinCode`, `joinByCode` and `removeEnrollment` are not aliases of these — one name per concept (F-129) |
| `learning` | `listModulesForStudent()`, `getModuleForStudent()`, `saveModule()`, `publishModule()`, `getModuleSequence()` — as built (C02-01, frozen operation ids of `API-SPEC.md` §5): `saveModuleMeta` (OP-LEARN-01), `saveSection` (OP-LEARN-02), `reorderSections` (OP-LEARN-03, set-equality guard, two-phase permutation in one transaction), `saveObjective` (OP-LEARN-04), `deleteSection` (OP-LEARN-05), `publishModule` (OP-LEARN-06, completeness gate under `SELECT … FOR UPDATE`, decided by the pure `publicationGaps` since C02-03), `archiveModule` (OP-LEARN-07), the `saveModule` facade over those five authoring calls (F-143, `kind` discriminator), and RD-LEARN-01's read half `listModulesForStudent`, `getModuleForStudent`, `getModuleSequence` (publication position, previous and next) — plus C02-03's RD-LEARN-02 read surface `listModulesForTeacher` (the caller's own modules in every status) and `getModuleForTeacher` (the author branch, or a published module of a subject the caller teaches, through `classes.taughtSubjectIds` — F-149). The schemas, limits, `sanitizeSectionBody`, `sectionOrderProblem`, `publicationGaps` and the inferred input types of `modules/learning/schema.ts` are exported too; `publishModule` carries no `chunk_count` until `material_chunks` lands (F-140). M07 adds `getPageContext()` to the `LearningPort` contract for the tutor page scope and suggestion source |
| `simulation` | `compute<Sim>(input)` per simulation, `clampParams()`, `toSnapshot()` |
| `assessment` | `authorItem()`, `publishAssessment()`, `startAttempt()`, `submitAttempt()`, `scoreAttempt()`, `getAttemptState()`, `reviewAttempt()`, `grantRetake()` — plus `getOpenAttempt()` and `getGuardedOptionLabels()` added by M07 for the tutor guardrail (`R-704`); `getClassAttemptFacts()` reader seam declared by M08 decision 7 (C08-01), `isClosed()` (C05-03) exported for closure gating |
| `ai-core` | `generateFeedback()`, `streamTutorReply()`, `retrieveChunks()`, `checkQuota()`, `recordCall()` — plus `getUsageSummary()` reader seam declared by M08 decision 7 (C08-01, `R-806`) |
| `ai-feedback` | `evaluateAttempt()`, `getEvaluationForAttempt()`, `proposeRemedialSet()`, `approveRemedialSet()` — plus `listEvaluationsForStudent()` reader seam declared by M08 decision 7 (C08-01) |
| `ai-tutor` | `askTutor()`, `getConversation()`, `appendMessage()`, `getTutorPanelState()`, `streamTutor()`, `acceptSnapshot()` — plus `getConsultationCounts()` reader seam declared by M08 decision 7 (C08-01) |
| `analytics` | `recordEvent()`, `getStudentProgress()`, `getWeakTopics()` delivered by C08-01; `getClassHeatmap()` delivered by C08-02; `exportAttemptsCsv()` remains C08-03. The seven injected reader/rate ports of decision 7 live in `modules/analytics/ports.ts` (`ClassesPort`, `AssessmentPort`, `LearningPort`, `AiFeedbackPort`, `AiTutorPort`, `AiCorePort`, `RateLimitPort`); `classes.getClassScope()` is the class-scope reader seam, `assessment.getClassAttemptFacts()` is the closed-attempt reader seam, and production adapters wait for the page wiring (decision 18) |
| `engagement` | `saveNote()`, `createFlashcard()`, `reviewFlashcard()`, `awardBadgeIfEligible()` |
| `notifications` | `notifyFeedbackReady()`, `notifyAssessmentPublished()`, `remindCodeExpiry()`, `listNotifications()`, `markRead()` |
| `admin` | `upsertAcademicYear()`, `upsertClassMaster()`, `upsertCpMapping()`, `getAiUsage()` — as built (C01-05 and C02-02, frozen operation ids of `API-SPEC.md` §10): `createStaff` (OP-ADMIN-01, an administrator's first credential needs twelve characters), `setUserStatus` (OP-ADMIN-02, revokes the sessions of a deactivated account and refuses the last active administrator under a `FOR UPDATE` count), `resetCredential` (OP-ADMIN-03, admin for any account, teacher for a student of their own class; installs a hash, sets `must_change_credential` and revokes every session), `upsertCpMapping` (OP-ADMIN-06, FR-ADMIN-003: insert without `id` and update by primary key with it, the `validated`-needs-`element` rule enforced by the schema, `CONFLICT { cp_code }` translated from `cp_mappings_subject_code_key`, `VALIDATION_FAILED { id \| subject_id }` for the two missing references, no audit row — F-134); the RD-ADMIN-01 read `listCpMappings` (every subject with its rows, subjects by `code`, rows by `cp_code`, `is_active` not selected — F-147); `adminSecretFloorProblem`, `upsertCpMappingSchema`, the constants (`CP_CODE_MAX_LENGTH`, `CP_ELEMENT_MAX_LENGTH`, `CP_STATEMENT_MAX_LENGTH`, `VALIDATION_STATUSES`, `VALIDATED_NEEDS_ELEMENT_MESSAGE`), the three M01 schemas and the inferred input types of `modules/admin/schema.ts` are exported too |

Functions take an explicit actor context (session identity plus role) as their first argument;
they never read the session themselves. This makes every authorization decision testable without
a browser and keeps the guard in one place per entry point.

`classes.getClassScope()` (owner teacher or admin; foreign and unknown class both answer `FORBIDDEN`), `assessment.getClassAttemptFacts()`, `assessment.isClosed()`, `ai-feedback.listEvaluationsForStudent()`, `ai-tutor.getConsultationCounts()` and `ai-core.getUsageSummary()` are the reader-seam contract additions recorded for M08 (C08-01 declares them; the owning modules' production adapters land with the page wiring).

## 4. Cross-Module Rules

1. A module may read another module's data only by calling its exported function. Direct SQL
   against a foreign table is a defect and fails review.
2. A module may not import another module's internal file path, only its `index.ts`.
3. Circular dependencies are forbidden; if two modules need each other, one responsibility is in
   the wrong module.
4. `analytics` is always a reader. It may not write into `assessment`, `learning`, `classes` or `ai-*`
   tables; every such read crosses the injected ports of `modules/analytics/ports.ts`.
5. `notifications` is always a writer of its own table and a reader of the event that caused the
   notification; it never sends anything out of process (ADR-0009).
6. `simulation` may not import `ai-core`; the tutor handoff is assembled by the page from a
   snapshot, not by the engine.

## 5. Requirement Coverage Check

| Requirement group | Module(s) | Covered |
| :--- | :--- | :--- |
| `FR-AUTH-*` | `identity` | All seven |
| `FR-CLASS-*` | `classes` | All seven |
| `FR-LEARN-*` | `learning` | All seven |
| `FR-SIM-*` | `simulation` | All ten |
| `FR-ASSESS-*` | `assessment` | All ten |
| `FR-AI-*` | `ai-core`, `ai-feedback`, `ai-tutor` | All fourteen |
| `FR-ANALYTICS-*` | `analytics` | All five |
| `FR-EXTRA-*` | `engagement`, `simulation` | All four |
| `FR-NOTIF-*` | `notifications` | All three |
| `FR-ADMIN-*` | `identity`, `admin` | All four |

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-16