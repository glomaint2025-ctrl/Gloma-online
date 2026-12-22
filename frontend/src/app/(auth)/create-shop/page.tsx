import type { Metadata } from "next";
import { AuthShell, CreateShop } from "@/components/store/AuthForms";

export const metadata: Metadata = { title: "Create your own shop", description: "Open a dropshipping shop on Gloma Online: no stock to buy." };

export default function CreateShopPage() {
  return (
    <AuthShell scene="seller" title="Start selling online without the stock." points={["Your own shop link", "Products from 11 categories", "One-tap Facebook & WhatsApp sharing", "Cash on delivery for your customers"]}>
      <CreateShop />
    </AuthShell>
  );
}
