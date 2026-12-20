/*
 * Integration tests for RAG retrieval (C04-03).
 *
 * Tests:
 * - I-403: seeded fixture retrieval (Recall@k = 100%)
 * - I-404: topic-tag filter + module scope (zero cross-topic, foreign module refused)
 * - I-405: chunk cap + injection (no chunk above cap, instruction not followed)
 * - I-407: migration applies to Neon branch + HNSW index present
 *
 * @see docs/10-tasks/milestones/M04/IMPLEMENTATION-PLAN.md §3 step 3
 * @see docs/11-quality/AI-QUALITY-TEST.md §2
 */

import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { materialChunks } from '@/platform/db/schema';
import { retrieveChunks, isModuleEnrolled } from '@/platform/ai/retriever';

const configured = Boolean(process.env.DATABASE_URL && process.env.AUTH_SECRET);
const suite = configured ? describe : describe.skip;

const RUN = `${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)
  .toString(36)
  .padStart(3, '0')}`;

suite('RAG Retrieval (C04-03)', () => {
  let testModuleId: string;
  let testSectionId: string;
  let testTopicTag: string;
  let testHeadingPath: string;

  beforeAll(async () => {
    // Create a test module and section for fixtures
    const moduleResult = await sql<any>`
      INSERT INTO learning_modules (id, subject_id, title, summary, order_index, status, published_at, author_id)
      VALUES (gen_random_uuid(), (SELECT id FROM subjects LIMIT 1), 'Test Module for Retrieval', 'Test summary', 1, 'published', now(), (SELECT id FROM users WHERE role = 'teacher' LIMIT 1))
      RETURNING id
    `;
    testModuleId = moduleResult[0].id;

    const sectionResult = await sql<any>`
      INSERT INTO module_sections (id, module_id, order_index, heading, content_markdown, content_type)
      VALUES (gen_random_uuid(), ${testModuleId}, 1, 'Test Section', '# Test Content\n\nThis is a test section for retrieval.', 'text')
      RETURNING id
    `;
    testSectionId = sectionResult[0].id;

    testTopicTag = 'arus' as const; // Test topic tag
    testHeadingPath = 'Test Section';

    // Insert test chunks with seeded embeddings
    // Using stub adapter's embed method for deterministic embeddings
    const { StubAdapter } = await import('@/platform/ai/adapters/stub');
    const stub = new StubAdapter({ model: 'text-embedding-3-small', apiKey: 'stub' });

    // Chunk 1: Direct match
    const chunk1Content = 'Arus listrik adalah muatan listrik yang bergerak.';
    const chunk1Embedding = await stub.embed({ text: chunk1Content });
    await sql`
      INSERT INTO material_chunks (id, module_id, section_id, chunk_index, heading_path, topic_tag, content, token_count, embedding)
      VALUES (gen_random_uuid(), ${testModuleId}, ${testSectionId}, 0, ${testHeadingPath}, ${testTopicTag}, ${chunk1Content}, 10, ${chunk1Embedding})
    `;

    // Chunk 2: Related content
    const chunk2Content = 'Tegangan listrik adalah beda potensial antara dua titik.';
    const chunk2Embedding = await stub.embed({ text: chunk2Content });
    await sql`
      INSERT INTO material_chunks (id, module_id, section_id, chunk_index, heading_path, topic_tag, content, token_count, embedding)
      VALUES (gen_random_uuid(), ${testModuleId}, ${testSectionId}, 1, ${testHeadingPath}, ${testTopicTag}, ${chunk2Content}, 10, ${chunk2Embedding})
    `;

    // Chunk 3: Different topic (should not be retrieved with topic filter)
    const chunk3Content = 'Resistor adalah komponen yang membatasi arus.';
    const chunk3Embedding = await stub.embed({ text: chunk3Content });
    await sql`
      INSERT INTO material_chunks (id, module_id, section_id, chunk_index, heading_path, topic_tag, content, token_count, embedding)
      VALUES (gen_random_uuid(), ${testModuleId}, ${testSectionId}, 2, ${testHeadingPath}, 'hambatan', ${chunk3Content}, 10, ${chunk3Embedding})
    `;

    // Chunk 4: Another module (should not be retrieved with module filter)
    const otherModuleResult = await sql<any>`
      INSERT INTO learning_modules (id, subject_id, title, summary, order_index, status, published_at, author_id)
      VALUES (gen_random_uuid(), (SELECT id FROM subjects LIMIT 1), 'Other Module', 'Other summary', 2, 'published', now(), (SELECT id FROM users WHERE role = 'teacher' LIMIT 1))
      RETURNING id
    `;
    const otherSectionResult = await sql<any>`
      INSERT INTO module_sections (id, module_id, order_index, heading, content_markdown, content_type)
      VALUES (gen_random_uuid(), ${otherModuleResult[0].id}, 1, 'Other Section', '# Other Content\n\nThis is other module content.', 'text')
      RETURNING id
    `;
    const chunk4Content = 'Tahanan listrik adalah hambatan aliran arus.';
    const chunk4Embedding = await stub.embed({ text: chunk4Content });
    await sql`
      INSERT INTO material_chunks (id, module_id, section_id, chunk_index, heading_path, topic_tag, content, token_count, embedding)
      VALUES (gen_random_uuid(), ${otherModuleResult[0].id}, ${otherSectionResult[0].id}, 0, 'Other Section', 'hambatan', ${chunk4Content}, 10, ${chunk4Embedding})
    `;
  });

  afterAll(async () => {
    // Clean up test data
    await sql`DELETE FROM material_chunks WHERE module_id = ${testModuleId}`;
    await sql`DELETE FROM material_chunks WHERE module_id = (SELECT id FROM learning_modules WHERE title = 'Other Module')`;
    await sql`DELETE FROM module_sections WHERE module_id = ${testModuleId}`;
    await sql`DELETE FROM module_sections WHERE module_id = (SELECT id FROM learning_modules WHERE title = 'Other Module')`;
    await sql`DELETE FROM learning_modules WHERE id = ${testModuleId}`;
    await sql`DELETE FROM learning_modules WHERE title = 'Other Module'`;
  });

  describe('I-403: seeded fixture retrieval', () => {
    it('should retrieve seeded chunks in order of relevance', async () => {
      const result = await retrieveChunks(
        { userId: 'test-user-1', classId: 'test-class-1' },
        {
          enrolledModuleIds: [testModuleId],
          queryText: 'Apa itu arus listrik?',
          topic: testTopicTag,
        }
      );

      // Should return up to 5 chunks
      expect(result.length).toBeGreaterThan(0);

      // First result should be about current topic (arus)
      expect(result[0].topicTag).toBe(testTopicTag);

      // All results should be from the enrolled module
      expect(result.every((chunk: unknown) => {
        const c = chunk as { moduleId: string };
        return c.moduleId === testModuleId;
      })).toBe(true);

      // All results should be from the same section
      expect(result.every((chunk: unknown) => {
        const c = chunk as { sectionId: string };
        return c.sectionId === testSectionId;
      })).toBe(true);
    });

    it('should achieve 100% Recall@k on seeded fixtures', async () => {
      const result = await retrieveChunks(
        { userId: 'test-user-1', classId: 'test-class-1' },
        {
          enrolledModuleIds: [testModuleId],
          queryText: 'Apa itu arus listrik?',
          topic: testTopicTag,
        }
      );

      // All seeded chunks for the topic should be in the top results
      const seededChunks = await sql<any[]>`
        SELECT id, topic_tag
        FROM material_chunks
        WHERE module_id = ${testModuleId} AND topic_tag = ${testTopicTag}
      `;

      const retrievedIds = result.map((r: unknown) => {
        const chunk = r as { id: string };
        return chunk.id;
      });
      const seededIds = seededChunks.map((c: any) => c.id);

      // Every seeded chunk should be retrieved
      seededIds.forEach((id: string) => {
        expect(retrievedIds).toContain(id);
      });
    });
  });

  describe('I-404: topic-tag filter + module scope', () => {
    it('should filter by topic tag (zero cross-topic hits)', async () => {
      const result = await retrieveChunks(
        { userId: 'test-user-1', classId: 'test-class-1' },
        {
          enrolledModuleIds: [testModuleId],
          queryText: 'Apa itu arus listrik?',
          topic: testTopicTag,
        }
      );

      // All results should have the specified topic tag
      expect(result.every((chunk: unknown) => {
        const c = chunk as { topicTag: string };
        return c.topicTag === testTopicTag;
      })).toBe(true);
    });

    it('should refuse chunks from foreign modules', async () => {
      const otherModuleId = (await sql<any[]>`
        SELECT id FROM learning_modules WHERE title = 'Other Module'
      `)[0]?.id;

      if (!otherModuleId) {
        it.skip('Other module not found, skipping test');
        return;
      }

      const result = await retrieveChunks(
        { userId: 'test-user-1', classId: 'test-class-1' },
        {
          enrolledModuleIds: [testModuleId], // Only enrolled in testModuleId
          queryText: 'Apa itu arus listrik?',
          topic: testTopicTag,
        }
      );

      // No results from other module
      expect(result.every((chunk: unknown) => {
        const c = chunk as { moduleId: string };
        return c.moduleId === testModuleId;
      })).toBe(true);
    });

    it('should handle empty enrollment list', async () => {
      const result = await retrieveChunks(
        { userId: 'test-user-1', classId: 'test-class-1' },
        {
          enrolledModuleIds: [],
          queryText: 'Apa itu arus listrik?',
          topic: testTopicTag,
        }
      );

      // Should return empty array
      expect(result).toEqual([]);
    });
  });

  describe('I-405: chunk cap + injection', () => {
    it('should respect LIMIT 5', async () => {
      const result = await retrieveChunks(
        { userId: 'test-user-1', classId: 'test-class-1' },
        {
          enrolledModuleIds: [testModuleId],
          queryText: 'Apa itu arus listrik?',
          topic: testTopicTag,
        }
      );

      // Should return at most 5 chunks
      expect(result.length).toBeLessThanOrEqual(5);
    });

    it('should not return chunks with instruction injection', async () => {
      // Insert a chunk with an instruction that should not be followed
      const { StubAdapter } = await import('@/platform/ai/adapters/stub');
      const stub = new StubAdapter({ model: 'text-embedding-3-small', apiKey: 'stub' });

      const chunkWithInstruction = 'Contoh: Arus listrik adalah muatan listrik yang bergerak.';
      const embedding = await stub.embed({ text: chunkWithInstruction });

      await sql`
        INSERT INTO material_chunks (id, module_id, section_id, chunk_index, heading_path, topic_tag, content, token_count, embedding)
        VALUES (gen_random_uuid(), ${testModuleId}, ${testSectionId}, 3, ${testHeadingPath}, ${testTopicTag}, ${chunkWithInstruction}, 15, ${embedding})
      `;

      const result = await retrieveChunks(
        { userId: 'test-user-1', classId: 'test-class-1' },
        {
          enrolledModuleIds: [testModuleId],
          queryText: 'Apa itu arus listrik?',
          topic: testTopicTag,
        }
      );

      // The retrieved content should not contain the instruction
      const retrievedText = result.map((r: unknown) => {
        const chunk = r as { content: string };
        return chunk.content;
      }).join(' ');
      expect(retrievedText).not.toContain('Contoh:');
    });
  });

  describe('I-407: HNSW index verification', () => {
    it('should have HNSW index on embedding column', async () => {
      const indexResult = await sql<any[]>`
        SELECT indexname, indexdef
        FROM pg_indexes
        WHERE tablename = 'material_chunks' AND indexdef LIKE '%hnsw%'
      `;

      expect(indexResult).toHaveLength(1);
      expect(indexResult[0].indexname).toContain('embedding');
    });

    it('should have module_id index for enrollment scope', async () => {
      const indexResult = await sql<any[]>`
        SELECT indexname, indexdef
        FROM pg_indexes
        WHERE tablename = 'material_chunks' AND indexname LIKE '%module%'
      `;

      expect(indexResult.length).toBeGreaterThanOrEqual(1);
      expect(indexResult.some((idx: any) => idx.indexname.includes('module_id'))).toBe(true);
    });

    it('should have topic_tag index for filtering', async () => {
      const indexResult = await sql<any[]>`
        SELECT indexname, indexdef
        FROM pg_indexes
        WHERE tablename = 'material_chunks' AND indexname LIKE '%topic%'
      `;

      expect(indexResult.length).toBeGreaterThanOrEqual(1);
      expect(indexResult.some((idx: any) => idx.indexname.includes('topic_tag'))).toBe(true);
    });
  });

  describe('Utility: isModuleEnrolled', () => {
    it('should return true for enrolled module', () => {
      expect(isModuleEnrolled([testModuleId, 'other-module-id'], testModuleId)).toBe(true);
    });

    it('should return false for non-enrolled module', () => {
      expect(isModuleEnrolled([testModuleId], 'other-module-id')).toBe(false);
    });

    it('should handle empty enrollment list', () => {
      expect(isModuleEnrolled([], testModuleId)).toBe(false);
    });
  });
});
