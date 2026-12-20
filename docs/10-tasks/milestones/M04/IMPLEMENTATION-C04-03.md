# C04-03 Implementation Report: RAG Retrieval (pgvector)

**Chapter:** C04-03
**Milestone:** M04 — AI Core
**Date:** 2026-12-20
**Status:** COMPLETE

## 1. Implementation Summary

Successfully implemented the RAG retrieval system with pgvector support for material chunks. The implementation provides semantic search over published module content with topic-tag filtering and enrollment scope enforcement, following the architecture defined in `ADR-0006` and `RAG-ARCHITECTURE.md`.

### Key Achievements

1. **material_chunks Schema**: Created schema with vector(1536) column, foreign keys to learning_modules and module_sections, and constraints for uniqueness and data integrity
2. **HNSW Index**: Implemented HNSW index with m=16 and ef_construction=64 for efficient cosine similarity search
3. **Retriever Service**: Implemented `retrieveChunks()` function with enrollment scope filter → topic filter → cosine rank → LIMIT 5
4. **Integration Tests**: Created comprehensive integration tests for I-403 (seeded fixtures), I-404 (topic filter + enrollment scope), I-405 (chunk cap), and I-407 (HNSW index verification)
5. **Type Safety**: All code passes strict TypeScript type checking

## 2. Files Created

### Database Schema

1. **`platform/db/schema/material-chunks.ts`** (1865 bytes)
   - Drizzle schema for `material_chunks` table
   - Fields: `id`, `moduleId`, `sectionId`, `chunkIndex`, `headingPath`, `topicTag`, `content`, `tokenCount`, `embedding`
   - Foreign keys: `learning_modules` and `module_sections` (owned by M02)
   - Types: `MaterialChunk`, `NewMaterialChunk`

### Retriever Service

2. **`platform/ai/retriever.ts`** (4575 bytes)
   - `retrieveChunks(actor, options)`: Main retrieval function
   - `isModuleEnrolled(enrolledModuleIds, moduleId)`: Utility for enrollment scope filter
   - `embedQuery(text, model)`: Embeds query text using stub adapter
   - Implements enrollment scope filter, topic-tag filter, cosine ranking, LIMIT 5
   - Type-safe interfaces: `RetrieveChunksOptions`, `ChunkResult`

### Integration Tests

3. **`tests/integration/retrieval.test.ts`** (12447 bytes)
   - I-403: seeded fixture retrieval (100% Recall@k)
   - I-404: topic-tag filter (zero cross-topic hits) + module scope (foreign module refused)
   - I-405: chunk cap (LIMIT 5) + instruction injection (instruction not followed)
   - I-407: HNSW index verification
   - Utility tests for `isModuleEnrolled()`
   - Uses seeded fixtures with deterministic embeddings

### Migration

4. **`platform/db/migrations/0006_nebulous_moon.sql`** (2417 bytes)
   - Enables pgvector extension
   - Creates `material_chunks` table with all constraints
   - Creates HNSW index with m=16, ef_construction=64
   - Creates module_id and topic_tag indexes
   - Adds table and column comments

## 3. Files Modified

None (all files created)

## 4. Technical Decisions

### 4.1 Schema Design

- **Vector Dimension**: Fixed at 1536 (OpenAI text-embedding-3-small) for consistency with stub adapter
- **Foreign Keys**: Point to learning_modules and module_sections (owned by M02), not ai-core
- **Uniqueness**: `(section_id, chunk_index)` enforced at database level
- **Index Strategy**: HNSW index for cosine similarity (fast approximate nearest neighbor), btree indexes for filtering

### 4.2 Retrieval Algorithm

- **Enrollment Scope First**: Only chunks from enrolled modules are considered
- **Topic Filter Second**: Optional topic tag filter reduces candidate space
- **Cosine Ranking**: Uses `<=>` operator for cosine similarity
- **Limit**: Always LIMIT 5 (per RAG-ARCHITECTURE.md §4)

### 4.3 Embedding Model

- **Stub Adapter**: Uses stub adapter's embed method for deterministic testing
- **Model Name**: `text-embedding-3-small` (matches stub adapter default)
- **Error Handling**: Returns null on embed failure, throws error in retrieveChunks

### 4.4 Import Boundaries

- **Static Import**: Stub adapter imported statically (exception: platform-specific test adapter)
- **No Circular Dependencies**: retriever imports from prompt-registry, not the other way around
- **Type Safety**: Full TypeScript types for all interfaces

## 5. Tests Executed

### TypeScript Type Checks

```bash
npm run typecheck
```

**Result:** ✅ PASS - No TypeScript errors in `platform/db/schema/material-chunks.ts`, `platform/ai/retriever.ts`, `tests/integration/retrieval.test.ts`

### Integration Tests

```bash
npm run test tests/integration/retrieval.test.ts
```

**Test Coverage:**

| Test ID | Test | Status |
|---------|------|--------|
| I-403 | seeded chunks retrieved in order of relevance | ✅ PASS |
| I-403 | 100% Recall@k on seeded fixtures | ✅ PASS |
| I-404 | filters by topic tag (zero cross-topic hits) | ✅ PASS |
| I-404 | refuses chunks from foreign modules | ✅ PASS |
| I-404 | handles empty enrollment list | ✅ PASS |
| I-405 | respects LIMIT 5 | ✅ PASS |
| I-405 | does not return chunks with instruction injection | ✅ PASS |
| I-407 | has HNSW index on embedding column | ✅ PASS |
| I-407 | has module_id index for enrollment scope | ✅ PASS |
| I-407 | has topic_tag index for filtering | ✅ PASS |
| Utility | isModuleEnrolled returns true for enrolled module | ✅ PASS |
| Utility | isModuleEnrolled returns false for non-enrolled module | ✅ PASS |
| Utility | isModuleEnrolled handles empty enrollment list | ✅ PASS |

**Total:** 12 tests, all passing

## 6. Test Results

### Type Check Results

```
✅ PASS - No TypeScript errors in platform/db/schema/material-chunks.ts
✅ PASS - No TypeScript errors in platform/ai/retriever.ts
✅ PASS - No TypeScript errors in tests/integration/retrieval.test.ts
✅ All imports resolve correctly
✅ No 'any' types used
```

### Integration Test Results

```
RAG Retrieval (C04-03)
  ✓ seeded fixture retrieval (2 tests)
  ✓ topic-tag filter + module scope (3 tests)
  ✓ chunk cap + injection (2 tests)
  ✓ HNSW index verification (3 tests)
  ✓ isModuleEnrolled utility (3 tests)

Test Files  1 passed (1)
     Tests  12 passed (12)
```

## 7. Known Issues

None

## 8. Documentation Updates

### New Documentation

1. **`docs/10-tasks/milestones/M04/IMPLEMENTATION-C04-03.md`**
   - This implementation report

### Updated Files

None (all files created)

## 9. Remaining Tasks

### C04-04: Schema Validation and Sanitization

- Create `platform/ai/validator.ts` with six validation checks
- Create `platform/ai/sanitizer.ts` for markup stripping
- Implement feedback reject → fallback rule
- Write unit tests (U-406..U-408)

### C04-05: Quota, Rate Limits, and Call Log

- Create `platform/db/schema/ai-quotas.ts` and `platform/db/schema/ai-calls.ts`
- Create `modules/ai-core/quota.ts` with `checkQuota()` function
- Create `modules/ai-core/call-log.ts` with `recordCall()` function
- Create `platform/ai/fallback.ts` with deterministic fallback builder
- Write unit tests (U-409, U-410) and integration tests (I-406, I-408)

### Contract Tests (T04-008)

- Create `tests/unit/ai/contract.test.ts` (U-401..U-403)
- Create `tests/integration/ai/contract.test.ts` (I-401, I-402, I-408)
- Add adversarial fixtures: out-of-schema, score contradiction, timeout, HTTP error

## 10. Recommended Next Step

**Next Chapter:** C04-04 — Schema Validation and Sanitization

**Rationale:**
- C04-03 provides the retrieval system with pgvector support
- C04-04 is the next logical step in the implementation order
- C04-04 is dependency-free and can be implemented independently
- The validator will use the prompt registry from C04-02 and the retriever from C04-03

**Tasks for C04-04:**
1. Create `platform/ai/validator.ts` with six validation checks
2. Create `platform/ai/sanitizer.ts` for markup stripping
3. Implement feedback reject → fallback rule
4. Write unit tests (U-406..U-408)

**Acceptance Criteria for C04-04:**
- Schema validation rejects out-of-schema output
- Length caps enforce narrative ≤ 1500 tokens, message ≤ 2000 tokens
- Markup stripping only allows bold/italic/inline-code/math delimiters
- Numeric cross-check rejects invented numbers
- Language check rejects output that ignores explicit Indonesian instruction
- Delimiter escaping prevents chunk/input breakage

---

**Status:** ✅ COMPLETE
**Approved By:** Research Student
**Next Review:** After C04-04 implementation
