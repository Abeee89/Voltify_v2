# M02 — Test Plan

Milestone: M02 — Learning and Curriculum
Purpose: the test run for M02. It follows `docs/11-quality/TEST-PLAN.md` §2 (milestone
suite) and §5 (test ID prefixes U-, I-, E-), and maps the roadmap §5 test strategy — unit
(chunking sizes, ordering), integration (publish visibility, enrollment check), e2e
(author → publish → student reads).
Related: `IMPLEMENTATION-PLAN.md` §7, `docs/11-quality/TEST-PLAN.md`,
`docs/11-quality/TEST-STRATEGY.md` §3, §5, `docs/03-data/DATABASE-DESIGN.md` §10–§11,
`docs/02-architecture/adr/ADR-0006`.

## 1. Suite

### 1.1 Unit (U-)

| ID | What | Acceptance |
| :--- | :--- | :--- |
| U-201 | schema rules: `module_objectives.code` format (`TP-\d{2}`), `module_sections.content_type` enum, `cp_mappings.validation_status` transition | schema rejects a bad code/type; a `validated` row without a non-empty official `element` fails |
| U-202 | `reorderSections` set-equality guard | an order array whose ids differ from the module's sections → `VALIDATION_FAILED`; no partial write |
| U-203 | publication completeness gate | module with no objective, no section, or an empty section → `VALIDATION_FAILED` |
| U-204 | chunking sizes: section body → chunk rows | a fixture section yields the expected chunk count with correct `heading_path`, `topic_tag` and non-zero `token_count` |
| U-205 | `student_progress` completion-once rule | a second completion of the same module does not change `completed_at` and writes no second `module_complete` event |

### 1.2 Integration (I-)

| ID | Scenario | Expected outcome |
| :--- | :--- | :--- |
| I-201 | unpublished module invisible to students (RD-LEARN-01 guard) | a `draft`/`archived` module returns `NOT_FOUND` to a student; a published module renders |
| I-202 | enrollment check (FR-CLASS-005): a student not enrolled in the module's class | `NOT_FOUND`; a foreign student on a teacher op returns `FORBIDDEN` (byte-identical to the never-existed response) |
| I-203 | publish visibility: `publishModule` then `listModulesForStudent` | the module appears to enrolled students only after publication, before the next page load (OP-LEARN-06) |
| I-204 | chunk replacement on republication (ADR-0006) | re-publish deletes then inserts chunks exactly once; no duplicate or stale chunk rows |
| I-205 | `material_chunks` never holds unpublished content | archive + publish cycles leave only chunks of currently-published sections |
| I-206 | CP mapping `CONFLICT` on duplicate `(subject_id, cp_code)`; audited | duplicate returns `CONFLICT`; a `validated` transition writes an `audit_logs` row |

### 1.3 E2E (E-)

| ID | Journey | Expected outcome |
| :--- | :--- | :--- |
| E-201 | teacher authors (save meta + section + objective), previews, publishes a module | the draft is invisible to a student; after publish the student sees it (FR-LEARN-006) |
| E-202 | student reads a module: opens objectives, a formula renders via KaTeX, an SVG renders with no external request, navigates sections and marks the last complete once | formula + SVG render; completion bar reflects exactly one completion (FR-LEARN-003, 005) |
| E-203 | simulation embed: a module with a declared simulation exposes one inline harness whose parameter state survives the deep-link transition | inline harness present; state carried to `/siswa/simulasi/<simId>`; the M03 harness honors the declared contract (snapshot ≤ 8 KB) (FR-LEARN-004) |

## 2. Fixtures and Isolation

- Integration and e2e run against a seeded fixture class with fixed identifiers on a
  disposable Neon branch; no run depends on the production branch (`docs/11-quality/TEST-PLAN.md`
  §3). The fixture reuses the M01 demo tier (1 teacher, 2 students, 1 class, subject DDTK).
- Where a window matters (rate limits), the test overrides the clock and asserts the override
  in setup.
- Unit tests are pure-node; chunking (U-204) runs on fixture strings, never the DB.
- E-202 asserts "no external request" by intercepting network in the Playwright route layer.

## 3. Reporting

Each run is captured in the M02 milestone test report in `docs/13-reports/` at closure
(prompt 14) with the PASS/FAIL/PARTIAL/BLOCKED/NOT RUN/DEFERRED vocabulary of
`TEST-STRATEGY.md` §6. A failing test blocks its chapter until green.

## 4. Non-Runs

FR-LEARN-004's engine computation, the pgvector retrieval query and the embedding model
belong to M03/M04 and are recorded `NOT RUN (owning milestone)` in the closure report, never
silently omitted; M02 verifies the declared embed contract surface only. Performance,
accessibility and security suites run in later milestones.

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-07
