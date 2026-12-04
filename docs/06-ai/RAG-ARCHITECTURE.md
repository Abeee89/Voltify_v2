# RAG Architecture

Stage: 6 — AI
Scope: how approved learning material becomes retrievable, how retrieval is queried, and how
every answer stays traceable to the chunks that grounded it. The store and the query are fixed
by ADR-0006 (pgvector in Neon); this document specifies the pipeline around them.
Related: ADR-0006, `SDD.md` §8.4, `DATA-DICTIONARY.md` `material_chunks`,
`DATA-LIFECYCLE.md`, `KNOWLEDGE-BASE-STRATEGY.md`, `PROMPT-ENGINEERING.md`, `BLOCKERS.md`
`BLK-002`.

## 1. Corpus Policy

| Rule | Detail |
| :--- | :--- |
| Only approved content is indexed | Content of a published module only; a draft never enters the index (`ADR-0006`) |
| Chunks are derived, not authored | Splitting happens at publication time from `module_sections.content_markdown` |
| One transaction | Module publication and its chunk insert are atomic; a student can never retrieve text the module no longer shows |
| Deletion | Archiving a module deletes its chunks in the same transaction (`DATABASE-CONSTRAINTS.md` S-08) |
| Scope | Until `BLK-002` closes, the corpus contains only platform-authored modules; `SM-03` records that limitation (`ADR-0006` §Consequences) |

## 2. Chunking

| Rule | Detail |
| :--- | :--- |
| Unit | One section is one chunk unit; a long section is split at paragraph boundaries |
| Size | ≤ 300 tokens per chunk (`token_count` stored), target 150–250 |
| Heading path | `heading_path` joins the section headings, used as the citation label |
| Topic tag | Inherited from the module's topic (`material_chunks.topic_tag`) |
| Splitting rules | Split only at blank lines or Markdown headings; never inside a formula, a code span or a sentence |
| Math | KaTeX blocks stay inside one chunk so a retrieved citation never starts mid-formula |

`chunk_index` is the position inside the section, and `(section_id, chunk_index)` is unique
(`DATABASE-CONSTRAINTS.md`).

## 3. Embedding at Publication

```mermaid
flowchart TD
    P[publishModule] --> TX[Transaction]
    TX --> D[Delete existing chunks of the module]
    TX --> C[Split sections into chunks]
    C --> E[embed each chunk text]
    E --> I[Insert material_chunks rows]
    TX --> R[Return chunk_count]
    E -. provider or embed error .-> F[status published_without_chunks]
```

| Failure | Behaviour |
| :--- | :--- |
| Embedding provider error | `AI_UNAVAILABLE` with `status: published_without_chunks`; the module is published and usable, retrieval is empty until a re-embed (`OP-LEARN-06`) |
| Embedding dimension change | Full re-embed of every module, recorded as a maintenance step (`ADR-0006` §Consequences) |
| Partial insert | The transaction rolls back; `chunk_count` is never a partial count |

## 4. Retrieval Query

```sql
SELECT id, section_id, heading_path, topic_tag, content
FROM material_chunks
WHERE module_id = ANY(:enrolled_module_ids)
  AND topic_tag = COALESCE(:topic, topic_tag)
ORDER BY embedding <=> :query_embedding
LIMIT 5
```

| Rule | Detail |
| :--- | :--- |
| Filter first, rank second | Topic tag filter then cosine distance (`<=>`) (`ADR-0006`) |
| Enrollment scope | The query is restricted to the student's enrolled classes' published modules; a chunk outside that scope is unreachable by construction |
| Candidate limit | The `LIMIT 5` is the retrieval cap; the context builder uses at most five chunks (`AI-ARCHITECTURE.md` §6) |
| Index | An HNSW index on the vector column, rebuilt on publication (`INDEXING-STRATEGY.md`) |

## 5. Query Embedding

| Rule | Detail |
| :--- | :--- |
| Source | The tutor question plus the page context (module title, active section heading) |
| Model | The same embedding model as publication, resolved by the registry; a mismatch is a startup error, not a silent wrong match |
| Cost | One embed call per tutor request, inside the quota guard (`FR-AI-013`) |
| Cache | The query embedding of identical consecutive questions within a session is reused once (dedupe by `client_message_id`), never beyond the turn |

## 6. Citation and Traceability

| Row | Records |
| :--- | :--- |
| `ai_evaluations.chunk_ids` | The chunks that grounded the feedback narrative |
| `chat_messages.chunk_ids` | The chunks that grounded an assistant tutor turn |
| `SM-03` | A reviewed answer is checked against its stored chunk ids; an answer citing nothing carries `{}` |

The heading path is the citation label rendered as a link back to the module section; a student
can always open the source of a claim. A retrieved chunk that the model did not actually use is
still recorded as retrieved (`ADR-0006` verification), so the audit is of the retrieval, not of
the model's self-report.

## 7. Retrieval Failure Behaviour

| Case | Behaviour |
| :--- | :--- |
| No chunks for the topic | The tutor answers from the module text already on the page, or refuses beyond it (`SDD.md` §8.5) |
| Embedding call fails | `AI_UNAVAILABLE` before the provider text call; the stream closes with a fallback frame |
| Empty corpus | `BLK-002` open: the platform's own demo modules index; `SM-03` sample is drawn from those and the limitation is recorded |

## 8. Test Obligations

| Test | Expectation |
| :--- | :--- |
| Publish once | Drafting then publishing produces chunks exactly once; re-publishing replaces, never duplicates (`ADR-0006`) |
| Topic filter | A topic-filtered query returns chunks of the requested topic only |
| Enrollment scope | A query for a module outside the student's enrollment returns nothing |
| Chunk integrity | No chunk starts or ends inside a formula or a code span |
| Re-embed | Changing the embedding model triggers a full re-embed and every vector is replaced |

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-05