CREATE TYPE "public"."attempt_status" AS ENUM('in_progress', 'submitted', 'expired', 'voided');--> statement-breakpoint
CREATE TYPE "public"."assessment_status" AS ENUM('draft', 'published', 'closed', 'archived');--> statement-breakpoint
CREATE TYPE "public"."assessment_type" AS ENUM('pretest', 'quiz', 'posttest');--> statement-breakpoint
CREATE TABLE "assessment_attempts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"assessment_id" uuid NOT NULL,
	"class_id" uuid NOT NULL,
	"student_id" uuid NOT NULL,
	"attempt_number" integer DEFAULT 1 NOT NULL,
	"status" "attempt_status" DEFAULT 'in_progress' NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"submitted_at" timestamp with time zone,
	"submit_idempotency_key" text,
	CONSTRAINT "assessment_attempts_positive_window" CHECK ("assessment_attempts"."expires_at" > "assessment_attempts"."started_at"),
	CONSTRAINT "assessment_attempts_submitted_timestamp" CHECK ("assessment_attempts"."status" <> 'submitted' OR "assessment_attempts"."submitted_at" IS NOT NULL),
	CONSTRAINT "assessment_attempts_ordered_timeline" CHECK ("assessment_attempts"."submitted_at" IS NULL OR "assessment_attempts"."submitted_at" >= "assessment_attempts"."started_at"),
	CONSTRAINT "assessment_attempts_submit_key_length" CHECK ("assessment_attempts"."submit_idempotency_key" IS NULL OR char_length("assessment_attempts"."submit_idempotency_key") BETWEEN 16 AND 64)
);
--> statement-breakpoint
CREATE TABLE "assessment_results" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"attempt_id" uuid NOT NULL,
	"score" numeric(7, 2) NOT NULL,
	"max_score" numeric(7, 2) NOT NULL,
	"percentage" numeric(5, 2) NOT NULL,
	"correct_count" integer NOT NULL,
	"total_count" integer NOT NULL,
	"algorithm_version" text NOT NULL,
	"computed_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "assessment_results_bounds" CHECK ("assessment_results"."max_score" > 0 AND "assessment_results"."score" >= 0 AND "assessment_results"."score" <= "assessment_results"."max_score" AND "assessment_results"."percentage" BETWEEN 0 AND 100)
);
--> statement-breakpoint
CREATE TABLE "retake_approvals" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"assessment_id" uuid NOT NULL,
	"student_id" uuid NOT NULL,
	"granted_by" uuid NOT NULL,
	"granted_at" timestamp with time zone DEFAULT now() NOT NULL,
	"used_by_attempt_id" uuid
);
--> statement-breakpoint
CREATE TABLE "student_answers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"attempt_id" uuid NOT NULL,
	"question_id" uuid NOT NULL,
	"selected_option_id" uuid,
	"is_correct" boolean,
	"answered_at" timestamp with time zone,
	CONSTRAINT "student_answers_unanswered_no_verdict" CHECK ("student_answers"."selected_option_id" IS NOT NULL OR "student_answers"."is_correct" IS NULL)
);
--> statement-breakpoint
CREATE TABLE "assessments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"class_id" uuid NOT NULL,
	"module_id" uuid,
	"type" "assessment_type" NOT NULL,
	"title" text NOT NULL,
	"instructions" text,
	"opens_at" timestamp with time zone NOT NULL,
	"closes_at" timestamp with time zone NOT NULL,
	"time_limit_seconds" integer,
	"status" "assessment_status" DEFAULT 'draft' NOT NULL,
	"published_at" timestamp with time zone,
	"created_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "assessments_window_valid" CHECK ("assessments"."closes_at" > "assessments"."opens_at"),
	CONSTRAINT "assessments_bounded_time_limit" CHECK ("assessments"."time_limit_seconds" IS NULL OR ("assessments"."time_limit_seconds" BETWEEN 60 AND 14400)),
	CONSTRAINT "assessments_published_has_date" CHECK ("assessments"."status" <> 'published' OR "assessments"."published_at" IS NOT NULL)
);
--> statement-breakpoint
CREATE TABLE "question_indicators" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"question_id" uuid NOT NULL,
	"indicator_code" text NOT NULL,
	"indicator_text" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "question_options" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"question_id" uuid NOT NULL,
	"label" char(1) NOT NULL,
	"text_markdown" text NOT NULL,
	"is_correct" boolean DEFAULT false NOT NULL,
	"distractor_diagnosis" text,
	CONSTRAINT "question_options_label_domain" CHECK ("question_options"."label" IN ('A', 'B', 'C', 'D')),
	CONSTRAINT "question_options_diagnosis_rule" CHECK (("question_options"."is_correct" AND "question_options"."distractor_diagnosis" IS NULL) OR (NOT "question_options"."is_correct" AND "question_options"."distractor_diagnosis" IS NOT NULL))
);
--> statement-breakpoint
CREATE TABLE "questions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"assessment_id" uuid NOT NULL,
	"topic_tag" text NOT NULL,
	"cognitive_level" "cognitive_level" NOT NULL,
	"stem_markdown" text NOT NULL,
	"points" numeric(4, 2) DEFAULT '1' NOT NULL,
	"order_index" integer NOT NULL,
	CONSTRAINT "questions_positive_weight" CHECK ("questions"."points" > 0),
	CONSTRAINT "questions_positive_order" CHECK ("questions"."order_index" > 0)
);
--> statement-breakpoint
ALTER TABLE "assessment_attempts" ADD CONSTRAINT "assessment_attempts_assessment_id_fkey" FOREIGN KEY ("assessment_id") REFERENCES "public"."assessments"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assessment_attempts" ADD CONSTRAINT "assessment_attempts_class_id_fkey" FOREIGN KEY ("class_id") REFERENCES "public"."classes"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assessment_attempts" ADD CONSTRAINT "assessment_attempts_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assessment_results" ADD CONSTRAINT "assessment_results_attempt_id_fkey" FOREIGN KEY ("attempt_id") REFERENCES "public"."assessment_attempts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "retake_approvals" ADD CONSTRAINT "retake_approvals_assessment_id_fkey" FOREIGN KEY ("assessment_id") REFERENCES "public"."assessments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "retake_approvals" ADD CONSTRAINT "retake_approvals_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "retake_approvals" ADD CONSTRAINT "retake_approvals_granted_by_fkey" FOREIGN KEY ("granted_by") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "retake_approvals" ADD CONSTRAINT "retake_approvals_used_by_attempt_id_fkey" FOREIGN KEY ("used_by_attempt_id") REFERENCES "public"."assessment_attempts"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "student_answers" ADD CONSTRAINT "student_answers_attempt_id_fkey" FOREIGN KEY ("attempt_id") REFERENCES "public"."assessment_attempts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "student_answers" ADD CONSTRAINT "student_answers_question_id_fkey" FOREIGN KEY ("question_id") REFERENCES "public"."questions"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "student_answers" ADD CONSTRAINT "student_answers_selected_option_id_fkey" FOREIGN KEY ("selected_option_id") REFERENCES "public"."question_options"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assessments" ADD CONSTRAINT "assessments_class_id_fkey" FOREIGN KEY ("class_id") REFERENCES "public"."classes"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assessments" ADD CONSTRAINT "assessments_module_id_fkey" FOREIGN KEY ("module_id") REFERENCES "public"."learning_modules"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assessments" ADD CONSTRAINT "assessments_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "question_indicators" ADD CONSTRAINT "question_indicators_question_id_fkey" FOREIGN KEY ("question_id") REFERENCES "public"."questions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "question_options" ADD CONSTRAINT "question_options_question_id_fkey" FOREIGN KEY ("question_id") REFERENCES "public"."questions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "questions" ADD CONSTRAINT "questions_assessment_id_fkey" FOREIGN KEY ("assessment_id") REFERENCES "public"."assessments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "assessment_attempts_number_key" ON "assessment_attempts" USING btree ("assessment_id","student_id","attempt_number");--> statement-breakpoint
CREATE UNIQUE INDEX "assessment_attempts_one_open" ON "assessment_attempts" USING btree ("assessment_id","student_id") WHERE "assessment_attempts"."status" = 'in_progress';--> statement-breakpoint
CREATE INDEX "attempts_student_idx" ON "assessment_attempts" USING btree ("student_id","started_at" DESC);--> statement-breakpoint
CREATE INDEX "attempts_assessment_idx" ON "assessment_attempts" USING btree ("assessment_id","status");--> statement-breakpoint
CREATE INDEX "attempts_expiry_idx" ON "assessment_attempts" USING btree ("expires_at") WHERE "assessment_attempts"."status" = 'in_progress';--> statement-breakpoint
CREATE INDEX "attempts_heatmap_idx" ON "assessment_attempts" USING btree ("class_id","assessment_id");--> statement-breakpoint
CREATE UNIQUE INDEX "assessment_results_attempt_key" ON "assessment_results" USING btree ("attempt_id");--> statement-breakpoint
CREATE INDEX "results_computed_idx" ON "assessment_results" USING btree ("computed_at");--> statement-breakpoint
CREATE UNIQUE INDEX "retake_approvals_pending_key" ON "retake_approvals" USING btree ("assessment_id","student_id") WHERE "retake_approvals"."used_by_attempt_id" IS NULL;--> statement-breakpoint
CREATE INDEX "retake_pending_idx" ON "retake_approvals" USING btree ("student_id","assessment_id") WHERE "retake_approvals"."used_by_attempt_id" IS NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "student_answers_key" ON "student_answers" USING btree ("attempt_id","question_id");--> statement-breakpoint
CREATE INDEX "answers_attempt_idx" ON "student_answers" USING btree ("attempt_id");--> statement-breakpoint
CREATE INDEX "assessments_class_type_idx" ON "assessments" USING btree ("class_id","type","status");--> statement-breakpoint
CREATE INDEX "assessments_window_idx" ON "assessments" USING btree ("closes_at") WHERE "assessments"."status" = 'published';--> statement-breakpoint
CREATE UNIQUE INDEX "question_indicators_key" ON "question_indicators" USING btree ("question_id","indicator_code");--> statement-breakpoint
CREATE INDEX "question_indicators_code_idx" ON "question_indicators" USING btree ("indicator_code");--> statement-breakpoint
CREATE UNIQUE INDEX "question_options_label_key" ON "question_options" USING btree ("question_id","label");--> statement-breakpoint
CREATE UNIQUE INDEX "question_options_one_correct" ON "question_options" USING btree ("question_id") WHERE "question_options"."is_correct";--> statement-breakpoint
CREATE INDEX "questions_topic_idx" ON "questions" USING btree ("topic_tag","cognitive_level");--> statement-breakpoint
CREATE UNIQUE INDEX "questions_order_key" ON "questions" USING btree ("assessment_id","order_index");