import Link from "next/link";
import { requirePermission } from "@/server/auth/session";
import { actorOf } from "@/server/auth/guard";
import { staffCan } from "@/server/auth/rbac";
import { getDb } from "@/server/db/client";
import { supplierChoices } from "@/server/catalog/staff";
import { categoryOptions } from "@/server/catalog/views";
import AddProductForm from "@/components/admin/AddProductForm";
import { PageHead } from "@/components/admin/ui";

export const metadata = { title: "Add product" };

export default async function AdminAddProduct() {
  const actor = actorOf(await requirePermission("products.review", "/admin/products/new"));
  const db = await getDb();
  const [suppliers, categories] = await Promise.all([supplierChoices(db, actor), categoryOptions(db)]);
  return (
    <>
      <PageHead kicker="Products" title="Add a product" lead="Fill this in once. The product goes on sale to resellers as soon as you save it, with no separate review."
        actions={<Link className="p-btn p-btn--line" href="/admin/products">All products</Link>} />
      {categories.length === 0 && <div className="s-note" style={{ marginBottom: "1rem" }}><span>There are no categories yet. <Link href="/admin/categories" style={{ textDecoration: "underline" }}>Add a category</Link> first.</span></div>}
      <AddProductForm suppliers={suppliers} categories={categories} canStock={staffCan(actor.grants, "orders.support")} canAddCategory={staffCan(actor.grants, "categories.manage")} />
    </>
  );
}
