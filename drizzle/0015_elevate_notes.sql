CREATE TABLE "el_notes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"slug" text,
	"node_id" text,
	"title" text DEFAULT '' NOT NULL,
	"doc" jsonb NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "el_notes_user_idx" ON "el_notes" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "el_notes_user_node_idx" ON "el_notes" USING btree ("user_id","slug","node_id");