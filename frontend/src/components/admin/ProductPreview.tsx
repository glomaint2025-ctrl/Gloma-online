import { splitDescription } from "@/server/marketplace/views";
import { formatLkr } from "@/server/lib/money";
import { ORIGINS } from "@/store/data";
import ProductPreviewView, { type PreviewImage, type PreviewVariant } from "./ProductPreviewView";

/**
 * How a product will look on Gloma Online, built from what the supplier entered, so staff can check it before approving.
 * Photos and options can be tried out; nothing here can be bought.
 */
export default function ProductPreview({ p, category, images, variants }: {
  p: { name: string; description: string; brand: string | null; origin: string | null; warranty: string | null; returnPolicy: string | null; deliveryChargeCents: number | null };
  category: string | null; images: PreviewImage[]; variants: (PreviewVariant & { active: boolean })[];
}) {
  const { blurb, details } = splitDescription(p.description);
  const origin = p.origin && p.origin in ORIGINS ? ORIGINS[p.origin as keyof typeof ORIGINS].label : null;
  const facts = [
    ["truck", "Delivery", p.deliveryChargeCents === null ? null : p.deliveryChargeCents === 0 ? "Free" : formatLkr(p.deliveryChargeCents)], ["shield", "Warranty", p.warranty], ["undo", "Returns", p.returnPolicy],
  ].filter((f): f is [string, string, string] => !!f[2]);
  return (
    <ProductPreviewView name={p.name} kicker={[category ?? "No category", origin, p.brand].filter(Boolean).join(" · ")} blurb={blurb} details={details} facts={facts}
      images={images.map(({ id, width, height, tint }) => ({ id, width, height, tint }))}
      variants={variants.filter((v) => v.active).map(({ id, optionLabel, recommendedCents, smartCents, originalCents }) => ({ id, optionLabel, recommendedCents, smartCents, originalCents }))} />
  );
}
