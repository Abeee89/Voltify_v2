# Product Requirements Document

Stage: 1 — Discovery
Product: AI-Powered Electrical Learning Platform
Institution: SMK Nasional Berbah — `Dasar-Dasar Teknik Ketenagalistrikan`, `Fase E` / `Kelas X`

This document is the single definition point for every `FR-` and `NFR-` identifier in this
repository, and (with `USER-STORIES.md`) the only place a requirement is stated normatively.

## 1. Product Summary

The platform is a server-rendered web application for three roles — Student, Teacher, Admin —
that combines curriculum-aligned modules for six electricity topics, deterministic interactive
simulations, multiple-choice assessment with per-distractor diagnosis, AI-generated narrative
feedback, and a context-aware AI Tutor restricted to approved material. Every electrical
quantity and every score is computed in TypeScript; the LLM explains, diagnoses and tutors but
never calculates. Students join a class with a teacher-generated code and may register without
an email address. Teachers own their classes, question bank, modules and results. Admins own
accounts, master data, curriculum mapping and AI usage.

Delivered capabilities map to the workflow prompt `1_Product Discovery & PRD.md` requirement
bullets A–G in §2, and every requirement row below carries a role, a priority, a single
verifiable acceptance criterion and its dependencies.

## 2. Requirement Coverage vs Workflow Prompt

| Prompt bullet | Requirement area | Requirement IDs |
| :--- | :--- | :--- |
| A | User roles (Admin, Teacher, Student) | FR-AUTH-005, FR-ADMIN-001, FR-ADMIN-002, FR-ADMIN-003, FR-CLASS-003 |
| B | Authentication: class code, student registration, secure sessions, RBAC | FR-AUTH-001, FR-AUTH-002, FR-AUTH-003, FR-AUTH-004, FR-AUTH-005, FR-AUTH-006, FR-AUTH-007, FR-CLASS-001, FR-CLASS-002, FR-CLASS-004, FR-CLASS-006 |
| C | Learning: curriculum materials, modules, objectives, multimedia, simulations | FR-LEARN-001, FR-LEARN-002, FR-LEARN-003, FR-LEARN-004, FR-LEARN-005, FR-LEARN-006, FR-LEARN-007, FR-SIM-001, FR-SIM-006 |
| D | Assessment: MCQ, teacher management, deterministic scoring, history | FR-ASSESS-001, FR-ASSESS-002, FR-ASSESS-003, FR-ASSESS-004, FR-ASSESS-005, FR-ASSESS-006, FR-ASSESS-007, FR-ASSESS-008, FR-ASSESS-009, FR-ASSESS-010 |
| E | AI: tutor, multi-provider, RAG, diagnostic feedback, recommendations | FR-AI-001, FR-AI-002, FR-AI-003, FR-AI-004, FR-AI-005, FR-AI-006, FR-AI-007, FR-AI-008, FR-AI-009, FR-AI-010, FR-AI-011, FR-AI-012, FR-AI-013, FR-AI-014 |
| F | Additional: analytics, progress, history, notes, flashcards, gamification | FR-ANALYTICS-001, FR-ANALYTICS-003, FR-ANALYTICS-005, FR-EXTRA-001, FR-EXTRA-002, FR-EXTRA-003, FR-NOTIF-001, FR-NOTIF-002, FR-NOTIF-003 |
| G | Educational alignment: CP/ATP → objectives → materials → indicators → simulations | FR-ADMIN-003, FR-LEARN-002, FR-LEARN-004, FR-LEARN-007, FR-ASSESS-001, FR-SIM-002, FR-SIM-003, FR-SIM-004, FR-SIM-005 |

Curriculum alignment evidence lives in `CURRICULUM-MAPPING.md`; every school-specific code and
statement there carries `REQUIRING SCHOOL VALIDATION` until the official Fase E document is
supplied (`BLK-001`).

## 3. Functional Requirements

Priority vocabulary is exactly `MUST`, `SHOULD`, `MAY` (`DOCUMENTATION-STANDARDS.md` §3).
`Dependencies` is `—` or a comma list of existing identifiers.

### 3.1 Authentication (AUTH)

| ID | Requirement | Role | Priority | Acceptance Criteria | Dependencies |
| :--- | :--- | :--- | :--- | :--- | :--- |
| FR-AUTH-001 | Teacher and Admin sign in with email and password. | Teacher, Admin | MUST | A valid email/password pair creates a server session carrying the account role, and an invalid pair returns one generic failure without disclosing which field was wrong. | — |
| FR-AUTH-002 | Student signs in with username or NISN plus password or PIN, with no email required. | Student | MUST | An account holding a `username_nisn` and no email can authenticate and reach the class-join screen. | — |
| FR-AUTH-003 | Student registers into a class with a teacher-generated class code. | Student | MUST | Submitting a valid, active, unexpired code creates exactly one enrollment row linking the student to that class and returns the class and teacher names. | FR-CLASS-001, FR-CLASS-002 |
| FR-AUTH-004 | Sessions are server-side, HttpOnly, expiring and revocable. | All | MUST | Logging out invalidates the stored session record so the previously issued cookie no longer authenticates any request. | — |
| FR-AUTH-005 | Every protected route and server action enforces role and ownership server-side. | All | MUST | A request to a teacher-only route made with a student session returns HTTP 403 regardless of client state. | FR-AUTH-004 |
| FR-AUTH-006 | Admin or Teacher can reset a student credential and force a change at next login. | Student, Admin | SHOULD | An issued temporary PIN authenticates once and is rejected for every later login until the student sets a new one. | FR-ADMIN-002 |
| FR-AUTH-007 | Repeated failed sign-ins are throttled and locked per account. | All | SHOULD | After five failed attempts for one account inside ten minutes, further attempts are rejected for ten minutes with a distinct retry message. | FR-AUTH-001 |

### 3.2 Classes and Enrollment (CLASS)

| ID | Requirement | Role | Priority | Acceptance Criteria | Dependencies |
| :--- | :--- | :--- | :--- | :--- | :--- |
| FR-CLASS-001 | Teacher generates a globally unique class join code. | Teacher | MUST | Code creation either inserts a value unique across all classes or fails the transaction, and the value is displayed to the owning teacher after creation. | — |
| FR-CLASS-002 | Teacher sets a class code expiry date and an active flag. | Teacher | MUST | A code past `expires_at` or with the active flag cleared is rejected at join with the distinct message "Kode kelas sudah tidak berlaku". | FR-CLASS-001 |
| FR-CLASS-003 | Teacher manages the class roster: view, remove and re-add students. | Teacher | MUST | Removing an enrollment deletes only the enrollment row and leaves the student's attempts and AI evaluations intact. | FR-AUTH-003 |
| FR-CLASS-004 | One teacher may own several classes and one student may hold several enrollments. | Teacher, Student | MUST | A single teacher account can own at least two active classes and a single student account can hold at least two simultaneous active enrollments. | FR-CLASS-001 |
| FR-CLASS-005 | Teacher sees per-student enrollment date and last activity in the class. | Teacher | SHOULD | The roster shows each enrolled student's enrollment date and last activity timestamp rounded to one minute. | FR-CLASS-003 |
| FR-CLASS-006 | Teacher rotates a class code without losing enrollments. | Teacher | SHOULD | Rotation invalidates the previous code immediately while every existing enrollment remains active. | FR-CLASS-001, FR-CLASS-003 |
| FR-CLASS-007 | Admin assigns a class to an academic year and class master record. | Admin | MAY | Saving an academic-year assignment makes it readable on the class record and rejects a class that already belongs to another year in the same term. | FR-ADMIN-003 |

### 3.3 Learning Modules (LEARN)

| ID | Requirement | Role | Priority | Acceptance Criteria | Dependencies |
| :--- | :--- | :--- | :--- | :--- | :--- |
| FR-LEARN-001 | Published modules cover the six subject areas of `CURRICULUM-MAPPING.md`. | Student, Teacher | MUST | Each of the six topic areas has at least one published module reachable from the student module list. | FR-LEARN-006 |
| FR-LEARN-002 | Each module states its `Tujuan Pembelajaran` and its CP reference row. | Student, Teacher | MUST | Opening a module displays at least one learning objective, and the CP reference row is rendered with the `REQUIRING SCHOOL VALIDATION` marker while `BLK-001` is open. | FR-ADMIN-003 |
| FR-LEARN-003 | Modules render multimedia: images, SVG diagrams and typeset formulas. | Student | MUST | A module containing an inline formula renders it through the math typesetting pipeline and a module containing an SVG renders it without an external network request. | FR-LEARN-001 |
| FR-LEARN-004 | A module embeds its linked simulation inline and deep-links to its full view. | Student | MUST | A module that declares a simulation exposes exactly one embedded instance whose parameter state survives the transition to the full simulation view. | FR-LEARN-001, FR-SIM-006 |
| FR-LEARN-005 | Modules are ordered, navigable forwards and backwards, and mark completion. | Student | MUST | Reaching the last section of a module marks it complete for that student exactly once and enables the next module link. | FR-LEARN-001 |
| FR-LEARN-006 | Teacher authors, previews and publishes module content. | Teacher | MUST | Saving a module as published makes it visible to enrolled students before the next page load, and an unpublished module is never listed to students. | FR-AUTH-005 |
| FR-LEARN-007 | A module links to the assessment that covers its topic. | Teacher, Student | SHOULD | The module shows one assessment link when a published assessment shares its topic tag, and shows no link when none does. | FR-LEARN-001, FR-ASSESS-004 |

### 3.4 Interactive Simulations (SIM)

| ID | Requirement | Role | Priority | Acceptance Criteria | Dependencies |
| :--- | :--- | :--- | :--- | :--- | :--- |
| FR-SIM-001 | One deterministic calculation engine computes every electrical quantity used by any simulation. | Student, Teacher | MUST | The engine is a pure module whose exported functions return identical output for identical input and are covered by unit tests against hand-calculated cases. | — |
| FR-SIM-002 | Resistor capacity laboratory: colour bands, source voltage and power rating. | Student | MUST | Selecting a band combination, voltage and rating yields the resistance, tolerance and safe current, and setting dissipation above the rating triggers the burnout sequence instead of a numeric error. | FR-SIM-001, FR-SIM-006 |
| FR-SIM-003 | Protection device simulation: MCB thermal and magnetic trip, fuse, ELCB. | Student | MUST | Sustained overload trips the MCB through the simulated bimetal delay while a short circuit trips it instantly, and a leakage above 30 mA trips the ELCB. | FR-SIM-001, FR-SIM-006 |
| FR-SIM-004 | Series, parallel and mixed DC circuit simulation with live Kirchhoff checks. | Student | MUST | For every parameter set the displayed branch currents satisfy KCL at each node and KVL around each loop within the stated tolerance. | FR-SIM-001, FR-SIM-006 |
| FR-SIM-005 | Cable sizing and ampacity simulation against PUIL rules. | Student | MUST | The simulation reports voltage drop percentage and the `I_b ≤ I_n ≤ I_z` verdict, and flags the combination as unsafe when the inequality fails. | FR-SIM-001, FR-SIM-006 |
| FR-SIM-006 | Each simulation exposes parameter controls and a step-by-step formula panel. | Student | MUST | Every control is operable by keyboard and every displayed output names the formula and input values that produced it. | FR-SIM-001 |
| FR-SIM-007 | Each simulation offers "Tanya AI tentang Simulasi Ini" with the current state attached. | Student | MUST | Activating the action opens the tutor with the current parameter values, computed outputs and active module identifier already attached to the conversation. | FR-AI-007, FR-AI-008 |
| FR-SIM-008 | Virtual multimeter with selector modes and probe-error consequences. | Student | SHOULD | Measuring voltage while the meter is in resistance mode, or current in parallel, produces the documented meter-fuse failure instead of a numeric reading. | FR-SIM-001, FR-SIM-006 |
| FR-SIM-009 | Single-phase lighting wiring simulator for one-way, two-way and intermediate switches. | Student | SHOULD | Wiring phase to neutral instead of through the switch trips the simulated MCB and highlights the offending conductor by PUIL colour. | FR-SIM-001, FR-SIM-006 |
| FR-SIM-010 | Power, kWh meter and power-factor simulator. | Student | SHOULD | The simulator displays P, Q and S consistent with the selected resistive or inductive load and advances the kWh register at a rate proportional to active power. | FR-SIM-001, FR-SIM-006 |

### 3.5 Assessment (ASSESS)

| ID | Requirement | Role | Priority | Acceptance Criteria | Dependencies |
| :--- | :--- | :--- | :--- | :--- | :--- |
| FR-ASSESS-001 | Teacher authors multiple-choice items with a topic tag and a cognitive level C1–C4. | Teacher | MUST | Saving an item without a topic tag or without a cognitive level is rejected with a field-level validation message, and a saved item is reusable in any assessment of the same teacher. | FR-AUTH-005 |
| FR-ASSESS-002 | Every wrong option carries the misconception it represents. | Teacher | MUST | An item cannot be published while any wrong option has an empty diagnosis, and each diagnosis is stored as structured metadata attached to that option. | FR-ASSESS-001 |
| FR-ASSESS-003 | Assessments exist as pretest, quiz or posttest. | Teacher | MUST | Creating an assessment requires exactly one of the three type values and the type is immutable after the first student attempt. | FR-ASSESS-001 |
| FR-ASSESS-004 | Teacher publishes, schedules and unpublishes an assessment for one class. | Teacher | MUST | A published assessment becomes visible and startable for every student enrolled in the target class and for no other student. | FR-ASSESS-003, FR-CLASS-001 |
| FR-ASSESS-005 | A student attempt has a server-tracked start time, a fixed item set and a single active attempt. | Student | MUST | Starting a second attempt while one is open returns the open attempt instead of creating a new one, and expiry of the time limit is decided by the server clock. | FR-ASSESS-004 |
| FR-ASSESS-006 | Scoring is deterministic and computed on the server. | Student, Teacher | MUST | Submitting answers stores a score equal to the count of correct answers over total items, reproducible by recomputing from the stored answer rows. | FR-ASSESS-005 |
| FR-ASSESS-007 | Student reviews own answers, and correct answers only after the assessment closes. | Student | MUST | Before the assessment closes the review page shows the student's own selections without answer keys; after it closes the same page reveals the keys and the selected-option diagnoses. | FR-ASSESS-006 |
| FR-ASSESS-008 | Teacher question bank supports filtering by topic tag and cognitive level and reuse across classes. | Teacher | SHOULD | Filtering by one topic tag and one cognitive level returns exactly the matching items, and an item can be added to an assessment of another class without duplication. | FR-ASSESS-001 |
| FR-ASSESS-009 | Submission is idempotent and retakes happen only with teacher approval. | Teacher, Student | SHOULD | Submitting the same attempt twice leaves the stored score and answer rows unchanged, and a retake opens only after the owning teacher approves it. | FR-ASSESS-005 |
| FR-ASSESS-010 | Teacher sees per-item correctness distribution for a class attempt set. | Teacher | SHOULD | The result view reports for each item the count and share of students who chose every option, and the counts sum to the number of submitted attempts. | FR-ASSESS-006 |

### 3.6 AI Services (AI)

| ID | Requirement | Role | Priority | Acceptance Criteria | Dependencies |
| :--- | :--- | :--- | :--- | :--- | :--- |
| FR-AI-001 | One provider-independent AI service layer mediates every model call. | Teacher, Student, Admin | MUST | No feature module imports a provider SDK directly; each call goes through the layer's interface, and swapping the configured provider requires no change outside the layer. | — |
| FR-AI-002 | Multiple LLM providers are configurable and credentials stay server-side. | Admin | MUST | Changing the active provider is a server configuration change, and no provider key, endpoint secret or model credential appears in any client bundle or response body. | FR-AI-001 |
| FR-AI-003 | Retrieval over teacher-approved material grounds tutor and feedback content. | Student, Teacher | MUST | A tutor or feedback request retrieves at least one approved material chunk and the stored response records the chunk identifiers it used. | FR-AI-001 |
| FR-AI-004 | Diagnostic feedback is generated from the deterministic score plus distractor metadata. | Student | MUST | A submitted attempt with at least one wrong answer receives a stored evaluation whose input record contains the score and the diagnosis of every chosen wrong option. | FR-ASSESS-006, FR-ASSESS-002 |
| FR-AI-005 | Narrative feedback contains the four mandatory components. | Student | MUST | A stored evaluation contains a learning-achievement summary, a misconception map, at least one module or simulation recommendation, and an offer of a remedial micro-quiz. | FR-AI-004 |
| FR-AI-006 | Every AI evaluation is persisted and traceable to its assessment attempt. | Student, Teacher | MUST | Each evaluation row references exactly one attempt, and deleting an attempt is refused while an evaluation references it. | FR-AI-004 |
| FR-AI-007 | A floating, collapsible tutor chat streams responses. | Student | MUST | The tutor panel opens from any learning or simulation page, stays collapsible, and renders the response incrementally rather than after completion. | FR-AI-001 |
| FR-AI-008 | Tutor requests carry module, simulation state and weak-topic context. | Student | MUST | A question asked from a simulation page reaches the provider with the active module identifier, the current parameter values and the student's recorded weak topics in the prompt. | FR-AI-007, FR-SIM-007 |
| FR-AI-009 | The tutor refuses to supply answers during an active assessment. | Student | MUST | While an attempt is open, a request for the correct option of a live item is answered with a refusal to give the answer plus a hint, and the refusal is logged. | FR-AI-007, FR-ASSESS-005 |
| FR-AI-010 | Feedback offers a deep-linked remedial micro-quiz that the teacher approves. | Student, Teacher | MUST | The recommendation deep-links to 2–3 items sharing the weakest topic tag, and those items reach the student only after the owning teacher approves them. | FR-AI-005, FR-ASSESS-008 |
| FR-AI-011 | Model output is schema-validated and sanitized before storage or display. | Student, Teacher | MUST | A response failing the expected structured schema is discarded, is never stored as an evaluation, and triggers the fallback path of FR-AI-014. | FR-AI-001 |
| FR-AI-012 | Prompts are versioned and every response records the version that produced it. | Admin | MUST | Each stored AI response carries a prompt version identifier, and editing a prompt template creates a new version instead of mutating an existing one. | FR-AI-001 |
| FR-AI-013 | AI usage is rate limited and quota bounded per student and per class. | Admin, Teacher | SHOULD | Exceeding a configured quota returns a distinct limit response and increments the usage counter visible in the admin usage view, without calling the provider. | FR-AI-002 |
| FR-AI-014 | Provider failure degrades gracefully instead of losing the result. | Student | MUST | When the provider errors or times out, the student still receives the deterministic score and a reduced template-based feedback notice marked as generated without AI. | FR-AI-001 |

### 3.7 Analytics and Progress (ANALYTICS)

| ID | Requirement | Role | Priority | Acceptance Criteria | Dependencies |
| :--- | :--- | :--- | :--- | :--- | :--- |
| FR-ANALYTICS-001 | Student sees own progress across modules, simulations and attempts. | Student | MUST | The progress view lists every module with its completion state and every submitted attempt with its score and date, and never includes another student's data. | FR-ASSESS-006, FR-LEARN-005 |
| FR-ANALYTICS-002 | Teacher sees a misconception heatmap of the class by topic. | Teacher | MUST | The heatmap shows, per topic tag, the share of wrong answers in the selected class and links each cell to the items that produced it. | FR-AI-006 |
| FR-ANALYTICS-003 | Learning activity is logged: reading time, simulation interactions and tutor consultations. | Student, Teacher | SHOULD | A module visit records an accumulated reading duration, each simulation parameter change is counted, and each tutor question is stored with its module context. | FR-LEARN-005, FR-SIM-006, FR-AI-007 |
| FR-ANALYTICS-004 | Pretest and posttest data export as CSV for research analysis. | Teacher, Admin | MUST | Export produces one row per student attempt with student identifier, assessment type, score and item-level correctness, openable as CSV with a header row. | FR-ASSESS-006 |
| FR-ANALYTICS-005 | Student can revisit every past AI evaluation. | Student | SHOULD | The history view lists stored evaluations newest first and reopening one reproduces the narrative, weak topics and remedial plan unchanged. | FR-AI-006 |

### 3.8 Additional Learning Features (EXTRA)

| ID | Requirement | Role | Priority | Acceptance Criteria | Dependencies |
| :--- | :--- | :--- | :--- | :--- | :--- |
| FR-EXTRA-001 | Student keeps private notes per module. | Student | SHOULD | A note saved on a module is visible only to its author and reappears in place on the next visit to that module. | FR-LEARN-001 |
| FR-EXTRA-002 | Student creates and reviews flashcards from module content. | Student | SHOULD | A flashcard created from a module stores its front and back text, appears in the review queue, and can be marked known or unknown. | FR-LEARN-001 |
| FR-EXTRA-003 | Competence badges reward defined achievements. | Student | SHOULD | Earning a defined badge inserts it once per student, is announced once, and the badge set includes an Ohm's-law badge and a wiring-safety badge. | FR-ASSESS-006, FR-SIM-002 |
| FR-EXTRA-004 | Simulations can run in a safe mode or a K3 hazard mode. | Student | SHOULD | Switching to hazard mode enables the burnout, trip and overheat visualisations while the safe mode disables them, and the current mode is visible at all times. | FR-SIM-002, FR-SIM-003, FR-SIM-004 |

### 3.9 Notifications (NOTIF)

Notifications cover exactly three events; no other event produces a notification in v1.

| ID | Requirement | Role | Priority | Acceptance Criteria | Dependencies |
| :--- | :--- | :--- | :--- | :--- | :--- |
| FR-NOTIF-001 | Student is notified when an AI diagnostic evaluation is ready. | Student | SHOULD | When an evaluation row is created for a student attempt, one unread in-app notification referencing that attempt appears in the student's notification list. | FR-AI-006 |
| FR-NOTIF-002 | Students of a class are notified when an assessment is published to it. | Student | SHOULD | Publishing an assessment inserts one notification per actively enrolled student of the target class and none for students outside it. | FR-ASSESS-004 |
| FR-NOTIF-003 | Owning teacher is reminded before a class code expires. | Teacher | SHOULD | Three days before `expires_at`, the owning teacher receives one reminder naming the class and the expiry date, and never more than one reminder per code. | FR-CLASS-002 |

### 3.10 Administration (ADMIN)

| ID | Requirement | Role | Priority | Acceptance Criteria | Dependencies |
| :--- | :--- | :--- | :--- | :--- | :--- |
| FR-ADMIN-001 | Admin creates, deactivates and reactivates teacher accounts. | Admin | MUST | A deactivated teacher can no longer authenticate, and the account's classes, modules and questions remain stored and are restored on reactivation. | FR-AUTH-005 |
| FR-ADMIN-002 | Admin creates student accounts, deactivates them and issues a PIN reset. | Admin | MUST | Creating a student requires a unique `username_nisn`, and issuing a reset marks the credential as temporary so it must be changed at next login. | FR-AUTH-006 |
| FR-ADMIN-003 | Admin maintains academic years, classes and the CP mapping table. | Admin | MUST | Each academic year, class and CP mapping row can be created, edited and deactivated, and a module can reference only an active mapping row. | FR-AUTH-005 |
| FR-ADMIN-004 | Admin monitors AI usage, token consumption and system state. | Admin | SHOULD | The usage view reports per-provider request count, token totals and failures for a selected date range, and flags any account that exceeded its quota. | FR-AI-013 |

## 4. Non-Functional Requirements

Each threshold below is the acceptance value, not an aspiration; a requirement is met only when
its verification method observes the threshold.

| ID | Category | Requirement | Threshold | Verification |
| :--- | :--- | :--- | :--- | :--- |
| NFR-PERF-001 | Performance | Largest Contentful Paint of a student-facing page on the school connection. | ≤ 2.5 s on a 10 Mbps link, measured p75 over 20 loads | Lighthouse or WebPageTest run on the deployed build |
| NFR-PERF-002 | Performance | Simulation input event to rendered frame. | ≤ 16 ms per update at p95 on a mid-range Android device | Instrumented frame timing trace during parameter dragging |
| NFR-PERF-003 | Performance | AI Tutor time to first streamed token. | ≤ 3 s at p95 | Provider call metadata recorded per request (`NFR-OBS-001`) |
| NFR-SEC-001 | Security | Provider credentials visible to the client. | Zero occurrences of any key, token or endpoint secret in client bundles, HTML or API responses | Build-artifact secret scan plus inspection of network responses |
| NFR-SEC-002 | Security | Role and ownership checks executed on the client only. | Zero endpoints, server actions or loaders that rely on client-supplied role claims | Route-by-route review plus a cross-role request test per endpoint |
| NFR-A11Y-001 | Accessibility | Student-facing pages conform to WCAG 2.1 level AA. | Zero critical or serious automated violations; keyboard operability of every simulation control | Automated audit plus manual keyboard and screen-reader pass |
| NFR-COMPAT-001 | Compatibility | Supported browsers. | Chrome and Edge ≥ 120, Android Chrome ≥ 120 | Browser-matrix smoke run of the student path |
| NFR-OBS-001 | Observability | Every AI call logs provider, model, prompt version, input and output token counts and latency. | 100 % of AI calls carry all six fields | Query of the AI call log for calls missing any field |
| NFR-DATA-001 | Data integrity | Assessment scores recomputed on the client. | Zero client-side score derivation; every displayed score is read from stored server data | Source review of score rendering plus tampered-response test |

## 5. Requirement Counts

| Domain | Functional requirements |
| :--- | :--- |
| AUTH | 7 |
| CLASS | 7 |
| LEARN | 7 |
| SIM | 10 |
| ASSESS | 10 |
| AI | 14 |
| ANALYTICS | 5 |
| EXTRA | 4 |
| NOTIF | 3 |
| ADMIN | 4 |
| **Total** | **71** |
| Non-functional | 9 |

## 6. Terminology Glossary

| Indonesian term | English gloss | Use in this repository |
| :--- | :--- | :--- |
| `Capaian Pembelajaran` (CP) | Learning outcome for a phase | Curriculum element that a module maps to; codes require school validation |
| `Alur Tujuan Pembelajaran` (ATP) | Learning-objective sequence | Ordering of objectives across the phase; requires school validation |
| `Tujuan Pembelajaran` (TP) | Learning objective | Per-module observable objective |
| `Fase E` | Phase E | Grade X phase of the vocational curriculum |
| `Kelas X` | Grade 10 | Target cohort |
| `Asesmen` | Assessment | Pretest, quiz and posttest |
| `Pengecoh` | Distractor | Wrong option carrying a misconception diagnosis |
| `Miskonsepsi` | Misconception | The wrong mental model a distractor reveals |
| `KHA` | Current-carrying capacity | Ampacity rule applied by `FR-SIM-005` |
| `PUIL` | Indonesian electrical installation regulation | Normative reference for KHA, conductor colours and protection |
| `K3LH` | Occupational safety, health and environment | Topic 1 and the hazard-mode framing of `FR-EXTRA-004` |
| `Modul Ajar` | Teaching module | Teacher-owned source material for the RAG corpus (`BLK-002`) |
| `Remedial` | Remedial practice | Micro-quiz generated from the weakest topic (`FR-AI-010`) |
| `N-Gain` | Normalized gain | Pretest-to-posttest effect measure in `SUCCESS-METRICS.md` |

## 7. References

| Document | Purpose |
| :--- | :--- |
| `PROBLEM-STATEMENT.md` | Field problems `PR-01`–`PR-04` that these requirements answer |
| `PRODUCT-VISION.md` | Differentiators and the deterministic-versus-generative split |
| `TARGET-USERS.md` | Role profiles, device and language context, capability matrix |
| `USER-STORIES.md` | Story-level `US-` identifiers mapped onto these requirements |
| `CURRICULUM-MAPPING.md` | CP → TP → module → indicator and simulation traceability (school validation pending) |
| `SCOPE.md` | In-scope and out-of-scope boundary for v1 |
| `SUCCESS-METRICS.md` | Measurable targets, including the N-Gain outcome |
| `ROADMAP.md` | Stage-by-stage delivery phases and their gates |
| `docs/00-governance/GOVERNANCE.md` | Approval gates that govern this document |
| `docs/00-governance/BLOCKERS.md` | `BLK-001`–`BLK-003`, including the curriculum validation blocker |

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-05
