CREATE TYPE "public"."chat_role" AS ENUM('user', 'assistant');--> statement-breakpoint
CREATE TABLE "chat_messages" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"session_id" uuid NOT NULL,
	"role" "chat_role" NOT NULL,
	"content" text NOT NULL,
	"chunk_ids" uuid[] DEFAULT '{}'::uuid[] NOT NULL,
	"simulation_snapshot" jsonb,
	"prompt_key" text,
	"prompt_version" integer,
	"client_message_id" text,
	"guarded_attempt_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "chat_messages_prompt_version_floor" CHECK ("chat_messages"."prompt_version" is null or "chat_messages"."prompt_version" >= 1),
	CONSTRAINT "chat_messages_guarded_attempt_record" CHECK ("chat_messages"."prompt_key" is null or "chat_messages"."prompt_key" <> 'tutor-guarded' or "chat_messages"."guarded_attempt_id" is not null),
	CONSTRAINT "chat_messages_client_id_length" CHECK ("chat_messages"."client_message_id" is null or length("chat_messages"."client_message_id") between 16 and 64)
);
--> statement-breakpoint
CREATE TABLE "chat_sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"student_id" uuid NOT NULL,
	"module_id" uuid,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_message_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "chat_messages" ADD CONSTRAINT "chat_messages_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "public"."chat_sessions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chat_messages" ADD CONSTRAINT "chat_messages_guarded_attempt_id_fkey" FOREIGN KEY ("guarded_attempt_id") REFERENCES "public"."assessment_attempts"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chat_sessions" ADD CONSTRAINT "chat_sessions_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chat_sessions" ADD CONSTRAINT "chat_sessions_module_id_fkey" FOREIGN KEY ("module_id") REFERENCES "public"."learning_modules"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "chat_messages_client_key" ON "chat_messages" USING btree ("session_id","client_message_id") WHERE "chat_messages"."client_message_id" is not null;--> statement-breakpoint
CREATE INDEX "chat_messages_session_idx" ON "chat_messages" USING btree ("session_id","id");--> statement-breakpoint
CREATE UNIQUE INDEX "chat_sessions_student_key" ON "chat_sessions" USING btree ("student_id");--> statement-breakpoint
CREATE INDEX "chat_sessions_student_idx" ON "chat_sessions" USING btree ("student_id","last_message_at" desc);