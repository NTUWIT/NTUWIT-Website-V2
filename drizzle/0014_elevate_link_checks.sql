CREATE TABLE "el_link_checks" (
	"slug" text NOT NULL,
	"resource_id" text NOT NULL,
	"url" text NOT NULL,
	"ok" boolean NOT NULL,
	"checked_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "el_link_checks_slug_resource_id_pk" PRIMARY KEY("slug","resource_id")
);
