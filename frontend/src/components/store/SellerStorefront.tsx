import Form from "next/form";
import Link from "next/link";
import ProductCard from "./ProductCard";
import ShareButton from "./ShareButton";
import ShopCover from "./ShopCover";
import ShopProducts from "./ShopProducts";
import { Icon } from "@/components/ui/Icons";
import type { StoreItem } from "@/store/item";
import type { PublicShop } from "@/server/marketplace/service";

/** wa.me wants the number in international form without "+" or a leading 0. */
const waNumber = (n: string) => (n.startsWith("+") ? n.slice(1) : `94${n.slice(1)}`);

/** The shop's name, arriving letter by letter. Sinhala and Tamil letters join up, so those names arrive word by word. Screen readers get it whole. */
function Name({ text }: { text: string }) {
  const latin = /^[\x20-\x7e]+$/.test(text);
  let i = 0;
  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true" translate="no">
        {text.split(/\s+/).map((w, k) => [k > 0 && " ", <span className="sfh-w" key={k}>{(latin ? [...w] : [w]).map((c, j) => <i key={j} style={{ ["--i" as string]: Math.min(i++, 24) }}>{c}</i>)}</span>])}
      </span>
    </>
  );
}

/** A seller's public shop, under a band in the colours of its cover: name, story, contacts and the cover itself, then what they sell at their prices, standing half on the band, and their policies. `q` searches this shop only. */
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

  const [main, ...others] = contacts;
  const ext = (href: string) => ({ href, target: href.startsWith("http") ? "_blank" : undefined, rel: "noopener noreferrer nofollow" });
  const cover = shop.coverKey ? `/media/shops/${shop.id}/cover${v}` : null;

  return (
    <div className="sf" style={{ ["--brand" as string]: shop.brandColor ?? "#0f2950" }}>
      {q ? <h1 className="sfh-in s-wrap">{shop.name}</h1> : (
        <section className="sfh" aria-labelledby="sf-name" data-cover={cover ? true : undefined} data-over={items.length > 0 || undefined}>
          {/* The band takes its slowly moving colours from the cover, blurred and darkened (or from the shop's own colour); the cover itself is shown whole, with nothing over it. */}
          <div className="sfh-bg" aria-hidden="true">{cover ? <><img src={cover} alt="" /><img src={cover} alt="" /></> : <><i /><i /><i /></>}</div>
          <div className="sfh-in2 s-wrap">
            {/* Phones: the logo stands beside the name here, since the bar at the top gives way to the band. */}
            {shop.logoKey && <img className="sfh-logo" src={`/media/shops/${shop.id}/logo${v}`} alt="" width={74} height={74} />}
            <div className="sfh-say">
              <h1 id="sf-name" data-long={shop.name.length > 14 || undefined}><Name text={shop.name} /></h1>
              <p>{shop.description || "Hand-picked from the Gloma Online catalogue. Cash on delivery, island-wide."}</p>
              <div className="sfh-acts">
                {main && <a className="sfh-main" {...ext(main.href)}><Icon id={main.icon} size={18} /> {main.label}</a>}
                <ShareButton title={shop.name} text={`${shop.name} on Gloma Online`} />
              </div>
              {others.length > 0 && <ul>{others.map((c) => <li key={c.label}><a {...ext(c.href)}><Icon id={c.icon} size={16} /> {c.label}</a></li>)}</ul>}
            </div>
            {cover && <ShopCover src={cover} />}
          </div>
        </section>
      )}
      <div className="sf-body s-wrap">
        {!q && items.length > 0 && (
          <Form className="sfq" action={`/s/${shop.handle}`} role="search">
            <Icon id="search" size={20} />
            <label className="sr-only" htmlFor="sf-q">Search products</label>
            <input id="sf-q" name="q" type="search" placeholder="Search products" maxLength={60} enterKeyHint="search" />
          </Form>
        )}
        {items.length === 0 ? (
          <div className="s-empty"><h2>No products yet</h2><p>{shop.name} is still stocking up. Please check back soon.</p></div>
        ) : q ? (
          <section aria-labelledby="sf-found">
            <h2 id="sf-found" className="sf-h">{found.length} result{found.length === 1 ? "" : "s"} for “{q}”</h2>
            {found.length > 0
              ? <div className="sfa-grid" data-n="4">{found.map((p, i) => <ProductCard key={p.id} p={p} priority={i < 4} tile />)}</div>
              : <div className="s-empty"><h2>Nothing matches yet</h2><p>Try another word, or see everything in this shop.</p></div>}
            <Link className="s-btn s-btn--line s-btn--sm" href={`/s/${shop.handle}`} style={{ marginTop: "1.4rem" }}>See all products</Link>
          </section>
        ) : (
          <ShopProducts featured={featured} rest={rest} />
        )}
        <ul className="sfa-why">
          <li className="sr-only">Pay cash when it arrives</li>
          <li className="sr-only">Delivered anywhere in Sri Lanka</li>
          <li><Link href="/track">Track your order</Link></li>
        </ul>
        <div className="sfm" aria-hidden="true"><div>{Array.from({ length: 8 }, (_, k) => <span key={k}><b>Pay cash when it arrives</b><b>Delivered anywhere in Sri Lanka</b></span>)}</div></div>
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
