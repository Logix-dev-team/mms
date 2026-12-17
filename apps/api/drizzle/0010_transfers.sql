CREATE TYPE "public"."transfer_status" AS ENUM('in_transit', 'received', 'cancelled');--> statement-breakpoint
ALTER TYPE "public"."movement_reason" ADD VALUE 'transferred';--> statement-breakpoint
CREATE TABLE "transfers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"status" "transfer_status" DEFAULT 'in_transit' NOT NULL,
	"from_variant_id" uuid,
	"to_variant_id" uuid,
	"sku" text NOT NULL,
	"from_name" text NOT NULL,
	"to_name" text NOT NULL,
	"quantity" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone,
	CONSTRAINT "transfers_quantity_positive" CHECK ("transfers"."quantity" > 0)
);
--> statement-breakpoint
ALTER TABLE "transfers" ADD CONSTRAINT "transfers_from_variant_id_variants_id_fk" FOREIGN KEY ("from_variant_id") REFERENCES "public"."variants"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transfers" ADD CONSTRAINT "transfers_to_variant_id_variants_id_fk" FOREIGN KEY ("to_variant_id") REFERENCES "public"."variants"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "transfers_created_idx" ON "transfers" USING btree ("created_at");