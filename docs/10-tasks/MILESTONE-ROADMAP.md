# Milestone Roadmap M00–M15

Stage: 7 — Workflow, Tasks and Specifications
Scope: the delivery order of version 1 in sixteen milestones, each with its objective, scope,
dependencies, chapters, tasks, acceptance criteria, test strategy, Definition of Done, required
documentation and risks. Milestone identifiers M00–M15 are created here and no downstream
document may invent one (`GOVERNANCE.md` §8).
Related: `docs/08-workflow/` (§ the system workflows this plan implements), `docs/09-specifications/`
(the templates each chapter fills), `docs/10-tasks/TASKS.md` (the full task register),
`MODULE-MAP.md` (module boundaries), `API-SPEC.md` (operation ids), `SEED-DATA-STRATEGY.md` §3
(catalog), `CURRICULUM-MAPPING.md` (module and simulation links).
Blocked by: `BLK-001` (curriculum validation), `BLK-002` (school materials for RAG), `BLK-003`
(LLM provider decision); see `docs/00-governance/BLOCKERS.md`.

## 1. Milestone Table

| Milestone | Name | Key requirements | Gate at exit | Depends on |
| :--- | :--- | :--- | :--- | :--- |
| M00 | Project Foundation | AGENTS.md, governance, docs skeleton, CI | G1 | — |
| M01 | Identity, Roles and Classes | FR-AUTH-001–007, FR-ADMIN-001–003, FR-CLASS-001–007 | G2 | M00 |
| M02 | Learning and Curriculum | FR-LEARN-001–007, FR-ADMIN-004, FR-CLASS-005 | G3 | M01 |
| M03 | Simulation Engine | FR-SIM-001–010, FR-EXTRA-004 | G4 | M02 |
| M04 | AI Core | FR-AI-001–003, FR-AI-011–014 | G5 | M02 |
| M05 | Assessment | FR-ASSESS-001–010 | G6 | M02, M04 |
| M06 | AI Diagnostic Feedback | FR-AI-004–006, FR-AI-010 | G7 | M05, M04 |
| M07 | AI Tutor | FR-AI-007–009 | G8 | M05, M04 |
| M08 | Analytics and Export | FR-ANALYTICS-001–005 | G9 | M05, M06, M07 |
| M09 | Engagement | FR-EXTRA-001–003 | G10 | M05 |
| M10 | Notifications | FR-NOTIF-001–003 | G11 | M05, M06, M08 |
| M11 | Platform Hardening | NFR-PERF-001–003, NFR-SEC-001–002, NFR-OBS-001, NFR-DATA-001 | G12 | M01–M10 |
| M12 | Quality and Security Audit | NFR-A11Y-001, NFR-COMPAT-001, SECURITY-CHECKLIST | G13 | M11 |
| M13 | Deployment Readiness | 8_Quality & Deployment Planning | G14 | M12 |
| M14 | Content and Seed Data | CURRICULUM-MAPPING, SEED-DATA-STRATEGY | G15 | M05, M08 |
| M15 | Release and Acceptance | SUCCESS-METRICS, thesis deliverable | G16 | M13, M14 |

## 2. Delivery Order and Dependency Rationale

The order follows `ROADMAP.md` §2: identity and classes first because every other module
guards on them; modules before simulation because the engine embeds into modules
(`FR-LEARN-004`); assessment before AI because feedback and tutor diagnose scored attempts
(`FR-AI-004`); analytics last because it aggregates what earlier milestones store; enrichment
and notifications consume those stores. Milestones are independently executable where possible
(`9_plan_implementation.md` token efficiency): M04 (AI core) runs after M02 but parallel to the
M03 engine milestone, because the tutor handoff only needs the engine snapshot contract.

## 3. Milestone: M00 — Project Foundation

- **Objective**: a running Next.js repository with the governance skeleton, CI and the
  documentation tree that every later milestone fills.
- **Scope**: repository init, `AGENTS.md`, `docs/00-governance/` (6 documents), workflow prompts
  `0_Initialize Project.md` … `17_Simulation implementation workflow.md`, `.gitignore`, CI
  pipeline shell.
- **Dependencies**: none.
- **Chapters**:
  - C00-01 Repository scaffold (Next.js, TypeScript, Tailwind, shadcn/ui)
  - C00-02 Governance skeleton (`docs/00-governance/`)
  - C00-03 CI pipeline (typecheck, lint, unit, build)
- **Tasks** (IDs under `TASKS.md` §M00): T00-001 scaffold, T00-002 governance docs,
  T00-003 CI shell.
- **Acceptance criteria**: `npm run build` passes; `docs/00-governance/` 6 docs with footer
  triple; CI runs unit + lint + typecheck on push.
- **Test strategy**: contract test — governance docs carry footer, prompts are read-only
  (`GOVERNANCE.md` §7).
- **Definition of Done**: G1 signed by human; repository builds; CI green.
- **Required documentation**: `docs/00-governance/` (existing), `PROJECT-STATUS.md`.
- **Risks**: None beyond toolchain drift; pins in `package.json`.
- **Gate at exit**: G1 (discovery approval).

## 4. Milestone: M01 — Identity, Roles and Classes

- **Objective**: three-role authentication with server-side RBAC and class-code enrollment.
- **Scope**: `identity`, `classes`, `admin` (account creation) modules; sign-in screens; class
  join; session revocation; throttle; credential reset and change; role matrix enforced
  (`AUTH-RBAC.md` §4); classes, class codes, enrollments, login attempts tables.
- **Dependencies**: M00 (repo, governance); ADR-0003 (session transport), ADR-0004 (credentials),
  ADR-0008 (module-function authorization).
- **Chapters**:
  - C01-01 Platform DB and auth primitives (`platform/db`, `platform/auth`, `platform/config`)
  - C01-02 Identity module (`identity`) — FR-AUTH-001, 002, 004, 005, 006, 007
  - C01-03 Classes module (`classes`) — FR-CLASS-001–007
  - C01-04 Admin account lifecycle — FR-ADMIN-001, 002
  - C01-05 Role enforcement (`requireRole`, middleware, ownership predicates)
- **Tasks**: T01-001..T01-012 (detailed in `TASKS.md`).
- **Acceptance criteria**: A-01..A-12 of `AUTH-RBAC.md` §10 pass on integration tests.
- **Test strategy**: unit (schema, policy, Argon2id hashing), integration (rollback, ownership
  predicates, lockout), e2e (sign-in, join, logout, reset).
- **Definition of Done**: all A-01..A-12 green; seeds create a teacher, admin and two students.
- **Required documentation**: `FEATURE-SPEC-TEMPLATE.md` instances for sign-in, join, classes;
  `API-SPEC-TEMPLATE.md` instances for the auth and class endpoints.
- **Risks**: throttle state persisted (`login_attempts`) — keep in DB, not memory
  (`AUTH-RBAC.md` §7).
- **Gate at exit**: G1.

## 5. Milestone: M02 — Learning and Curriculum

- **Objective**: teacher-authored, published modules ordered across the six curriculum topics,
  with CP/TP linkage, multimedia rendering and module embedding of simulations.
- **Scope**: `learning` module, `cp_mappings` from `admin`, module authoring, publication,
  ordering, completion marking, `material_chunks` creation at publication, RAG corpus seeds.
- **Dependencies**: M01 (classes, identity — enrollment checks); ADR-0006 (RAG/pgvector).
- **Chapters**:
  - C02-01 Learning module (`learning`) — FR-LEARN-001–007; C02-02 CP mapping (`admin`) —
    FR-ADMIN-003; C02-03 Module authoring UI (teacher) — FR-LEARN-006; C02-04 Student reading
    view and completion — FR-LEARN-003–005; C02-05 RAG chunking at publication.
- **Tasks**: T02-001..T02-015.
- **Acceptance criteria**: each criterion of FR-LEARN-001..007 has an integration or e2e test;
  module listing excludes unpublished modules; completion marks once per student.
- **Test strategy**: integration (publish visibility, enrollment check), e2e (author →
  publish → student reads), unit (chunking sizes, ordering).
- **Definition of Done**: all six topics reachable with seed modules; simulation embed
  contract (`FR-LEARN-004`) verified by the M03 harness.
- **Required documentation**: module specs (one per topic, using `MODULE-SPEC-TEMPLATE.md`).
- **Risks**: `BLK-001` keeps CP rows provisional — publish requires a CP reference row but the
  pedagogical alignment is terminal only after school validation.
- **Gate at exit**: G2.

## 6. Milestone: M03 — Simulation Engine

- **Objective**: deterministic electrical engine and its UI for all eight catalog rows and the
  two extension modes (Kirchhoff, capacitor) of `SIMULATION-ENGINE.md` §4.1–§4.9.
- **Scope**: `modules/simulation/` (engine, harness, index), simulation pages, scene components,
  formula panel, mode switch, hazard overlay, version chip; snapshot ≤ 8 KB (`OP-AI-04`).
- **Dependencies**: M02 (module embedding); ADR-0007 (deterministic boundary); no `ai-core`
  import (MODULE-MAP.md §4.6).
- **Chapters**:
  - C03-01 Engine core (`units`, `tables`, `types`, `clamp`, `snapshot`) — FR-SIM-001
  - C03-02 Per-simulation engines (eight + two modes) — FR-SIM-002–005, 010
  - C03-03 Simulation UI (harness, scenes, controls, formula panel, modes, hazard, chip)
  - C03-04 Multimeter and wiring (FR-SIM-008, 009)
  - C03-05 Catalog versioning and `recordAttempt` (`OP-SIM-01`)
- **Tasks**: T03-001..T03-022.
- **Acceptance criteria**: hand-calculated fixtures of `SIMULATION-VALIDATION.md` §4–§5 pass
  exactly; frame trace ≤ 16 ms p95 (`NFR-PERF-002`); `engineVersion` equals catalog rows.
- **Test strategy**: engine unit tests (node) per formula with fixtures; integration (`OP-SIM-01`,
  `RD-SIM-01`); e2e (drag param, observe formula panel, switch mode); a11y keyboard sweep
  (`NFR-A11Y-001`).
- **Definition of Done**: eight catalog rows + two modes render and compute; all fixture tests
  green; `Tanya AI` snapshot attaches.
- **Required documentation**: `SIMULATION-SPEC-TEMPLATE.md` instances for the eight
  simulations; `SIMULATION-ARCHITECTURE.md` kept current.
- **Risks**: frame budget on mid-range Android — instrumented drag trace in CI (playwright
  emulation); IEC 60062 values encoded verbatim, PUIL values clear their validation marker only
  when `BLK-001` closes.
- **Gate at exit**: G2.

## 7. Milestone: M04 — AI Core

- **Objective**: provider-independent AI service layer with registry, prompt versioning, RAG
  retrieval, schema validation, quotas and call logging.
- **Scope**: `ai-core` module, `platform/ai` providers and prompts, `material_chunks` retrieval
  (pgvector), quota and rate-limit enforcement, call-log observability; stub provider for tests.
- **Dependencies**: M02 (retrieval source content); ADR-0005 (provider abstraction),
  ADR-0006 (RAG). `BLK-003` must be resolved before production provider selection; a stub
  adapter keeps tests provider-free.
- **Chapters**:
  - C04-01 Provider registry and adapters — FR-AI-001, 002
  - C04-02 Prompt registry and versioning — FR-AI-012
  - C04-03 Retrieval (pgvector) — FR-AI-003
  - C04-04 Schema validation and sanitization — FR-AI-011
  - C04-05 Quota, rate limits and call log — FR-AI-013, NFR-OBS-001
- **Tasks**: T04-001..T04-014.
- **Acceptance criteria**: swapped provider requires no change outside the registry;
  `recordCall` carries all six `NFR-OBS-001` fields; a schema-invalid response triggers the
  fallback path (`FR-AI-014`) and is never stored.
- **Test strategy**: contract tests with a stubbed adapter; integration (quota refusal writes
  no provider call, `AUTH-RBAC.md` §9); adversarial schema fixtures.
- **Definition of Done**: all AI-core contract tests green; no provider key in any bundle
  (`NFR-SEC-001`).
- **Required documentation**: `API-SPEC-TEMPLATE.md` for the AI endpoints; `FEATURE-SPEC`
  for the admin usage view.
- **Risks**: `BLK-003` blocks final provider selection, not the interface; the fallback path is
  the acceptance floor.
- **Gate at exit**: G3.

## 8. Milestone: M05 — Assessment

- **Objective**: MCQ authoring with distractor diagnosis, class publication, deterministic
  server scoring, review, retake approval and class results.
- **Scope**: `assessment` module (authorItem, publishAssessment, startAttempt, submitAttempt,
  scoreAttempt, reviewAttempt, grantRetake), question bank, attempt lifecycle, review windows,
  answer-key projection, per-item distribution.
- **Dependencies**: M02 (topic tags), M01 (classes, identity); answer-key projection rule
  (`AUTH-RBAC.md` §5).
- **Chapters**:
  - C05-01 Assessment schema and authoring (incl. diagnosis requirements) — FR-ASSESS-001–003
  - C05-02 Publication and scheduling for a class — FR-ASSESS-004
  - C05-03 Attempt lifecycle (start, timeout, submit, idempotency) — FR-ASSESS-005, 009
  - C05-04 Deterministic scoring — FR-ASSESS-006
  - C05-05 Student review pre/post close — FR-ASSESS-007
  - C05-06 Question bank and class results — FR-ASSESS-008, 010
- **Tasks**: T05-001..T05-016.
- **Acceptance criteria**: `A-10` and `A-08` of `AUTH-RBAC.md` §10 pass (no key leak in item
  payload; `must_change_credential` blocks attempts); idempotent resubmission; scores
  recomputable from stored rows (`NFR-DATA-001`).
- **Test strategy**: unit (scoring idempotency), integration (attempt lifecycle, ownership),
  e2e (author → publish → attempt → review), tamper test (client-side score ignored).
- **Definition of Done**: all FR-ASSESS-001..010 verified; no client-side score derivation.
- **Required documentation**: `FEATURE-SPEC-TEMPLATE.md` for attempt and review;
  `API-SPEC-TEMPLATE.md` for assessment endpoints.
- **Risks**: time-limit drift — expiry decided by server clock only (`FR-ASSESS-005`).
- **Gate at exit**: G4.

## 9. Milestone: M06 — AI Diagnostic Feedback

- **Objective**: narrative evaluation from deterministic score plus distractor metadata, with
  remedial-set proposal and teacher approval.
- **Scope**: `ai-feedback` (evaluateAttempt, getEvaluationForAttempt, proposeRemedialSet,
  approveRemedialSet), `ai_evaluations`, `remedial_sets`, `remedial_items`; deep link to
  remedial micro-quiz; regeneration at most 3× (owner only).
- **Dependencies**: M05 (scored attempts), M04 (generation, validation, quota).
- **Chapters**:
  - C06-01 Evaluation orchestration — FR-AI-004, 006
  - C06-02 Narrative composition (four mandatory components) — FR-AI-005
  - C06-03 Remedial set and approval — FR-AI-010
- **Tasks**: T06-001..T06-008.
- **Acceptance criteria**: an evaluation row is stored per wrong-answer attempt, traceable to
  the attempt; a schema-invalid narrative is never stored; `FR-AI-014` fallback still yields a
  reduced notice.
- **Test strategy**: integration (persistence, traceability, ownership), unit (narrative
  structure validation), e2e (student submits → reads feedback → deep link).
- **Definition of Done**: FR-AI-004..006, 010 verified.
- **Required documentation**: `FEATURE-SPEC-TEMPLATE.md` for feedback view and remedial quiz.
- **Risks**: `BLK-002` limits corpus — remediation must ground on platform-authored content.
- **Gate at exit**: G4.

## 10. Milestone: M07 — AI Tutor

- **Objective**: streaming, collapsible tutor grounded in approved material, with assessment
  guardrail and snapshot handoff from simulations.
- **Scope**: `ai-tutor` (askTutor, getConversation, appendMessage), floating panel, streaming
  route handler (`POST /api/v1/tutor/stream`, `OP-AI-04`), guardrail for open
  attempts, session persistence (`chat_sessions`, `chat_messages`).
- **Dependencies**: M04 (core), M05 (attempt state), M03 (snapshot), M02 (module context).
- **Chapters**:
  - C07-01 Tutor service and context assembly — FR-AI-007, 008
  - C07-02 Streaming route with origin/CSRF checks — FR-AI-007, AUTH-RBAC.md §8
  - C07-03 Guardrail (`tutor-guarded@1`) and refusal logging — FR-AI-009
  - C07-04 Panel UI (collapsible, incremental render) — FR-AI-007, NFR-PERF-003
- **Tasks**: T07-001..T07-010.
- **Acceptance criteria**: `A-09` of AUTH-RBAC.md (origin/content-type refusal) passes;
  `FR-AI-009` refusal is logged; snapshot from a simulation reaches the provider with module,
  parameters and weak topics.
- **Test strategy**: integration (guardrail, origin, quota), e2e (open panel, ask, stream,
  collapse), contract (stub provider streaming).
- **Definition of Done**: FR-AI-007..009 verified; time-to-first-token ≤ 3 s p95
  (`NFR-PERF-003`) measured on the staging deploy.
- **Required documentation**: `FEATURE-SPEC-TEMPLATE.md` for the tutor panel.
- **Risks**: `BLK-002`/`BLK-003` — guardrail and fallback are the acceptance floor regardless
  of provider.
- **Gate at exit**: G4.

## 11. Milestone: M08 — Analytics and Export

- **Objective**: progress dashboard, teacher misconception heatmap, activity logging and CSV
  export of pretest/posttest data.
- **Scope**: `analytics` (recordEvent, getStudentProgress, getClassHeatmap, exportAttemptsCsv),
  `learning_events`, `student_progress`; class-scoped export handler; administrative usage view
  consumes `ai_calls` (read-only).
- **Dependencies**: M05 (attempts and results), M06 (evaluations), M07 (tutor consultations).
- **Chapters**:
  - C08-01 Event logging and progress projection — FR-ANALYTICS-001, 003
  - C08-02 Heatmap — FR-ANALYTICS-002
  - C08-03 CSV export — FR-ANALYTICS-004
  - C08-04 History of evaluations — FR-ANALYTICS-005
- **Tasks**: T08-001..T08-010.
- **Acceptance criteria**: export yields one row per attempt with identifier, type, score,
  item-level correctness; heatmap cell totals equal submitted counts; progress never shows
  another student's data.
- **Test strategy**: integration (aggregation correctness, ownership), e2e (teacher exports,
  student dashboard), file-shape test (CSV header).
- **Definition of Done**: FR-ANALYTICS-001..005 verified.
- **Required documentation**: `FEATURE-SPEC-TEMPLATE.md` for dashboard, heatmap, export.
- **Risks**: `NFR-DATA-001` — every displayed score reads stored server data.
- **Gate at exit**: G5.

## 12. Milestone: M09 — Engagement

- **Objective**: notes, flashcards and competence badges.
- **Scope**: `engagement` (saveNote, createFlashcard, reviewFlashcard, awardBadgeIfEligible),
  `notes`, `flashcards`, `flashcard_reviews`, `student_badges`; badge definitions seeded
  (incl. Ohm's-law and wiring-safety badges, `FR-EXTRA-003`).
- **Dependencies**: M05 (assessment for the perfect-quiz badge), M03 (simulation-explorer
  badge).
- **Chapters**:
  - C09-01 Notes — FR-EXTRA-001; C09-02 Flashcards — FR-EXTRA-002; C09-03 Badges —
    FR-EXTRA-003.
- **Tasks**: T09-001..T09-006.
- **Acceptance criteria**: a note is visible only to its author; a badge inserts once per
  student and is announced once.
- **Test strategy**: unit (eligibility rules), integration (ownership, once-per-student),
  e2e (create note, review flashcard, badge announced).
- **Definition of Done**: FR-EXTRA-001..003 verified.
- **Required documentation**: `FEATURE-SPEC-TEMPLATE.md` for notes, flashcards, badges.
- **Risks**: none beyond scope creep — keep each engagement surface a single component.
- **Gate at exit**: G5.

## 13. Milestone: M10 — Notifications

- **Objective**: the three v1 events — evaluation ready, assessment published, code expiry
  reminder — as in-app records with read state.
- **Scope**: `notifications`, `notifications` table, three triggers (evaluation created,
  assessment published to a class, code expiry T-3d), read/unread UI.
- **Dependencies**: M06 (evaluation ready), M05 (publication), M01 (code expiry), M08
  (analytics read).
- **Chapters**:
  - C10-01 Notification service — FR-NOTIF-001..003; C10-02 In-app list UI — FR-NOTIF-001.
- **Tasks**: T10-001..T10-004.
- **Acceptance criteria**: publishing an assessment inserts exactly one notification per
  enrolled student and none outside the class; the expiry reminder fires at most once per code.
- **Test strategy**: integration (dedupe, scope), e2e (badge appears, marks read).
- **Definition of Done**: FR-NOTIF-001..003 verified.
- **Required documentation**: `FEATURE-SPEC-TEMPLATE.md` for the notification list.
- **Risks**: dedupe key — unique constraint per (code, event) to guarantee at-most-once.
- **Gate at exit**: G5.

## 14. Milestone: M11 — Platform Hardening

- **Objective**: make the platform production-grade for the school environment: performance
  budgets, security verification, observability and data integrity.
- **Scope**: `NFR-PERF-001..003` (LCP, frame budget, TTFB), `NFR-SEC-001..002` (secret scan,
  server-side checks), `NFR-OBS-001` (call log completeness), `NFR-DATA-001` (no client-side
  scoring), import-boundary lint rule (`PROJECT-STRUCTURE.md` §3), `platform/obs`, central
  `AppError` mapping.
- **Dependencies**: M01–M10.
- **Chapters**:
  - C11-01 Performance tuning and budgets — NFR-PERF-001..003
  - C11-02 Security verification — NFR-SEC-001..002
  - C11-03 Observability and logging — NFR-OBS-001
  - C11-04 Data-integrity guards — NFR-DATA-001
- **Tasks**: T11-001..T11-008.
- **Acceptance criteria**: Lighthouse p75 ≤ 2.5 s; simulation drag trace ≤ 16 ms p95;
  zero secrets in bundles or responses; zero endpoints trusting client role claims.
- **Test strategy**: Lighthouse/WebPageTest on staging; instrumented traces; secret scan in CI;
  route-by-route review recorded.
- **Definition of Done**: every NFR with a verifiable threshold is measured on the staging
  deploy; no open severity above `SHOULD`.
- **Required documentation**: `docs/11-quality/PERFORMANCE-PLAN.md`,
  `SECURITY-CHECKLIST.md` refreshed.
- **Risks**: threshold regressions — pin CI budgets.
- **Gate at exit**: G5.

## 15. Milestone: M12 — Quality and Security Audit

- **Objective**: independent audit pass: accessibility, compatibility, security testing and
  the full verification pyramid of `SIMULATION-VALIDATION.md`.
- **Scope**: WCAG 2.1 AA audit, browser-matrix smoke (Chrome/Edge/Android ≥ 120), security
  testing (OWASP-style), AI quality evaluation, simulation interaction testing, acceptance
  criteria runbook.
- **Dependencies**: M11.
- **Chapters**:
  - C12-01 Accessibility audit — NFR-A11Y-001
  - C12-02 Compatibility smoke — NFR-COMPAT-001
  - C12-03 Security tests — SECURITY-CHECKLIST
  - C12-04 AI and simulation quality tests — `TEST-STRATEGY.md` sections
- **Tasks**: T12-001..T12-006.
- **Acceptance criteria**: zero critical/serious automated a11y violations; matrix smoke
  green; security checklist rows all executed with PASS/FAIL recorded.
- **Test strategy**: axe + manual keyboard/screen-reader pass; Playwright matrix; adversarial
  security suite.
- **Definition of Done**: audit report rows all green or waived with recorded reason.
- **Required documentation**: `docs/11-quality/TEST-PLAN.md`, `TEST-STRATEGY.md`,
  `ACCESSIBILITY-TEST.md`, `SIMULATION-TEST.md`, `AI-QUALITY-TEST.md` closed out.
- **Risks**: waived rows must name the owner and the date.
- **Gate at exit**: G6.

## 16. Milestone: M13 — Deployment Readiness

- **Objective**: environments, migrations, monitoring, backup-restore and runbook for dev,
  staging and production.
- **Scope**: Vercel project + three Neon branches; `DEPLOYMENT.md`, `ENVIRONMENT-VARIABLES.md`,
  `DATABASE-MIGRATION.md`, `BACKUP-RESTORE.md`, `MONITORING.md`, `RUNBOOK.md`,
  `INCIDENT-RESPONSE.md`; `drizzle-kit` migration application before each deploy.
- **Dependencies**: M12.
- **Chapters**:
  - C13-01 Environment setup and CI/CD — 8_Quality & Deployment Planning
  - C13-02 Migration and seed pipeline — SEED-DATA-STRATEGY.md §5
  - C13-03 Ops documentation set
- **Tasks**: T13-001..T13-006.
- **Acceptance criteria**: a promotion from dev → staging → prod is scripted and rehearsed;
  backups restore under 1 hour; runbook has a recovery entry per `INCIDENT-RESPONSE.md` class.
- **Test strategy**: deployment drill on a scratch branch; restore drill; monitoring
  dashboards query the call log.
- **Definition of Done**: G14 exit — readiness signed.
- **Required documentation**: the `docs/12-deployment/` set.
- **Risks**: no production credentials in the repository (`.env` hygiene).
- **Gate at exit**: G7.

## 17. Milestone: M14 — Content and Seed Data

- **Objective**: the teacher-approved curriculum content and reference data, validated against
  the school documents once `BLK-001` closes.
- **Scope**: `content/modules/` markdown per topic; CP/TP/indicator rows copied from the
  official Fase E document (markers removed only then); simulation catalog seeds; prompt
  versions; badges; eight simulation catalog rows with `engine_version = '1.0.0'`
  (`SEED-DATA-STRATEGY.md` §3).
- **Dependencies**: M05 (topics), M08 (progress shape), school supply of `BLK-001`/`BLK-002`
  materials.
- **Chapters**:
  - C14-01 Module content authorship — 6 curriculum topics
  - C14-02 Catalog and reference seeds
  - C14-03 Curriculum validation pass (BLK-001 close)
- **Tasks**: T14-001..T14-012.
- **Acceptance criteria**: every `REQUIRING SCHOOL VALIDATION` row is either replaced by the
  official text or explicitly marked pending in `BLOCKERS.md`; catalog rows match the engine
  versions; every indicator maps to a module and simulation.
- **Test strategy**: seed-integrity tests (foreign keys, tag closure), content lint
  (no slot-marker tokens), traceability script (`DOCUMENTATION-STANDARDS.md` §8).
- **Definition of Done**: seed data loads on a fresh Neon branch; traceability script green.
- **Required documentation**: module specs per topic; `SEED-DATA-STRATEGY.md` kept current.
- **Risks**: `BLK-001` may still be open — then the milestone ships the provisional rows with
  markers and the validation pass is re-run when the document arrives.
- **Gate at exit**: G8.

## 18. Milestone: M15 — Release and Acceptance

- **Objective**: accept the platform against the success metrics, close outstanding
  milestones, and hand the thesis deliverable.
- **Scope**: `SUCCESS-METRICS.md` measurement (N-Gain, engagement, a11y, performance), final
  acceptance criteria run, milestone closure reports, `docs/13-reports/` set, thesis annex
  readiness.
- **Dependencies**: M13, M14.
- **Chapters**:
  - C15-01 Acceptance run against metrics
  - C15-02 Closure reports and documentation pass
  - C15-03 Thesis deliverable assembly
- **Tasks**: T15-001..T15-004.
- **Acceptance criteria**: every `SUCCESS-METRICS.md` target has a measured value; every
  milestone closure report is APPROVED; the acceptance runbook is signed by the human owner.
- **Test strategy**: full e2e regression on staging; metric instrumentation readout.
- **Definition of Done**: G16 exit — release signed.
- **Required documentation**: `docs/13-reports/` completion reports; `IMPLEMENTATION-LOG.md`
  final entry.
- **Risks**: an open blocker at release time moves the affected metric to `DEFERRED` with a
  named owner, never silent.
- **Gate at exit**: G9.

## 19. Cross-Cutting Gates (GOVERNANCE.md §4)

| Gate | Raised by | Decision artifact |
| :--- | :--- | :--- |
| G8 | this prompt (7) | `MILESTONE-ROADMAP.md` status |
| G9 | prompt 8 | `docs/11-quality/` and `docs/12-deployment/` |
| G10 | prompt 9 per milestone | `<MILESTONE_ID>/IMPLEMENTATION-PLAN.md` status |
| G11 | prompt 14 | `docs/13-reports/` completion report status |

## 20. Open Questions for the Human

1. Confirm the sixteen-milestone split (M00–M15) and the gate order (G8 Exit after M00
   changes to G9 after M13), or re-cut chapter boundaries.
2. Confirm the AI milestones (M04–M07) sequencing stays after M05, or resource
   parallelization is preferred.
3. `BLK-001`/`BLK-002`/`BLK-003` remain OPEN; M14 (Content and Seed Data) and the AI
   production selection defer to the school and provider decisions.

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-06