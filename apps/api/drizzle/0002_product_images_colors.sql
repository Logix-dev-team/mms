ALTER TABLE "products" ADD COLUMN "images" text[] DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "color_option" text;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "colors" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
UPDATE "products" SET "images" = ARRAY["image_url"] WHERE "image_url" IS NOT NULL;--> statement-breakpoint
UPDATE "products" SET "color_option" = (SELECT n FROM unnest("option_names") AS n WHERE lower(n) IN ('color', 'colour') LIMIT 1);
