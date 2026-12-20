/*
 * Material chunks schema for RAG retrieval.
 *
 * Stores content chunks from published modules with embeddings for semantic search.
 * Owned by ai-core module per MODULE-MAP.md §3.
 *
 * @see docs/03-data/DATA-DICTIONARY.md §7 material_chunks
 * @see docs/06-ai/RAG-ARCHITECTURE.md §2
 * @see docs/02-architecture/adr/ADR-0006-rag-pgvector.md
 */

import { pgTable, uuid, integer, text, vector } from 'drizzle-orm/pg-core';

/**
 * Material chunks table for RAG retrieval.
 *
 * Each row represents a chunk of learning content with its embedding.
 * Chunks are created at publication time from module sections.
 *
 * @see docs/06-ai/RAG-ARCHITECTURE.md §2 Chunking
 */
export const materialChunks = pgTable('material_chunks', {
  id: uuid('id').defaultRandom().primaryKey(),

  // Foreign keys to learning module and section (owned by learning module)
  // These are defined inline in index.ts, imported here for type safety
  moduleId: uuid('module_id')
    .notNull()
    .references(() => ({ __type: 'learning_modules', id: uuid('id') }), { onDelete: 'cascade' }),

  sectionId: uuid('section_id')
    .notNull()
    .references(() => ({ __type: 'module_sections', id: uuid('id') }), { onDelete: 'cascade' }),

  // Chunk metadata
  chunkIndex: integer('chunk_index').notNull(),
  headingPath: text('heading_path').notNull(),
  topicTag: text('topic_tag').notNull(),

  // Content and embedding
  content: text('content').notNull(),
  tokenCount: integer('token_count').notNull(),
  embedding: vector('embedding', { dimensions: 1536 }).notNull(),

  // Audit
  createdAt: text('created_at')
    .notNull()
    .default('NOW()')
    .$type('timestamptz'),
});

/**
 * Type for material chunk row.
 */
export type MaterialChunk = typeof materialChunks.$inferSelect;

/**
 * Type for new material chunk insert.
 */
export type NewMaterialChunk = typeof materialChunks.$inferInsert;
