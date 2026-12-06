# <Feature Name> Feature Specification

Milestone: <MILESTONE_ID>
Owner: <accountable role per AUTH-RBAC.md: teacher feature → Teacher, student feature → Student-facing, admin feature → Admin>
Requirement IDs: <FR-DOMAIN-NNN list, from PRD.md §3 — never redefine an id>

## Purpose

<One paragraph: the user problem this feature solves, the observable outcome it delivers, and
which success metric (SUCCESS-METRICS.md) it moves.>

## Actors

| Actor | Role in this feature | Access boundary |
| :--- | :--- | :--- |
| <role> | <what the actor does here> | <server-side permission per AUTH-RBAC.md §4: role + ownership predicate> |

## Requirement IDs

| ID | Requirement (short form, from PRD.md) | Priority (MUST / SHOULD / MAY) |
| :--- | :--- | :--- |
| <FR-…> | <one-sentence restatement> | <MUST / SHOULD / MAY> |

## User Flow

```mermaid
flowchart TD
    A[<entry point — one route path from SITEMAP.md>] --> B[<server action — one OP or action: id from API-SPEC.md>]
    B --> C{<decision — role, ownership, state>}
    C -->|success| D[<observable result>]
    C -->|failure| E[<error state — code from API-ERROR-HANDLING.md>]
```

## Acceptance Criteria

- <Single verifiable statement per criterion, each one traceable to one FR ID; phrased so a
  test can assert it.>

## Error and Empty States

| Condition | User-visible behaviour (Indonesian) | Server behaviour (code + log) |
| :--- | :--- | :--- |
| <condition — not found, forbidden, empty list, timeout> | <message> | <HTTP status + machine code> |

## Data Touched

| Entity | Operation | Ownership rule enforced |
| :--- | :--- | :--- |
| <table from DATA-DICTIONARY.md> | <read / insert / update / delete> | <predicate from AUTH-RBAC.md §5 that the module function applies> |

## Tests

| Level | Test | Requirement covered |
| :--- | :--- | :--- |
| Unit (Vitest) | <pure function under test — engine formula, scoring, schema, policy> | <FR ID> |
| Integration | <module function against a Neon branch: ownership predicate, class isolation> | <FR ID> |
| E2E (Playwright) | <user journey from tests/e2e/> | <FR ID> |

## Dependencies

| Dependency | Type | Notes |
| :--- | :--- | :--- |
| <FR ID / ADR / module from MODULE-MAP.md / table> | <requirement / decision / data> | <why this feature cannot ship without it> |

---

Status: DRAFT
Owner: <accountable role>
Last Updated: <YYYY-MM-DD>