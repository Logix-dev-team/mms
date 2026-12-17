CREATE TABLE "connections" (
	"marketplace_id" uuid PRIMARY KEY NOT NULL,
	"store" text NOT NULL,
	"secret" text NOT NULL,
	"import_from" timestamp with time zone NOT NULL,
	"synced_until" timestamp with time zone NOT NULL,
	"syncing_since" timestamp with time zone,
	"checked_at" timestamp with time zone,
	"error" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "import_problems" (
	"marketplace_id" uuid NOT NULL,
	"reference" text NOT NULL,
	"message" text NOT NULL,
	"tried_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "import_problems_marketplace_id_reference_pk" PRIMARY KEY("marketplace_id","reference")
);
--> statement-breakpoint
ALTER TABLE "connections" ADD CONSTRAINT "connections_marketplace_id_marketplaces_id_fk" FOREIGN KEY ("marketplace_id") REFERENCES "public"."marketplaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "import_problems" ADD CONSTRAINT "import_problems_marketplace_id_marketplaces_id_fk" FOREIGN KEY ("marketplace_id") REFERENCES "public"."marketplaces"("id") ON DELETE cascade ON UPDATE no action;