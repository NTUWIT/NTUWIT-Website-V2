CREATE TABLE "el_attempts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"version_id" uuid NOT NULL,
	"item_id" text NOT NULL,
	"correct" boolean NOT NULL,
	"response" jsonb NOT NULL,
	"hinted" boolean DEFAULT false NOT NULL,
	"ms" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "el_course_versions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"version" integer NOT NULL,
	"hash" text NOT NULL,
	"content" jsonb NOT NULL,
	"reviewer" text NOT NULL,
	"published_at" timestamp with time zone DEFAULT now() NOT NULL,
	"withdrawn_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "el_enrolments" (
	"user_id" text NOT NULL,
	"slug" text NOT NULL,
	"version_id" uuid NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "el_enrolments_user_id_slug_pk" PRIMARY KEY("user_id","slug")
);
--> statement-breakpoint
CREATE TABLE "el_progress" (
	"user_id" text NOT NULL,
	"version_id" uuid NOT NULL,
	"node_id" text NOT NULL,
	"state" text DEFAULT 'open' NOT NULL,
	"renditions_done" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"video_max" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"lab_steps" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"completed_at" timestamp with time zone,
	CONSTRAINT "el_progress_user_id_version_id_node_id_pk" PRIMARY KEY("user_id","version_id","node_id")
);
--> statement-breakpoint
ALTER TABLE "el_attempts" ADD CONSTRAINT "el_attempts_version_id_el_course_versions_id_fk" FOREIGN KEY ("version_id") REFERENCES "public"."el_course_versions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "el_enrolments" ADD CONSTRAINT "el_enrolments_version_id_el_course_versions_id_fk" FOREIGN KEY ("version_id") REFERENCES "public"."el_course_versions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "el_progress" ADD CONSTRAINT "el_progress_version_id_el_course_versions_id_fk" FOREIGN KEY ("version_id") REFERENCES "public"."el_course_versions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "el_attempts_user_item_idx" ON "el_attempts" USING btree ("user_id","item_id");--> statement-breakpoint
CREATE UNIQUE INDEX "el_course_versions_slug_version_idx" ON "el_course_versions" USING btree ("slug","version");