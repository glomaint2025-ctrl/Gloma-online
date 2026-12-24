ALTER TABLE "products" ADD COLUMN "delivery_charge_cents" bigint;--> statement-breakpoint
ALTER TABLE "products" ADD CONSTRAINT "products_delivery_charge_range" CHECK ("products"."delivery_charge_cents" IS NULL OR "products"."delivery_charge_cents" BETWEEN 0 AND 10000000);--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "customer_email" text;
