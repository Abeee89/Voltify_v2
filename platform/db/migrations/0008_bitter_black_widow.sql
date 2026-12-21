CREATE TYPE "public"."remedial_status" AS ENUM('proposed', 'approved', 'rejected', 'completed');--> statement-breakpoint
CREATE TABLE "ai_evaluations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"attempt_id" uuid NOT NULL,
	"student_id" uuid NOT NULL,
	"summary" text NOT NULL,
	"misconception_map" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"weak_topics" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"recommendations" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"chunk_ids" uuid[] DEFAULT '{}'::uuid[] NOT NULL,
	"prompt_key" text,
	"prompt_version" integer,
	"model" text,
	"generated_without_ai" boolean DEFAULT false NOT NULL,
	"revision" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "ai_evaluations_revision_floor" CHECK ("ai_evaluations"."revision" >= 1)
);
--> statement-breakpoint
CREATE TABLE "remedial_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"set_id" uuid NOT NULL,
	"question_id" uuid NOT NULL,
	"order_index" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "remedial_sets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"evaluation_id" uuid NOT NULL,
	"student_id" uuid NOT NULL,
	"topic_tag" text NOT NULL,
	"status" "remedial_status" DEFAULT 'proposed' NOT NULL,
	"approved_by" uuid,
	"approved_at" timestamp with time zone,
	"completed_at" timestamp with time zone,
	CONSTRAINT "remedial_sets_decision_record" CHECK ("remedial_sets"."status" = 'proposed' OR ("remedial_sets"."approved_by" IS NOT NULL AND "remedial_sets"."approved_at" IS NOT NULL)),
	CONSTRAINT "remedial_sets_completion_record" CHECK ("remedial_sets"."status" <> 'completed' OR "remedial_sets"."completed_at" IS NOT NULL)
);
--> statement-breakpoint
ALTER TABLE "ai_evaluations" ADD CONSTRAINT "ai_evaluations_attempt_id_fkey" FOREIGN KEY ("attempt_id") REFERENCES "public"."assessment_attempts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ai_evaluations" ADD CONSTRAINT "ai_evaluations_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "remedial_items" ADD CONSTRAINT "remedial_items_set_id_fkey" FOREIGN KEY ("set_id") REFERENCES "public"."remedial_sets"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "remedial_items" ADD CONSTRAINT "remedial_items_question_id_fkey" FOREIGN KEY ("question_id") REFERENCES "public"."questions"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "remedial_sets" ADD CONSTRAINT "remedial_sets_evaluation_id_fkey" FOREIGN KEY ("evaluation_id") REFERENCES "public"."ai_evaluations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "remedial_sets" ADD CONSTRAINT "remedial_sets_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "remedial_sets" ADD CONSTRAINT "remedial_sets_approved_by_fkey" FOREIGN KEY ("approved_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "ai_evaluations_attempt_key" ON "ai_evaluations" USING btree ("attempt_id");--> statement-breakpoint
CREATE INDEX "evaluations_student_idx" ON "ai_evaluations" USING btree ("student_id","created_at" desc);--> statement-breakpoint
CREATE INDEX "evaluations_fallback_idx" ON "ai_evaluations" USING btree ("generated_without_ai") WHERE "ai_evaluations"."generated_without_ai";--> statement-breakpoint
CREATE UNIQUE INDEX "remedial_items_key" ON "remedial_items" USING btree ("set_id","question_id");--> statement-breakpoint
CREATE UNIQUE INDEX "remedial_sets_topic_key" ON "remedial_sets" USING btree ("evaluation_id","topic_tag");--> statement-breakpoint
CREATE INDEX "remedial_sets_student_idx" ON "remedial_sets" USING btree ("student_id","status");
--> statement-breakpoint
CREATE OR REPLACE FUNCTION "public"."ai_evaluations_student_matches_attempt"()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
	IF NOT EXISTS (
		SELECT 1
		FROM "public"."assessment_attempts" a
		WHERE a."id" = NEW."attempt_id" AND a."student_id" = NEW."student_id"
	) THEN
		RAISE EXCEPTION 'ai_evaluations.student_id must match assessment_attempts.student_id'
			USING ERRCODE = '23514';
	END IF;
	RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER "ai_evaluations_student_matches_attempt_trigger"
BEFORE INSERT OR UPDATE OF "attempt_id", "student_id" ON "ai_evaluations"
FOR EACH ROW EXECUTE FUNCTION "public"."ai_evaluations_student_matches_attempt"();