# Document Templates

Stage: 0 — Initialization
Scope: the four reusable specification forms required by prompt `0` (task 9). Each template is
self-contained and is copied verbatim into the directory that owns the document. Slots are
angle-bracket tokens; every copied instance replaces them and carries the
`DOCUMENTATION-STANDARDS.md` footer.

Templates are forms, not evidence: a copied template is not a specification until its sections
carry real content and its status is signed off by a human.

## 1. Feature Specification Template

Required section headings, in order: Purpose, Actors, Requirement IDs, User Flow, Acceptance
Criteria, Error and Empty States, Data Touched, Tests, Dependencies.

````markdown
# <Feature Name> Feature Specification

Milestone: <MILESTONE_ID>
Owner: <accountable role>
Requirement IDs: <FR-DOMAIN-NNN list>

## Purpose

<One paragraph: the user problem this feature solves and the observable outcome it delivers.>

## Actors

| Actor | Role in this feature | Access boundary |
| :--- | :--- | :--- |
| <role> | <what the actor does here> | <server-side permission requirement> |

## Requirement IDs

| ID | Requirement (short form) | Priority |
| :--- | :--- | :--- |
| <FR-DOMAIN-NNN> | <one-sentence restatement of the approved PRD requirement> | <MUST / SHOULD / MAY> |

## User Flow

```mermaid
flowchart TD
    A[<entry point>] --> B[<server action>]
    B --> C{<decision>}
    C -->|success| D[<observable result>]
    C -->|failure| E[<error state>]
```

## Acceptance Criteria

- <Single verifiable statement per criterion, each traceable to one FR ID.>

## Error and Empty States

| Condition | User-visible behaviour | Server behaviour |
| :--- | :--- | :--- |
| <condition> | <message in Indonesian> | <status code and log entry> |

## Data Touched

| Entity | Operation | Ownership rule enforced |
| :--- | :--- | :--- |
| <table> | <read / insert / update / delete> | <who may act on which rows> |

## Tests

| Level | Test | Requirement covered |
| :--- | :--- | :--- |
| Unit (Vitest) | <deterministic function under test> | <FR ID> |
| Integration | <route plus database assertion> | <FR ID> |
| E2E (Playwright) | <user path> | <FR ID> |

## Dependencies

| Dependency | Type | Notes |
| :--- | :--- | :--- |
| <FR ID / ADR / entity> | <requirement / decision / data> | <why this feature cannot ship without it> |

---

Status: DRAFT
Owner: <accountable role>
Last Updated: <YYYY-MM-DD>
````

## 2. Module Specification Template

Required section headings, in order: Module ID, CP and ATP Link, Learning Objectives,
Materials, Simulation Link, Assessment Link, Estimated Duration.

````markdown
# <Module Title> Module Specification

## Module ID

<MODULE-DOMAIN-NN> — <module title in Indonesian, as shown to students>

## CP and ATP Link

| Field | Value | Evidence |
| :--- | :--- | :--- |
| `Capaian Pembelajaran` element | <CP element text> | REQUIRING SCHOOL VALIDATION |
| CP code | <code from the official Fase E document> | REQUIRING SCHOOL VALIDATION |
| `Tujuan Pembelajaran` | <TP statement> | REQUIRING SCHOOL VALIDATION |
| ATP position | <sequence position within the phase> | REQUIRING SCHOOL VALIDATION |

## Learning Objectives

| ID | Objective (observable, Grade X level) | Cognitive level |
| :--- | :--- | :--- |
| <LO-NN> | <what the student can do after the module> | <C1–C4> |

## Materials

| Section | Content type | Source |
| :--- | :--- | :--- |
| <section title> | <text / SVG diagram / formula / worked example> | <teacher-approved material reference> |

## Simulation Link

| Simulation | Requirement ID | Purpose in this module |
| :--- | :--- | :--- |
| <simulation name> | <FR-SIM-NNN> | <which concept the simulation makes observable> |

## Assessment Link

| Assessment | Requirement ID | Indicator served |
| :--- | :--- | :--- |
| <pretest / quiz / posttest> | <FR-ASSESS-NNN> | <assessment indicator> |

## Estimated Duration

<Classroom minutes plus independent-study minutes, with the assumption stated.>

---

Status: DRAFT
Owner: <accountable role>
Last Updated: <YYYY-MM-DD>
````

## 3. Simulation Specification Template

Required section headings, in order: Learning Objectives, Electrical Theory, Mathematical
Formulas, Input Parameters, Output Parameters, Parameter Boundaries, Simulation Behavior,
Motion and Visual Interaction, User Controls, Calculation Engine, Error Conditions, Safety
Considerations, Assessment Opportunities, Test Cases. The heading list is the mandatory
checklist from `6B_AI & Simulation Planning.md`; none may be merged or dropped.

````markdown
# <Simulation Name> Simulation Specification

Requirement IDs: <FR-SIM-NNN list>
Milestone: <MILESTONE_ID>

## Learning Objectives

- <Observable learning objective the simulation serves, linked to a module objective.>

## Electrical Theory

<The physical relationship the simulation models, stated in words and symbols; cite the
standard where one applies.>

## Mathematical Formulas

| Quantity | Formula | Unit | Notes |
| :--- | :--- | :--- | :--- |
| <quantity> | <formula in LaTeX-compatible notation> | <unit> | <rounding and domain constraints> |

## Input Parameters

| Name | Type | Range | Default | Unit |
| :--- | :--- | :--- | :--- | :--- |
| <name> | <number / boolean / enum> | <min–max or members> | <value> | <unit> |

## Output Parameters

| Name | Formula source | Unit | Display rule |
| :--- | :--- | :--- | :--- |
| <name> | <formula row above> | <unit> | <formatting and rounding> |

## Parameter Boundaries

| Parameter | Lower bound | Upper bound | Behaviour at the bound |
| :--- | :--- | :--- | :--- |
| <name> | <value and reason> | <value and reason> | <clamp / warn / trip> |

## Simulation Behavior

<Deterministic state transitions: what changes, in what order, and what never changes without
an input event.>

## Motion and Visual Interaction

<Mapping from state to animation: particle speed, colour, deflection, trip, heat gradient, and
the frame budget.>

## User Controls

| Control | Type | Effect on state | Keyboard accessible |
| :--- | :--- | :--- | :--- |
| <control> | <slider / toggle / select / button> | <state field> | <yes / no> |

## Calculation Engine

<Pure TypeScript module path, input and output types, and the statement that the model never
computes physics; the engine is unit-tested against hand-calculated cases.>

## Error Conditions

| Condition | Detection | User-visible result |
| :--- | :--- | :--- |
| <invalid input / division by zero / unsupported combination> | <validation rule> | <message in Indonesian> |

## Safety Considerations

<The K3 framing: what the simulation must warn about, and the explicit statement that the
simulation must never be presented as a substitute for laboratory supervision.>

## Assessment Opportunities

| Question indicator | Simulation state to observe | Requirement ID |
| :--- | :--- | :--- |
| <indicator> | <which reading the student must interpret> | <FR-ASSESS-NNN> |

## Test Cases

| Case | Inputs | Expected outputs | Tolerance |
| :--- | :--- | :--- | :--- |
| <case name> | <parameter values> | <numeric expectations> | <absolute or relative tolerance> |

Applicable standards: <IEC / PUIL clause or REQUIRING SCHOOL VALIDATION when the reference has
not been supplied by the school>.

---

Status: DRAFT
Owner: <accountable role>
Last Updated: <YYYY-MM-DD>
````

## 4. API Specification Template

Required fields per endpoint, in order: Method, Path, Role Permissions, Request Schema,
Response Schema, Validation Rules, Error Cases, Rate Limits. The field list is the mandatory
checklist from `4_API & Security Planning.md`.

````markdown
# <Resource> API Specification

Requirement IDs: <FR-DOMAIN-NNN list>
Milestone: <MILESTONE_ID>

## Authentication and Session Assumptions

<How the caller is identified, where the session is validated, and the statement that every
role check below is enforced on the server.>

## Endpoint: <verb phrase>

| Field | Value |
| :--- | :--- |
| **Method** | <GET / POST / PATCH / DELETE> |
| **Path** | </api/v1/...> |
| **Role Permissions** | <admin / teacher / student, with the ownership predicate> |

### Request Schema

```ts
// Zod schema restatement, strict, no optional field without a stated default
```

### Response Schema

```ts
// Success payload, typed; no secret, key or answer-key field may appear
```

### Validation Rules

| Field | Rule | Failure behaviour |
| :--- | :--- | :--- |
| <field> | <type, range, enum, format> | <400 with field path> |

### Error Cases

| Condition | Status | Body code | Logged |
| :--- | :--- | :--- | :--- |
| <condition> | <401 / 403 / 404 / 409 / 422 / 429 / 500> | <stable machine code> | <yes / no> |

### Rate Limits

| Scope | Limit | Window | Response on breach |
| :--- | :--- | :--- | :--- |
| <per user / per IP / per class> | <count> | <duration> | <429 with retry hint> |

---

Status: DRAFT
Owner: <accountable role>
Last Updated: <YYYY-MM-DD>
````

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-05