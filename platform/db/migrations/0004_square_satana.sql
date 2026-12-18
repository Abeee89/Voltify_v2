CREATE TYPE "public"."event_type" AS ENUM('module_open', 'section_view', 'module_complete', 'simulation_interaction', 'tutor_question', 'assessment_start', 'assessment_submit', 'flashcard_review');--> statement-breakpoint
CREATE TYPE "public"."progress_status" AS ENUM('not_started', 'in_progress', 'completed');--> statement-breakpoint
CREATE TABLE "learning_events" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"student_id" uuid NOT NULL,
	"class_id" uuid,
	"module_id" uuid,
	"simulation_key" text,
	"event_type" "event_type" NOT NULL,
	"duration_seconds" integer,
	"payload" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "learning_events_non_negative_duration" CHECK ("learning_events"."duration_seconds" IS NULL OR "learning_events"."duration_seconds" >= 0)
);
--> statement-breakpoint
CREATE TABLE "student_progress" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"student_id" uuid NOT NULL,
	"module_id" uuid NOT NULL,
	"status" "progress_status" DEFAULT 'not_started' NOT NULL,
	"reading_seconds" integer DEFAULT 0 NOT NULL,
	"first_opened_at" timestamp with time zone,
	"completed_at" timestamp with time zone,
	CONSTRAINT "student_progress_non_negative_reading" CHECK ("student_progress"."reading_seconds" >= 0),
	CONSTRAINT "student_progress_completed_carries_date" CHECK ("student_progress"."status" <> 'completed' OR "student_progress"."completed_at" IS NOT NULL)
);
--> statement-breakpoint
ALTER TABLE "learning_events" ADD CONSTRAINT "learning_events_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "learning_events" ADD CONSTRAINT "learning_events_class_id_fkey" FOREIGN KEY ("class_id") REFERENCES "public"."classes"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "learning_events" ADD CONSTRAINT "learning_events_module_id_fkey" FOREIGN KEY ("module_id") REFERENCES "public"."learning_modules"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "student_progress" ADD CONSTRAINT "student_progress_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "student_progress" ADD CONSTRAINT "student_progress_module_id_fkey" FOREIGN KEY ("module_id") REFERENCES "public"."learning_modules"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "events_student_time_idx" ON "learning_events" USING btree ("student_id","occurred_at" desc);--> statement-breakpoint
CREATE INDEX "events_class_type_idx" ON "learning_events" USING btree ("class_id","event_type","occurred_at" desc);--> statement-breakpoint
CREATE INDEX "events_purge_idx" ON "learning_events" USING btree ("occurred_at");--> statement-breakpoint
CREATE UNIQUE INDEX "student_progress_key" ON "student_progress" USING btree ("student_id","module_id");--> statement-breakpoint
CREATE INDEX "progress_student_idx" ON "student_progress" USING btree ("student_id","status");--> statement-breakpoint
CREATE INDEX "progress_module_idx" ON "student_progress" USING btree ("module_id","status");