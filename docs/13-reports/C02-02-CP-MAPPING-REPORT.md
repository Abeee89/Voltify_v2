# C02-02 — CP Mapping and the Curriculum Page

Stage: 5 — Implementation (chapter record, not a milestone closure report)
Scope: chapter C02-02 of milestone M02 (`CHAPTER-MAP.md` §1) and its task T02-002: `admin.upsertCpMapping`
(OP-ADMIN-06, FR-ADMIN-003) with the `validated`-needs-`element` transition rule and `CONFLICT` on a
duplicate `(subject_id, cp_code)`, the `listCpMappings` read, the `/admin/kurikulum` page with CMP-69
`CpMappingRow` and the `REQUIRING SCHOOL VALIDATION` marker, the `/admin` shell, and the unit and
integration tests that name the chapter. It adds no other admin surface, no seed and no migration, and
closes neither M02 nor any milestone acceptance criterion.
Related: `docs/10-tasks/milestones/M02/{CHAPTER-MAP,IMPLEMENTATION-PLAN,TASK-BREAKDOWN,TEST-PLAN}.md`,
`docs/04-api/API-SPEC.md` §10, §11, §12, `docs/03-data/DATA-DICTIONARY.md` §3,
`docs/05-ux/{COMPONENT-INVENTORY,USER-FLOW}.md`, `docs/09-specifications/{FEATURE,API}-SPEC-CP-MAPPING.md`,
`docs/10-tasks/IMPLEMENTATION-LOG.md` entry L-010.

The prompt `10_Build_Chapter x.md` that opened this session carried an unfilled implementation-scope
placeholder, so the scope was taken from the approved M02 plan set: `CHAPTER-MAP.md` §1 row C02-02 and
`TASK-BREAKDOWN.md` row T02-002.

## 1. Deliverables

| File | State | Content |
| :--- | :--- | :--- |
| `modules/admin/schema.ts` | extended | the OP-ADMIN-06 block: `CP_CODE_MAX_LENGTH` (40), `CP_ELEMENT_MAX_LENGTH` (500), `CP_STATEMENT_MAX_LENGTH` (2000), `VALIDATION_STATUSES`, `VALIDATED_NEEDS_ELEMENT_MESSAGE`, `upsertCpMappingSchema` with its `superRefine` (`validated` requires a non-empty trimmed `element`, issue path `element`) and `type UpsertCpMapping` |
| `modules/admin/service.ts` | extended | `upsertCpMapping` (OP-ADMIN-06): `requireRole(headers, 'admin')`, insert when `id` is absent and update by primary key otherwise, `VALIDATION_FAILED { id }` for a missing row, `CONFLICT { cp_code }` translated from `cp_mappings_subject_code_key`, `VALIDATION_FAILED { subject_id }` from `cp_mappings_subject_id_fkey`, no audit write (F-134); `listCpMappings` and its two result interfaces, grouped by subject, subjects ordered by `code`, rows by `cp_code`; `isForeignKeyViolation` beside `isUniqueViolation` |
| `modules/admin/index.ts` | rewritten | the barrel: the four operations of M01 plus OP-ADMIN-06, the read surface, the transport schemas and the new constants; still free of `server-only` so a unit test can import a schema |
| `components/ui/table.tsx` | new | CMP-19 in the shapes the page needs: `Table` (its own horizontal scroll container), `TableCaption`, `TableHeader`, `TableBody`, `TableRow`, `TableHead` (`scope="col"` by default), `TableCell` |
| `components/ui/textarea.tsx` | new | CMP-04: label, helper, error, `aria-describedby`/`aria-invalid`, auto-grow capped at eight rows |
| `components/ui/select.tsx` | new | CMP-05: the native `<select>` with the same label, helper, error and ARIA wiring; no JS listbox (F-148) |
| `components/admin/cp-mapping-row.tsx` | new | CMP-69: `CpMappingRow` in two layouts (`row` inside CMP-19, `card` for the phone fallback), `VALIDATION_MARKER` as the frozen literal, the status label, the "Belum ada rujukan resmi" replacement text, the edit link |
| `components/admin/cp-mapping-form.tsx` | new | CMP-78 (a new component id): the create/edit form, controlled fields, the status select with its helper sentence, the failure banner with its focus target, `Simpan CP` / `Batal` |
| `app/(admin)/admin/kurikulum/actions.ts` | new | `saveCpMappingAction`: maps the `FormData` to the OP-ADMIN-06 payload (`id: '' → undefined`) inside `runAction`, revalidates and redirects after it returns |
| `app/(admin)/admin/kurikulum/page.tsx` | new | RD-ADMIN-01's curriculum page: `requirePageActor('admin')`, `listCpMappings`, the `?cp=`/`?subject=` reveal (at most one form), one card per subject with CMP-19 above `md` and CMP-69 cards below it, the two empty states |
| `app/(admin)/admin/layout.tsx` | new | the admin shell: container, `Navigasi admin` (Beranda, Kurikulum), `SignOutButton` |
| `app/(admin)/admin/page.tsx` | slimmed | the M01 landing text only; container, navigation and sign-out moved to the layout |
| `tests/unit/admin/cp-mapping-schema.test.ts` | new | **U-201** (administrative half), 15 cases: payload acceptance, trimming, the identifier rules, every length bound, the enum parity with `validationStatus`, the transition rule with an empty and a whitespace-only element, and the field key the service answers |
| `tests/integration/cp-mapping.test.ts` | new | **I-206**, 8 cases: create, duplicate `CONFLICT { cp_code }`, the same code under another subject, the update by `id` to `validated`, `VALIDATION_FAILED { id }` and `{ subject_id }`, `FORBIDDEN` for a teacher, the grouped read, and the absent `audit_logs` table; `describe.skip` without `DATABASE_URL`/`AUTH_SECRET` |
| no migration, no seed, no other screen | — | the schema was C02-01's; `npm run db:generate` answers "No schema changes, nothing to migrate" |

## 2. Decisions

| Decision | Reason |
| :--- | :--- |
| `element` is optional in the payload while the column is `NOT NULL` | `DATA-DICTIONARY.md` §3 makes `element` non-null and a provisional row legitimately has no reference yet (`BLK-001`); the schema trims and allows `''`, and refuses it only for `validated`. The rule lives in the schema rather than in the service so a non-form caller (a seed, T02-010) meets the same gate |
| `CONFLICT` is decided by the unique index, not a pre-read | a pre-read races and cannot see an uncommitted insert; `cp_mappings_subject_code_key` is translated to `CONFLICT { cp_code }` by constraint name in the catch, the same shape `createStaff` uses for `users_email_key` |
| An unknown `subject_id` is `VALIDATION_FAILED`, not `NOT_FOUND` | `API-ERROR-HANDLING.md` §3: a reference the caller named is a field of the payload; `cp_mappings_subject_id_fkey` (23503) maps to `fields.subject_id` |
| No audit row (F-134) | the table exists in no milestone; I-206's audit half is `NOT RUN` rather than faked by writing somewhere else |
| `listCpMappings` is a new read | `RD-ADMIN-01` is a page-load read (`API-SPEC.md` §11), so it adds no JSON contract; it is guarded `admin` and returns every subject, because the page must offer "Tambah CP" for a subject with no rows |
| The form is revealed by the URL (`?cp=`, `?subject=`) | the page stays a server component, the state survives a reload, and at most one form exists, so its field ids stay unique anchors for `ACCESSIBILITY.md` §4 rule 3 |
| `CpMappingForm` is CMP-78, a new id | no inventory row is a create/edit form (`COMPONENT-REGISTRY.md`'s rule adds a variant only when an existing component meets the need); the addition is recorded in the inventory |
| The admin home lost its own container and sign-out | the area has two pages from this chapter on; a second copy of the shell in each page would drift |

## 3. Test Evidence

| Check | Command | Result |
| :--- | :--- | :--- |
| Type checking | `npm run typecheck` | PASS — `tsc --noEmit`, no output |
| Linting | `npm run lint` | PASS — exit 0, 0 errors, 0 warnings (`eslint app components modules platform tests`) |
| Unit tests | `npm run test:unit` | PASS — 32 files, 238 tests (the 15 new cases included; the 13 M01 admin schema cases still green) |
| Integration tests | `npm run test:integration` | PARTIAL — 2 files / 4 tests passed, 5 files / 30 tests skipped; `cp-mapping.test.ts` reports its 8 cases as skipped because this environment has no `DATABASE_URL`/`AUTH_SECRET` (KI-2) |
| U-201 (administrative half) | `npx vitest run tests/unit/admin` | PASS — 2 files, 28 tests |
| I-206 | `npx vitest run tests/integration/cp-mapping.test.ts` | NOT RUN (no database) — 1 file, 8 tests skipped, all eight named in the verbose reporter |
| Schema drift | `npm run db:generate` | PASS — "No schema changes, nothing to migrate" (C02-02 adds no migration) |
| Production build | `npm run build` | PARTIAL — FAIL without environment variables (`DATABASE_URL`, `AUTH_SECRET` at module load, the same condition M01 met); PASS with placeholder values, where `/admin` and `/admin/kurikulum` are built as dynamic routes |
| The page renders a row and its marker | — | NOT RUN — no `DATABASE_URL`, so no session and no read; the page is verified by typecheck and by the successful route build only |

## 4. Findings

| ID | Finding | Resolution |
| :--- | :--- | :--- |
| F-146 | `M02/CHAPTER-MAP.md` §1 row C02-02 attributes the CP `validation_status` transition rule to `U-203`, while `TEST-PLAN.md` §1.1 and `IMPLEMENTATION-PLAN.md` define U-203 as T02-004's publication completeness gate | the two documents that define the suite win: the rule is tested inside U-201 (the administrative half of the same row) and the cell is recorded rather than renumbered |
| F-147 | `listCpMappings` selects `subjects.code`, `name` and `phase` but not `is_active`, so `/admin/kurikulum` renders an inactive subject exactly like an active one | recorded; the read and the row are the places to add the flag when the master screen (C02-03) revises subject state |
| F-148 | CMP-05's inventory row says "native on mobile, listbox on desktop"; only the native `<select>` is built, because a two-option curriculum status gains nothing from a JS listbox | recorded; the inventory row carries the "as built" note |

## 5. Security Notes

- **RBAC on both sides of the render.** `requirePageActor('admin')` decides whether the page renders
  and `requireRole(headers, 'admin')` inside `upsertCpMapping`/`listCpMappings` decides whether the
  data moves; the page guard is not a security boundary (`NFR-SEC-002`).
- **The transition rule is unbypassable by transport.** It sits in `upsertCpMappingSchema`, which every
  caller goes through, instead of in the page or the action; a direct service call from a seed meets
  the same refusal.
- **No HTML reaches the page as markup.** `statement` and `element` are printed as React text nodes, so
  a stored `<script>` renders as characters; the schema does not pretend to sanitise, because nothing
  renders HTML here (C02-04 owns the markdown policy for section bodies).
- **Bounded payloads.** 40/500/2000 characters and a UUID-enum field set; a malformed `id` never
  reaches SQL, and an unknown reference is answered as a field sentence without leaking row existence
  beyond the field name.
- **No audit trail (F-134).** OP-ADMIN-06 is frozen as "audited" and writes no row; the gap is the
  platform's, not this chapter's, and is reported rather than simulated.
- **No rate limit (F-124, F-141).** The frozen contract sets none for OP-ADMIN-06, and no counter
  exists to enforce one.

## 6. Known Issues

- **KI-2 continues:** migration `0003_noisy_blue_blade` is still unapplied (no `DATABASE_URL`), so
  I-206 and the page's runtime behaviour are `NOT RUN` in this checkout. The eight scenarios are
  written and self-skip with their names in the reporter.
- The page cannot be rendered here for the same reason: `/admin/kurikulum` needs a session, a
  session needs `AUTH_SECRET`, and the read needs a database. The build proves the route compiles and
  is dynamic; it proves nothing about the rendered row.
- The admin navigation lists only `Beranda` and `Kurikulum`: `/admin/pengguna`, `/admin/data-master`
  and `/admin/ai` are `SITEMAP.md` §3 rows that M02's later chapters (and C02-03 for the master data)
  own, and a link to none of them exists yet.
- An inactive subject is indistinguishable from an active one on the page (F-147).
- CMP-05 ships as a native element only (F-148).

## 7. Remaining Work

1. Apply `0003_noisy_blue_blade` to a disposable Neon branch, run `npm run test:integration` there so
   I-206 and its seven sibling scenarios execute, and record the page's rendered state (closes KI-2 for
   this chapter and the `NOT RUN` rows above).
2. C02-03: `/admin/data-master` — academic years, subjects and class master data over
   `upsertAcademicYear`/`upsertClassMaster`, which is also where `subjects.is_active` becomes visible
   (F-147) and where the curriculum page could gain its subject picker.
3. C02-04: the student reading view, the renderer and its render-time sanitisation (F-144).
4. C02-05: `material_chunks` chunking, the six seed modules with provisional CP/TP rows, and the
   `learning_events` finding.
5. The audit table (`DATABASE-DESIGN.md` §8) remains the platform gap behind F-126, F-133, F-134,
   F-142 and this chapter's audit half; it needs a milestone, not a chapter.

---

Status: DRAFT
Owner: Research Student
Last Updated: 2026-12-16