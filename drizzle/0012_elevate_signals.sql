CREATE TABLE "el_signals" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"kind" text NOT NULL,
	"ref" text,
	"value" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "el_profiles" ADD COLUMN "previous_class" text;--> statement-breakpoint
ALTER TABLE "el_profiles" ADD COLUMN "offer_at" timestamp with time zone;--> statement-breakpoint
CREATE INDEX "el_signals_user_idx" ON "el_signals" USING btree ("user_id");