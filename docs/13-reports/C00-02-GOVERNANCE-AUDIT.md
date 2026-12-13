# C00-02 — Governance Skeleton Audit

Stage: 5 — Implementation (chapter record, not a milestone closure report)
Scope: the audit required by chapter C00-02 of milestone M00 (`TASK-BREAKDOWN.md` T00-002):
the six governance documents, the nineteen read-only workflow prompts, environment-file
hygiene, and the committed `.env.example`. It records what was verified, what was changed, and
the findings that belong to other documents.
Related: `docs/00-governance/DOCUMENTATION-STANDARDS.md` §6–§7, `GOVERNANCE.md`,
`docs/12-deployment/ENVIRONMENT-VARIABLES.md` §1–§2, `docs/10-tasks/milestones/M00/TEST-PLAN.md`
(U-004, I-002), `docs/10-tasks/IMPLEMENTATION-LOG.md` entry L-002, `PROJECT-STATUS.md` §6.

## 1. Governance Documents

| Document | Status | Last Updated | Footer triple |
| :--- | :--- | :--- | :--- |
| `BLOCKERS.md` | APPROVED | 2026-12-05 | present |
| `DOCUMENT-TEMPLATES.md` | APPROVED | 2026-12-05 | present |
| `DOCUMENTATION-STANDARDS.md` | APPROVED | 2026-12-05 | present |
| `GOVERNANCE.md` | APPROVED | 2026-12-05 | present |
| `PROJECT-STATUS.md` | APPROVED | 2026-12-14 | present |
| `REPOSITORY-AUDIT.md` | APPROVED | 2026-12-05 | present |

Six of six present, each with an `h1` title, the horizontal rule and the
`Status` / `Owner` / `Last Updated` triple of `DOCUMENTATION-STANDARDS.md` §6. No governance
document was edited by this chapter; `PROJECT-STATUS.md` receives only its M00 record
(T00-002 step 4).

## 2. Workflow Prompts

| Check | Command | Result | Status |
| :--- | :--- | :--- | :--- |
| Nineteen prompt files present | `ls -1 [0-9]*.md` | 19 (`0`, `1`, `2`, `3`, `4`, `5`, `6A`, `6B`, `7`, `8`, `9`, `10`, `11`, `12`, `13`, `14`, `15`, `16`, `17`) | PASS |
| Byte-identical to `HEAD` | `git diff --stat HEAD -- <19 files>` | empty output | PASS |
| `AGENTS.md` untouched by this session | `git diff --stat HEAD -- AGENTS.md` | empty output | PASS |

## 3. Environment-File Hygiene

| Path | Result |
| :--- | :--- |
| `.env` | ignored by `.gitignore:9:.env` (`git check-ignore -q` exit 0) |
| `.env.local` | ignored by `.gitignore:10:.env.*` (exit 0) |
| `.env.production` | ignored by `.gitignore:10:.env.*` (exit 0) |
| `.env.example` | **not** ignored — matched by `.gitignore:11:!.env.example` (exit 1) |
| `git status --porcelain` | no `.env*` file staged or modified; `.env.example` is the only new environment path |

`.env.example` (new, 1012 bytes) lists the eight keys of `platform/config/env.ts` with the local
values of `ENVIRONMENT-VARIABLES.md` §1; `DATABASE_URL` and `AUTH_SECRET` are empty so the
schema still fails fast and names them, and `AI_PROVIDER_API_KEY_<NAME>` is present only as a
commented pattern because the registry of M04 resolves it per provider.

## 4. Tests Added

| ID | File | What it proves |
| :--- | :--- | :--- |
| U-004 | `tests/unit/governance/env-example.test.ts` (4 tests) | the template's key set equals the schema's key set in both directions; both secrets are empty and are exactly the keys `parseEnv` names; the template's non-secret values are the ones `ENVIRONMENT-VARIABLES.md` §1 prescribes for local |
| I-002 | `tests/integration/governance-audit.test.ts` (3 tests) | every governance document and report ends with the footer triple; `git` ignores `.env`, `.env.local`, `.env.production` while the template stays committable |

Both files were added to `docs/10-tasks/milestones/M00/TEST-PLAN.md` §1.

## 5. Findings

| ID | Finding | Owner |
| :--- | :--- | :--- |
| F-101 | 77 milestone-plan files in `docs/10-tasks/milestones/M04…M15/` end with `Status: APPROVED (pending human decision on this proposal)` — a qualifier, not one of the three §6 tokens. No file lacks the block itself | the owning milestone plan or prompt 13; C00-02 must not edit approved plan documents |
| F-102 | the four `docs/09-specifications/*-TEMPLATE.md` files carry `Last Updated: <YYYY-MM-DD>`; §5 allows slot tokens in a template, but §6 states the footer rule without a template exception | `DOCUMENTATION-STANDARDS.md` §6 — a human edit, proposed through `GOVERNANCE.md` |
| F-103 | `.env.example` did not exist before this chapter although T00-002 step 3 and `ENVIRONMENT-VARIABLES.md` §2.3 require it | fixed in this chapter |
| F-104 | `AI_PROVIDER_API_KEY_<NAME>` is documented as a pattern and is deliberately absent from `envSchema`; a provider chapter (M04) must add the concrete names before the first live call | M04 |
| F-105 | a strict footer scan over all 203 documents under `docs/` reports 81 non-conforming files (77 qualified status, 4 templates) and 122 conforming; the test therefore scans the six governance documents and the reports, so the known deviation stays visible in this report instead of being suppressed by an allow-list | tracked here; fix at prompt 13 |

## 6. Verification Executed

| Check | Command | Result | Status |
| :--- | :--- | :--- | :--- |
| New tests | `npx vitest run tests/unit/governance tests/integration/governance-audit.test.ts` | 2 files, 7 tests pass | PASS |
| Full suite | `npm test` | 20 files, 101 tests pass | PASS |
| Type check | `npm run typecheck` | exit 0, no diagnostics | PASS |
| Lint | `npm run lint` | exit 0, 0 problems | PASS |

## 7. Remaining

| Item | Owner chapter |
| :--- | :--- |
| `.github/workflows/ci.yml` running `npm ci`, `typecheck`, `lint`, `test:unit`, `build` | C00-03 |
| Footer normalisation of the 77 milestone-plan files and a template exception in §6 | prompt 13 / human governance change |
| `drizzle-orm`, `platform/db` | M01 |
| Provider key names in `envSchema` | M04 |

---

Status: DRAFT
Owner: Research Student
Last Updated: 2026-12-14