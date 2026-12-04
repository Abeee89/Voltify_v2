# System Architecture

Stage: 2 — Architecture
Companion to `SDD.md` (rationale and decisions) and `MODULE-MAP.md` (module contracts).
This document describes the structure: what runs where, how the parts talk, who owns which
data, and how the system behaves when a part fails.

## 1. Context

| Actor or system | Interaction | Trust boundary |
| :--- | :--- | :--- |
| Student | Browser session over school network or home connection | Untrusted client; all authorization server-side |
| Teacher | Browser session, same application, teacher route group | Untrusted client; ownership scoped to own classes |
| Admin | Browser session, admin route group | Untrusted client; administrative scope |
| Neon PostgreSQL | Pooled SQL over TLS from the server only | Trusted, credentials server-side |
| LLM provider | HTTPS from the server only, per configured adapter | Trusted for transport, untrusted for content; output is validated |
| Vercel platform | Build, deploy, log sink | Trusted runtime |

Nothing else is a dependency of version 1: no message broker, no object storage, no email
provider, no push service, no third-party analytics.

## 2. Runtime Topology

```mermaid
flowchart TB
    subgraph Client["Browser (untrusted)"]
        Pages[Server-rendered pages]
        Islands[Interactive islands<br/>simulation, tutor, forms]
    end
    subgraph Edge["Vercel edge"]
        Router[Routing and middleware<br/>session cookie presence check only]
    end
    subgraph Server["Vercel Node runtime"]
        RSC[React Server Components]
        Actions[Server actions]
        Handlers[Route handlers]
        Mods[Domain modules]
        Ai[AI core]
    end
    subgraph Data["Neon PostgreSQL"]
        Rel[(Relational tables)]
        Vec[(material_chunks<br/>pgvector)]
    end
    LLM[LLM provider API]

    Client --> Router --> RSC
    Client --> Actions
    Client -->|stream| Handlers
    RSC --> Mods
    Actions --> Mods
    Handlers --> Mods
    Mods --> Ai
    Mods --> Rel
    Ai --> Vec
    Ai --> LLM
```

Middleware performs one cheap check: whether a session cookie is present, to redirect
obviously anonymous traffic. It performs no authorization decision, because middleware cannot
see ownership and a middleware-only check would violate `NFR-SEC-002`.

## 3. Component View

### 3.1 Web application

```mermaid
flowchart LR
    RG1["(public)<br/>sign-in, join"] --> Guard
    RG2["(student)<br/>/siswa/*"] --> Guard
    RG3["(teacher)<br/>/guru/*"] --> Guard
    RG4["(admin)<br/>/admin/*"] --> Guard
    API["/api/v1/*<br/>stream, export, health"] --> Guard
    Guard[Role guard + ownership predicate] --> Services[Module services]
    Services --> DB[(Drizzle client)]
```

| Route group | Surface | Roles | Rendering |
| :--- | :--- | :--- | :--- |
| `(public)` | Sign-in, class-code join, password reset entry | anonymous | Server-rendered forms |
| `(student)` | Modules, simulation pages, assessments, feedback, progress, notes, flashcards | student | Server-rendered, interactive islands |
| `(teacher)` | Classes, roster, module authoring, question bank, assessments, results, heatmap, export | teacher | Server-rendered, interactive islands |
| `(admin)` | Accounts, master data, CP mapping, AI usage | admin | Server-rendered |
| `/api/v1` | Tutor stream, CSV export, health | authenticated by role per handler | Streaming or file response |

Student and teacher surfaces use Indonesian path segments (`/siswa`, `/guru`); resource API paths
are English nouns (`/api/v1/exports/attempts`). This split keeps user-facing URLs readable in
Indonesian while keeping machine contracts stable and language-neutral.

### 3.2 AI core

```mermaid
flowchart TD
    Req[Call site<br/>ai-feedback or ai-tutor] --> Quota{Quota available?}
    Quota -->|no| Limit[RATE_LIMITED response]
    Quota -->|yes| Ctx[Context builder]
    Ctx --> Ret[Retriever<br/>pgvector top-k]
    Ctx --> Prompt[Prompt registry<br/>versioned template]
    Ret --> Adapter
    Prompt --> Adapter[Provider adapter]
    Adapter --> Val{Schema + numeric<br/>+ sanitization}
    Val -->|pass| Persist[(ai_calls, response row)]
    Val -->|fail| Fallback[Template fallback<br/>FR-AI-014]
    Adapter --> Log[(ai_calls)]
    Val --> Log
```

The adapter is the only component that knows a provider exists. Swapping the configured
provider changes one adapter registration, not a call site (`FR-AI-002`).

### 3.3 Simulation

```mermaid
flowchart LR
    UI[Simulation page] --> Harness[Harness<br/>controls + validation]
    Harness --> Engine[Pure engine<br/>typed input to typed result]
    Engine --> Viz[Motion + SVG scene]
    Engine --> Panel[Formula panel<br/>FR-SIM-006]
    Harness -->|snapshot| Tutor[Ask AI about this simulation<br/>FR-SIM-007]
    Harness -->|event| Analytics[Activity log<br/>FR-ANALYTICS-003]
```

## 4. Communication Matrix

| From | To | Mechanism | Synchronous | Failure handling |
| :--- | :--- | :--- | :--- | :--- |
| Browser | Server page | HTTP GET, server rendering | yes | Error boundary, Indonesian error page |
| Browser | Server mutation | Server action (form post) | yes | Field errors or redirect with notice |
| Browser | Tutor stream | HTTP POST with streamed response | yes (streamed) | Streamed fallback message |
| Server | Neon | Drizzle over pooled TLS connection | yes | Retry once on transient connection error, then fail request |
| Server | LLM provider | HTTPS through adapter | yes | Retry once, then fallback (`FR-AI-014`) |
| Server | Observability | Structured log write | no | Log failure never fails the request |
| Analytics module | Other modules | In-process service call | yes | Read failure degrades the view, never blocks assessment |

No component pushes to another out of process. There is no queue, no worker and no scheduled
job in version 1; notification rows are written inside the transaction that causes them
(ADR-0009).

## 5. Data Ownership

| Table group | Owning module | Readers through service functions |
| :--- | :--- | :--- |
| `users`, `sessions`, `accounts`, `login_attempts` | `identity` | `classes`, `admin`, `analytics` |
| `classes`, `class_codes`, `class_enrollments` | `classes` | `identity`, `assessment`, `analytics`, `admin` |
| `academic_years`, `cp_mappings` | `admin` | `learning` |
| `learning_modules`, `module_sections`, `module_objectives` | `learning` | `analytics`, `ai-core` |
| `material_chunks` | `ai-core` | none |
| `assessments`, `questions`, `question_options`, `assessment_attempts`, `student_answers`, `assessment_results` | `assessment` | `ai-feedback`, `analytics`, `notifications` |
| `ai_calls`, `ai_prompts`, `ai_quotas` | `ai-core` | `admin` |
| `ai_evaluations`, `remedial_sets`, `remedial_items` | `ai-feedback` | `analytics`, `notifications` |
| `chat_sessions`, `chat_messages` | `ai-tutor` | `analytics` |
| `learning_events`, `student_progress` | `analytics` | `learning`, `assessment` |
| `notes`, `flashcards`, `flashcard_reviews`, `student_badges` | `engagement` | none |
| `notifications` | `notifications` | none |

Table names are the design intent for stage 3, which owns the physical schema; a rename there is
a schema change, not an architecture change.

## 6. Failure Modes

| Failure | Detected by | System behaviour | Data consequence |
| :--- | :--- | :--- | :--- |
| Neon unreachable | Query throws connection error | Request fails with 500 and a request identifier; retried once | No partial write, transactions roll back |
| LLM provider down | Adapter timeout or 5xx | Deterministic score still shown, template fallback feedback | Evaluation stored with `generated_without_ai = true` |
| LLM output invalid | Schema or numeric check | Response discarded, fallback used | No invalid evaluation is stored |
| Retrieval empty | Zero chunks above threshold | Tutor restricted to page text or refuses | Response stored with zero chunk identifiers, counted in `SM-03` |
| Student loses connection mid-attempt | Heartbeat absent | Attempt remains open until `expires_at`; answers already saved are kept | Server clock decides expiry |
| Duplicate submission | Idempotency key on attempt | Second submission returns the stored result | Score written once |
| Simulation parameter out of range | Harness clamp | Value clamped with visible notice | No persisted state |

## 7. Scalability and Limits

Version 1 serves one school: tens of classes, hundreds of students, a handful of concurrent
lessons. The design therefore optimises for correctness and cost, not horizontal scale:
serverless functions scale by request, Neon scales by connection pooling, and the only
expensive external resource is LLM tokens, which are bounded by quota (`FR-AI-013`). Multi-school
tenancy is explicitly out of scope (`SCOPE.md` §2).

## 8. Extension Points

| Extension | Where it plugs in | Would require |
| :--- | :--- | :--- |
| A second LLM provider | Adapter registration in the provider registry | No call-site change; configuration plus adapter |
| A new simulation | One engine module plus one harness page | Engine tests and a module specification |
| New assessment type beyond MCQ | Assessment type enum plus scoring function | PRD change and `FR-ASSESS-003` revision |
| Email or push notifications | Notification dispatcher behind the existing records | New ADR and a new external dependency |
| Row-level security | Database policies over the same ownership predicates | ADR superseding ADR-0008 |

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-05