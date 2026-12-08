CREATE TABLE "el_profiles" (
	"user_id" text PRIMARY KEY NOT NULL,
	"class" text,
	"second_class" text,
	"modifiers" jsonb,
	"guidance" text,
	"quiz_version" integer,
	"sorted_at" timestamp with time zone,
	"email_opt_in" boolean DEFAULT false NOT NULL,
	"tone" text DEFAULT 'gentle' NOT NULL,
	"rest_days" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"show_class" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
