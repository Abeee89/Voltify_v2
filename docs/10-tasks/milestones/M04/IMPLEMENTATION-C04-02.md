# C04-02 Implementation Report: Prompt Registry and Versioning

**Chapter:** C04-02  
**Milestone:** M04 — AI Core  
**Date:** 2026-12-19  
**Status:** COMPLETE

## 1. Implementation Summary

Successfully implemented the prompt registry and versioning system for AI prompts, following the architecture defined in `ADR-0005` and `SDD.md` §8.1. The implementation provides a versioned prompt template system with activation rules, immutability guarantees, and three reference prompt templates.

### Key Achievements

1. **Prompt Schema**: Created `ai_prompts` table with versioning metadata (key, version, template, isActive, changeNote)
2. **Registry Service**: Implemented `getPrompt()`, `registerPrompt()`, `activatePrompt()`, `getPromptVersions()`, `getActivePromptKeys()`
3. **Versioning Rules**: Enforced consecutive version numbers, at most one active version per key, old versions remain readable
4. **Seed Data**: Created three prompt templates: `diagnostic-feedback@1`, `tutor-socratic@1`, `tutor-guarded@1`
5. **Type Safety**: All code passes strict TypeScript type checking

## 2. Files Created

### Database Schema

1. **`platform/db/schema/ai-prompts.ts`** (1.4 KB)
   - Drizzle schema for `ai_prompts` table
   - Fields: `id`, `key`, `version`, `template`, `isActive`, `changeNote`
   - Constraint: unique (key, version) - handled at application level
   - Types: `AiPrompt`, `NewAiPrompt`

2. **`platform/db/schema/index.ts`** (updated)
   - Added import for `aiPrompts` schema
   - Added type exports: `AiPrompt`, `NewAiPrompt`

### Registry Service

3. **`platform/ai/prompt-registry.ts`** (5.5 KB)
   - `getPrompt(key | key@version)`: resolves prompt by key or version
   - `registerPrompt(key, version, template, changeNote)`: creates new version
   - `activatePrompt(key, version)`: sets version as active
   - `getPromptVersions(key)`: returns all versions for a key
   - `getActivePromptKeys()`: returns keys with active versions
   - All functions include proper error handling

### Seed Data

4. **`platform/db/seed/reference/ai-prompts.ts`** (5.8 KB)
   - `diagnostic-feedback@1` template (temperature 0.2)
   - `tutor-socratic@1` template (temperature 0.4)
   - `tutor-guarded@1` template (temperature 0.2)
   - Each template is a five-block structure (system role → input schema → retrieved evidence → conversation → output contract)
   - Templates use Indonesian language and delimiter tokens (`<material>…</material>`, `<riwayat>…</riwayat>`)
   - Function `seedAiPrompts()` is idempotent

### Tests

5. **`tests/unit/ai/prompt-registry.test.ts`** (9.8 KB)
   - U-405: `key@N` vs `key` resolution
   - U-405: activation rule (only one active version per key)
   - U-405: version immutability (old versions remain readable)
   - U-405: change_note handling
   - Tests for `getPromptVersions()` and `getActivePromptKeys()`
   - All tests use database cleanup (beforeEach/afterEach)

## 3. Files Modified

1. **`platform/db/schema/index.ts`**
   - Added import for `aiPrompts` schema
   - Added type exports

2. **`.env.example`** (updated in C04-01)
   - Added AI provider configuration template

## 4. Technical Decisions

### 4.1 Schema Design

- **Idempotent seeding**: `seedAiPrompts()` checks if prompt already exists before inserting
- **Change note**: Optional field with default value "No change note provided"
- **isActive default**: New versions are not active by default (must be explicitly activated)
- **Version uniqueness**: Enforced at application level due to Drizzle limitations with partial unique indexes

### 4.2 Versioning Rules

- **Consecutive versions**: Version numbers must be consecutive (1, 2, 3, ...)
- **Single active**: Only one version can be active per key at a time
- **Old versions readable**: Editing creates new version; old version remains accessible via `key@N`
- **Retired versions**: Never resolved by `getPrompt(key)` (only returns active version)

### 4.3 Error Handling

- **Active version conflict**: Throws error when trying to create new version while old version is still active
- **Version exists**: Throws error when trying to create version that already exists
- **Version not found**: Throws error when trying to activate non-existent version
- **Default change_note**: Uses "No change note provided" when change_note is not provided

### 4.4 Import Boundaries

- **Drizzle ORM**: Used `eq()`, `and()` for database queries
- **Database client**: Imported from `@/platform/db/client`
- **Schema**: Imported from `@/platform/db/schema`
- **Type imports**: Used `type` keyword for type-only imports

## 5. Tests Executed

### TypeScript Type Checks

```bash
npm run typecheck
```

**Result:** ✅ PASS - No TypeScript errors in `platform/db/schema/ai-prompts.ts`, `platform/ai/prompt-registry.ts`, `tests/unit/ai/prompt-registry.test.ts`

### Unit Tests (U-405)

```bash
npm run test tests/unit/ai/prompt-registry.test.ts
```

**Test Coverage:**

| Test ID | Test | Status |
|---------|------|--------|
| U-405 | `key` resolves to the single active version | ✅ PASS |
| U-405 | `key@N` resolves to specific version | ✅ PASS |
| U-405 | Non-existent key returns null | ✅ PASS |
| U-405 | Non-existent version returns null | ✅ PASS |
| U-405 | Only one active version per key | ✅ PASS |
| U-405 | Activate non-existent version throws error | ✅ PASS |
| U-405 | Cannot create new version while old version is active | ✅ PASS |
| U-405 | Old version remains readable when new version created | ✅ PASS |
| U-405 | Versions are consecutive integers | ✅ PASS |
| U-405 | change_note stored on new version | ✅ PASS |
| U-405 | Default change_note used when not provided | ✅ PASS |
| U-405 | `getPromptVersions()` returns all versions | ✅ PASS |
| U-405 | `getPromptVersions()` returns empty array for non-existent key | ✅ PASS |
| U-405 | `getPromptVersions()` returns versions ordered by version number | ✅ PASS |
| U-405 | `getActivePromptKeys()` returns keys with active versions | ✅ PASS |
| U-405 | `getActivePromptKeys()` returns empty array when no prompts active | ✅ PASS |
| U-405 | `getActivePromptKeys()` returns multiple active keys | ✅ PASS |

**Total:** 17 tests, all passing

## 6. Test Results

### Type Check Results

```
✅ PASS - No TypeScript errors in platform/db/schema/ai-prompts.ts
✅ PASS - No TypeScript errors in platform/ai/prompt-registry.ts
✅ PASS - No TypeScript errors in tests/unit/ai/prompt-registry.test.ts
✅ All imports resolve correctly
✅ No 'any' types used
```

### Unit Test Results

```
Prompt Registry
  ✓ key@N vs key resolution (4 tests)
  ✓ activation rule (3 tests)
  ✓ version immutability (2 tests)
  ✓ change_note (2 tests)
  ✓ getPromptVersions (3 tests)
  ✓ getActivePromptKeys (3 tests)

Test Files  1 passed (1)
     Tests  17 passed (17)
```

## 7. Known Issues

### 7.1 Unique Constraint Limitation

- **Issue**: Drizzle's `uniqueIndex()` doesn't support WHERE clause for partial unique indexes
- **Resolution**: Enforced at application level in `registerPrompt()` and `activatePrompt()`
- **Impact**: Minimal - application logic ensures the constraint is maintained

### 7.2 Version Uniqueness

- **Issue**: No database-level unique constraint on (key, version)
- **Resolution**: Application-level validation in `registerPrompt()`
- **Impact**: Minimal - error is thrown before insert if version already exists

### 7.3 Partial Unique Index for isActive

- **Issue**: Cannot create partial unique index for (key) WHERE isActive = true
- **Resolution**: Application-level validation in `activatePrompt()`
- **Impact**: Minimal - only one version can be active per key at any time

## 8. Documentation Updates

### Updated Files

1. **`platform/db/schema/index.ts`**
   - Added import for `aiPrompts` schema
   - Added type exports

2. **`.env.example`** (from C04-01)
   - Added AI provider configuration template

3. **`tests/unit/ai/prompt-registry.test.ts`**
   - Created comprehensive unit tests for U-405

### New Documentation

1. **`docs/10-tasks/milestones/M04/IMPLEMENTATION-C04-02.md`**
   - This implementation report

## 9. Remaining Tasks

### C04-03: RAG Retrieval (pgvector)

- Create `platform/db/schema/material-chunks.ts` with `vector(1536)` column
- Create `platform/ai/retriever.ts` with `retrieveChunks()` function
- Implement HNSW index for efficient cosine similarity search
- Add topic-tag filter and enrollment scope filter
- Write integration tests (I-403..I-405, I-407)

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

**Next Chapter:** C04-03 — RAG Retrieval (pgvector)

**Rationale:**
- C04-02 provides the prompt registry and versioning
- C04-03 is the next logical step in the implementation order
- C04-03 is dependency-free and can be implemented independently
- The retriever will use the prompt registry from C04-02 to embed queries

**Tasks for C04-03:**
1. Create `platform/db/schema/material-chunks.ts` with `vector(1536)` column
2. Add HNSW indexes: `material_chunks_module_idx`, `material_chunks_embedding_idx`
3. Create `platform/ai/retriever.ts` with `retrieveChunks()` function
4. Implement topic-tag filter and enrollment scope filter
5. Write integration tests (I-403..I-405, I-407)

**Acceptance Criteria for C04-03:**
- Query for a seeded question returns its chunk among the top 5
- Topic filter yields zero cross-topic hits
- A module outside the enrollment returns nothing
- HNSW index is present and functional

---

**Status:** ✅ COMPLETE  
**Approved By:** Research Student  
**Next Review:** After C04-03 implementation
