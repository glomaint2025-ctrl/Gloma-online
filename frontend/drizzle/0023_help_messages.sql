CREATE TABLE "help_messages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"ref" text NOT NULL,
	"area" text NOT NULL,
	"user_id" uuid,
	"name" text NOT NULL,
	"email" text,
	"phone" text,
	"place" text,
	"topic" text NOT NULL,
	"subject" text NOT NULL,
	"message" text NOT NULL,
	"order_ref" text,
	"done_at" timestamp with time zone,
	"done_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "help_messages_ref_unique" UNIQUE("ref"),
	CONSTRAINT "help_messages_area_ck" CHECK ("help_messages"."area" IN ('Customer', 'Reseller', 'Supplier')),
	CONSTRAINT "help_messages_contact_ck" CHECK ("help_messages"."email" IS NOT NULL OR "help_messages"."phone" IS NOT NULL)
);
--> statement-breakpoint
ALTER TABLE "help_messages" ADD CONSTRAINT "help_messages_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "help_messages" ADD CONSTRAINT "help_messages_done_by_users_id_fk" FOREIGN KEY ("done_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "help_messages_created_idx" ON "help_messages" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "help_messages_done_idx" ON "help_messages" USING btree ("done_at");
