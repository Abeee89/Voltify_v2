# ADR-0001: Server-First Rendering with Role-Scoped Route Groups

Stage: 2 — Architecture
Date: 2026-12-05
Decision status: Accepted (approved baseline in `AGENTS.md` §3)

## Context

Students reach the platform from laboratory PCs and personal Android phones over a shared
10 Mbps school connection (`NFR-PERF-001`), and the same application serves three roles whose
surfaces must not leak into each other (`NFR-SEC-002`). Most screens are read-heavy: module text,
question lists, result tables. A small number of screens are interaction-heavy: simulations and
the tutor panel.

## Decision

Render every page on the server with the Next.js App Router, split by role route group
(`(public)`, `(student)`, `(teacher)`, `(admin)`), and ship client JavaScript only for the
interactive islands that need it: simulation, assessment timer, tutor panel, and form widgets.
No page performs a client-side data fetch on first paint.

## Alternatives Considered

| Alternative | Advantages | Disadvantages | Verdict |
| :--- | :--- | :--- | :--- |
| Single-page application with client routing | Simple client state model; familiar | Empty first paint on a slow link; data fetching moves to the browser, so every screen needs a loading state and an auth round trip | Rejected |
| Pages Router with client-side data fetching | Mature ecosystem | Older data model, no server components, more client bundle per page | Rejected |
| App Router, fully client-rendered islands for data | Uniform client code | Duplicates authorization on the client boundary and delays first paint | Rejected |
| App Router, server-first with small islands (chosen) | First paint is HTML; authorization stays on the server; bundle limited to interactive code | Server and client boundaries must be respected by every contributor | Accepted |

## Consequences

- Positive: `NFR-PERF-001` is reachable without a client data layer; role separation is visible
  in the file tree and enforced by route-group layouts plus guards.
- Positive: a slow phone downloads only the island it is using.
- Negative: `useState`-heavy widgets must be explicitly marked as client components, and a
  contributor can accidentally pull server-only code into a client component; the
  `server-only` marker and review enforce this.
- Negative: streaming and file responses need route handlers, which is why ADR-0003 exists.

## Verification

- `SM-08` measures LCP p75 on the deployed build over a throttled 10 Mbps profile.
- A review check confirms no student page issues a client fetch for its primary content.
- A cross-role request test confirms a student session cannot render a teacher route.

## References

`SDD.md` §4–§5, `SYSTEM-ARCHITECTURE.md` §2–§3, `PROJECT-STRUCTURE.md` §4,
`AGENTS.md` §3.

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-05