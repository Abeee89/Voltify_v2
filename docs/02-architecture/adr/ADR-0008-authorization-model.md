# ADR-0008: Application-Layer Authorization with Ownership Predicates

Stage: 2 — Architecture
Date: 2026-12-05
Decision status: Recommended, pending G2 approval

## Context

`AGENTS.md` §3 and §10 require server-side RBAC, and `NFR-SEC-002` requires that no request rely
on client-supplied role state. Three roles exist, and the sensitive boundary is ownership: a
teacher may read only their own classes, a student only their own attempts. The database is
Neon Postgres, where row-level security is available but interacts with connection pooling and
with a serverless driver that does not carry per-request session variables by default.

## Decision

- Every server entry point (page loader, server action, route handler) calls
  `requireRole(role)` and then the module function responsible for the data. Module functions
  take an explicit actor context and apply an ownership predicate inside the query.
- The guard is the only place that reads the session; modules never do.
- Cross-class or cross-student access returns `FORBIDDEN` uniformly, so an identifier cannot be
  probed for existence.
- Postgres row-level security is not used in version 1. It remains a documented future hardening
  step, and the ownership predicates are written so that they can be translated into policies
  later.

## Alternatives Considered

| Alternative | Advantages | Disadvantages | Verdict |
| :--- | :--- | :--- | :--- |
| Row-level security on every table | Defence in depth at the database | Requires per-request session variables that are awkward on a pooled serverless driver; policies are invisible in code review of a query; migration complexity for a single-tenant app | Deferred |
| Middleware-only route protection | One central check | Middleware cannot see ownership and runs before the data layer; a missing route matcher silently exposes data | Rejected |
| Permission table with fine-grained capabilities (ABAC) | Extensible to many roles | Over-engineered for three fixed roles; adds a join to every authorization decision | Rejected |
| Guards plus ownership predicates in module functions (chosen) | Explicit, testable per module, visible in review, no database coupling | Depends on every entry point remembering the guard; needs a test per route | Accepted |

## Consequences

- Positive: an authorization test is a plain function test with a forged actor context.
- Positive: uniform `FORBIDDEN` prevents enumeration of class and attempt identifiers.
- Negative: a new route that forgets the guard is a real vulnerability; the mitigation is a
  review checklist item plus an integration test per entry point, enforced from stage 8 by a
  route-coverage test.
- Negative: if RLS is added later, the predicates must be kept in sync with policies; that work
  is why the predicates are written as small named functions rather than inline conditions.

## Verification

- Integration tests assert `FORBIDDEN` for: student to teacher route, teacher to another
  teacher's class, student to another student's attempt, admin to a pedagogical edit.
- A route inventory test enumerates every entry point and fails when one lacks a guard.
- A projection test proves answer keys are absent from the payload of an open attempt.

## References

`SDD.md` §9–§10; `SYSTEM-ARCHITECTURE.md` §2, §5; `PRD.md` `FR-AUTH-005`,
`NFR-SEC-002`; `AGENTS.md` §3, §10, §14.

---

Status: DRAFT
Owner: Research Student
Last Updated: 2026-12-05