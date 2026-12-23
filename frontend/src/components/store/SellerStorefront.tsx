import Link from "next/link";
import ProductCard, { ProductImg } from "./ProductCard";
import ShareButton from "./ShareButton";
import ShopProducts from "./ShopProducts";
import { Icon } from "@/components/ui/Icons";
import type { StoreItem } from "@/store/item";
import type { PublicShop } from "@/server/marketplace/service";

/** wa.me wants the number in international form without "+" or a leading 0. */
const waNumber = (n: string) => (n.startsWith("+") ? n.slice(1) : `94${n.slice(1)}`);

/** How light a colour is, 0 to 1 (sRGB luminance): picks lettering that reads well on the sign. */
const lightness = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** A seller's public shop, drawn as a shop front (name on the sign, awning, window, shelves): their story, contacts and policies, and the products they picked at their prices. `q` searches this shop only. */
export default function SellerStorefront({ shop, items, q = "" }: { shop: PublicShop; items: { featured: boolean; item: StoreItem }[]; q?: string }) {
  const found = q ? items.map((i) => i.item).filter((p) => `${p.name} ${p.blurb} ${p.brand ?? ""} ${p.categoryLabel}`.toLowerCase().includes(q.toLowerCase())) : [];
  const featured = items.filter((i) => i.featured).map((i) => i.item);
  const rest = items.filter((i) => !i.featured).map((i) => i.item);
  // The window shows the cover, whole; without one, the shop's own products stand in it.
  const pics = shop.coverKey ? [] : [...featured, ...rest].filter((p) => p.img).slice(0, 3);
  const v = `?v=${shop.updatedAt.getTime()}`;
  const contacts = [
    shop.whatsapp && { href: `https://wa.me/${waNumber(shop.whatsapp)}`, label: "WhatsApp", icon: "phone" },
    shop.contactPhone && { href: `tel:${shop.contactPhone}`, label: shop.contactPhone, icon: "phone" },
    shop.contactEmail && { href: `mailto:${shop.contactEmail}`, label: "Email", icon: "link" },
    shop.facebookUrl && { href: shop.facebookUrl, label: "Facebook", icon: "facebook" },
    shop.instagramUrl && { href: shop.instagramUrl, label: "Instagram", icon: "camera" },
    shop.tiktokUrl && { href: shop.tiktokUrl, label: "TikTok", icon: "share" },
  ].filter(Boolean) as { href: string; label: string; icon: string }[];

  const [main, ...others] = contacts;

  const brand = shop.brandColor ?? "#0f2950";
  const light = lightness(brand);
  const tone = light > 0.18 ? "pale" : light < 0.06 ? "dark" : undefined;

  return (
    <div className="sf" style={{ ["--brand" as string]: brand }}>
      <section className="sfa-sign" data-tone={tone} aria-labelledby="sf-name">
        {shop.logoKey && <img className="sfa-logo" src={`/media/shops/${shop.id}/logo${v}`} alt={`${shop.name} logo`} width={96} height={96} />}
        <h1 id="sf-name" data-long={shop.name.length > 14 || undefined}>{shop.name}</h1>
        <p>{shop.description || "Hand-picked from the Gloma Online catalogue. Cash on delivery, island-wide."}</p>
        <div className="sfa-acts">
          {main && <a className="sfa-wa" href={main.href} target={main.href.startsWith("http") ? "_blank" : undefined} rel="noopener noreferrer nofollow"><Icon id={main.icon} size={18} /> {main.label}</a>}
          <ShareButton title={shop.name} text={`${shop.name} on Gloma Online`} />
        </div>
        {others.length > 0 && (
          <ul>{others.map((c) => <li key={c.label}><a href={c.href} target={c.href.startsWith("http") ? "_blank" : undefined} rel="noopener noreferrer nofollow"><Icon id={c.icon} size={16} /> {c.label}</a></li>)}</ul>
        )}
      </section>
      <div className="sfa-awn" aria-hidden="true">{Array.from({ length: 16 }, (_, i) => <i key={i} />)}</div>
      {!q && (shop.coverKey || pics.length > 0) && (
        <div className="sfa-win">
          {shop.coverKey ? <img className="sfa-cov" src={`/media/shops/${shop.id}/cover${v}`} alt="" width={2400} height={800} fetchPriority="high" />
            : <div className="sfa-show" data-n={pics.length}>{pics.map((p) => <Link key={p.id} href={p.href} tabIndex={-1} aria-hidden="true"><ProductImg p={p} sizes="(max-width: 900px) 40vw, 32vw" priority /></Link>)}</div>}
        </div>
      )}
      <ul className="sfa-why s-wrap">
        <li>Pay cash when it arrives</li>
        <li>Delivered anywhere in Sri Lanka</li>
        <li><Link href="/track">Track your order</Link></li>
      </ul>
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
          <ShopProducts featured={featured} rest={rest} />
        )}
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
