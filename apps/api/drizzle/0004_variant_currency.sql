ALTER TABLE "variants" ADD COLUMN "currency" text;--> statement-breakpoint
UPDATE "variants" SET "currency" = "marketplaces"."currency" FROM "marketplaces" WHERE "marketplaces"."id" = "variants"."marketplace_id";--> statement-breakpoint
ALTER TABLE "variants" ALTER COLUMN "currency" SET NOT NULL;
