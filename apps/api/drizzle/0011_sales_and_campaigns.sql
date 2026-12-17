CREATE TYPE "public"."campaign_status" AS ENUM('active', 'paused');--> statement-breakpoint
CREATE TABLE "campaign_budgets" (
	"campaign_id" uuid NOT NULL,
	"month" date NOT NULL,
	"cents" integer NOT NULL,
	CONSTRAINT "campaign_budgets_campaign_id_month_pk" PRIMARY KEY("campaign_id","month")
);
--> statement-breakpoint
CREATE TABLE "campaign_days" (
	"campaign_id" uuid NOT NULL,
	"date" date NOT NULL,
	"spend_cents" integer NOT NULL,
	"sales_cents" integer NOT NULL,
	"clicks" integer NOT NULL,
	"conversions" integer NOT NULL,
	CONSTRAINT "campaign_days_campaign_id_date_pk" PRIMARY KEY("campaign_id","date")
);
--> statement-breakpoint
CREATE TABLE "campaigns" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"marketplace_id" uuid NOT NULL,
	"name" text NOT NULL,
	"status" "campaign_status" DEFAULT 'active' NOT NULL,
	"currency" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "stock_movements" ADD COLUMN "cost_cents" integer;--> statement-breakpoint
ALTER TABLE "campaign_budgets" ADD CONSTRAINT "campaign_budgets_campaign_id_campaigns_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."campaigns"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "campaign_days" ADD CONSTRAINT "campaign_days_campaign_id_campaigns_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."campaigns"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "campaigns" ADD CONSTRAINT "campaigns_marketplace_id_marketplaces_id_fk" FOREIGN KEY ("marketplace_id") REFERENCES "public"."marketplaces"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "campaign_days_date_idx" ON "campaign_days" USING btree ("date");--> statement-breakpoint
CREATE UNIQUE INDEX "campaigns_name_unique" ON "campaigns" USING btree ("marketplace_id",lower("name"));--> statement-breakpoint
-- Earlier sales didn't record a cost, so they take the variant's current one, if its currency is still the same.
UPDATE "stock_movements" SET "cost_cents" = "variants"."cost_cents" FROM "variants" WHERE "variants"."id" = "stock_movements"."variant_id" AND "stock_movements"."reason" = 'sold' AND "stock_movements"."currency" = "variants"."currency";
