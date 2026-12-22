CREATE TABLE "shop_saved_suppliers" (
	"shop_id" uuid NOT NULL,
	"organization_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "shop_saved_suppliers_shop_id_organization_id_pk" PRIMARY KEY("shop_id","organization_id")
);--> statement-breakpoint
ALTER TABLE "shop_saved_suppliers" ADD CONSTRAINT "shop_saved_suppliers_shop_id_shops_id_fk" FOREIGN KEY ("shop_id") REFERENCES "public"."shops"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shop_saved_suppliers" ADD CONSTRAINT "shop_saved_suppliers_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;
