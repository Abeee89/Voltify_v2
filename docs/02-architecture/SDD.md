# Software Design Document

Stage: 2 — Architecture
Inputs: `AGENTS.md`, `docs/00-governance/`, `docs/01-discovery/` (approved 2026-12-05).
Scope: the design of version 1 as specified by `PRD.md`; no source code is produced by this
stage.

## 1. Purpose

This document explains how the system satisfies the approved requirements: the architecture
that carries them, the boundaries that keep electrical calculation deterministic, the AI
subsystem and its guardrails, the security model, and the decisions that are still open. It is
the design contract that stages 3–9 implement against; where it disagrees with an approved ADR,
the ADR wins.

## 2. Architectural Drivers

| Driver | Requirement | Design response |
| :--- | :--- | :--- |
| Correctness of electrical results | `FR-SIM-001`, `NFR-DATA-001` | One framework-free pure engine module; no model output may contain a computed number that was not supplied to it |
| Trustworthy scoring | `FR-ASSESS-006` | Server-side scoring function over stored answers; the client renders stored scores only |
| Feedback quality without fabrication | `FR-AI-004`, `FR-AI-005`, `FR-AI-011` | Structured generation validated by schema, retrieved evidence recorded, template fallback on failure |
| Independent study at home | `FR-AI-007`, `NFR-PERF-003` | Streaming tutor endpoint, context assembly on the server, first token target 3 s p95 |
| Low-end Android and 10 Mbps school link | `NFR-PERF-001`, `NFR-PERF-002`, `NFR-COMPAT-001` | Server rendering, route-level code splitting, inline SVG, no client data fetching on first paint |
| Three roles, one server | `NFR-SEC-002`, `FR-AUTH-005` | Every server entry point passes a role guard and an ownership predicate before touching data |
| Provider choice still open | `BLK-003`, `FR-AI-002` | Adapter interface and registry; provider selected by configuration, not by imports |
| Curriculum not yet supplied | `BLK-001` | CP rows are data, seeded from approved documents only; markers stay visible until validation |
| Cost control | `FR-AI-013`, `FR-ADMIN-004` | Quota counters checked before the call, token accounting written after it |

## 3. System Context

```mermaid
flowchart LR
    Student[Student<br/>Android phone / lab PC]
    Teacher[Teacher<br/>lab PC]
    Admin[Admin<br/>office PC]
    System[Learning Platform<br/>Next.js on Vercel]
    Neon[(Neon PostgreSQL<br/>+ pgvector)]
    LLM[LLM Providers]
    School[School network<br/>10 Mbps]

    Student --> School --> System
    Teacher --> School
    Admin --> School
    System --> Neon
    System -->|server-side only| LLM
```

The platform is one deployable Next.js application. Neon is the only stateful dependency.
LLM providers are reached exclusively from the server; no provider credential or provider
endpoint reaches the browser (`NFR-SEC-001`).

## 4. Container View

| Container | Responsibility | Runtime | State |
| :--- | :--- | :--- | :--- |
| Web application | Routing, rendering, server actions, API route handlers, authorization | Node.js on Vercel | Stateless |
| Simulation engine | Deterministic electrical computation consumed by the browser bundle | Browser (pure TypeScript) | Stateless |
| AI service layer | Provider adapters, prompt registry, retrieval, validation, fallback, quota | Inside the web application, server-only | Stateless process; state in Neon |
| Neon PostgreSQL | All persistent state, including `pgvector` embeddings | Managed serverless Postgres | Durable |
| Observation sink | Structured application logs and AI call records | Vercel logs + `ai_calls` table | Durable |

```mermaid
flowchart TD
    subgraph Browser
        RSC[Server-rendered HTML]
        SimUI[Simulation UI<br/>Motion + SVG]
        SimEngine[Simulation engine<br/>pure functions]
        TutorUI[Tutor panel]
        SimUI --> SimEngine
    end
    subgraph Vercel["Next.js server"]
        Routes[Route groups and server actions]
        Modules[Domain modules]
        AiCore[AI core<br/>adapters + prompts + quotas]
        Guards[Role and ownership guards]
        Routes --> Guards --> Modules
        Modules --> AiCore
    end
    Neon[(Neon)]
    Provider[LLM provider]
    Modules --> Neon
    AiCore --> Neon
    AiCore -->|HTTPS, server-side| Provider
    Browser <-->|HTML, actions, streamed text| Routes
```

## 5. Layering and Dependency Rule

Four layers, dependencies pointing inward only:

| Layer | Contains | May import |
| :--- | :--- | :--- |
| `app/` | Route segments, layouts, server actions, route handlers | `modules/`, `components/`, `platform/` |
| `modules/<domain>/` | Domain services, schemas, queries, policy | `platform/`, other modules' public entry points |
| `components/` | Presentational React components | primitives and types only |
| `platform/` | `db`, `auth`, `ai` transport, `obs`, `config` | third-party libraries |

Rules:

1. `app/` never contains business rules; it parses input, calls one module function and maps
   the result to a response.
2. A module never imports from `app/`, and never reads another module's tables directly; it
   calls that module's exported service function.
3. `modules/simulation/engine/` imports nothing outside its own folder — no React, no database,
   no AI, no `fetch`. This is the enforcement point for `FR-SIM-001`.
4. `platform/` never imports `modules/` or `app/`; it must stay domain-agnostic.
5. No barrel file may re-export another layer's internals; each module declares its public entry
   in `index.ts`.

## 6. Domain Modules

Twelve modules, each owning one capability and a disjoint set of tables. The authoritative
table, including owned tables and public functions, is `MODULE-MAP.md`; the directory layout is
`PROJECT-STRUCTURE.md`.

| Module | Capability | Requirement group |
| :--- | :--- | :--- |
| `identity` | Accounts, credentials, sessions, role guards | `FR-AUTH-001`–`FR-AUTH-007`, `FR-ADMIN-001`, `FR-ADMIN-002` |
| `classes` | Classes, join codes, enrollments | `FR-CLASS-001`–`FR-CLASS-007` |
| `learning` | Modules, objectives, sections, authoring and publication | `FR-LEARN-001`–`FR-LEARN-007` |
| `simulation` | Deterministic engine and simulation harness | `FR-SIM-001`–`FR-SIM-010`, `FR-EXTRA-004` |
| `assessment` | Items, assessments, attempts, scoring, review | `FR-ASSESS-001`–`FR-ASSESS-010` |
| `ai-core` | Provider adapters, prompt registry, call log, quotas, retrieval client | `FR-AI-001`, `FR-AI-002`, `FR-AI-003`, `FR-AI-011`, `FR-AI-012`, `FR-AI-013`, `FR-AI-014` |
| `ai-feedback` | Diagnostic evaluation, persistence, remedial set proposal | `FR-AI-004`, `FR-AI-005`, `FR-AI-006`, `FR-AI-010` |
| `ai-tutor` | Tutor context assembly, streaming, assessment guardrail | `FR-AI-007`, `FR-AI-008`, `FR-AI-009` |
| `analytics` | Progress, heatmap, activity log, CSV export | `FR-ANALYTICS-001`–`FR-ANALYTICS-005` |
| `engagement` | Notes, flashcards, badges | `FR-EXTRA-001`–`FR-EXTRA-003` |
| `notifications` | Three-event notification records | `FR-NOTIF-001`–`FR-NOTIF-003` |
| `admin` | Master data, CP mapping, usage view | `FR-ADMIN-003`, `FR-ADMIN-004` |

## 7. Deterministic Simulation Boundary

The engine is the only place where physics exists. Its contract:

- Input: a typed parameter object per simulation, already validated and clamped by the harness.
- Output: a typed result containing every displayed quantity, each traceable to one formula
  identifier, plus the state flags the animation layer reads (tripped, overheated, burnt).
- Purity: no clock, no randomness, no I/O; identical input yields identical output, which is
  what makes `FR-SIM-001` testable and `NFR-PERF-002` achievable (the animation layer only
  interpolates, it never recomputes).
- Units: SI internally; display formatting happens in the component, never in the engine.
- Standards: IEC 60062 colour bands and PUIL ampacity and voltage-drop rules are encoded as
  explicit tables inside the engine. Clause numbers are not cited in code or documentation until
  the school supplies the official references (`BLK-001`).

The rendering layer (`FR-SIM-006`) subscribes to engine results with Motion and SVG. Canvas is
reserved for scenes whose particle count would exceed the SVG budget; that exception is
recorded in ADR-0007 and requires an approved change to use it.

## 8. AI Subsystem

### 8.1 Structure

| Component | Responsibility |
| :--- | :--- |
| Provider registry | Resolves the configured provider adapter; nothing else knows a provider name |
| Adapter | Implements `generateObject`, `streamText` and `embed` over one provider SDK |
| Prompt registry | Versioned prompt templates; a change creates a new version (`FR-AI-012`) |
| Context builder | Assembles module text, simulation snapshot, weak topics under a token budget |
| Retriever | Cosine search over `material_chunks` restricted to approved sources (`FR-AI-003`) |
| Validator | Schema validation, length caps, markup stripping, and numeric cross-check (`FR-AI-011`) |
| Quota guard | Pre-call counter check per student and per class (`FR-AI-013`) |
| Call log | Provider, model, prompt version, token counts, latency, outcome (`NFR-OBS-001`) |

### 8.2 Numeric cross-check

Feedback input carries the computed score, per-item correctness and the diagnosis of each chosen
distractor. The validator extracts every number that appears in the generated narrative and
rejects the response if a number is presented as a computed result and is absent from the input
set. A rejected response is never stored; the fallback of §8.5 runs instead.

### 8.3 Tutor guardrail

Before context assembly, `ai-tutor` asks `assessment` whether an attempt is open for that
student. If one is, the request is routed to a restricted prompt that may explain concepts and
give hints but must not name an option or reveal a key (`FR-AI-009`); the refusal or answer is
logged with the attempt identifier.

### 8.4 Retrieval

Chunks are created at module publication time from teacher-approved material and stored with
their embedding, module identifier and topic tag. Retrieval filters by topic tag first, then
ranks by cosine distance, returning at most five chunks; the returned identifiers are persisted
with the response so `SM-03` can be measured.

### 8.5 Failure and fallback

| Failure | Behaviour |
| :--- | :--- |
| Provider timeout or 5xx | One retry with a shorter context; then template feedback marked as generated without AI (`FR-AI-014`) |
| Schema validation failure | No retry on the same prompt version; fallback, and the failure is counted against `SM-02` |
| Quota exceeded | Request refused before the provider call with a distinct limit response (`FR-AI-013`) |
| Retrieval empty | Answer restricted to module text already on the page, or a refusal to answer beyond it |

## 9. Assessment Integrity

1. Question serialization for an open attempt omits `is_correct` and `distractor_diagnosis`; the
   omission is enforced by the query projection, not by the component (`NFR-SEC-002`).
2. The attempt carries `started_at`, `expires_at` and a status; submission is idempotent on the
   attempt identifier (`FR-ASSESS-009`).
3. Scoring is one function over stored answer rows; the score column is written once and read
   afterwards (`FR-ASSESS-006`, `NFR-DATA-001`).
4. Review reveals keys only when the assessment is closed for the class (`FR-ASSESS-007`).
5. The tutor guardrail of §8.3 depends on the same attempt status, so the two features cannot
   disagree about whether an attempt is open.

## 10. Security Architecture

| Control | Design |
| :--- | :--- |
| Authentication | Better Auth credential sessions; student identifier is username/NISN, not email (ADR-0004) |
| Session transport | HttpOnly, Secure, SameSite=Lax cookie; server-side session record; revocation on logout (`FR-AUTH-004`) |
| Session lifetime | Student 30 days, teacher 7 days, admin 8 hours; values are configuration, not constants in code |
| Authorization | `requireRole` plus an ownership predicate called inside each module function, never in the component (`FR-AUTH-005`) |
| Answer keys | Projection-level exclusion, plus review gating by assessment state |
| Secrets | Read only in `platform/config`; `server-only` marker; no `NEXT_PUBLIC_` provider variable exists (`NFR-SEC-001`) |
| Input validation | Zod schema at every boundary: server action, route handler, and prompt input |
| Abuse limits | Login throttle (`FR-AUTH-007`), AI quota (`FR-AI-013`), export rate limit |
| Logging hygiene | Identifiers and timings only; no answer text, no chat content, no credential material |

## 11. Error Handling and Observability

Every failure is an `AppError` with a stable machine code; the HTTP mapping is central, so
handlers never construct ad-hoc responses.

| Code | HTTP | User-visible behaviour |
| :--- | :--- | :--- |
| `AUTH_REQUIRED` | 401 | Redirect to sign-in |
| `FORBIDDEN` | 403 | Indonesian access-denied page |
| `NOT_FOUND` | 404 | Indonesian not-found page |
| `VALIDATION_FAILED` | 422 | Field-level messages from the schema |
| `CONFLICT` | 409 | Conflict message, for example a duplicate class code |
| `RATE_LIMITED` | 429 | Retry hint in Indonesian |
| `ASSESSMENT_CLOSED` | 409 | Attempt closed notice |
| `AI_UNAVAILABLE` | 503 | Deterministic result plus fallback notice |
| `INTERNAL` | 500 | Generic failure with a request identifier |

Logs are single-line JSON with `requestId`, `route`, `userId`, `role`, `outcome` and
`durationMs`. AI calls additionally write a row with provider, model, prompt version, token
counts, latency and outcome (`NFR-OBS-001`). A request identifier is shown to the user on a 500
so a report can be traced without exposing internals.

## 12. Performance and Delivery Tactics

| Tactic | Target |
| :--- | :--- |
| Server rendering of module and list pages; no client fetch on first paint | `NFR-PERF-001` |
| Simulation bundle loaded on interaction, engine code split per simulation | `NFR-PERF-001`, `NFR-PERF-002` |
| Engine result memoized per parameter set; animation interpolates only | `NFR-PERF-002` |
| Inline SVG icons and diagrams; no icon web font, no background video | `NFR-PERF-001` |
| Streaming tutor response with first token target 3 s p95 | `NFR-PERF-003` |
| Published module content cached until the next publication event | `NFR-PERF-001`, `FR-LEARN-006` |

## 13. Data Ownership (Summary)

Ownership is disjoint: one module writes each table. `analytics` and `admin` read other modules'
data through service functions, never by joining across ownership boundaries. The definitive
assignment is `MODULE-MAP.md`; the physical schema is designed in stage 3.

## 14. Deployment and Environments

One Vercel project, three Neon branches (`dev`, `staging`, `prod`), migrations applied before
each deployment by `drizzle-kit`, environment variables injected per environment and never
committed. Rollback is a Vercel redeploy plus a forward-only corrective migration; destructive
migrations require an ADR.

## 15. Risks and Mitigations

| Risk | Impact | Mitigation |
| :--- | :--- | :--- |
| Provider outage during a lesson | Feedback and tutor unavailable | Template fallback, deterministic result always shown (`FR-AI-014`) |
| AI cost overrun | Project budget exhausted | Per-student and per-class quotas, usage view (`FR-AI-013`, `FR-ADMIN-004`) |
| Answer key leakage through serialization | Assessment invalid | Projection-level exclusion plus review gating (§9) |
| Simulation frame budget on low-end phones | `NFR-PERF-002` breached | Pure engine, memoized results, animation-only re-render, Canvas escape hatch |
| School network slower than assumed | `NFR-PERF-001` breached | Server rendering, small bundles, no client-side data fetch |
| Curriculum document arrives late | Modules ship with provisional codes | CP rows are data; replacement is a data update, not a code change (`BLK-001`) |
| Student PIN forgotten | Student locked out | Admin and teacher reset with forced change (`FR-AUTH-006`, `FR-ADMIN-002`) |

## 16. ADR Index

| ADR | Decision | Decision status |
| :--- | :--- | :--- |
| `adr/ADR-0001-server-first-app-router.md` | Server-first rendering with role-scoped route groups | Accepted (baseline) |
| `adr/ADR-0002-drizzle-neon.md` | Drizzle ORM on the Neon serverless driver with pooling | Accepted (baseline) |
| `adr/ADR-0003-mutation-transport.md` | Server actions for UI mutations, route handlers for streaming and export | Accepted at G2 (2026-12-05) |
| `adr/ADR-0004-authentication.md` | Better Auth with username/NISN credentials for students | Accepted at G2 (2026-12-05) |
| `adr/ADR-0005-ai-provider-abstraction.md` | Adapter registry and prompt registry behind one interface | Accepted at G2 (2026-12-05) |
| `adr/ADR-0006-rag-pgvector.md` | pgvector retrieval inside Neon, authoring-time embeddings | Accepted at G2 (2026-12-05) |
| `adr/ADR-0007-simulation-engine.md` | Framework-free pure engine; Motion and SVG rendering | Accepted at G2 (2026-12-05) |
| `adr/ADR-0008-authorization-model.md` | Application-layer guards and ownership predicates; RLS deferred | Accepted at G2 (2026-12-05) |
| `adr/ADR-0009-notifications.md` | In-app notification rows, no external queue in v1 | Accepted at G2 (2026-12-05) |

## 17. Traceability

| Subsystem | Requirements |
| :--- | :--- |
| Identity and sessions | `FR-AUTH-001`–`FR-AUTH-007` |
| Classes and enrollment | `FR-CLASS-001`–`FR-CLASS-007` |
| Learning content | `FR-LEARN-001`–`FR-LEARN-007` |
| Simulation | `FR-SIM-001`–`FR-SIM-010`, `FR-EXTRA-004` |
| Assessment | `FR-ASSESS-001`–`FR-ASSESS-010` |
| AI | `FR-AI-001`–`FR-AI-014` |
| Analytics | `FR-ANALYTICS-001`–`FR-ANALYTICS-005` |
| Engagement | `FR-EXTRA-001`–`FR-EXTRA-003` |
| Notifications | `FR-NOTIF-001`–`FR-NOTIF-003` |
| Administration | `FR-ADMIN-001`–`FR-ADMIN-004` |
| Non-functional | `NFR-PERF-001`–`NFR-PERF-003`, `NFR-SEC-001`, `NFR-SEC-002`, `NFR-A11Y-001`, `NFR-COMPAT-001`, `NFR-OBS-001`, `NFR-DATA-001` |

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-05