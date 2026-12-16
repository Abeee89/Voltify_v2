# Project Structure

Stage: 2 — Architecture
Purpose: the physical layout that implements the layering of `SDD.md` §5 and the modules of
`MODULE-MAP.md`. Paths are the contract for every later implementation chapter.

Square brackets in the tree are Next.js dynamic route segments, not documentation slots.

## 1. Directory Tree

```text
/
├─ playwright.config.ts          e2e runner: one worker, demo dataset, dev server reuse
├─ app/                          routing and entry points only
│  ├─ (public)/                  minimal shell; each route runs its own guard
│  │  ├─ layout.tsx              the centred card shell of the five entry screens
│  │  ├─ actions.ts              OP-AUTH-03 sign-out, shared by every member shell
│  │  ├─ _lib/                   guard helpers (visitor.ts) and the sign-in mode switch
│  │  ├─ masuk/                  sign-in (teacher, admin)
│  │  ├─ siswa/masuk/            student sign-in with username/NISN
│  │  ├─ reset-sandi/            reset link: new secret from a tokenised link (OP-AUTH-05)
│  │  ├─ ganti-sandi/            credential change; the one page a flagged session reaches (OP-AUTH-06)
│  │  └─ gabung/                 class-code join
│  ├─ (student)/siswa/
│  │  ├─ layout.tsx              student shell: navigation, tutor panel mount
│  │  ├─ page.tsx                dashboard and progress summary
│  │  ├─ modul/[moduleId]/       module reading view
│  │  ├─ simulasi/[simId]/       simulation page
│  │  ├─ asesmen/[assessmentId]/ attempt, submit, review
│  │  ├─ umpan-balik/[attemptId]/ AI evaluation view
│  │  ├─ catatan/                notes
│  │  └─ kartu/                  flashcards
│  ├─ (teacher)/guru/
│  │  ├─ layout.tsx
│  │  ├─ kelas/                  class list, roster, join code
│  │  ├─ modul/                  module authoring
│  │  ├─ bank-soal/              question bank
│  │  ├─ asesmen/                assessment builder and results
│  │  ├─ peta/                   misconception heatmap
│  │  └─ ekspor/                 CSV export
│  ├─ (admin)/admin/
│  │  ├─ pengguna/               teacher and student accounts
│  │  ├─ data-master/            academic year, class master
│  │  ├─ kurikulum/              CP mapping
│  │  └─ ai/                     usage and quota view
│  └─ api/
│     ├─ auth/[...all]/route.ts  Better Auth handler
│     └─ v1/
│        ├─ tutor/stream/route.ts
│        ├─ exports/attempts/route.ts
│        └─ health/route.ts
├─ components/
│  ├─ ui/                        shadcn/ui primitives, copied and owned here
│  ├─ auth/                      sign-in, reset, join and change forms; error-notice readers
│  ├─ learning/                  module reader, formula renderer
│  ├─ simulation/                harness, controls, scenes, formula panel
│  ├─ assessment/                question, option, timer, review
│  ├─ tutor/                     floating panel, message list
│  └─ charts/                    heatmap and progress visuals
├─ modules/
│  ├─ identity/{service,schema,policy,throttle,index}.ts
│  ├─ classes/{service,schema,index}.ts
│  ├─ learning/{service,schema,index}.ts
│  ├─ simulation/
│  │  ├─ engine/{resistor,protection,circuit,cable,meter,wiring,power,units}.ts
│  │  ├─ engine/types.ts
│  │  ├─ harness/{clamp,snapshot}.ts
│  │  └─ index.ts
│  ├─ assessment/{service,scoring,schema,policy,index}.ts
│  ├─ ai-core/{registry,prompt-registry,retriever,validator,quota,call-log,index}.ts
│  ├─ ai-feedback/{service,schema,index}.ts
│  ├─ ai-tutor/{service,context,guardrail,index}.ts
│  ├─ analytics/{progress,heatmap,events,export,index}.ts
│  ├─ engagement/{notes,flashcards,badges,index}.ts
│  ├─ notifications/{service,index}.ts
│  └─ admin/{service,schema,index}.ts
├─ platform/
│  ├─ db/{client.ts,schema/,migrations/}   Drizzle schema and generated migrations
│  ├─ db/seed/{connection,namespace,reference,demo}.ts   idempotent seed tiers (SEED-DATA-STRATEGY)
│  ├─ auth/                               Better Auth configuration and credential primitives
│  ├─ ai/{providers/,prompts/}             adapters and versioned prompt templates
│  ├─ config/{env.ts,limits.ts}            validated environment access
│  ├─ obs/{logger.ts,request-id.ts}
│  └─ errors/{app-error.ts,http-map.ts}
├─ content/
│  └─ modules/                             seed content in Markdown per module
├─ tests/
│  ├─ unit/                                engine and scoring fixtures
│  ├─ integration/                         module service tests against a Neon branch
│  └─ e2e/                                 Playwright journeys; support/demo.ts holds the demo accounts
└─ docs/                                   this documentation tree
```

## 2. Naming Conventions

| Artifact | Convention | Example |
| :--- | :--- | :--- |
| Route folder | Indonesian noun, kebab-case | `peta`, `bank-soal` |
| API path | English noun, kebab-case, versioned | `/api/v1/exports/attempts` |
| Module folder | English singular noun | `assessment`, `ai-tutor` |
| Service file | `service.ts` inside the module | `modules/classes/service.ts` |
| Schema file | `schema.ts`, Zod only | `modules/assessment/schema.ts` |
| React component | PascalCase file exporting one component | `components/simulation/FormulaPanel.tsx` |
| Engine file | Lower-case simulation name | `engine/cable.ts` |
| Test file | Suffix `.test.ts` beside the unit, or `tests/e2e/*.spec.ts` | `engine/resistor.test.ts` |
| Database table | snake_case plural | `assessment_attempts` |

## 3. Import Boundaries

| From | Allowed | Forbidden |
| :--- | :--- | :--- |
| `app/**` | `modules/*/index.ts`, `components/**`, `platform/**` | `modules/*` internal paths, another module's tables |
| `modules/<x>/**` | `platform/**`, other modules' `index.ts` | `app/**`, `components/**`, another module's internal path |
| `modules/simulation/engine/**` | its own files only | everything else, including React and Zod |
| `components/**` | `components/**`, types, `modules/simulation/index.ts` (types only) | `platform/db`, `platform/auth`, any service |
| `platform/**` | third-party libraries, `platform/**` | `modules/**`, `app/**` |
| `tests/**` | anything it tests | nothing enforced |

Enforcement: review plus, from stage 8, an import-boundary lint rule. Until the rule exists, the
table above is the review checklist.

## 4. Rendering Conventions

| Surface | Rendering | Reason |
| :--- | :--- | :--- |
| Module reading view | Server component; published content cached until the next publication | `NFR-PERF-001`, `FR-LEARN-006` |
| Simulation page | Server shell plus a client island loaded on demand | `NFR-PERF-002` |
| Assessment attempt | Server shell; client island for the timer and answer state | `FR-ASSESS-005` |
| Tutor panel | Client island mounted in the student layout; streams from a route handler | `FR-AI-007`, `NFR-PERF-003` |
| Teacher tables and heatmap | Server component with URL-driven filters | Simpler, cacheable, shareable views |
| Admin screens | Server components with server-action mutations | No client state needed |

## 5. Test Layout

| Test kind | Location | What it must cover |
| :--- | :--- | :--- |
| Engine unit tests | `tests/unit/engine/` | Every formula with hand-calculated fixtures and boundary values (`FR-SIM-001`) |
| Scoring unit tests | `tests/unit/scoring/` | Exact score for answer sets, idempotent recomputation (`FR-ASSESS-006`) |
| Schema unit tests | `tests/unit/schemas/` | Rejection of invalid payloads at each boundary (`FR-ASSESS-001`) |
| Service integration tests | `tests/integration/` | Ownership predicates, cross-class denial, transactional notification writes (`NFR-SEC-002`) |
| AI contract tests | `tests/integration/ai/` | Adapter interface, schema rejection, fallback path with a stubbed provider (`FR-AI-011`, `FR-AI-014`) |
│| End-to-end journeys | `tests/e2e/` | Join, sign-in, sign-out and reset (`E-101`..`E-104`), against the demo seed tier: `npm run db:seed:demo -- --allow-demo-host` provides the accounts, and `--reset-demo` restores them |

No test in version 1 calls a paid provider. Provider behaviour is exercised through a stub
adapter that implements the same interface.

## 6. Build and Tooling Locations

| Tool | Configuration location |
| :--- | :--- |
| TypeScript | `tsconfig.json`, strict, path alias `@/` to the repository root |
| Tailwind | `app/globals.css` — the `@theme` block (Tailwind CSS 4 is CSS-first; there is no `tailwind.config.ts`), design tokens only |
| Drizzle | `drizzle.config.ts`, migrations in `platform/db/migrations/` |
| Vitest | `vitest.config.ts`, environment split for engine (node) and components (jsdom) |
| Playwright | `playwright.config.ts`, base URL from the environment |

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-14