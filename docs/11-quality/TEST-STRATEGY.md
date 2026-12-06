# Test Strategy

Stage: 8 — Quality and Deployment Planning
Scope: the verification strategy of version 1 — which testing levels exist, where each runs,
which tool executes it, and how a result becomes evidence. `TEST-PLAN.md` schedules the runs;
this document defines the levels and the acceptance posture. It implements the fourteen
testing areas of prompt `8_Quality & Deployment Planning.md`.
Related: `TEST-PLAN.md`, `SECURITY-CHECKLIST.md`, `PERFORMANCE-PLAN.md`,
`ACCESSIBILITY-TEST.md`, `AI-QUALITY-TEST.md`, `SIMULATION-TEST.md`, `ACCEPTANCE-CRITERIA.md`,
`docs/02-architecture/PROJECT-STRUCTURE.md` §5 (test layout), `docs/10-tasks/TASKS.md`.

## 1. Pyramid and Levels

| Level | Tool | Location | Runs on | Purpose |
| :--- | :--- | :--- | :--- | :--- |
| Unit | Vitest (node) | `tests/unit/` beside the unit | every push (CI) | Pure functions: engine formulas, scoring, schemas, policies, clamps |
| Component | Vitest (jsdom) | `tests/unit/` | every push (CI) | Isolated components: state, keyboard, a11y attributes |
| Integration | Vitest + Neon branch | `tests/integration/` | on merge to dev | Module functions with a real database: predicates, transactions, idempotency |
| AI contract | Vitest + stub adapter | `tests/integration/ai/` | on merge to dev | Adapter interface, schema rejection, fallback — no paid provider in v1 |
| E2E | Playwright | `tests/e2e/` | on staging deploy | Full user journeys across roles |
| Audit | axe, Lighthouse, manual | — | per milestone (G11) | WCAG, performance budgets, security checklist |

No test in version 1 calls a paid provider (`PROJECT-STRUCTURE.md` §5); provider behaviour is
exercised through a stub adapter that implements the same interface.

## 2. The Fourteen Areas (prompt 8)

| # | Area | Owner doc | Key obligations |
| :--- | :--- | :--- | :--- |
| 1 | Unit testing | this file §3 | Engine and scoring fixtures; boundary values; no network |
| 2 | Integration testing | this file §4 | Real Neon branch; ownership predicates; transactional writes |
| 3 | E2E testing | this file §5 | Journeys: join, read, simulate, assess, feedback, tutor, teacher, export |
| 4 | Authentication testing | `SECURITY-CHECKLIST.md` §1 | Argon2id, throttling, reset tokens, session revocation (A-01..A-12) |
| 5 | RBAC testing | `SECURITY-CHECKLIST.md` §2 | Cross-role denial, ownership, answer-key projection |
| 6 | Database testing | this file §4, `docs/03-data/DATABASE-CONSTRAINTS.md` | Constraint enforcement, migration idempotency, seed determinism |
| 7 | AI response evaluation | `AI-QUALITY-TEST.md` | Structured-schema conformance, groundedness, refusal behaviour |
| 8 | RAG retrieval evaluation | `AI-QUALITY-TEST.md` §4 | Recall@k, topic-tag filter, chunk grounding |
| 9 | Electrical formula validation | `SIMULATION-TEST.md` §3 | Hand-calculated fixtures, determinism, standards values |
| 10 | Simulation interaction testing | `SIMULATION-TEST.md` §5 | Keyboard, frame budget, mode/hazard behaviour |
| 11 | Security testing | `SECURITY-CHECKLIST.md` | The eleven control sections, each with evidence and gate |
| 12 | Performance testing | `PERFORMANCE-PLAN.md` | LCP, frame trace, TTFB, CSV export latency |
| 13 | Accessibility testing | `ACCESSIBILITY-TEST.md` | WCAG 2.1 AA automated + manual pass |
| 14 | Deployment verification | `docs/12-deployment/DEPLOYMENT.md` §5 | Promotion drill, migration order, rollback, env parity |

## 3. Unit Testing Obligations

- Every engine formula (`FR-SIM-001`) is covered by the hand-calculated fixtures of
  `SIMULATION-VALIDATION.md` §4–§5, in `tests/unit/engine/`.
- Scoring (`FR-ASSESS-006`) is tested for exact scores, idempotent recomputation and the
  tampered-response guard (`NFR-DATA-001`), in `tests/unit/scoring/`.
- Every Zod schema (`tests/unit/schemas/`) rejects one value per boundary rule
  (`FR-ASSESS-001`, `SEC-VAL-02`).
- A unit test never touches the network, a provider or the filesystem; a test that does is an
  integration test by definition.

## 4. Integration Testing Obligations

- Every module function runs against a disposable Neon branch with the ownership predicate of
  `AUTH-RBAC.md` §5 applied inside the query.
- Cross-class and cross-role denial is asserted by forged actor contexts returning zero rows
  (`SEC-AZ-02`).
- Transactional obligations are tested: a failed notification write rolls back the assessment
  publication; a duplicate join code fails the transaction (`FR-CLASS-001`).
- Migration idempotency: `drizzle-kit migrate` on a fresh branch produces the same schema as
  `git show HEAD` of the migrations, and re-running the seed is idempotent
  (`SEED-DATA-STRATEGY.md` §5).
- The throttling counters are persisted (`SEC-AUTH-03`, `SEC-RATE-02`): a second instance
  sharing the database cannot bypass a limit.

## 5. E2E Testing Obligations

Playwright journeys, run on the staging deploy with a seeded fixture class:

| Journey | Steps | Asserted outcome |
| :--- | :--- | :--- |
| Student join | register → join code → dashboard | Enrollment row exists; dashboard lists modules |
| Module read | open module → navigate sections | Completion marks once; next module enabled |
| Simulate | open simulation → drag parameter → formula panel | Output equals engine value; frame within budget |
| Assess | author → publish → attempt → submit → review | Score equals stored value; keys hidden before close |
| Feedback | submit with wrong answers → open evaluation | Narrative stored; remedial link present |
| Tutor | open panel → ask → stream → collapse | Tokens render; refusal on live attempt |
| Teacher review | open class results → heatmap → export | CSV rows match attempts; foreign class denied |
| Admin | create teacher → deactivate | Deactivated teacher cannot sign in |

Each e2e test is deterministic: seeded fixtures, fixed clocks where a window matters, and the
browser matrix of `NFR-COMPAT-001` (Chrome/Edge ≥ 120, Android Chrome ≥ 120).

## 6. Result Vocabulary and Evidence

Outcomes use exactly `PASS`, `FAIL`, `PARTIAL`, `BLOCKED`, `NOT RUN`, `DEFERRED`
(`GOVERNANCE.md` §10). A test is reported passed only when it was executed and its result was
observed:

| Claim | Evidence required |
| :--- | :--- |
| PASS | Tool output captured in the milestone test report with the command that produced it |
| FAIL | Reproducer, the failing assertion, and the task ID it blocks |
| BLOCKED | The blocker id (`BLK-00x`) and the exact missing input |
| DEFERRED | The owner, the date and the milestone that will run it |

A failing `MUST` requirement blocks the milestone (SM-07); a waived row always names its owner
and date.

## 7. Gate Mapping

| Gate | What must be green | Evidence artifact |
| :--- | :--- | :--- |
| G10 (plan approval) | Route-coverage and guard-coverage tests defined; per-milestone `TEST-PLAN.md` exists | `docs/10-tasks/milestones/<M>/TEST-PLAN.md` |
| G11 (milestone closure) | The milestone's unit + integration + e2e suites pass; security checklist rows due at G11 are green | milestone test report in `docs/13-reports/` |
| G12 (hardening) | NFR budgets measured on staging; `SECURITY-CHECKLIST` §7–§8 rows green | `PERFORMANCE-PLAN.md` readout, secret scan |
| G13 (audit) | WCAG AA, browser matrix, security suite, AI/simulation quality suites | audit report rows |
| G14 (release) | Full regression on staging; success-metric readout | `ACCEPTANCE-CRITERIA.md` runbook signed |

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-06