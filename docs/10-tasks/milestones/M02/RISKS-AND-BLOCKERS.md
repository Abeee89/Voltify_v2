# M02 — Risks and Blockers

Milestone: M02 — Learning and Curriculum
Purpose: the risks that could stop or degrade M02 and the status of project blockers as they
apply to this milestone.
Related: `docs/00-governance/BLOCKERS.md`, `docs/10-tasks/MILESTONE-ROADMAP.md` §5 (risks),
`docs/02-architecture/adr/ADR-0006`, `docs/04-api/API-SPEC.md` §5, §12,
`docs/11-quality/TEST-PLAN.md` §3.

## 1. Milestone Risks

| ID | Risk | Likelihood | Impact | Mitigation |
| :--- | :--- | :--- | :--- | :--- |
| R-201 | `BLK-001` keeps CP rows provisional and the school's official `element` text is unavailable | certain (blocker open) | `validated` transitions and final alignment blocked | CP rows seed `provisional` with the marker rendered; the `validated` transition requires a non-empty official `element` (`VALIDATION_FAILED` otherwise) and is audited |
| R-202 | Markdown body exceeds the OP-LEARN-02 bound or carries unsafe HTML | medium | stored XSS in the student view | server-side sanitize on `saveSection`; body ≤ 20000 enforced by the Zod schema (`API-SPEC.md` §5); renderer never executes raw HTML |
| R-203 | `reorderSections` partial write on a bad order set | medium | inconsistent section order | set-equality guard (order ids == module section ids) → `VALIDATION_FAILED`; reorder runs in one transaction (OP-LEARN-03) |
| R-204 | republication leaves stale or duplicate `material_chunks` | medium | retrieval serves outdated content | delete-then-insert in the same transaction (ADR-0006); I-204/I-205 assert exactly-once replacement |
| R-205 | completion marked twice (double submit, two tabs) | medium | analytics double-counts completions | partial unique index `(student_id, module_id)` on `student_progress` is the concurrency guard; U-205 asserts once-per-student |
| R-206 | authoring `learning_events` clause of `DATABASE-DESIGN.md` §10 is not implementable | certain (enum has no authoring value) | scope ambiguity at C02-05 | record the task finding in `IMPLEMENTATION-LOG.md`; no enum change in M02 (out of scope) |
| R-207 | draft becomes visible before publish | low | students see unfinished content | every student read filters `status = 'published'` server-side; drafts visible only to the author (RD-LEARN-02) |

## 2. Project Blockers

| Blocker | Applies to M02? | State |
| :--- | :--- | :--- |
| `BLK-001` (school curriculum validation) | yes — CP rows seed `provisional` and carry the marker until school validation | open |
| `BLK-002` (school materials for RAG) | no — corpus is platform-authored module content, not school files | open |
| `BLK-003` (LLM provider decision) | no — no provider code in M02; the `material_chunks` embedding column stays null for M04 | open |

`BLK-001` is handled as data, not a stop: provisional rows render the `REQUIRING SCHOOL
VALIDATION` marker and never assert an unsupplied curriculum fact
(`SEED-DATA-STRATEGY.md` §3, `DOCUMENTATION-STANDARDS.md` §5).

## 3. Escalation

A risk that materializes stops only its chapter: the issue, its impact and the proposed
recovery are recorded here and in `docs/10-tasks/PROGRESS.md`, then the human decides
(`AGENTS.md` §8 — blocking ambiguity). A materialized `R-206` is recorded as a task finding
and the §10 clause is deferred to the milestone owning the enum change.

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-07
