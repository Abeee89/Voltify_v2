-- `material_chunks.embedding` uses pgvector (`DATA-DICTIONARY.md` §7). Neon bundles the extension,
-- but it is not created by default; the column is nullable until M04 selects a provider (BLK-003).
CREATE EXTENSION IF NOT EXISTS "vector";--> statement-breakpoint

CREATE TABLE "material_chunks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"module_id" uuid NOT NULL,
	"section_id" uuid NOT NULL,
	"chunk_index" integer NOT NULL,
	"heading_path" text NOT NULL,
	"topic_tag" text NOT NULL,
	"content" text NOT NULL,
	"token_count" integer NOT NULL,
	"embedding" vector(1536),
	CONSTRAINT "material_chunks_positive_index_and_size" CHECK ("material_chunks"."chunk_index" >= 0 AND "material_chunks"."token_count" > 0)
);
--> statement-breakpoint
ALTER TABLE "material_chunks" ADD CONSTRAINT "material_chunks_module_id_fkey" FOREIGN KEY ("module_id") REFERENCES "public"."learning_modules"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "material_chunks" ADD CONSTRAINT "material_chunks_section_id_fkey" FOREIGN KEY ("section_id") REFERENCES "public"."module_sections"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "material_chunks_section_index_key" ON "material_chunks" USING btree ("section_id","chunk_index");--> statement-breakpoint
CREATE INDEX "material_chunks_module_idx" ON "material_chunks" USING btree ("module_id");--> statement-breakpoint
CREATE INDEX "material_chunks_embedding_idx" ON "material_chunks" USING hnsw ("embedding" vector_cosine_ops) WITH (m=16,ef_construction=64);