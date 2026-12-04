# Tech Stack

Stage: 2 — Architecture
Rule: every entry is either the approved baseline from `AGENTS.md` §3 or carries an explicit
justification and an ADR. A new runtime dependency requires an approved ADR before it is added.

## 1. Stack by Concern

| Concern | Adopted | Basis | Why this choice | Rejected alternative |
| :--- | :--- | :--- | :--- | :--- |
| Application framework | Next.js App Router | `AGENTS.md` §3 | Server components keep first paint on the server for a slow school link; route groups give role-scoped surfaces; server actions remove a hand-written API layer for forms | Vite SPA (client-side data fetching, worse first paint); Pages Router (older data model) |
| Language | TypeScript, strict mode | `AGENTS.md` §3, §8 | Electrical formulas and scoring must be type-checked; the simulation engine's correctness relies on precise types | JavaScript (no compile-time contract at the engine boundary) |
| Styling | Tailwind CSS | `AGENTS.md` §3 | Utility classes keep the bundle small and the design consistent without a runtime CSS-in-JS cost | CSS-in-JS runtime (extra client cost) |
| Component primitives | shadcn/ui | `AGENTS.md` §3 | Components are copied into the repository, so accessibility fixes and physics-adjacent controls stay auditable and themeable | Closed component library (vendor lock, harder a11y patching) |
| Database | Neon PostgreSQL | `AGENTS.md` §3 (mandatory) | Managed Postgres with pooling and branching; `pgvector` removes a second datastore for RAG | Self-managed Postgres (operations cost); document database (no relational integrity for enrollment and scoring) |
| ORM and migrations | Drizzle ORM | `AGENTS.md` §3 | Typed SQL-shaped queries, explicit migrations, works with the Neon serverless driver | Prisma (heavier engine, less direct SQL control); raw SQL only (no typed schema) |
| Authentication | Better Auth | `AGENTS.md` §3 | Session and credential handling without building session cryptography; supports additional credential fields needed for username/NISN login | Auth.js (custom credential flow still required); hand-rolled sessions (unacceptable risk) |
| AI access | Vercel AI SDK or compatible provider adapters | `AGENTS.md` §3 | One streaming and structured-generation surface across providers, which is what the adapter interface needs | Direct per-provider SDK calls at call sites (violates `FR-AI-001`) |
| Retrieval | `pgvector` in Neon | `AGENTS.md` §3 (RAG), Resume §2 | Embeddings live beside the content they index; no extra service, no extra credential, one backup story | External vector database (second dependency and cost); full-text search only (weaker semantic recall) |
| Motion | Motion (`motion/react`) | `AGENTS.md` §3, Resume §2 | Declarative animation tied to state, which keeps the engine out of the render loop | Manual `requestAnimationFrame` everywhere (more code, same result) |
| Simulation rendering | SVG with React; Canvas as a bounded exception | `AGENTS.md` §3, ADR-0007 | SVG is inspectable, printable and accessible; Canvas only where particle counts exceed the SVG budget | Canvas-only (loses semantics and text access); WebGL (unnecessary complexity) |
| Math typesetting | KaTeX | Resume §7 | Teacher and student formulas must render identically server-side and in the feedback text | Image-based formulas (not searchable, not accessible) |
| Validation | Zod | `AGENTS.md` §3 | One schema validates the server-action boundary, the provider response and the prompt input | Ad-hoc validators (drift between boundaries) |
| Unit and integration tests | Vitest | `AGENTS.md` §3 | Fast, TypeScript-native, works with the pure engine as a plain module | Jest (slower, more configuration) |
| End-to-end tests | Playwright | `AGENTS.md` §3 | Drives the real browser for the student path and simulation interactions | Cypress (weaker multi-tab and mobile emulation story) |
| Hosting | Vercel | `AGENTS.md` §3 | Native Next.js runtime, per-request scaling, preview deployments per change | Self-hosted Node (operational burden for a thesis project) |

## 2. Version Policy

1. Runtime and library versions are pinned in the lockfile at first installation; the
   architecture assumes App Router with React Server Components and does not depend on a
   specific minor version.
2. Node.js is pinned to one active LTS major in `package.json` engines and in the Vercel project
   setting; the exact major is chosen at first installation and recorded in the deployment
   document of stage 8.
3. Browser support is fixed by `NFR-COMPAT-001`: Chrome and Edge 120 or newer, Android Chrome
   120 or newer. No transpilation target older than that baseline is promised.
4. Upgrading a major version of Next.js, Drizzle, Better Auth or the AI SDK requires an ADR,
   because each can change route, query or provider semantics.

## 3. Dependency Rules

| Rule | Reason |
| :--- | :--- |
| No dependency may be added to `modules/simulation/engine` | The engine must stay framework-free and testable (`FR-SIM-001`) |
| A UI component library beyond shadcn/ui requires an ADR | Prevents two component conventions in one codebase |
| A state management library beyond React state and URL state requires an ADR | Server rendering already carries most state; client stores are usually unnecessary |
| An ORM or query builder other than Drizzle is not permitted | `AGENTS.md` §3 |
| An authentication library other than Better Auth is not permitted without an ADR | `AGENTS.md` §3 |
| A second database or an external vector store requires an ADR | Two stateful systems double the operational and backup surface |
| Any package that reads environment variables at import time must be server-only | `NFR-SEC-001` |

## 4. Secrets and Configuration

| Variable class | Examples | Client-visible | Notes |
| :--- | :--- | :--- | :--- |
| Database | pooled and direct Neon connection strings | no | Direct connection used only by migrations |
| Authentication | Better Auth secret and base URL | no | Rotating the secret invalidates all sessions |
| AI provider | per-provider API keys, default model identifiers, provider selector | no | Provider selection is configuration, not code (`FR-AI-002`) |
| Feature limits | login throttle values, session lifetimes, AI quotas | no | Quotas are enforced server-side (`FR-AI-013`) |
| Public build values | application name, public base URL | yes | No secret may ever be prefixed for client exposure |

`NEXT_PUBLIC_`-style exposure of a provider key is a defect, not a configuration option
(`NFR-SEC-001`).

## 5. Technology Risks

| Risk | Consequence | Mitigation |
| :--- | :--- | :--- |
| Serverless cold start on the school link | First request slower than `NFR-PERF-001` allows | Server-rendered pages cached at the edge; measured at `SM-08` before acceptance |
| Neon connection limits under a class-wide burst | Failed queries during a lesson | Pooled connection string, short transactions, no long-lived client |
| Provider SDK breaking change | Adapter compile failure | One adapter per provider, version pinned, upgrade behind an ADR |
| `pgvector` index growth | Slower retrieval as material grows | Chunk cap per module, topic-filtered queries, index rebuilt on publication |
| Client bundle growth from Motion and KaTeX | `NFR-PERF-001` risk | Route-level splitting; KaTeX and simulation loaded only on pages that need them |

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-05