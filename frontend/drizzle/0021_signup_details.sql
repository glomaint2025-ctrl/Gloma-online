ALTER TABLE "seller_profiles" ADD COLUMN "nic" text;--> statement-breakpoint
ALTER TABLE "seller_profiles" ADD COLUMN "sell_channels" text[] DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE "organizations" ADD COLUMN "owner_name" text;--> statement-breakpoint
ALTER TABLE "organizations" ADD COLUMN "warehouse_address" text;--> statement-breakpoint
ALTER TABLE "organizations" ADD COLUMN "warehouse_district" text;--> statement-breakpoint
ALTER TABLE "organizations" ADD COLUMN "fulfilment" text;--> statement-breakpoint
ALTER TABLE "organizations" ADD COLUMN "agreement_accepted_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "organizations" ADD COLUMN "agreement_version" text;--> statement-breakpoint
ALTER TABLE "organizations" ADD CONSTRAINT "organizations_fulfilment_ck" CHECK ("organizations"."fulfilment" IS NULL OR "organizations"."fulfilment" IN ('supplier_direct', 'gloma_fulfilment'));
