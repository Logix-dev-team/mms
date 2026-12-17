ALTER TABLE "stock_movements" ADD COLUMN "price_cents" integer;--> statement-breakpoint
ALTER TABLE "stock_movements" ADD COLUMN "currency" text;--> statement-breakpoint
CREATE INDEX "stock_movements_created_idx" ON "stock_movements" USING btree ("created_at");--> statement-breakpoint
-- Earlier sales didn't record a price, so they take the variant's current one.
UPDATE "stock_movements" SET "price_cents" = "variants"."price_cents", "currency" = "variants"."currency" FROM "variants" WHERE "variants"."id" = "stock_movements"."variant_id" AND "stock_movements"."reason" = 'sold';
