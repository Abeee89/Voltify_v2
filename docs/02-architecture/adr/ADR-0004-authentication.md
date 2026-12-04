# ADR-0004: Authentication with Better Auth and a Non-Email Student Identity

Stage: 2 — Architecture
Date: 2026-12-05
Decision status: Accepted at G2 (2026-12-05); credential capability check remains an implementation task

## Context

Three roles authenticate differently (`TARGET-USERS.md` §2–§4): teachers and admins use email
and password; students use a username or NISN plus a password or PIN, because a Grade X student
may have no personal email address. Sessions must be server-side and revocable
(`FR-AUTH-004`), role checks must be server-side (`FR-AUTH-005`), and repeated failures must be
throttled (`FR-AUTH-007`). Better Auth is the approved baseline (`AGENTS.md` §3).

## Decision

Use Better Auth for credential verification, session issue and session storage in Postgres.

- Teacher and admin accounts authenticate with email and password.
- Student accounts authenticate with a unique `username_nisn` value plus a secret; the secret is
  a PIN of at least six digits, hashed with the same password hasher. The short numeric secret is
  acceptable only because the account is throttled after five failures in ten minutes.
- Sessions are rows in the database, delivered in an HttpOnly, Secure, SameSite=Lax cookie, with
  lifetimes of 30 days (student), 7 days (teacher) and 8 hours (admin).
- Logout deletes the session row, so the cookie becomes inert immediately.

Implementation must first confirm that Better Auth's username capability covers a
non-email identifier with a custom hash policy. If it does not, a thin credential adapter is
added inside `platform/auth` — the rest of the system still calls `identity` functions and never
Better Auth directly.

## Alternatives Considered

| Alternative | Advantages | Disadvantages | Verdict |
| :--- | :--- | :--- | :--- |
| Auth.js with a credentials provider | Widely used | Credential sessions still require custom storage; username-only identifiers are not first-class | Rejected |
| Hand-written session and hash code | Full control | Session cryptography and fixation defence written from scratch; unacceptable risk for a thesis deadline | Rejected |
| Hosted identity provider (Clerk, Auth0, Supabase Auth) | Managed security, MFA later | External dependency, per-user cost, and student accounts would need synthetic emails, contradicting the no-email requirement | Rejected |
| Better Auth with a custom student credential field (chosen) | Uses the approved library; sessions in our database; one guard surface | Requires verifying the username capability and writing a credential adapter if needed | Accepted |

## Consequences

- Positive: sessions and roles live in Neon beside the rest of the data, so revocation is a row
  deletion and authorization is a normal query.
- Positive: students never need an email address, which removes the largest adoption barrier in a
  vocational class.
- Negative: a six-digit PIN is weak in isolation; the throttle is a security control, not a
  nicety, and its counters must be persisted rather than held in memory, because serverless
  instances do not share memory.
- Negative: three session lifetimes mean three configuration values that must be tested.

## Verification

- A sign-in test proves a student account with no email authenticates and reaches the join screen.
- A revocation test proves a logged-out cookie no longer authenticates.
- A throttle test proves the sixth attempt inside ten minutes is refused and the lock expires.
- A cross-role test proves a student session receives `FORBIDDEN` on every teacher route.

## References

`PRD.md` `FR-AUTH-001`–`FR-AUTH-007`; `TARGET-USERS.md` §2–§4; `SDD.md` §10;
`DATA-FLOW.md` §2; `AGENTS.md` §3.

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-05