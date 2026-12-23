import SellerFrame from "@/components/seller/SellerFrame";
import { hasPermission } from "@/server/auth/rbac";
import { getAuth } from "@/server/auth/session";
import { viewerMayBrowse } from "@/server/marketplace/viewer";
import StoreLayout from "../../(store)/layout";

/** Find products is a page of the reseller hub, so resellers keep the hub's menu here. Staff and visitors get the store's. */
export default async function SourceLayout({ children }: { children: React.ReactNode }) {
  const auth = await getAuth();
  if (auth && hasPermission(auth.grants, "seller.access") && (await viewerMayBrowse())) return <SellerFrame auth={auth}>{children}</SellerFrame>;
  return <StoreLayout>{children}</StoreLayout>;
}
