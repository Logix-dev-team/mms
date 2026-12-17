CREATE TABLE "invites" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"email" text NOT NULL,
	"role_id" uuid NOT NULL,
	"token_hash" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "invites_token_unique" UNIQUE("token_hash")
);
--> statement-breakpoint
CREATE TABLE "members" (
	"workspace_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"role_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "members_workspace_id_user_id_pk" PRIMARY KEY("workspace_id","user_id")
);
--> statement-breakpoint
CREATE TABLE "roles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"name" text NOT NULL,
	"permissions" text[] DEFAULT '{}' NOT NULL,
	"is_owner" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "workspaces" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"logo" text,
	"currency" text DEFAULT 'USD' NOT NULL,
	"country" text DEFAULT '' NOT NULL,
	"low_stock_at" integer DEFAULT 5 NOT NULL,
	"target_roas" integer DEFAULT 300 NOT NULL,
	"next_order_number" integer DEFAULT 1001 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
DROP INDEX "marketplaces_name_unique";--> statement-breakpoint
DROP INDEX "orders_number_unique";--> statement-breakpoint
DROP INDEX "transfers_created_idx";--> statement-breakpoint
ALTER TABLE "orders" ALTER COLUMN "number" DROP IDENTITY;--> statement-breakpoint
ALTER TABLE "marketplaces" ADD COLUMN "workspace_id" uuid;--> statement-breakpoint
ALTER TABLE "sessions" ADD COLUMN "workspace_id" uuid;--> statement-breakpoint
ALTER TABLE "transfers" ADD COLUMN "workspace_id" uuid;--> statement-breakpoint
-- Everything so far becomes one workspace, with its settings, and everyone so far its owner.
INSERT INTO "workspaces" ("name", "currency", "country", "low_stock_at", "target_roas", "next_order_number")
SELECT 'My workspace', coalesce(s."currency", 'USD'), coalesce(s."country", ''), coalesce(s."low_stock_at", 5), coalesce(s."target_roas", 300), (SELECT coalesce(max("number"), 1000) + 1 FROM "orders")
FROM (SELECT 1) one LEFT JOIN "settings" s ON true
WHERE EXISTS (SELECT 1 FROM "users") OR EXISTS (SELECT 1 FROM "marketplaces") OR EXISTS (SELECT 1 FROM "transfers");--> statement-breakpoint
INSERT INTO "roles" ("workspace_id", "name", "is_owner", "permissions")
SELECT w."id", r."name", r."is_owner", r."permissions" FROM "workspaces" w, (VALUES
  ('Owner', true, '{}'::text[]),
  ('Admin', false, '{products.view,products.manage,stock.manage,orders.view,orders.manage,ads.view,ads.manage,sales.view,reports.download,marketplaces.manage,settings.manage,members.manage}'),
  ('Manager', false, '{products.view,products.manage,stock.manage,orders.view,orders.manage,ads.view,ads.manage,sales.view,reports.download,marketplaces.manage}'),
  ('Staff', false, '{products.view,stock.manage,orders.view,orders.manage}'),
  ('Viewer', false, '{products.view,orders.view,ads.view}')
) AS r("name", "is_owner", "permissions");--> statement-breakpoint
INSERT INTO "members" ("workspace_id", "user_id", "role_id") SELECT r."workspace_id", u."id", r."id" FROM "users" u, "roles" r WHERE r."is_owner";--> statement-breakpoint
UPDATE "marketplaces" SET "workspace_id" = (SELECT "id" FROM "workspaces");--> statement-breakpoint
UPDATE "transfers" SET "workspace_id" = (SELECT "id" FROM "workspaces");--> statement-breakpoint
ALTER TABLE "marketplaces" ALTER COLUMN "workspace_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "transfers" ALTER COLUMN "workspace_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "invites" ADD CONSTRAINT "invites_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invites" ADD CONSTRAINT "invites_role_id_roles_id_fk" FOREIGN KEY ("role_id") REFERENCES "public"."roles"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "members" ADD CONSTRAINT "members_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "members" ADD CONSTRAINT "members_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "members" ADD CONSTRAINT "members_role_id_roles_id_fk" FOREIGN KEY ("role_id") REFERENCES "public"."roles"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "roles" ADD CONSTRAINT "roles_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "invites_email_unique" ON "invites" USING btree ("workspace_id","email");--> statement-breakpoint
CREATE INDEX "members_user_idx" ON "members" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "roles_name_unique" ON "roles" USING btree ("workspace_id",lower("name"));--> statement-breakpoint
CREATE UNIQUE INDEX "roles_one_owner" ON "roles" USING btree ("workspace_id") WHERE "roles"."is_owner";--> statement-breakpoint
ALTER TABLE "marketplaces" ADD CONSTRAINT "marketplaces_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transfers" ADD CONSTRAINT "transfers_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "marketplaces_name_unique" ON "marketplaces" USING btree ("workspace_id",lower("name"));--> statement-breakpoint
CREATE UNIQUE INDEX "orders_number_unique" ON "orders" USING btree ("marketplace_id","number");--> statement-breakpoint
CREATE INDEX "transfers_created_idx" ON "transfers" USING btree ("workspace_id","created_at");