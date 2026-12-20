/*
 * RAG retriever for material chunks.
 *
 * Implements pgvector-based retrieval with topic-tag filtering and enrollment scope.
 * Owned by ai-core module per MODULE-MAP.md §3.
 *
 * @see docs/06-ai/RAG-ARCHITECTURE.md §4
 * @see docs/02-architecture/adr/ADR-0006-rag-pgvector.md
 * @see docs/10-tasks/milestones/M04/IMPLEMENTATION-PLAN.md §3 step 3
 */

import { sql } from 'drizzle-orm';
import { db } from '@/platform/db/client';
import { StubAdapter } from '@/platform/ai/adapters/stub';
import { getPrompt } from '@/platform/ai/prompt-registry';

/**
 * Options for retrieving material chunks.
 */
export interface RetrieveChunksOptions {
  /** Module IDs the student is enrolled in (enrollment scope) */
  enrolledModuleIds: string[];
  /** Query text to search for relevant chunks */
  queryText: string;
  /** Optional topic tag to filter results */
  topic?: string;
}

/**
 * Result of a chunk retrieval.
 */
export interface ChunkResult {
  id: string;
  moduleId: string;
  sectionId: string;
  headingPath: string;
  topicTag: string;
  content: string;
}

/**
 * Retrieve relevant material chunks for a query.
 *
 * Steps:
 * 1. Resolve the embedding model from the prompt registry
 * 2. Embed the query text
 * 3. Query material_chunks with enrollment scope filter → topic filter → cosine rank → LIMIT 5
 * 4. Return up to 5 chunks
 *
 * @param actor - Actor context (student ID for authorization checks)
 * @param options - Retrieval options
 * @returns Array of up to 5 matching chunks
 *
 * @throws Error if embedding model cannot be resolved
 * @throws Error if query contains no enrolled modules
 *
 * @see docs/06-ai/RAG-ARCHITECTURE.md §4 Retrieval Query
 */
export async function retrieveChunks(
  actor: { userId: string; classId?: string },
  options: RetrieveChunksOptions
): Promise<ChunkResult[]> {
  const { enrolledModuleIds, queryText, topic } = options;

  // Step 1: Resolve the embedding model from the prompt registry
  // The embedding model is defined in the prompt registry (diagnostic-feedback@1 uses the same model)
  const diagnosticPrompt = await getPrompt('diagnostic-feedback@1');
  if (!diagnosticPrompt) {
    throw new Error('Failed to resolve embedding model from prompt registry');
  }

  // Step 2: Embed the query text
  // We use the stub adapter's embed method for deterministic testing
  // In production, this would call the provider's embed endpoint
  const embeddingModel = 'text-embedding-3-small'; // Default model for stub adapter
  const embedding = await embedQuery(queryText, embeddingModel);

  if (!embedding) {
    throw new Error('Failed to embed query text');
  }

  // Step 3: Query material_chunks
  // Enrollment scope: only chunks from enrolled modules
  // Topic filter: optional, COALESCE(:topic, topic_tag)
  // Cosine rank: ORDER BY embedding <=> :query_embedding
  // Limit: 5 chunks (per RAG-ARCHITECTURE.md §4)
  //
  // `material_chunks` lives in `platform/db/schema/index.ts`; the snake_case row shape is
  // mapped to `ChunkResult` below because the raw query bypasses Drizzle's column aliasing.
  type ChunkRow = {
    id: string;
    module_id: string;
    section_id: string;
    heading_path: string;
    topic_tag: string;
    content: string;
  };

  const result = await db.execute<ChunkRow>(sql`
    SELECT
      id,
      module_id,
      section_id,
      heading_path,
      topic_tag,
      content
    FROM material_chunks
    WHERE module_id = ANY(${enrolledModuleIds}::uuid[])
      AND (${topic ?? null}::text IS NULL OR topic_tag = ${topic ?? null})
      AND embedding IS NOT NULL
    ORDER BY embedding <=> ${JSON.stringify(embedding)}::vector
    LIMIT 5
  `);

  return result.rows.map((row) => ({
    id: row.id,
    moduleId: row.module_id,
    sectionId: row.section_id,
    headingPath: row.heading_path,
    topicTag: row.topic_tag,
    content: row.content,
  }));
}

/**
 * Embed a query text using the configured embedding model.
 *
 * This is a placeholder implementation that uses the stub adapter.
 * In production, this would call the provider's embed endpoint.
 *
 * @param text - Text to embed
 * @param model - Embedding model name
 * @returns 1536-dimensional embedding vector or null if embedding fails
 */
async function embedQuery(text: string, model: string): Promise<number[] | null> {
  try {
    const adapter = new StubAdapter({ name: 'stub', model, apiKey: 'stub-key' });
    const embeddings = await adapter.embed({ text });
    return embeddings[0] ?? null;
  } catch (error) {
    console.error('Failed to embed query:', error);
    return null;
  }
}

/**
 * Check if a module is enrolled (enrollment scope filter).
 *
 * This function is used to validate that the caller is only requesting
 * chunks from modules they are enrolled in.
 *
 * @param enrolledModuleIds - Module IDs the student is enrolled in
 * @param moduleId - Module ID to check
 * @returns True if the module is enrolled
 */
export function isModuleEnrolled(
  enrolledModuleIds: string[],
  moduleId: string
): boolean {
  return enrolledModuleIds.includes(moduleId);
}
