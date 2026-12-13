# C00-01 — Repository Scaffold Evidence Report

Stage: 5 — Implementation (chapter record, not a milestone closure report)
Scope: the evidence produced by chapter C00-01 of milestone M00 (`IMPLEMENTATION-PLAN.md` §3,
`TASK-BREAKDOWN.md` T00-001) on 2026-12-14, the deviations from the approved plan, and the
findings that affect the next chapters. It does not close M00: C00-02 and C00-03 remain open
and the closure report of the milestone belongs to prompt 14.
Related: `docs/10-tasks/milestones/M00/IMPLEMENTATION-PLAN.md`, `CHAPTER-MAP.md`,
`TEST-PLAN.md`, `RISKS-AND-BLOCKERS.md`, `docs/10-tasks/IMPLEMENTATION-LOG.md` entry L-001,
`PROJECT-STATUS.md` §6.

## 1. Environment

| Item | Value |
| :--- | :--- |
| Node | v24.13.1 (`npm` 11.8.0); pinned by `.nvmrc` (`24`) and `package.json` `engines` (`>=24.0.0 <25`) |
| Package manager | npm, exact versions in `dependencies`/`devDependencies`, `package-lock.json` generated and kept |
| OS of the session | Windows 10 x64 (paths are normalised in the repository, not in the results below) |
| Starting state | no `package.json`, no `app/`, no `platform/`, no TypeScript configuration; `modules/` and `tests/unit/engine/` present from the M03 session |

## 2. Files Delivered

| Path | Role |
| :--- | :--- |
| `package.json`, `package-lock.json`, `.nvmrc` | toolchain pins, scripts (`dev`, `build`, `start`, `lint`, `typecheck`, `test`, `test:unit`, `test:integration`, `test:e2e`, `db:generate`, `db:migrate`), Node 24 `engines`, `"type": "module"` |
| `tsconfig.json` | strict, `allowImportingTsExtensions`, `@/*` → repository root, Next plugin |
| `next.config.ts` | `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`, CSP `frame-ancestors 'none'` |
| `postcss.config.mjs`, `eslint.config.mjs` | Tailwind 4 PostCSS plugin; flat ESLint config on `eslint-config-next` + `typescript-eslint`, `no-explicit-any` as an error |
| `app/globals.css` | the token layer: `@theme` type scale, breakpoints, radius, shadow and easing; `:root` palette and duration tokens; colour aliases; reduced-motion collapse; desktop type scale ≥ 900 px |
| `app/layout.tsx`, `app/page.tsx` | `lang="id"`, Indonesian metadata, one `h1`, one `Card`, two disabled `Button`s |
| `components/ui/cn.ts`, `button.tsx`, `card.tsx` | `cn` (clsx + twMerge); CMP-01 Button (`primary`/`secondary`/`quiet`/`danger`, `sm`/`md`/`lg`, `asChild`, `loading`); CMP-12 Card (`flat`/`raised`/`interactive`, `asChild`) — shadcn API, hand-written variants |
| `components.json` | shadcn CLI aliases (`components/ui`, `utils` → `components/ui/cn`) |
| `drizzle.config.ts`, `vitest.config.ts`, `playwright.config.ts` | Drizzle (postgresql, `platform/db/schema/*.ts` → `platform/db/migrations`), Vitest (one runner for `node:test`-style and Vitest suites, `@/` alias, `server-only` stub), Playwright (`desktop-chrome` + `mobile-chrome`) |
| `platform/config/env.ts`, `platform/errors/app-error.ts`, `platform/obs/logger.ts` | lazy Zod environment parsing with an injectable source; the ten-code `ERROR_CATALOGUE` with the Indonesian user messages of `API-ERROR-HANDLING.md` §2; one-line JSON logger with a closed field set |
| `tests/unit/platform/*.test.ts` (4 files, 12 tests), `tests/integration/import-boundary.test.ts` (1 test), `tests/stubs/server-only.ts` | U-001 (Node pin), U-002 (environment), U-003 (error catalogue), logger contract, I-001 (no `platform/**` → `modules/**`/`app/**` import) |
| `content/modules/.gitkeep`, `tests/e2e/.gitkeep` | empty layout for M14 content and the e2e suite |
| `.gitignore` | added `*.tsbuildinfo`; the environment, `.next/` and report-directory entries were already present |

## 3. Verification Executed

| Check | Command | Result | Status |
| :--- | :--- | :--- | :--- |
| Production build | `npm run build` | exit 0, `✓ Compiled successfully`, `Finished TypeScript`, routes `/` and `/_not-found` prerendered static | PASS |
| Type check | `npm run typecheck` | exit 0, no diagnostics | PASS |
| Lint | `npm run lint` | exit 0, 0 errors, 0 warnings | PASS |
| Full suite | `npm test` | 18 files, 94 tests passed (2.94 s) | PASS |
| Unit only | `npm run test:unit` | 17 files, 93 tests passed | PASS |
| Integration only | `npm run test:integration` | 1 file, 1 test passed | PASS |
| Engine suite on the pre-existing runner | `node --test "tests/unit/engine/**/*.test.ts"` | 81 tests, 81 pass (unchanged by the scaffold) | PASS |
| Playwright config | `npx playwright test --list` | config loaded, `Pixel 7` device resolves (412 × 839), 0 tests (e2e suite empty by design) | PASS |
| Drizzle config | `node -e "import('./drizzle.config.ts')…"` | `dialect: postgresql`, `strict: true`, schema and `out` paths as configured | PASS |
| Production serve | `npm start`, then `GET /` | 200; `content-security-policy: frame-ancestors 'none'`, `referrer-policy`, `x-frame-options: DENY`, `x-content-type-options: nosniff`; CSS bundle 19.8 kB with the generated utilities | PASS |
| Development serve | `npm run dev` on port 3001 | 200 with the same four headers | PASS |
| Rendered DOM | browser tab on the served page | exactly one `h1` ("E-Learning Dasar Listrik", 30 px / 36 px / 700), two disabled buttons 44 px tall with the `disabled` token colours, card radius 12 px, body font the `--font-sans` stack, no horizontal overflow at 1280 px and at 360 px | PASS |

The visual check is a DOM and computed-style inspection plus a captured screenshot; no design
review against the wireframes was performed.

## 4. Deviations from the Approved Plan

| Plan said | Delivered | Reason |
| :--- | :--- | :--- |
| `tailwind.config.ts` with the tokens | `app/globals.css` `@theme` block, no JS config file | Tailwind CSS 4 is CSS-first; `duration` and the `measure` type step of `DESIGN-SYSTEM.md` §2–§6 are not expressible in a JS config. Documentation corrected in `DESIGN-SYSTEM.md` §9 and `PROJECT-STRUCTURE.md` §6; Tailwind is not replaced, so no ADR is required |
| "copy shadcn/ui primitives" | primitives hand-written on the shadcn API with the variants of `COMPONENT-INVENTORY.md` §1 | the CLI was not run (R-002: it needs network access and copies a default palette that §9 forbids). API shape kept: `cva`, `asChild`, `className` merge |
| `utils` at the shadcn default `lib/utils` | `components/ui/cn.ts` | `PROJECT-STRUCTURE.md` §1 has no `lib/`; `components.json` points `utils` there so `shadcn add` keeps working |
| `platform/` skeleton | three files only (`config/env`, `errors/app-error`, `obs/logger`) | `platform/db`, `platform/auth`, `platform/config/limits.ts` belong to M01 |
| `.gitkeep` in `tests/unit` and `tests/integration` | only `tests/e2e/` and `content/modules/` | the first two hold real test files |
| `package.json` without a module type | `"type": "module"` | `vitest.config.ts` was loaded as CommonJS and failed on ESM syntax; the whole tree is TS/ESM, so the package is ESM |
| — | `drizzle-orm` not installed | it is a runtime dependency of M01's data access; `drizzle-kit` (the CLI) is what the scaffold needs. Installing it now would create an unused dependency |

## 5. Findings

| ID | Finding | Action taken |
| :--- | :--- | :--- |
| F-001 | Six strict-TypeScript errors in four M03 test files (`determinism`, `meter`, `resistor`, `tables`): `node --test` strips types without checking them, so the M03 suite was never type-checked | fixed annotation-only (union `run` return, `as MeterMode`, `as unknown as BandSet`, typed `Object.entries`); engine suite re-run 81/81 and `npm test` 94/94 |
| F-002 | Two unused-symbol lint warnings in `domain.test.ts` and `snapshot.test.ts` | removed the unused import and interface |
| F-003 | The homepage rendered no `h1` (`CardTitle` is an `h3`), found only by inspecting the served page | `app/page.tsx` uses an `h1` with `text-h1`; `CardTitle` keeps its card-scoped `h3` role |
| F-004 | `tests/unit/platform/node-pin.test.ts` is the only guard that the engines pin and `.nvmrc` agree; a developer on Node 22 fails it before any other symptom | documented as the U-001 record in `DEPLOYMENT.md` §1 |
| F-005 | `PROJECT-STATUS.md` §4 opens a paragraph mid-sentence ("data rather than assumptions: …") | left untouched — pre-existing in the repository, outside this chapter |
| F-006 | `tsconfig.tsbuildinfo` was committed in `b246088`, before this chapter; an ignore rule cannot untrack it, and every `npm run build` leaves `next-env.d.ts` modified | ignore rule added for `*.tsbuildinfo`; untracking awaits the human: `git rm --cached tsconfig.tsbuildinfo`. `next-env.d.ts` stays tracked (Next regenerates it on each build) |

## 6. Open Work

| Item | Owner chapter |
| :--- | :--- |
| `.env.example`, footer audit, prompt-file integrity check | C00-02 |
| `.github/workflows/ci.yml` (`npm ci`, `typecheck`, `lint`, `test:unit`, `build`) | C00-03 |
| shadcn CLI verification (R-002 evidence) | C00-02 or the first chapter that adds a primitive |
| `drizzle-orm` and `platform/db` wiring | M01 |
| M03 UI chapters C03-03..C03-05, e2e, frame trace | M03 follow-up, now unblocked |

---

Status: DRAFT
Owner: Research Student
Last Updated: 2026-12-14