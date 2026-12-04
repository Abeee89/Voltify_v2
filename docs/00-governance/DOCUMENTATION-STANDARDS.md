# Documentation Standards

Stage: 0 — Initialization
Scope: how every document in `docs/` is named, structured, identified, tracked and approved.

## 1. Location and File Naming

- A document lives in `docs/<NN>-<topic>/`, where `<NN>` is the two-digit stage directory
  already present in the skeleton (`00-governance` … `13-reports`).
- File names use `UPPER-KEBAB-CASE.md`: uppercase ASCII words separated by single hyphens,
  with the `.md` extension. No spaces, no underscores, no camel case.
- Fixed-name contract files are named exactly as their producing prompt requires (for example
  `docs/01-discovery/PRD.md`, `docs/02-architecture/SDD.md`). A prompt's filename list is
  binding; an agent MUST NOT rename or re-scope it.
- Diagrams written as Mermaid source use the same base name as the document they belong to
  with the `.mmd` extension (for example `docs/03-data/ERD.md` and `docs/03-data/ERD.mmd`).

## 2. Document Shape

- The first line is a single H1 (`#`) title naming the topic of the document. No front-matter
  block, no YAML header, no badge lines.
- Section headings use `##` and `###`. Numeric section prefixes are used only when the
  producing prompt prescribes an order.
- Tables are used for enumerable content (requirements, mappings, metrics, endpoints,
  blockers). Prose is used only where a table cannot carry the meaning.
- Mermaid is the default diagram notation for flows, sequences, states and dependencies.

## 3. Requirement Identifiers

Requirement, non-functional-requirement and user-story identifiers are **defined only in
`docs/01-discovery/PRD.md`** and `docs/01-discovery/USER-STORIES.md`. Every other document
references them and never redefines, renumbers or reassigns them.

| Kind | Pattern | Domain tokens |
| :--- | :--- | :--- |
| Functional requirement | `FR-<DOMAIN>-<NNN>` | `AUTH`, `CLASS`, `LEARN`, `SIM`, `ASSESS`, `AI`, `ANALYTICS`, `EXTRA`, `NOTIF`, `ADMIN` |
| Non-functional requirement | `NFR-<CATEGORY>-<NNN>` | `PERF`, `SEC`, `A11Y`, `COMPAT`, `OBS`, `DATA` |
| User story | `US-<DOMAIN>-<NNN>` | same tokens as functional requirements |

`<NNN>` is a zero-padded three-digit sequence, numbered from `001` inside each domain, with no
gaps and no reuse after a deletion (a withdrawn identifier is marked withdrawn, never
recycled). Only `MUST`, `SHOULD` and `MAY` are valid priorities; a priority cell contains one
of those tokens and nothing else.

Because identifier integrity is machine-checked, requirement rows in the PRD begin at column 1
with the literal `| FR-` or `| NFR-` — no leading indentation and no bold marker — so that
per-domain counts can be produced with a single text search.

## 4. Language and Terminology

Technical documentation is English; user-facing educational content, AI Tutor responses and
curriculum names remain Indonesian. Curriculum terms (`Capaian Pembelajaran`, `Tujuan
Pembelajaran`, `Asesmen`, `Fase E`, `Kelas X`, topic names in `Resume_...md` §4) are written in
Indonesian on first and every later mention, with an English gloss only where the mapping is
not obvious.

## 5. Honesty Rules for Unsupplied Evidence

- A statement about school-specific curriculum content (CP codes, ATP sequences, `Tujuan
  Pembelajaran` wording, assessment indicators) MUST end either with a citation of an official
  document held by the repository or with the literal marker `REQUIRING SCHOOL VALIDATION`.
- Generic Kurikulum Merdeka text MUST NOT be presented as this school's document.
- Reserved unfinished-work markers and square-bracket slot notes are forbidden in delivered
  documents; an unsupplied fact is either cited or marked `REQUIRING SCHOOL VALIDATION`. A
  template may declare a slot as an angle-bracket token (`<DOMAIN>`, `<MILESTONE_ID>`) inside
  `DOCUMENT-TEMPLATES.md`, because a template is a form, not a claim.

## 6. Status, Ownership and Approval

Every delivered document ends with exactly this footer block, separated from the body by a
horizontal rule:

```
---

Status: DRAFT | REVIEWED | APPROVED
Owner: <accountable role>
Last Updated: <YYYY-MM-DD>
```

- `Status:` is the only approval mechanism in this project. A document is approved by a human
  changing `DRAFT` → `REVIEWED` → `APPROVED`; an agent MUST NOT advance a document's status.
- `Owner:` is the accountable role name, not a person's identity. For Stage 0 and Stage 1
  deliverables the accountable role is the Research Student.
- `Last Updated:` is the date of the most recent substantive edit.

## 7. Versioning, Tracking and Change

- Generated documents are tracked in git like any other deliverable; the repository history is
  the change log, so no in-document version history section is required.
- Workflow prompts `0`–`17` and `AGENTS.md` are read-only inputs and are never edited by a
  stage; a document that needs a rule changed proposes the change in `GOVERNANCE.md` instead.
- When an implementation change makes a document inaccurate, the document is updated in the
  same milestone that caused the change (AGENTS.md §12); a stale document is not "complete".

## 8. Quality Gates for Any Documentation Stage

1. Filenames match the producing prompt's list exactly.
2. No forbidden placeholder markers (§5).
3. Every referenced requirement identifier exists in the PRD.
4. Every defined requirement identifier is referenced by at least one user story, scope bullet
   or metric.
5. Priorities use only `MUST` / `SHOULD` / `MAY`.
6. Every file carries the §6 footer.

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-05
