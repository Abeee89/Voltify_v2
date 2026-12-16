CREATE TYPE "public"."cognitive_level" AS ENUM('c1', 'c2', 'c3', 'c4');--> statement-breakpoint
CREATE TYPE "public"."module_status" AS ENUM('draft', 'published', 'archived');--> statement-breakpoint
CREATE TYPE "public"."section_content_type" AS ENUM('text', 'formula', 'example', 'procedure', 'diagram');--> statement-breakpoint
CREATE TYPE "public"."validation_status" AS ENUM('provisional', 'validated');--> statement-breakpoint
CREATE TABLE "cp_mappings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"subject_id" uuid NOT NULL,
	"cp_code" text NOT NULL,
	"element" text NOT NULL,
	"statement" text NOT NULL,
	"validation_status" "validation_status" DEFAULT 'provisional' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "learning_modules" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"subject_id" uuid NOT NULL,
	"cp_mapping_id" uuid,
	"title" text NOT NULL,
	"summary" text,
	"order_index" integer NOT NULL,
	"status" "module_status" DEFAULT 'draft' NOT NULL,
	"published_at" timestamp with time zone,
	"author_id" uuid NOT NULL,
	CONSTRAINT "learning_modules_positive_order" CHECK ("learning_modules"."order_index" > 0),
	CONSTRAINT "learning_modules_published_carries_date" CHECK ("learning_modules"."status" <> 'published' OR "learning_modules"."published_at" IS NOT NULL)
);
--> statement-breakpoint
CREATE TABLE "module_objectives" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"module_id" uuid NOT NULL,
	"code" text NOT NULL,
	"statement" text NOT NULL,
	"cognitive_level" "cognitive_level" NOT NULL,
	"order_index" integer NOT NULL,
	CONSTRAINT "module_objectives_positive_order" CHECK ("module_objectives"."order_index" > 0)
);
--> statement-breakpoint
CREATE TABLE "module_sections" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"module_id" uuid NOT NULL,
	"order_index" integer NOT NULL,
	"heading" text NOT NULL,
	"content_markdown" text NOT NULL,
	"content_type" "section_content_type" DEFAULT 'text' NOT NULL,
	CONSTRAINT "module_sections_positive_order" CHECK ("module_sections"."order_index" > 0),
	CONSTRAINT "module_sections_non_empty_body" CHECK (length("module_sections"."content_markdown") > 0)
);
--> statement-breakpoint
CREATE TABLE "module_simulation_links" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"module_id" uuid NOT NULL,
	"simulation_id" uuid NOT NULL,
	"objective_id" uuid,
	"order_index" integer NOT NULL
);
--> statement-breakpoint
ALTER TABLE "cp_mappings" ADD CONSTRAINT "cp_mappings_subject_id_fkey" FOREIGN KEY ("subject_id") REFERENCES "public"."subjects"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "learning_modules" ADD CONSTRAINT "learning_modules_subject_id_fkey" FOREIGN KEY ("subject_id") REFERENCES "public"."subjects"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "learning_modules" ADD CONSTRAINT "learning_modules_cp_mapping_id_fkey" FOREIGN KEY ("cp_mapping_id") REFERENCES "public"."cp_mappings"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "learning_modules" ADD CONSTRAINT "learning_modules_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "module_objectives" ADD CONSTRAINT "module_objectives_module_id_fkey" FOREIGN KEY ("module_id") REFERENCES "public"."learning_modules"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "module_sections" ADD CONSTRAINT "module_sections_module_id_fkey" FOREIGN KEY ("module_id") REFERENCES "public"."learning_modules"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "module_simulation_links" ADD CONSTRAINT "module_simulation_links_module_id_fkey" FOREIGN KEY ("module_id") REFERENCES "public"."learning_modules"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "module_simulation_links" ADD CONSTRAINT "module_simulation_links_objective_id_fkey" FOREIGN KEY ("objective_id") REFERENCES "public"."module_objectives"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "cp_mappings_subject_code_key" ON "cp_mappings" USING btree ("subject_id","cp_code");--> statement-breakpoint
CREATE INDEX "cp_mappings_subject_idx" ON "cp_mappings" USING btree ("subject_id","validation_status");--> statement-breakpoint
CREATE UNIQUE INDEX "learning_modules_subject_order_key" ON "learning_modules" USING btree ("subject_id","order_index");--> statement-breakpoint
CREATE INDEX "learning_modules_status_idx" ON "learning_modules" USING btree ("status","published_at" desc);--> statement-breakpoint
CREATE UNIQUE INDEX "module_objectives_code_key" ON "module_objectives" USING btree ("module_id","code");--> statement-breakpoint
CREATE INDEX "module_objectives_module_idx" ON "module_objectives" USING btree ("module_id","order_index");--> statement-breakpoint
CREATE UNIQUE INDEX "module_sections_order_key" ON "module_sections" USING btree ("module_id","order_index");--> statement-breakpoint
CREATE UNIQUE INDEX "module_simulation_links_key" ON "module_simulation_links" USING btree ("module_id","simulation_id");--> statement-breakpoint
CREATE INDEX "module_simulation_links_module_idx" ON "module_simulation_links" USING btree ("module_id","order_index");