# Knowledge Base Strategy

Stage: 6 — AI
Scope: what the AI knowledge base contains, how it stays fresh and honest, and how it expands
when the open blockers close. The retrieval store is specified in `RAG-ARCHITECTURE.md`; this
document is about the content behind it.
Related: `BLOCKERS.md` `BLK-001`/`BLK-002`, `CURRICULUM-MAPPING.md`,
`SEED-DATA-STRATEGY.md` §3 (demo modules), `RAG-ARCHITECTURE.md`, `AI-TUTOR-SPEC.md`,
`AI-EVALUATION-PLAN.md` (`SM-03`).

## 1. What the Corpus Contains

| Content | In the corpus | Source |
| :--- | :--- | :--- |
| Platform-authored modules | yes | `learning_modules` + `module_sections`, published, teacher-approved |
| School material (`modul ajar`, handouts, PUIL extracts) | only after `BLK-002` closes | Supplied by the school, teacher-approved |
| Simulation concepts | yes, as module text | The module that hosts each simulation |
| Question banks and answer keys | never | `questions` and `question_options` are not indexed |
| Teacher notes, chat history, other students' data | never | Out of scope by design (`AI-SAFETY-GUARDRAILS.md` §5) |

## 2. Blocker Interaction

| Blocker | Effect on the corpus | Marker |
| :--- | :--- | :--- |
| `BLK-001` | Module objectives keep `REQUIRING SCHOOL VALIDATION` while the official CP/ATP document is absent; the corpus indexes the same provisional content | `provisional` on CP rows, rendered in the UI |
| `BLK-002` | Only platform-authored demonstration modules index; `SM-03` is measured on that corpus and the limitation is recorded with the result | `RAG-ARCHITECTURE.md` §7 |
| `BLK-003` | Embedding model and provider are configuration; the corpus content is unaffected | `LLM-PROVIDER-STRATEGY.md` §1 |

Closing `BLK-002` adds school content through the normal authoring-and-publication path; nothing
in the retrieval code changes, only the corpus (`RAG-ARCHITECTURE.md` §1).

## 3. Curation Rules

| Rule | Enforcement |
| :--- | :--- |
| Teacher approval before indexing | A module indexes only when `published`; publishing is a teacher action (`FR-LEARN-004`) |
| One source of truth | Chunks derive from section content; editing a section and re-publishing replaces the chunks, never leaves stale text (`ADR-0006`) |
| No fabricated references | The prompt forbids citing anything outside the retrieved chunks; a chunk is cited by heading path (`PROMPT-ENGINEERING.md` §4) |
| Freshness | `updated_at` of a module drives re-publication; a re-published module re-embeds in one transaction |
| Archive | Archiving deletes chunks (S-08); a retrieved citation can never point to an archived module |

## 4. Topic Tags and Weak Topics

| Link | Detail |
| :--- | :--- |
| Chunk tag | `material_chunks.topic_tag` equals the module topic (one of the six curriculum tags) |
| Weak topic | Computed from `questions.topic_tag` × `student_answers`, below the mastery threshold |
| Retrieval tie | The retriever filters by the weak topic first, then ranks by cosine (`RAG-ARCHITECTURE.md` §4) |
| Mastery threshold | A fixed percentage of correct answers per topic, defined once in `ai-core` configuration, not per evaluation |

## 5. Size and Token Budgets

| Metric | Bound | Reason |
| :--- | :--- | :--- |
| Chunk | ≤ 300 tokens, target 150–250 | Fits the 1 500-token retrieval budget at five chunks |
| Sections per module | Chunk count is unbounded; the per-query limit (5) is the bound that matters | The corpus can grow without changing the prompt |
| Embedding dimension | 1536, fixed by schema | A dimension change forces a full re-embed (`ADR-0006`) |

## 6. Expansion Path

| Step | Trigger |
| :--- | :--- |
| `BLK-002` closes | School materials are uploaded, teacher-approved, published per module; chunks index in the same publish transaction |
| `BLK-001` closes | Module objectives and CP rows update in place; `REQUIRING SCHOOL VALIDATION` markers are removed; content text is re-published and re-embedded |
| More modules | The same authoring path; nothing about retrieval changes |
| More languages | Not in scope for v1; the corpus is Indonesian |

## 7. Test Obligations

| Test | Expectation |
| :--- | :--- |
| No question bank in corpus | A retrieval query containing a live item's stem returns no `questions` text |
| Freshness | Editing a section and re-publishing returns the new text and deletes the old chunk ids |
| Tag integrity | Every chunk's topic tag matches its module's topic |
| Blocker honesty | While `BLK-002` is open, `SM-03` output records that the sample drew only from platform-authored content |
| Archive purge | Archiving a module removes its chunks; a subsequent query finds nothing |

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-05