-- Migration for C04-03: material_chunks table with pgvector support
-- M04 — AI Core — RAG Retrieval (pgvector)

-- Enable pgvector extension
CREATE EXTENSION IF NOT EXISTS vector;

-- material_chunks table for RAG retrieval
-- Owned by ai-core module per MODULE-MAP.md §3
CREATE TABLE IF NOT EXISTS material_chunks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  module_id UUID NOT NULL REFERENCES learning_modules(id) ON DELETE CASCADE,
  section_id UUID NOT NULL REFERENCES module_sections(id) ON DELETE CASCADE,
  chunk_index INTEGER NOT NULL,
  heading_path TEXT NOT NULL,
  topic_tag TEXT NOT NULL,
  content TEXT NOT NULL,
  token_count INTEGER NOT NULL,
  embedding vector(1536) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Constraints
ALTER TABLE material_chunks
  ADD CONSTRAINT material_chunks_section_index_key UNIQUE (section_id, chunk_index),
  ADD CONSTRAINT material_chunks_positive_token_count CHECK (chunk_index >= 0 AND token_count > 0);

-- HNSW index for efficient cosine similarity search
-- Per INDEXING-STRATEGY.md §6: m = 16, ef_construction = 64
CREATE INDEX IF NOT EXISTS material_chunks_embedding_idx
  ON material_chunks USING hnsw (embedding vector_cosine_ops)
  WITH (m = 16, ef_construction = 64);

-- Module filter index for enrollment scope (I-404)
CREATE INDEX IF NOT EXISTS material_chunks_module_idx
  ON material_chunks (module_id, topic_tag);

-- Topic tag filter index (I-404)
CREATE INDEX IF NOT EXISTS material_chunks_topic_idx
  ON material_chunks (topic_tag);

-- Comment describing the table
COMMENT ON TABLE material_chunks IS 'Material chunks for RAG retrieval with embeddings (C04-03)';
COMMENT ON COLUMN material_chunks.id IS 'Unique chunk identifier';
COMMENT ON COLUMN material_chunks.module_id IS 'Foreign key to learning_modules (owned by M02)';
COMMENT ON COLUMN material_chunks.section_id IS 'Foreign key to module_sections (owned by M02)';
COMMENT ON COLUMN material_chunks.chunk_index IS 'Position within the section';
COMMENT ON COLUMN material_chunks.heading_path IS 'Section heading path for citation';
COMMENT ON COLUMN material_chunks.topic_tag IS 'Curriculum topic tag for filtering';
COMMENT ON COLUMN material_chunks.content IS 'Chunk content (Markdown)';
COMMENT ON COLUMN material_chunks.token_count IS 'Token count for size limits';
COMMENT ON COLUMN material_chunks.embedding IS '1536-dimensional embedding vector';
