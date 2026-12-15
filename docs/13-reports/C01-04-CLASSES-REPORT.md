# C01-04 — Classes: Creation, Join Codes, Enrollment and Roster

Stage: 5 — Implementation (chapter record, not a milestone closure report)
Scope: chapter C01-04 of milestone M01 (`CHAPTER-MAP.md`), its task T01-007, and the files it owns:
`modules/classes/{schema,service,index}.ts`, `tests/unit/classes/class-schema.test.ts`,
`tests/integration/classes-enrollment.test.ts`, `docs/09-specifications/FEATURE-SPEC-CLASSES.md` and
`docs/09-specifications/API-SPEC-CLASSES.md`. It does not close M01: C01-05 (admin lifecycle, sign-in
screens, `/gabung`, seeds) remains, and no M01 acceptance criterion is signed off here. The join
screen that lives at `app/(public)/gabung` is **not** part of this chapter (F-127).
Related: `docs/10-tasks/milestones/M01/{CHAPTER-MAP,IMPLEMENTATION-PLAN,TASK-BREAKDOWN,TEST-PLAN}.md`,
`docs/04-api/{API-SPEC,AUTH-RBAC,API-ERROR-HANDLING}.md` §3, §4, §5, §11, §12,
`docs/03-data/{DATABASE-DESIGN,DATABASE-CONSTRAINTS,DATA-DICTIONARY}.md` §4,
`docs/10-tasks/IMPLEMENTATION-LOG.md` entry L-007.

## 1. Deliverables

| File | State | Content |
| :--- | :--- | :--- |
| `modules/classes/schema.ts` | new | the transport boundary: `createClassSchema`, `updateClassSchema`, `archiveClassSchema`, `issueCodeSchema`, `revokeCodeSchema`, `joinClassSchema`, `addStudentSchema`, `removeStudentSchema`, the shared constants (`CLASS_NAME_MIN_LENGTH` 1, `CLASS_NAME_MAX_LENGTH` 40, `CLASS_CODE_LENGTH` 6, `CLASS_CODE_PATTERN`, `CLASS_CODE_ALPHABET`, `CODE_TTL_MIN_DAYS` 1, `CODE_TTL_MAX_DAYS` 30, `CODE_TTL_DEFAULT_DAYS` 14, `CLASS_STUDENT_IDENTIFIER_PATTERN`) and `classFields(error)` — one Indonesian sentence per field |
| `modules/classes/service.ts` | new | OP-CLASS-01..08 plus the read surface: `createClass`, `updateClass`, `archiveClass`, `issueCode` (with rotate), `revokeCode`, `joinClass`, `addStudent`, `removeStudent`, `listClassesForTeacher`, `getClassForTeacher`, `listRoster`, `isEnrolled`; `mintClassCode()` over the 31-character unambiguous alphabet, `ownedClassWhere(teacherId)` as the single ownership predicate, `loadOwnedClass`, `isUniqueViolation(error, constraint)` (drops through `DrizzleQueryError.cause`), `isUuid`; `server-only` |
| `modules/classes/index.ts` | new | the module's public surface: the eight operations, the four read helpers, `mintClassCode`, the schemas, the constants and the inferred input types. No `server-only` here, so a form may import the shared limits; `service.ts` keeps the marker |
| `tests/unit/classes/class-schema.test.ts` | new | 15 cases: the OP-CLASS-01 payload (trim, bounds, UUIDs, optional `teacher_id`), the UUID-only identifiers of the owner operations, the TTL default/range/text coercion, the `rotate` default, the join code (trim, upper case, length, shape), the roster identifier shape, `mintClassCode` (length, alphabet, 200 distinct draws) and `classFields` ordering |
| `tests/integration/classes-enrollment.test.ts` | new | five scenarios against the disposable branch, self-skipping without `DATABASE_URL`/`AUTH_SECRET`: OP-CLASS-01/02/04/05, OP-CLASS-06 with **I-109**, **I-108** with the archived and student halves, OP-CLASS-07/08 with FR-CLASS-003/005, and OP-CLASS-03 with the administrator path (F-125) and FR-CLASS-004 |
| `docs/09-specifications/FEATURE-SPEC-CLASSES.md` | new | the class-management feature spec the plan asks for at C01-04 (`IMPLEMENTATION-PLAN.md` §9): actors, FR-CLASS-001..007, the flow, the acceptance criteria, the error states, the tables touched and the test map |
| `docs/09-specifications/API-SPEC-CLASSES.md` | new | the API spec instance for OP-CLASS-01..08 plus RD-CLASS-01/02: request and response schemas, validation rules, error cases, rate-limit table, and the two contract gaps F-124/F-125 |
| `docs/02-architecture/MODULE-MAP.md` §3 | extended | the `classes` row now names the implemented surface instead of the intent names (F-129) |
| no migration | — | the chapter adds no table, column or index: the M01 schema already carries `classes`, `class_codes` and `class_enrollments` with `classes_year_teacher_name_key`, `class_codes_code_key`, `class_codes_one_live_per_class` and `class_enrollments_live_unique`; `npm run db:generate` answers "No schema changes, nothing to migrate" |

## 2. Decisions

| Decision | Reason |
| :--- | :--- |
| One ownership predicate: `ownedClassWhere(teacherId)` = `teacher_id = $actor AND archived_at IS NULL` | `AUTH-RBAC.md` §5 states the predicate once; building it in one helper means every owner operation answers `NOT_FOUND` for a foreign and for an archived class alike, which is what I-108 asserts |
| An archived class is unreachable for **every** owner operation, including `updateClass` and `issueCode` | `API-SPEC.md` OP-CLASS-02 says `NOT_FOUND` "when archived or foreign"; the two answers are therefore one function. `archiveClass` itself answers `NOT_FOUND` on the second call (its guarded update changes no row) |
| `archiveClass` also revokes the live code in the same transaction | FR-CLASS-002 wants a code of an inactive class rejected; doing it at archive time means no joinable code can outlive its class, and `joinClass` additionally requires a non-archived class in the **same** query as the code lookup, so a code that survived a manual `archived_at` write still answers the dead-code message (covered by a scenario) |
| `issueCode` mints inside a nested transaction (savepoint) and retries up to `CODE_MINT_ATTEMPTS` = 5 | FR-CLASS-001 wants a globally unique six-character code without failing the caller's transaction on a collision; a savepoint keeps a `class_codes_code_key` violation from aborting the outer transaction, and the sixth attempt answers `INTERNAL` |
| `mintClassCode` draws from a 31-character alphabet (no `I`, `L`, `O`, `0`, `1`) with `crypto.randomInt` | A code is read aloud and typed by Grade X students; removing the ambiguous pairs costs 3 % of the entropy (31⁶ ≈ 8.9 × 10⁸) and removes a whole class of silent join failures |
| Every dead code answers the single FR-CLASS-002 sentence, `CONFLICT { code: 'Kode kelas sudah tidak berlaku.' }` | FR-CLASS-002 fixes the message; `API-SPEC.md` OP-CLASS-06 fixes the code. Expired, revoked, unknown and archived-of-a-live-code are one answer, so the endpoint cannot be used to probe which codes exist |
| A second join of the same class answers `CONFLICT { code: 'Anda sudah terdaftar di kelas ini.' }` | OP-CLASS-06 lists the duplicate enrollment under the same `CONFLICT`; `class_enrollments_live_unique` is the authority, and the partial index means a student who was removed may join again |
| `removeStudent` sets `removed_at` and is **not** idempotent | FR-CLASS-003 wants attempts and AI evaluations retained, so the row stays; `API-SPEC.md` OP-CLASS-05's shape (`NOT_FOUND` when already revoked/removed) is applied to both removal operations |
| `createClass` accepts an optional `teacher_id`, requires it for an administrator and refuses it for a teacher who names somebody else (`VALIDATION_FAILED { teacher_id }`) | `AUTH-RBAC.md` §4 says the admin path "names the owning teacher" while the frozen OP-CLASS-01 request lists only three fields (F-125). An admin call without the field would assign the class to nobody, and a teacher call naming a colleague would otherwise be silently turned into a class of the caller: the three refusals above keep one class, one owner, one stated intent |
| `addStudent` matches `username_nisn` case-insensitively and filters on `role = 'student'` | The column is `citext` (`DATA-DICTIONARY.md` §4), so a teacher may type the identifier in any case; the role filter keeps a nullable staff identifier from ever matching |
| Field messages carry the user-facing specifics | `AppError` renders the catalogue `message` only; the clause that tells the user *which* conflict occurred therefore travels in `fields`, as C01-03 did for `current` |
| `isEnrolled(studentId, classId)` is exported | `MODULE-MAP.md` §3 and `AUTH-RBAC.md` §5 name one shared enrollment predicate; M05 (assessment) and M06 will call this function instead of re-deriving the predicate |

## 3. Test Evidence

Unit rows: `TEST-PLAN.md` registers `U-101..U-106` only, so `tests/unit/classes/class-schema.test.ts`
is supporting coverage for T01-007 rather than a new identifier (the plan is frozen). The chapter
row of the M01 plan is `I-109`; `I-108` is the ownership row of `TEST-PLAN.md` §1.2 and
`E-103` is the join journey, which belongs to C01-05 (no screen exists yet).

| Row | What it proves | Result |
| :--- | :--- | :--- |
| `tests/unit/classes/class-schema.test.ts` | the OP-CLASS-01..08 payloads, the TTL default and both ends of the frozen range, the join-code normalisation, the roster identifier shape, the mint's length/alphabet/uniqueness and the field map | PASS (15 tests) |
| OP-CLASS-01 (+FR-CLASS-004, FR-CLASS-007 half) | a teacher creates two classes; the row carries the caller's `teacher_id`; a duplicate name in the year is `CONFLICT { name }`; an inactive year and an unknown subject are `VALIDATION_FAILED` on their own field | PASS |
| OP-CLASS-02 | the owner renames; a name already used by another of the owner's classes in the same year is `CONFLICT` and the stored name does not move | PASS |
| OP-CLASS-04 (FR-CLASS-001, FR-CLASS-002, FR-CLASS-006) | the issued code matches `^[A-Z0-9]{6}$`, the default lifetime is fourteen days and the row's `expires_at` equals the answer; a second issue is `CONFLICT`; `rotate: true` keeps the previous row with `revoked_at` set and makes the new code the live one; `ttl_days: 1` is honoured | PASS |
| OP-CLASS-05 | the live code is revoked, the second revocation of the same code is `NOT_FOUND` with empty fields, and so is the code that rotating had already invalidated; the class has no live code afterwards | PASS |
| OP-CLASS-06 and **I-109** | the student joins with the live code typed in lower case and gets `{ class_id, class_name }` plus exactly one live enrollment row; the second join is `CONFLICT` with `fields.code = 'Anda sudah terdaftar di kelas ini.'`; with `expires_at` written into the past (and the override asserted before the call) the answer is `CONFLICT` with `'Kode kelas sudah tidak berlaku.'`; a revoked code and an unknown code answer the same; a live code on a class archived by a direct write is refused the same way; a teacher calling `joinClass` is `FORBIDDEN` | PASS |
| **I-108** | another teacher's class answers `NOT_FOUND` for `updateClass`, `issueCode`, `revokeCode`, `addStudent`, `removeStudent`, `getClassForTeacher` and `listRoster`, and every one of those seven responses is byte-identical (`code`, `status`, `message`, `fields`) to the same call on a class identifier that never existed; the foreign class keeps its name, its live code and its one enrollment; a student calling `updateClass` or `archiveClass` is `FORBIDDEN` with the class row's `updated_at` and `archived_at` unchanged; an anonymous caller is `AUTH_REQUIRED`; the owner's own archived class refuses `updateClass` and `issueCode` with `NOT_FOUND` and is absent from `listClassesForTeacher`, as is the colleague's | PASS |
| OP-CLASS-07/08 (FR-CLASS-003, FR-CLASS-005) | the empty roster is `[]`; `addStudent` accepts the upper-cased `username_nisn`, the entry carries the student id, the stored lower-case identifier and an `enrolled_at` not in the future; the duplicate is `CONFLICT { username_nisn }`; an unknown identifier is `NOT_FOUND` with empty fields and an email in that field is refused by the shape rule; `removeStudent` sets `removed_at`, keeps the row and its identifier, empties the roster and flips `isEnrolled` to false; the second removal is `NOT_FOUND`; re-adding the same student inserts a **new** enrollment while the removed row stays | PASS |
| OP-CLASS-03 (FR-CLASS-004, F-125) | the administrator creates a class naming the teacher (the row's `teacher_id` is that teacher), is refused `VALIDATION_FAILED { teacher_id }` without the field, refused when the named account is a student and — on the teacher path — accepts the caller's own identifier while refusing a colleague's; the administrator archives the teacher's class, `archived_at` is set, the live code is revoked inside the same operation, and the second archive is `NOT_FOUND`; one student holds two simultaneous enrollments | PASS |
| I-101..I-106 (C01-02/C01-03) | unchanged and re-run together with the new file | PASS |
| FR-CLASS-005 last activity | the roster shows the enrollment date and the identifier, but the last-activity column needs `learning_events`, which M08 owns | NOT RUN (owning milestone) — recorded as F-126 |
| OP-CLASS-03 "an assessment is still open" | needs `assessments` (M05) and an audit table for "audited" | NOT RUN (owning milestone) — recorded as F-126 |
| `E-103` (join journey) | needs the `/gabung` screen, which T01-010 assigns to C01-05 together with the sign-in screens | NOT RUN (C01-05) |
| rate-limit rows of OP-CLASS-01/02/04/06 | no persisted counter exists in the M01 schema | NOT RUN (F-124) |

Commands, final state:

| Command | Result |
| :--- | :--- |
| `npm run typecheck` | exit 0 |
| `npm run lint` | exit 0, no problems |
| `npm run test:unit` | 27 files / 175 tests PASS (26 / 160 before the chapter) |
| `npm run test:integration` with `DATABASE_URL` and `AUTH_SECRET` | 5 files / 18 tests PASS against the disposable Neon branch (4 / 13 before) |
| `npm run test:integration` without them | 2 files / 4 tests PASS, 3 files / 14 tests skipped — the shape CI runs |
| `npm run db:generate` | "No schema changes, nothing to migrate" — the chapter needs no migration |
| branch inspection after the run | `users`, `accounts`, `sessions`, `verifications`, `login_attempts`, `subjects`, `academic_years`, `classes`, `class_codes`, `class_enrollments` all zero rows — the fixtures and the one academic year the suite created were removed |

## 4. Findings

| ID | Finding | State |
| :--- | :--- | :--- |
| F-124 | The per-hour limits of OP-CLASS-01/02/04/06 and the 60-per-minute write default of `API-SPEC.md` §12 need a persisted counter (`AUTH-RBAC.md` §7 rule 3 counts from a table); the M01 schema has `login_attempts` and `verifications` only, both owned by the sign-in and reset flows | RECORDED — not implemented and not faked in memory. `API-SPEC-CLASSES.md` carries the limits table with the owning decision named; wiring them needs a counter table, which is a milestone decision |
| F-125 | OP-CLASS-01's frozen request carries `name`, `subject_id`, `academic_year_id` while `AUTH-RBAC.md` §4 says the admin path names the owning teacher | RECORDED — the schema accepts an optional `teacher_id`: required for an admin call (`VALIDATION_FAILED { teacher_id }` without it), refused when it names a non-teacher, and refused on the teacher path when it names somebody other than the caller, so no call is silently reinterpreted. The gap is the frozen request column, which this chapter may not edit |
| F-126 | OP-CLASS-03's "an assessment is still open" refusal needs `assessments` (M05) and its "audited" note needs an audit table that M01 does not have; FR-CLASS-005's last-activity column needs `learning_events` (M08) | RECORDED — `archiveClass` therefore refuses nothing on assessment state and writes no audit row, and `listRoster` returns `enrolled_at` without a last-activity field. FR-CLASS-005 is PARTIAL until M08 lands |
| F-127 | `CHAPTER-MAP.md` §1 and §2 place `app/(public)/gabung` in C01-04, while `TASK-BREAKDOWN.md` T01-010 assigns the join screen to C01-05 next to `E-103` | RECORDED — no screen is built in this chapter: the module and its integration rows are C01-04's acceptance, and a join screen is unusable before C01-05's sign-in screens exist. C01-05 owns `/gabung` |
| F-128 | `classes_year_teacher_name_key` covers `(academic_year_id, teacher_id, name)` without a `WHERE archived_at IS NULL` clause, unlike `class_codes_one_live_per_class` and `class_enrollments_live_unique` | RECORDED — the name of an archived class keeps occupying its slot, so re-creating a class under that name in the same year answers `CONFLICT`. The message says "pada tahun ajaran ini" and the behaviour is defensible for a grade book, but the frozen index decides it; changing it needs a data-design decision |
| F-129 | `MODULE-MAP.md` §3 named the surface `createClass()`, `rotateJoinCode()`, `joinByCode()`, `listRoster()`, `removeEnrollment()`, `isEnrolled()` while the frozen operations are OP-CLASS-04 `issueCode`, OP-CLASS-05 `revokeCode`, OP-CLASS-06 `joinClass`, OP-CLASS-08 `removeStudent` | CLOSED — the row now lists the implemented surface and the frozen operation ids; no alias was exported, so one name per concept exists in the code (`MODULE-MAP.md` §3 is intent, `API-SPEC.md` §4 is the contract) |
| F-130 | `IMPLEMENTATION-PLAN.md` §9 asks for FEATURE-SPEC and API-SPEC instances for the auth operations during C01-02; `docs/09-specifications/` holds templates and the eight simulation instances only | OPEN — this chapter created the two class instances it owes; the auth instances belong to a C01-02/C01-03 catch-up or to M01 closure |
| F-131 | `USER-FLOW.md` UF-02 step 4 says `/gabung` shows "Kode kelas sudah tidak berlaku" for "an expired, revoked or duplicate code", while the implementation answers a duplicate enrollment with `CONFLICT` and the clause "Anda sudah terdaftar di kelas ini." in `fields.code` (the catalogue `message` is the generic conflict sentence) | RECORDED — the frozen contract fixes the dead-code message for the expired and revoked cases only (FR-CLASS-002) and `API-SPEC.md` OP-CLASS-06 groups the duplicate under the same `CONFLICT`; a duplicate is not a dead code, so the two sentences stay distinct. The screen that renders them is C01-05's; keeping one sentence for all three conditions would be a UX-owner edit of UF-02 |
| F-132 | FR-AUTH-003's acceptance in `PRD.md` and `USER-FLOW.md` UF-02 step 3 promise the **teacher** name on a successful join, while the frozen OP-CLASS-06 response carries `class_id` and `class_name` only | RECORDED — `joinClass` returns exactly the frozen payload and does not read the owner, so C01-05's screen must either fetch the owner through another read or the response contract must gain the field. Not widened here: the frozen response of `API-SPEC.md` §4 wins until it changes |
| F-115 | An unknown identifier answers faster than a wrong secret at sign-in | OPEN (C01-02) — unchanged: this chapter adds no credential path |
| F-118 | No mail or SMS provider is approved in M01, so a reset token has no delivery channel | OPEN (C01-03) — unchanged |
| F-121, F-122, F-123 | the drizzle-kit `citext` `ALTER`, the missing wrong-secret code, the OP-AUTH-06 response without a redirect | RECORDED (C01-03) — unchanged; no migration and no identity operation changed in this chapter |
| F-111, F-113 | migration filename prefixes; a UNIQUE counter constraint is unusable | RECORDED (C01-02) — unchanged |

## 5. Security Notes

- Class isolation is one predicate. Every owner operation loads its class through
  `ownedClassWhere(actor.userId)`, so a foreign class and an archived class are `NOT_FOUND` — and the
  integration test compares those two refusals byte for byte against a class identifier that never
  existed, which is the property that makes the answer uninformative to an attacker (I-108).
- Role checks precede ownership: `createClass`/`updateClass`/`archiveClass`/`issueCode`/`revokeCode`/
  `addStudent`/`removeStudent` call `requireRole(headers, 'teacher')` (or `'admin'` for the archive)
  before any query, and `joinClass` calls `requireRole(headers, 'student')`. RBAC is server-side only;
  no screen is trusted (`AUTH-RBAC.md` §3, NFR-SEC-002).
- The join code cannot be probed. Expired, revoked, unknown and archived-class codes produce one
  message with one status, and the code lookup joins the class in the same query, so the answer does
  not depend on which of the four conditions held.
- Enrollment uniqueness is enforced by the database, not by a read-then-write: the insert relies on
  `class_enrollments_live_unique` and translates the `23505` into the duplicate answer, so two
  concurrent joins cannot both succeed.
- Removal and revocation are history-preserving and non-idempotent: `removed_at` and `revoked_at` are
  set by a guarded update (`WHERE … IS NULL`), which makes a replay a `NOT_FOUND` instead of a second
  write. `attempts`/`results` that reference an enrollment keep their reference (FR-CLASS-003).
- The code mint uses `crypto.randomInt`, not `Math.random`, so the six characters carry no
  predictable sequence; the value becomes visible only through `issueCode`'s response to the owning
  teacher, and nothing logs it.
- The branch credentials the human supplied live in the shell environment for this run only; no
  environment file, fixture or documentation records them.

## 6. Known Issues

| ID | Issue | State |
| :--- | :--- | :--- |
| KI-1 | Continuous integration cannot run the class scenarios: `.github/workflows/ci.yml` has no database secret, so the pipeline reports 14 skipped tests | BLOCKED (CI only) — locally they pass against the disposable branch; wiring `DATABASE_URL`/`AUTH_SECRET` as repository secrets is the remaining step (KI-1 of the C01-03 report) |
| KI-2 | No rate limit is enforced on the class operations | OPEN (F-124) — a persisted counter table is the fix; the limits are documented in `API-SPEC-CLASSES.md` |
| KI-3 | FR-CLASS-005 is PARTIAL: the roster carries the enrollment date, not the last activity | OPEN (F-126) — `learning_events` arrives with M08; the roster read is the place that will join it |
| KI-4 | OP-CLASS-03 cannot refuse an archive while an assessment is open and writes no audit row | OPEN (F-126) — `assessments` (M05) and an audit table are missing |
| KI-5 | The join screen `/gabung` does not exist | NOT RUN (C01-05, T01-010) — `E-103` moves with it (F-127) |
| KI-6 | `tsconfig.tsbuildinfo` is tracked although `.gitignore` line 18 ignores `*.tsbuildinfo`, so every typecheck leaves a modified file in the working tree | RECORDED (scaffold, M00) — `git rm --cached tsconfig.tsbuildinfo` is the fix; not done here because it changes the index outside this chapter's files |
| KI-7 | An expired but unrevoked code still occupies the `class_codes_one_live_per_class` slot, so `issueCode` without `rotate` answers `CONFLICT` in that state | INTENDED — the message says the class "already has an active code"; the teacher's remedy is `rotate: true`, and the alternative (indexing on expiry) would need `now()` in an index predicate, which PostgreSQL refuses |

## 7. Remaining Work

1. Wire the disposable branch into CI as repository secrets so the identity and class rows stop being
   skipped (KI-1).
2. C01-05 (T01-008..T01-011): the admin account lifecycle, the two sign-in screens, the `/gabung`
   screen (F-127, `E-103`, which also renders the two refusal sentences of F-131 and resolves the
   teacher name the join payload omits, F-132) and the seeds — the first class join a human can
   perform is that screen.
3. Catch up the FEATURE-SPEC/API-SPEC instances for the auth operations (F-130) during C01-05 or at
   M01 closure.
4. Decide the rate-limit backing store for the write operations (F-124) and the archive-time
   assessment check plus audit row (F-126); both are milestone decisions, not chapter ones.
5. Prompt 14 at M01 closure: the milestone test report must carry these rows with their final status;
   F-126 keeps FR-CLASS-005 PARTIAL and F-128 records the archived-name behaviour of
   `classes_year_teacher_name_key`.

---

Status: DRAFT
Owner: Research Student
Last Updated: 2026-12-15
