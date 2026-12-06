# M01 — Dependency Map

Milestone: M01 — Identity, Roles and Classes
Purpose: the dependency relationships inside M01 and between M01 and its prerequisites and
downstream milestones, so a chapter starts only when its prerequisites hold.
Related: `CHAPTER-MAP.md`, `TASK-BREAKDOWN.md`, `docs/10-tasks/MILESTONE-ROADMAP.md` §4,
`docs/02-architecture/SDD.md` §5, `docs/02-architecture/adr/ADR-0003`, `ADR-0004`,
`ADR-0008`.

## 1. Internal Dependencies

| From | To | Edge | Evidence required |
| :--- | :--- | :--- | :--- |
| C01-02 (identity) | C01-01 (primitives) | runs on the DB client, env validation and Better Auth wiring | `npm run typecheck` green; env schema validates; capability check resolved |
| C01-03 (reset/change) | C01-02 (identity) | reuses session and credential primitives | A-01, A-04, A-05, A-07 green |
| C01-04 (classes) | C01-01 (primitives) | classes tables and DB client | migrations applied |
| C01-04 (classes) | C01-03 (identity actor) | enrollment uses the actor context from `requireRole` | actor resolution green (U-105) |
| C01-05 (admin) | C01-03 (credential change) | `action:admin.resetCredential` shares the credential-change path | A-06, A-08 green |
| C01-05 (admin, seeds) | C01-04 (classes) | the demo seed creates one class | FR-CLASS-001 verified |

## 2. External Dependencies

| Dependency | Kind | Source | State |
| :--- | :--- | :--- | :--- |
| M00 C00-01 scaffold | milestone | `PROJECT-STRUCTURE.md` §1, `TECH-STACK.md` §1 | approved; `platform/` skeleton, config env, Drizzle wiring exist at C01-01 entry |
| ADR-0003 (transport) | decision | `docs/02-architecture/adr/ADR-0003-mutation-transport.md` | approved — server actions for mutations |
| ADR-0004 (auth) | decision | `ADR-0004-authentication.md` | approved; capability check is an M01 task |
| ADR-0008 (authorization) | decision | `ADR-0008-authorization-model.md` | approved — guards + ownership predicates |
| Neon PostgreSQL + Drizzle | approved baseline | `AGENTS.md` §3, `ADR-0002-drizzle-neon.md` | mandatory; M01 writes the first migration |
| Spec contracts | frozen references | `API-SPEC.md` §3–§4, §12; `AUTH-RBAC.md` §1–§10; `DATABASE-DESIGN.md`; `DATABASE-CONSTRAINTS.md` §3–§6; `SEED-DATA-STRATEGY.md` §3–§4 | approved; implementation fills them, never edits them |

## 3. Downstream Consumers

| Milestone | Consumes | Contract M01 must keep |
| :--- | :--- | :--- |
| M02 | classes, identity actor, `academic_years`/`subjects` rows | ownership predicates intact; enrollment predicate stable |
| M04 | `platform/config` env pattern | server-only config; no `NEXT_PUBLIC_` provider variable |
| M05 | classes, identity, enrollments | live-enrollment predicate and `assessment_attempts.class_id` snapshot rule |
| M07 | identity sessions + guard | stream guard checks origin, content type and session before any provider call |
| M08 | identity actor, classes, exports | read-only export bounded by the class predicate |
| M11 | session, throttle, guard surfaces | review checklist items on route coverage and AppError mapping |

## 4. Blocked Items

`BLK-001`, `BLK-002` and `BLK-003` do not touch M01: identity, roles and classes are
curriculum- and provider-independent. They are recorded as not-applicable in
`RISKS-AND-BLOCKERS.md` §2. If the Better Auth username-capability check fails (ADR-0004),
the thin credential adapter is the pre-decided fallback, not a blocker.

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-06
