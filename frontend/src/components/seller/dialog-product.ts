import type { DialogProduct } from "./ListingDialog";
import type { Sellable } from "@/server/marketplace/service";

/** What the "Add to my shop" dialog needs: the options that have a company price, in rupees. */
export const dialogProduct = (p: Sellable): DialogProduct => ({
  id: p.id, name: p.name, thumb: p.images[0] ? `/media/products/${p.images[0].id}-sm.webp` : "", supplierDescription: p.description,
  variants: p.variants.filter((v) => v.smartCents !== null).map((v) => ({
    id: v.id, label: v.optionLabel || "Standard", smart: v.smartCents! / 100, lowest: Math.max(v.smartCents!, v.minPriceCents ?? 0) / 100,
    recommended: v.recommendedCents === null ? null : v.recommendedCents / 100, stock: v.stock, price: null,
  })),
});
