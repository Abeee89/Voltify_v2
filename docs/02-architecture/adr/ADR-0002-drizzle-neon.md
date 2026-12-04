# ADR-0002: Drizzle ORM on the Neon Serverless Driver with Pooling

Stage: 2 — Architecture
Date: 2026-12-05
Decision status: Accepted (approved baseline in `AGENTS.md` §3)

## Context

Neon PostgreSQL is mandatory (`AGENTS.md` §3). The runtime is serverless functions on Vercel,
which open and close connections frequently, so connection handling must not exhaust the
database. The schema is relational and integrity-sensitive: enrollment uniqueness, attempt
ownership, answer rows referencing a question, evaluations referencing an attempt. Two
representations of the schema — one in code, one in migrations — would drift.

## Decision

Use Drizzle ORM with a TypeScript schema in `platform/db/schema/`, generated SQL migrations in
`platform/db/migrations/`, and the Neon serverless driver through the pooled connection string
for application queries. Migrations use the direct (non-pooled) connection string and run before
deployment, never at request time.

## Alternatives Considered

| Alternative | Advantages | Disadvantages | Verdict |
| :--- | :--- | :--- | :--- |
| Prisma | Mature tooling, generated client | Separate schema language and engine; heavier cold start on serverless; less direct control over SQL shape | Rejected |
| Raw SQL with a query builder only | Maximum control | No typed schema, no migration generation, higher defect rate on a relational model this wide | Rejected |
| Kysely | Strong typing, SQL-shaped | No migration generation or schema-as-code story comparable to the baseline | Rejected |
| Drizzle on the pooled Neon driver (chosen) | Type-safe schema and queries, SQL-shaped output, explicit migrations, first-class Neon driver support | Smaller ecosystem; contributors must understand both Drizzle and SQL | Accepted |

## Consequences

- Positive: one schema definition drives types, queries and migrations; review sees the SQL that
  will run.
- Positive: pooled connections avoid per-request handshakes on a burst of students.
- Negative: transactions must be short, because a pooled connection is held for the transaction
  duration; long report queries belong to export handlers with their own limits.
- Negative: a schema change requires a migration file in the same change; the review checklist
  enforces it.

## Verification

- Integration tests run against a Neon development branch with migrations applied.
- A unique constraint on student and class is proven by a duplicate-insert test.
- Connection behaviour is observed under a simulated class-wide burst before acceptance.

## References

`AGENTS.md` §3, §10; `SYSTEM-ARCHITECTURE.md` §5; `DATA-FLOW.md` §2; `TECH-STACK.md` §1.

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-05