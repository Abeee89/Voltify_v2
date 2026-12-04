# ADR-0006: Retrieval with pgvector Inside Neon

Stage: 2 — Architecture
Date: 2026-12-05
Decision status: Accepted at G2 (2026-12-05); corpus expansion remains blocked by `BLK-002`

## Context

`AGENTS.md` §5 requires RAG grounded in approved learning materials, and the design reference
(`Resume` §2, §7, §8.1) proposes `pgvector` in Neon. The corpus will be teacher-owned: modules
written in this platform plus, later, school `modul ajar` (blocked by `BLK-002`). Answers must be
traceable to the chunk that supported them, because `SM-03` measures groundedness on a reviewed
sample.

## Decision

- Store chunks and embeddings in a `material_chunks` table in Neon with `vector` and a module and
  topic-tag reference.
- Embed at publication time, not at request time: publishing a module splits its sections into
  chunks, embeds each chunk and stores the vectors. Request-time retrieval therefore costs one
  query, not an embedding call.
- Chunk by section with its heading path retained, so a retrieved chunk can be shown as a
  citation and re-read in context.
- Retrieve by filtering on topic tag first, then ranking by cosine distance, returning at most
  five chunks. Persist the returned chunk identifiers with the AI response.
- Only content marked approved by a teacher is embedded. Unpublished drafts never enter the
  index.

## Alternatives Considered

| Alternative | Advantages | Disadvantages | Verdict |
| :--- | :--- | :--- | :--- |
| External vector database (Pinecone, Qdrant, Weaviate) | Purpose-built ANN, managed scaling | Second stateful system, second credential, second backup and cost line for one school's corpus | Rejected |
| PostgreSQL full-text search only | No embedding cost, simple | Misses paraphrase and concept-level questions, which is exactly the tutor's use case | Rejected |
| Hybrid lexical plus vector | Best recall | Two rankings to tune and explain in a thesis; can be added later without changing the schema | Deferred, not adopted |
| `pgvector` in Neon (chosen) | One database, one backup, joins to module data, transactional publication | Index maintenance and a dimension change require a re-embed | Accepted |

## Consequences

- Positive: a module and its vectors are published in one transaction, so a student can never
  retrieve text that the module no longer shows.
- Positive: chunk identifiers in the response make groundedness auditable without re-running the
  model.
- Negative: changing the embedding model invalidates every vector and requires a full re-embed;
  that operation must be scripted and recorded as a maintenance step.
- Negative: until `BLK-002` closes, the corpus contains only modules authored in the platform,
  and `SM-03` must state that limitation.

## Verification

- A publication test proves that drafting then publishing produces chunks exactly once, and that
  re-publishing replaces rather than duplicates them.
- A retrieval test proves a topic-filtered query returns chunks from the requested topic only.
- An evaluation test proves every stored response carries its chunk identifiers, or an explicit
  empty list when retrieval found nothing.

## References

`PRD.md` `FR-AI-003`; `SDD.md` §8.4; `DATA-FLOW.md` §6–§7; `BLOCKERS.md` `BLK-002`;
`SUCCESS-METRICS.md` `SM-03`; `Resume_Pengembangan_E-Learning_Dasar_Listrik_AI.md` §2, §7.

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-05