CREATE TABLE "el_layouts" (
	"user_id" text NOT NULL,
	"class" text NOT NULL,
	"breakpoint" text NOT NULL,
	"layout" jsonb NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "el_layouts_user_id_class_breakpoint_pk" PRIMARY KEY("user_id","class","breakpoint")
);
