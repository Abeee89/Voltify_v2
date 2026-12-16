# M03 — Dependency Map

Milestone: M03 — Simulation Engine
Purpose: what M03 consumes from prior milestones and from its own chapters, and what later
milestones consume from M03. Dependencies follow `MILESTONE-ROADMAP.md` §6 (depends on M02) and
`docs/02-architecture/adr/ADR-0007` (deterministic boundary).
Related: `IMPLEMENTATION-PLAN.md`, `CHAPTER-MAP.md`, `TASK-BREAKDOWN.md`, `TEST-PLAN.md`,
`docs/02-architecture/MODULE-MAP.md` §1–§4, `docs/04-api/API-SPEC.md` §6, §12,
`docs/03-data/DATA-DICTIONARY.md` §5, §8.

## 1. Inbound (M03 consumes)

| Dependency | Source | Consumed by | Notes |
| :--- | :--- | :--- | :--- |
| App Router scaffold, Tailwind, `components/ui/*`, Vitest, Playwright | M00 C00-01 (2026-12-14) | C03-03, C03-04, C03-05 | the UI chapters were deferred to this scaffold; `playwright.config.ts` runs one worker |
| `requireRole`, `requireSessionActor`, the actor type | M01 C01-02 (`modules/identity`) | C03-05 (`recordAttempt`, `getSimulationForStudent`), C03-03 (page access) | server-side RBAC; uniform `FORBIDDEN`/`NOT_FOUND` per `AUTH-RBAC.md` §5 |
| `classes.isEnrolled(studentId, classId)` | M01 C01-04 (`modules/classes`) | C03-05 (enrollment guard), C03-03 (page guard added at C03-05) | shared predicate; no second enrollment check is written |
| Drizzle client + migration runner + `drizzle-kit` | M01 C01-01 (`platform/db`) | C03-05 (schema + migration `0003_*`) | M03 tables extend the same client |
| Seed runner and the demo tier | M01 C01-05 | C03-05 (catalog rows in the reference tier), C03-04/E2E fixtures | `npm run db:seed:reference`, `npm run db:seed:demo -- --allow-demo-host --reset-demo` |
| `learning_modules` table | M02 C02-01 | C03-05 (`simulation_attempts.module_id` FK) | absent until M02 lands — R-301: C03-05 records `BLOCKED (M02 C02-01)`, no stub table, no fake FK |
| Design tokens, Motion, the CMP-09 native control | M00 (`app/globals.css` `@theme`), `DESIGN-SYSTEM.md` §6 | C03-03 (CMP-41 over CMP-09, animations), C03-04 | motion only interpolates between engine results |
| Accepted engine, harness and the 81-test suite | C03-01/C03-02 (G4 2026-12-07) | C03-03 (registry, corrections), C03-04, C03-05 (version constant) | the corrections of T03-018 are the only edits to those files |

## 2. Intra-M03 (chapter → chapter)

| Dependency | Required by | Provides |
| :--- | :--- | :--- |
| C03-01/C03-02 → C03-03 | C03-03 | clamp, compute, `toSnapshot`, `engineVersion`, types |
| C03-03 → C03-04 | C03-04 | `SimulationHarness`, `ParameterControl`, `FormulaPanel`, the registry, the page shell |
| C03-01/C03-02 → C03-05 | C03-05 | `engineVersion` as the catalog version source |
| C03-03 ↔ C03-05 | both | `registry.ts` is the single key source for the page and for the catalog seed; C03-05 adds the catalog read (enablement, version) and the enrollment guard to the C03-03 page |
| C03-04 → C03-05 | C03-05 | the meter and wiring keys are on the page before `recordAttempt` can be exercised end to end |
| T03-018 (C03-03) → C03-04 | C03-04 | the meter range clamp the `MeterScene` range select depends on |

## 3. Outbound (later milestones consume)

| Dependency | Consumer | Notes |
| :--- | :--- | :--- |
| `components/simulation/SimulationHarness` (CMP-39) | M02 `C02-04` (inline module embed, FR-LEARN-004) | the embed honors the declared contract: snapshot ≤ 8 KB, parameter state survives the deep link |
| `modules/simulation/index.ts` exports `BOUNDARIES`, `SNAPSHOT_MAX_BYTES`, `snapshotBytes`, `engineVersion` | M07 `T07-005` (snapshot handoff), `T07-004` (tutor panel) | M03 verifies the payload contract only (U-317); the control is M07's |
| The E-305 frame trace and its method | M11 `T11-002` (frame-trace regression gate) | M03 records the dev-build trace; the device-farm gate is M11's |
| The E-302/E-303 accessibility evidence | M12 (WCAG audit, `NFR-A11Y-001`) | keyboard sweep, live-region throttle, mode announcement |
| The eight catalog rows and `simulation_attempts` history | M14 `T14-002` (reference seeds), M08 (progress projection reads attempts) | the catalog stays data-driven; a changed engine bumps the row, never the key |

## 4. Verification Gate

- C03-01/C03-02 cannot be reopened by any chapter; T03-018 may only edit the three named places and
  must leave the 13 existing engine test files unchanged and green.
- C03-03 cannot exit before U-313..U-318 and E-301..E-304 pass for the six keys it ships.
- C03-04 cannot exit before E-302 covers both scenes and E-305 records the trace (or records its
  limit and `PARTIAL` reason).
- C03-05 cannot exit before the migration applies to the disposable branch and U-319, U-320,
  I-303..I-307 and E-306 pass; if M02 `C02-01` has not landed, it exits `BLOCKED (M02 C02-01)`
  without creating a stub table.
- M03 as a milestone cannot close before every id of `TEST-PLAN.md` §1 is green or recorded with
  its owner, and G4 is signed for the whole milestone.

---

Status: DRAFT
Owner: Research Student
Last Updated: 2026-12-16
