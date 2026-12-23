import Link from "next/link";
import ProductCard from "./ProductCard";
import ShareButton from "./ShareButton";
import ShopProducts from "./ShopProducts";
import { Icon } from "@/components/ui/Icons";
import type { StoreItem } from "@/store/item";
import type { PublicShop } from "@/server/marketplace/service";

/** wa.me wants the number in international form without "+" or a leading 0. */
const waNumber = (n: string) => (n.startsWith("+") ? n.slice(1) : `94${n.slice(1)}`);

/** How light a colour is, 0 to 1 (sRGB luminance): picks lettering that reads well on it. */
const lightness = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** A seller's public shop, products first: what they sell at their prices, with one banner among them for the cover, story and contacts, then their policies. The header carries the logo and name. `q` searches this shop only. */
export default function SellerStorefront({ shop, items, q = "" }: { shop: PublicShop; items: { featured: boolean; item: StoreItem }[]; q?: string }) {
  const found = q ? items.map((i) => i.item).filter((p) => `${p.name} ${p.blurb} ${p.brand ?? ""} ${p.categoryLabel}`.toLowerCase().includes(q.toLowerCase())) : [];
  const featured = items.filter((i) => i.featured).map((i) => i.item);
  const rest = items.filter((i) => !i.featured).map((i) => i.item);
  const v = `?v=${shop.updatedAt.getTime()}`;
  const contacts = [
    shop.whatsapp && { href: `https://wa.me/${waNumber(shop.whatsapp)}`, label: "WhatsApp", icon: "phone" },
    shop.contactPhone && { href: `tel:${shop.contactPhone}`, label: shop.contactPhone, icon: "phone" },
    shop.contactEmail && { href: `mailto:${shop.contactEmail}`, label: "Email", icon: "link" },
    shop.facebookUrl && { href: shop.facebookUrl, label: "Facebook", icon: "facebook" },
    shop.instagramUrl && { href: shop.instagramUrl, label: "Instagram", icon: "camera" },
    shop.tiktokUrl && { href: shop.tiktokUrl, label: "TikTok", icon: "share" },
  ].filter(Boolean) as { href: string; label: string; icon: string }[];

  const brand = shop.brandColor ?? "#0f2950";
  const light = lightness(brand);
  const tone = light > 0.18 ? "pale" : undefined;

  const story = shop.description || "Hand-picked from the Gloma Online catalogue. Cash on delivery, island-wide.";
  // The cover is shown whole, with nothing over it. Without one, the shop's name stands on its own colour.
  const banner = (
    <div className="sfb" key="banner">
      {shop.coverKey ? <img className="sfb-cov" src={`/media/shops/${shop.id}/cover${v}`} alt="" width={2400} height={800} fetchPriority="high" />
        : <p className="sfb-name" data-long={shop.name.length > 14 || undefined}>{shop.name}</p>}
      <p className="sfb-say">{story}</p>
      {contacts.length > 0 && (
        <ul>{contacts.map((c) => <li key={c.label}><a href={c.href} target={c.href.startsWith("http") ? "_blank" : undefined} rel="noopener noreferrer nofollow"><Icon id={c.icon} size={17} /> {c.label}</a></li>)}</ul>
      )}
    </div>
  );

  return (
    <div className="sf" data-tone={tone} style={{ ["--brand" as string]: brand }}>
      <h1 className="sr-only">{shop.name}</h1>
      <div className="sf-body s-wrap">
        {items.length === 0 ? (
          <div className="s-empty"><h2>No products yet</h2><p>{shop.name} is still stocking up. Please check back soon.</p></div>
        ) : q ? (
          <section aria-labelledby="sf-found">
            <h2 id="sf-found" className="sf-h">{found.length} result{found.length === 1 ? "" : "s"} for “{q}”</h2>
            {found.length > 0
              ? <div className="s-grid s-grid--4 sfa-grid">{found.map((p, i) => <ProductCard key={p.id} p={p} priority={i < 4} tile />)}</div>
              : <div className="s-empty"><h2>Nothing matches yet</h2><p>Try another word, or see everything in this shop.</p></div>}
            <Link className="s-btn s-btn--line s-btn--sm" href={`/s/${shop.handle}`} style={{ marginTop: "1.4rem" }}>See all products</Link>
          </section>
        ) : (
          <ShopProducts featured={featured} rest={rest} banner={banner} action={<ShareButton title={shop.name} text={`${shop.name} on Gloma Online`} />} />
        )}
        <ul className="sfa-why">
          <li>Pay cash when it arrives</li>
          <li>Delivered anywhere in Sri Lanka</li>
          <li><Link href="/track">Track your order</Link></li>
        </ul>
        {(shop.deliveryPolicy || shop.returnPolicy) && (
          <section className="sf-policies" aria-label="Shop policies">
            {shop.deliveryPolicy && <div><h2><Icon id="truck" size={20} /> Delivery</h2><p>{shop.deliveryPolicy}</p></div>}
            {shop.returnPolicy && <div><h2><Icon id="undo" size={20} /> Returns</h2><p>{shop.returnPolicy}</p></div>}
          </section>
        )}
      </div>
    </div>
  );
}
