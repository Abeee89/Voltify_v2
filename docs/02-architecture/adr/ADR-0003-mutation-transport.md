# ADR-0003: Mutation Transport — Server Actions for UI, Route Handlers for Streams and Files

Stage: 2 — Architecture
Date: 2026-12-05
Decision status: Recommended, pending G2 approval

## Context

The application has three kinds of server interaction: form submissions from rendered pages
(sign in, join a class, save a module, submit an attempt), a streamed tutor response, and a file
download for the research export. The approved baseline fixes Next.js App Router but not the
transport for mutations. Each transport choice affects validation placement, error surfaces and
the amount of hand-written API code.

## Decision

- Server actions handle UI mutations. They parse input with a Zod schema, call one module
  function, and return either a redirect or a field-level error result.
- Route handlers handle the three non-form interactions: `POST /api/v1/tutor/stream` (streamed
  text), `GET /api/v1/exports/attempts` (CSV file), and `GET /api/v1/health` (deployment probe).
- No other HTTP API exists in version 1. A public API is not a requirement.

## Alternatives Considered

| Alternative | Advantages | Disadvantages | Verdict |
| :--- | :--- | :--- | :--- |
| Route handlers for everything | One mental model; explicit URLs | Every form needs a client component, fetch call and error mapping; duplicates validation plumbing | Rejected |
| Server actions for everything, including the tutor stream | Fewest concepts | Server actions are not designed for long-lived streamed responses or file downloads | Rejected |
| A typed RPC layer (tRPC) | End-to-end type safety across a client data layer | Adds a client data layer that server rendering makes unnecessary; new dependency | Rejected |
| Server actions plus three route handlers (chosen) | Each interaction uses the transport designed for it; validation stays in one place per action | Two transports to learn; the split rule must be documented and reviewed | Accepted |

## Consequences

- Positive: a form mutation needs no API contract, no client fetch and no loading state, which
  keeps the student path small.
- Positive: the streaming and export paths are explicit HTTP endpoints with their own rate limits
  and can be exercised by a test client.
- Negative: a server action is a POST to an internal endpoint that is easy to call out of
  context, so every action must re-validate input and re-check authorization rather than trusting
  the rendered form.
- Negative: a future mobile client would need the route-handler layer extended; that is a scope
  change, not an accident.

## Verification

- Each server action is tested with an unauthorized actor and an invalid payload.
- The tutor stream is tested with a non-student role and with an exhausted quota.
- The export endpoint is tested for ownership: a teacher exporting another teacher's class
  receives `FORBIDDEN`.

## References

`SDD.md` §5, §10–§11; `SYSTEM-ARCHITECTURE.md` §3.1; `DATA-FLOW.md` §5–§8.

---

Status: DRAFT
Owner: Research Student
Last Updated: 2026-12-05