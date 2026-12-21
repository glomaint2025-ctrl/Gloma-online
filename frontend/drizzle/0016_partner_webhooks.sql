ALTER TABLE "webhook_deliveries" ADD COLUMN "attempts" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "webhook_deliveries" ADD COLUMN "next_attempt_at" timestamp with time zone;--> statement-breakpoint
CREATE INDEX "webhook_deliveries_due_idx" ON "webhook_deliveries" USING btree ("connection_id","next_attempt_at") WHERE "delivered_at" IS NULL AND "next_attempt_at" IS NOT NULL;--> statement-breakpoint
CREATE TABLE "webhook_state" (
	"connection_id" uuid NOT NULL,
	"key" text NOT NULL,
	"value" text NOT NULL,
	CONSTRAINT "webhook_state_connection_id_key_pk" PRIMARY KEY("connection_id","key")
);--> statement-breakpoint
ALTER TABLE "webhook_state" ADD CONSTRAINT "webhook_state_connection_id_api_connections_id_fk" FOREIGN KEY ("connection_id") REFERENCES "public"."api_connections"("id") ON DELETE cascade ON UPDATE no action;
