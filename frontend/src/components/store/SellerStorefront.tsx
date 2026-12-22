import Link from "next/link";
import ProductCard, { ProductImg } from "./ProductCard";
import ShopProducts from "./ShopProducts";
import { Icon } from "@/components/ui/Icons";
import type { StoreItem } from "@/store/item";
import type { PublicShop } from "@/server/marketplace/service";

/** wa.me wants the number in international form without "+" or a leading 0. */
const waNumber = (n: string) => (n.startsWith("+") ? n.slice(1) : `94${n.slice(1)}`);

/** A seller's public shop: their story, contacts and policies, and the products they picked at their prices. `q` searches this shop only. */
export default function SellerStorefront({ shop, items, q = "" }: { shop: PublicShop; items: { featured: boolean; item: StoreItem }[]; q?: string }) {
  const found = q ? items.map((i) => i.item).filter((p) => `${p.name} ${p.blurb} ${p.brand ?? ""} ${p.categoryLabel}`.toLowerCase().includes(q.toLowerCase())) : [];
  const featured = items.filter((i) => i.featured).map((i) => i.item);
  const rest = items.filter((i) => !i.featured).map((i) => i.item);
  // Without a cover, the shop's own product photos fill the top.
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

  return (
    <div className="s-wrap sf" style={{ ["--brand" as string]: shop.brandColor ?? "#0f2950" }}>
      <section className="sf-hero" aria-labelledby="sf-name" data-cover={!!shop.coverKey}>
        {shop.coverKey && <img className="sf-hero__cover" src={`/media/shops/${shop.id}/cover${v}`} alt="" width={2400} height={800} fetchPriority="high" />}
        <div className="sf-hero__text">
          <div className="sf-id">
            {shop.logoKey ? <img className="sf-logo" src={`/media/shops/${shop.id}/logo${v}`} alt={`${shop.name} logo`} width={96} height={96} /> : <span className="sf-logo" aria-hidden="true">{shop.name.slice(0, 1).toUpperCase()}</span>}
            <h1 id="sf-name">{shop.name}</h1>
          </div>
          <p>{shop.description || "Hand-picked from the Gloma Online catalogue. Cash on delivery, island-wide."}</p>
          {contacts.length > 0 && (
            <ul className="sf-contacts">
              {contacts.map((c) => (
                <li key={c.label}><a href={c.href} target={c.href.startsWith("http") ? "_blank" : undefined} rel="noopener noreferrer nofollow"><Icon id={c.icon} size={16} /> {c.label}</a></li>
              ))}
            </ul>
          )}
        </div>
        {pics.length === 3 && !q && (
          <div className="sf-pics">{pics.map((p) => <Link key={p.id} href={p.href}><ProductImg p={p} sizes="(max-width: 900px) 33vw, 20vw" priority /></Link>)}</div>
        )}
      </section>
      <ul className="sf-facts">
        <li><Icon id="wallet" size={22} /><span><b>Cash on delivery</b>Pay when your order arrives</span></li>
        <li><Icon id="truck" size={22} /><span><b>Island-wide delivery</b>Sent to your door</span></li>
        <li><Icon id="box" size={22} /><span><b>Track your order</b><Link href="/track">See where it is</Link></span></li>
      </ul>
      <div className="sf-body">
        {items.length === 0 ? (
          <div className="s-empty"><h2>No products yet</h2><p>{shop.name} is still stocking up. Please check back soon.</p></div>
        ) : q ? (
          <section aria-labelledby="sf-found">
            <h2 id="sf-found" className="sf-h">{found.length} result{found.length === 1 ? "" : "s"} for “{q}”</h2>
            {found.length > 0
              ? <div className="s-grid s-grid--4">{found.map((p, i) => <ProductCard key={p.id} p={p} priority={i < 4} />)}</div>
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
