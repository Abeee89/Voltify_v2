CREATE TYPE "public"."ai_feature" AS ENUM('feedback', 'tutor', 'embedding', 'remedial');--> statement-breakpoint
CREATE TYPE "public"."ai_outcome" AS ENUM('success', 'invalid_output', 'provider_error', 'quota_blocked', 'fallback');--> statement-breakpoint
CREATE TYPE "public"."quota_scope" AS ENUM('student', 'class');--> statement-breakpoint
CREATE TABLE "ai_calls" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"feature" "ai_feature" NOT NULL,
	"user_id" uuid,
	"provider" text NOT NULL,
	"model" text NOT NULL,
	"prompt_key" text,
	"prompt_version" integer,
	"input_tokens" integer,
	"output_tokens" integer,
	"latency_ms" integer,
	"outcome" "ai_outcome" NOT NULL,
	"error_code" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ai_prompts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"key" text NOT NULL,
	"version" integer NOT NULL,
	"template" text NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"change_note" text
);
--> statement-breakpoint
CREATE TABLE "ai_quotas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"scope" "quota_scope" NOT NULL,
	"scope_id" uuid NOT NULL,
	"period_start" date NOT NULL,
	"requests_used" integer DEFAULT 0 NOT NULL,
	"tokens_used" integer DEFAULT 0 NOT NULL,
	"requests_limit" integer NOT NULL,
	"tokens_limit" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "simulation_attempts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"student_id" uuid NOT NULL,
	"simulation_id" uuid NOT NULL,
	"module_id" uuid,
	"engine_version" text NOT NULL,
	"params" jsonb NOT NULL,
	"result" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "simulations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"key" text NOT NULL,
	"name" text NOT NULL,
	"engine_version" text NOT NULL,
	"description" text,
	"topic_tag" text NOT NULL,
	"is_enabled" boolean DEFAULT true NOT NULL,
	CONSTRAINT "simulations_enabled_not_false" CHECK ("simulations"."is_enabled" != false)
);
--> statement-breakpoint
ALTER TABLE "ai_calls" ADD CONSTRAINT "ai_calls_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "simulation_attempts" ADD CONSTRAINT "simulation_attempts_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "simulation_attempts" ADD CONSTRAINT "simulation_attempts_simulation_id_fkey" FOREIGN KEY ("simulation_id") REFERENCES "public"."simulations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "simulation_attempts" ADD CONSTRAINT "simulation_attempts_module_id_fkey" FOREIGN KEY ("module_id") REFERENCES "public"."learning_modules"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "ai_calls_feature_time_idx" ON "ai_calls" USING btree ("feature","created_at" desc);--> statement-breakpoint
CREATE INDEX "ai_calls_user_time_idx" ON "ai_calls" USING btree ("user_id","created_at" desc);--> statement-breakpoint
CREATE INDEX "ai_calls_outcome_idx" ON "ai_calls" USING btree ("outcome","created_at" desc) WHERE "ai_calls"."outcome" <> 'success';--> statement-breakpoint
CREATE UNIQUE INDEX "ai_prompts_key_version_key" ON "ai_prompts" USING btree ("key","version");--> statement-breakpoint
CREATE UNIQUE INDEX "ai_prompts_one_active" ON "ai_prompts" USING btree ("key") WHERE "ai_prompts"."is_active";--> statement-breakpoint
CREATE INDEX "ai_prompts_active_idx" ON "ai_prompts" USING btree ("key") WHERE "ai_prompts"."is_active";--> statement-breakpoint
CREATE UNIQUE INDEX "ai_quotas_window_key" ON "ai_quotas" USING btree ("scope","scope_id","period_start");--> statement-breakpoint
CREATE INDEX "ai_quotas_scope_idx" ON "ai_quotas" USING btree ("scope","scope_id","period_start");--> statement-breakpoint
CREATE UNIQUE INDEX "simulations_key_key" ON "simulations" USING btree ("key");