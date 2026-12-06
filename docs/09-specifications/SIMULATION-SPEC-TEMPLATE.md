# <Simulation Name> Simulation Specification

Requirement IDs: <FR-SIM-NNN list from PRD.md §3.4 — a simulation may serve several>
Milestone: <MILESTONE_ID>
Owner: Research Student

## Learning Objectives

- <Observable learning objective the simulation serves, linked to one module objective
  (CURRICULUM-MAPPING.md §1–§2).>

## Electrical Theory

<The physical relationship the simulation models, stated in words and symbols; cite the standard
(IEC / PUIL) where one applies, or mark REQUIRING SCHOOL VALIDATION while BLK-001 is open.>

## Mathematical Formulas

| Quantity | Formula | Unit | Notes |
| :--- | :--- | :--- | :--- |
| <quantity> | <formula in LaTeX-compatible notation> | <unit> | <rounding and domain constraints — deterministic, no LLM involvement> |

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
| <name> | <value and reason> | <value and reason> | <clamp / warn / trip — see SIMULATION-UI-STANDARD.md §2> |

## Simulation Behavior

<Deterministic state transitions: what changes, in what order, and what never changes without an
input event (SIMULATION-ARCHITECTURE.md §5 run loop).>

## Motion and Visual Interaction

<Mapping from state to animation: particle speed, colour, deflection, trip, heat gradient
(SIMULATION-UI-STANDARD.md §3); frame budget ≤ 16 ms p95 (NFR-PERF-002).>

## User Controls

| Control | Type | Effect on state | Keyboard accessible |
| :--- | :--- | :--- | :--- |
| <control> | <slider / stepper / select / toggle / button> | <state field it sets> | <yes / no — NFR-A11Y-001> |

## Calculation Engine

<Pure TypeScript module under modules/simulation/engine/ (SIMULATION-MODULES.md §3), input and
output types, and the statement that the engine never delegates a calculation — it is
unit-tested against hand-calculated fixtures (SIMULATION-VALIDATION.md §4–§5).>

## Error Conditions

| Condition | Detection | User-visible result (Indonesian) |
| :--- | :--- | :--- |
| <invalid input / division by zero / unsupported combination> | <validation rule in the engine or clamp> | <message + clamped value list> |

## Safety Considerations

<The K3 framing (FR-EXTRA-004): what the simulation must warn about (burnout, trip, overheat)
and the explicit statement that the simulation must never be presented as a substitute for
laboratory supervision.>

## Assessment Opportunities

| Question indicator | Simulation state to observe | Requirement ID |
| :--- | :--- | :--- |
| <IND-NN from CURRICULUM-MAPPING.md §3> | <which reading the student must interpret> | <FR-ASSESS-NNN> |

## Test Cases

| Case | Inputs | Expected outputs | Tolerance |
| :--- | :--- | :--- | :--- |
| <case name> | <parameter values> | <numeric expectations> | <absolute or relative tolerance> |

Applicable standards: <IEC / PUIL clause, or REQUIRING SCHOOL VALIDATION when the reference has
not been supplied by the school — verified for determinism in SIMULATION-VALIDATION.md §3>.

---

Status: DRAFT
Owner: Research Student
Last Updated: <YYYY-MM-DD>