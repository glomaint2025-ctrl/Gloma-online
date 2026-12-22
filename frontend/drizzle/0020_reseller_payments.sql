ALTER TYPE "public"."payment_method" ADD VALUE IF NOT EXISTS 'balance';--> statement-breakpoint
ALTER TYPE "public"."payment_method" ADD VALUE IF NOT EXISTS 'bank_transfer';--> statement-breakpoint
ALTER TYPE "public"."ledger_kind" ADD VALUE IF NOT EXISTS 'order_payment';--> statement-breakpoint
ALTER TYPE "public"."ledger_kind" ADD VALUE IF NOT EXISTS 'order_refund';--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "payment_slip_key" text;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "payment_slip_type" text;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "payment_reference" text;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "payment_checked_by" uuid;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "payment_checked_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_payment_checked_by_users_id_fk" FOREIGN KEY ("payment_checked_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
