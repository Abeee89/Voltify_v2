# M01 — Chapter Map

Milestone: M01 — Identity, Roles and Classes
Purpose: the chapter boundaries of M01, each independently executable, each with a clear
entry and exit. Chapters follow `MILESTONE-ROADMAP.md` §4 and the task register `TASKS.md`
§M01 (T01-001..T01-012).
Related: `IMPLEMENTATION-PLAN.md`, `TASK-BREAKDOWN.md`, `DEPENDENCY-MAP.md`,
`docs/04-api/AUTH-RBAC.md` §4, `docs/02-architecture/adr/ADR-0004`.

## 1. Chapter Table

| Chapter | Name | Entry (must already exist) | Exit (done when) | Files touched |
| :--- | :--- | :--- | :--- | :--- |
| C01-01 | Platform DB and auth primitives | M00 C00-01 scaffold (`platform/` skeleton, config env, Drizzle wiring) | DB client connects; env schema validates DB+AUTH vars and the three session lifetimes; Better Auth capability check resolved (adapter written if needed) | `platform/db/client.ts`, `platform/config/env.ts`, `platform/config/limits.ts`, `platform/auth/*`, `platform/db/schema/`, migrations, `.env.example` |
| C01-02 | Identity module | C01-01 | sign-in/out/session revocation/throttle pass integration tests; A-01, A-04, A-05, A-07 green | `modules/identity/{service,schema,policy,index}.ts`, `tests/unit|integration/` |
| C01-03 | Credential reset and change | C01-02 | reset/change pass; A-06, A-08 green; `must_change_credential` enforced | `modules/identity/` additions, `tests/` |
| C01-04 | Classes module | C01-01, C01-03 (uses identity actor) | create/join/enroll/roster/rotate pass; FR-CLASS-001..007 verified; OP-CLASS-01..08 wired | `modules/classes/{service,schema,index}.ts`, `app/(public)/gabung`, `tests/` |
| C01-05 | Admin account lifecycle | C01-03 | create/deactivate/reactivate/PIN reset pass; A-12 green; seeds: teacher, admin, two students, one class | `modules/admin/{service,schema,index}.ts`, `app/(public)/masuk`, `app/(public)/siswa/masuk`, seeds, `PROGRESS.md`, `PROJECT-STATUS.md` |

## 2. Chapter Boundaries

| Chapter | Includes | Excludes |
| :--- | :--- | :--- |
| C01-01 | DB client, M01 schema + generated migrations, env/limits config, Better Auth wiring and capability check | any `modules/*` code, app screens, seeds beyond schema readiness |
| C01-02 | credentials, sessions, revocation, `requireRole`, throttle, login_attempts | reset/change (C01-03), admin lifecycle (C01-05), classes (C01-04) |
| C01-03 | requestReset, confirmReset, changeCredential, `must_change_credential` gate | admin reset path (C01-05), role guard changes (C01-02) |
| C01-04 | classes, class_codes, class_enrollments services, join screen | assessments on a class (M05), dashboards (M02) |
| C01-05 | createStaff, setUserStatus, resetCredential, seeds, sign-in screens, G2 record | academic-year and subject admin surfaces (M02), CP mapping (M02) |

## 3. Executability Notes

- Chapters are ordered C01-01 → C01-02 → C01-03 → C01-04 → C01-05; no chapter depends on a
  later one, so each can run in one session without reopening another chapter.
- C01-01 is a verification-first chapter: it ends with the ADR-0004 capability check resolved
  and recorded as a task finding.
- C01-03 and C01-05 both touch `modules/identity/` mechanics; C01-05 reuses C01-03's
  credential-change path for `action:admin.resetCredential` and does not reopen C01-03.
- A chapter that hits a blocking ambiguity stops and records it per `AGENTS.md` §8 before the
  human decides.

## 4. Traceability

| Chapter | Roadmap section | Tasks | Acceptance criterion |
| :--- | :--- | :--- | :--- |
| C01-01 | §4 Chapters, C01-01 | T01-001, T01-002 | env schema validates DB+AUTH vars; capability check resolved |
| C01-02 | §4 Chapters, C01-02 | T01-003, T01-004, T01-005, T01-012 | A-01, A-04, A-05, A-07 green |
| C01-03 | §4 Chapters, C01-03 | T01-006 | A-06, A-08 green; flag enforced |
| C01-04 | §4 Chapters, C01-04 | T01-007 | FR-CLASS-001..007 verified; OP-CLASS-01..08 wired |
| C01-05 | §4 Chapters, C01-05 | T01-008, T01-009, T01-010, T01-011 | A-12 green; seeds complete |

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-06
