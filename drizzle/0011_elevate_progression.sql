CREATE TABLE "el_reviews" (
	"user_id" text NOT NULL,
	"item_id" text NOT NULL,
	"version_id" uuid NOT NULL,
	"card" jsonb NOT NULL,
	"due_at" timestamp with time zone NOT NULL,
	CONSTRAINT "el_reviews_user_id_item_id_pk" PRIMARY KEY("user_id","item_id")
);
--> statement-breakpoint
CREATE TABLE "el_streaks" (
	"user_id" text PRIMARY KEY NOT NULL,
	"current" integer DEFAULT 0 NOT NULL,
	"longest" integer DEFAULT 0 NOT NULL,
	"last_active" text,
	"freezes" integer DEFAULT 0 NOT NULL,
	"ashes_value" integer DEFAULT 0 NOT NULL,
	"ashes_at" text,
	"past_lives" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"reborn_on" text,
	"goal" integer
);
--> statement-breakpoint
CREATE TABLE "el_xp_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"kind" text NOT NULL,
	"ref" text NOT NULL,
	"amount" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "el_reviews" ADD CONSTRAINT "el_reviews_version_id_el_course_versions_id_fk" FOREIGN KEY ("version_id") REFERENCES "public"."el_course_versions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "el_reviews_user_due_idx" ON "el_reviews" USING btree ("user_id","due_at");--> statement-breakpoint
CREATE UNIQUE INDEX "el_xp_events_user_kind_ref_idx" ON "el_xp_events" USING btree ("user_id","kind","ref");