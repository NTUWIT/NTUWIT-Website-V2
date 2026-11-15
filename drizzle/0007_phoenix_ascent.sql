CREATE TABLE "pa_answer_counts" (
	"puzzle_version_id" uuid NOT NULL,
	"prompt_id" text NOT NULL,
	"answer_id" text NOT NULL,
	"count" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "pa_answer_counts_puzzle_version_id_prompt_id_answer_id_pk" PRIMARY KEY("puzzle_version_id","prompt_id","answer_id")
);
--> statement-breakpoint
CREATE TABLE "pa_missing_reports" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"run_id" uuid NOT NULL,
	"prompt_id" text NOT NULL,
	"text" text NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "pa_puzzle_versions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"puzzle_id" text NOT NULL,
	"date" text,
	"version" integer NOT NULL,
	"scoring_version" text NOT NULL,
	"hash" text NOT NULL,
	"reviewer" text NOT NULL,
	"content" jsonb NOT NULL,
	"published_at" timestamp with time zone DEFAULT now() NOT NULL,
	"withdrawn_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "pa_rounds" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"run_id" uuid NOT NULL,
	"idx" integer NOT NULL,
	"prompt_id" text NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deadline" timestamp with time zone,
	"outcome" text,
	"raw" text,
	"answer_id" text,
	"score" integer DEFAULT 0 NOT NULL,
	"submission_key" text,
	"committed_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "pa_runs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"identity" text NOT NULL,
	"puzzle_version_id" uuid NOT NULL,
	"date" text,
	"mode" text NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"total" integer DEFAULT 0 NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ends_at" timestamp with time zone,
	"finished_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "pa_answer_counts" ADD CONSTRAINT "pa_answer_counts_puzzle_version_id_pa_puzzle_versions_id_fk" FOREIGN KEY ("puzzle_version_id") REFERENCES "public"."pa_puzzle_versions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pa_missing_reports" ADD CONSTRAINT "pa_missing_reports_run_id_pa_runs_id_fk" FOREIGN KEY ("run_id") REFERENCES "public"."pa_runs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pa_rounds" ADD CONSTRAINT "pa_rounds_run_id_pa_runs_id_fk" FOREIGN KEY ("run_id") REFERENCES "public"."pa_runs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pa_runs" ADD CONSTRAINT "pa_runs_puzzle_version_id_pa_puzzle_versions_id_fk" FOREIGN KEY ("puzzle_version_id") REFERENCES "public"."pa_puzzle_versions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "pa_puzzle_versions_puzzle_version_idx" ON "pa_puzzle_versions" USING btree ("puzzle_id","version");--> statement-breakpoint
CREATE INDEX "pa_puzzle_versions_date_idx" ON "pa_puzzle_versions" USING btree ("date");--> statement-breakpoint
CREATE UNIQUE INDEX "pa_rounds_run_idx_idx" ON "pa_rounds" USING btree ("run_id","idx");--> statement-breakpoint
CREATE UNIQUE INDEX "pa_runs_identity_date_idx" ON "pa_runs" USING btree ("identity","date");--> statement-breakpoint
CREATE INDEX "pa_runs_identity_idx" ON "pa_runs" USING btree ("identity");