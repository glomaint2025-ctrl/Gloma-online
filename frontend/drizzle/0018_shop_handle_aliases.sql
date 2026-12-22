CREATE TABLE "shop_handle_aliases" (
	"handle" text PRIMARY KEY NOT NULL,
	"shop_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
ALTER TABLE "shop_handle_aliases" ADD CONSTRAINT "shop_handle_aliases_shop_id_shops_id_fk" FOREIGN KEY ("shop_id") REFERENCES "public"."shops"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "shop_handle_aliases_shop_idx" ON "shop_handle_aliases" USING btree ("shop_id");
