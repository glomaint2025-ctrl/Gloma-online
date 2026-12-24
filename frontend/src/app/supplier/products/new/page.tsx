import Link from "next/link";
import { supplierContext } from "@/server/auth/current";
import { deliverySettings } from "@/server/orders/service";
import { formatLkr } from "@/server/lib/money";
import { categoryOptions } from "@/server/catalog/views";
import ProductEditor from "@/components/admin/ProductEditor";
import { PageHead } from "@/components/admin/ui";

export const metadata = { title: "Add product" };

export default async function NewProduct() {
  const { org, db } = await supplierContext();
  const [categories, s] = await Promise.all([categoryOptions(db, org.id), deliverySettings(db)]);
  return (
    <>
      <PageHead kicker="Products" title="Add a product" lead={<>Fill this in, add photos and press Add product. Gloma Online then approves it. Have many products? <Link href="/supplier/products/import" style={{ textDecoration: "underline" }}>Import a CSV file</Link>.</>} />
      <div className="p-card"><ProductEditor organizationId={org.id} categories={categories} standardDelivery={s.chargeCents === null ? null : formatLkr(s.chargeCents)} /></div>
    </>
  );
}
