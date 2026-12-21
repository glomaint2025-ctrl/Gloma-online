import type { Metadata } from "next";
import Link from "next/link";
import LiveFilter from "@/components/admin/LiveFilter";
import CatalogueClosed from "@/components/store/CatalogueClosed";
import SourceCard from "@/components/store/SourceCard";
import BgVideo from "@/components/ui/BgVideo";
import { ArrowRight, Icon } from "@/components/ui/Icons";
import { site } from "@/config/site";
import { sellerShops } from "@/server/auth/current";
import { actorOf } from "@/server/auth/guard";
import { getAuth } from "@/server/auth/session";
import { listCategories } from "@/server/catalog/service";
import { getDb } from "@/server/db/client";
import { discover, type DiscoverItem, type DiscoverSort } from "@/server/marketplace/service";
import { viewerMayBrowse } from "@/server/marketplace/viewer";
import { ORIGINS, type Origin } from "@/store/data";

export const metadata: Metadata = { title: "Catalogue", robots: { index: false } };

const SORTS: { id: DiscoverSort; label: string }[] = [
  { id: "new", label: "By supplier" }, { id: "profit", label: "Highest profit" }, { id: "price", label: "Lowest company price" }, { id: "stock", label: "Most stock" },
];
const PER_SUPPLIER = 8; // products shown for each supplier before "See all"
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const count = (n: number) => `${n} product${n === 1 ? "" : "s"}`;

type Group = { id: string; name: string; items: DiscoverItem[] };
/** Products by supplier, the supplier with the most first. */
function bySupplier(items: DiscoverItem[]): Group[] {
  const m = new Map<string, Group>();
  for (const p of items) {
    const g = m.get(p.organizationId) ?? { id: p.organizationId, name: p.supplierName, items: [] };
    g.items.push(p);
    m.set(p.organizationId, g);
  }
  return [...m.values()].sort((a, b) => b.items.length - a.items.length || a.name.localeCompare(b.name));
}

/** Where resellers find products to sell, supplier by supplier. Staff can look; everyone else is shown how to buy. */
export default async function ShopPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  if (!(await viewerMayBrowse())) return <CatalogueClosed next="/shop" />;
  const sp = await searchParams;
  const auth = (await getAuth())!;
  const db = await getDb();
  const [shop = null] = await sellerShops(auth);
  const q = one(sp.q).trim().slice(0, 60), cat = one(sp.cat), inStock = one(sp.stock) === "1";
  const origin = (one(sp.origin) in ORIGINS ? one(sp.origin) : "") as Origin | "";
  const sort = SORTS.find((s) => s.id === one(sp.sort))?.id ?? "new";
  const actor = actorOf(auth);
  const [all, matched, cats] = await Promise.all([
    discover(db, actor, shop?.id ?? null),
    q || cat || inStock || sort !== "new" ? discover(db, actor, shop?.id ?? null, { search: q, categorySlug: cat || undefined, sort, inStockOnly: inStock }) : null,
    listCategories(db, { activeOnly: true }),
  ]);
  const suppliers = bySupplier(all);
  const supplier = suppliers.find((s) => s.id === one(sp.supplier)) ?? null;
  const found = (matched ?? all).filter((p) => (!supplier || p.organizationId === supplier.id) && (!origin || p.origin === origin));
  const groups = bySupplier(found);
  const filtered = !!(q || cat || inStock || origin || supplier || sort !== "new");
  const canAdd = shop && shop.status !== "suspended" && shop.status !== "closed" ? shop : null;

  const href = (patch: Record<string, string>) => {
    const n = new URLSearchParams();
    for (const [k, v] of Object.entries({ q, cat, origin, supplier: supplier?.id ?? "", sort: sort === "new" ? "" : sort, stock: inStock ? "1" : "", ...patch })) if (v) n.set(k, v);
    return n.size ? `/shop?${n}` : "/shop";
  };

  return (
    <div className="src">
      <section className="src-hero" aria-labelledby="src-title">
        <BgVideo clip={site.deals.video} className="src-hero__media" eager priority />
        <div className="src-hero__shade" aria-hidden="true" />
        <div className="s-wrap src-hero__in">
          <p className="kicker">For {shop?.name ?? "resellers"}</p>
          <h1 id="src-title">Pick a product. <span className="accent-light">Set your price.</span></h1>
          <p className="src-hero__lead">Add products to your shop without buying stock. You see what you pay and what you earn before you sell.</p>
          <dl className="src-hero__stats">
            <div><dt>Products</dt><dd>{all.length}</dd></div>
            <div><dt>Suppliers</dt><dd>{suppliers.length}</dd></div>
            {shop && <div><dt>In your shop</dt><dd><Link href="/seller/products">{all.filter((p) => p.inShop).length}</Link></dd></div>}
          </dl>
        </div>
      </section>

      <div className="s-wrap src-body">
        <LiveFilter action="/shop" label="Find products" className="src-bar">
          <label className="gx-search"><Icon id="search" size={18} /><span className="sr-only">Search products</span><input name="q" type="search" defaultValue={q} placeholder="Search products or brands" /></label>
          <select name="cat" aria-label="Category" defaultValue={cat}><option value="">All categories</option>{cats.map((c) => <option key={c.id} value={c.slug}>{c.name}</option>)}</select>
          <select name="sort" aria-label="Show" defaultValue={sort === "new" ? "" : sort}>{SORTS.map((s) => <option key={s.id} value={s.id === "new" ? "" : s.id}>{s.label}</option>)}</select>
          <label className="lp-check"><input type="checkbox" name="stock" value="1" defaultChecked={inStock} /> In stock</label>
          <input type="hidden" name="supplier" value={supplier?.id ?? ""} />
          <input type="hidden" name="origin" value={origin} />
        </LiveFilter>

        {suppliers.length > 0 && (
          <nav className="src-sups" aria-label="Suppliers">
            <Link href={href({ supplier: "" })} className="src-sup src-sup--all" aria-current={!supplier ? "true" : undefined} scroll={false}>
              <span className="src-sup__mark"><Icon id="grid" size={20} /></span><span><b>All suppliers</b><small>{count(all.length)}</small></span>
            </Link>
            {suppliers.map((s) => (
              <Link key={s.id} href={href({ supplier: s.id })} className="src-sup" aria-current={supplier?.id === s.id ? "true" : undefined} scroll={false}>
                {s.items[0].images[0] ? <img className="src-sup__mark" src={`/media/products/${s.items[0].images[0].id}-sm.webp`} alt="" width={52} height={52} /> : <span className="src-sup__mark">{s.name.slice(0, 1)}</span>}
                <span><b>{s.name}</b><small>{count(s.items.length)}</small></span>
              </Link>
            ))}
          </nav>
        )}

        <div className="src-chips">
          <div className="s-chips" role="group" aria-label="Origin">
            {(["", "imported", "local", "branded"] as const).filter((o) => !o || all.some((p) => p.origin === o)).map((o) => (
              <Link key={o || "all"} className="s-chip" href={href({ origin: o })} aria-current={origin === o ? "true" : undefined} aria-pressed={origin === o} scroll={false}>{o ? ORIGINS[o].label : "All origins"}</Link>
            ))}
          </div>
          <p aria-live="polite">{count(found.length)}{filtered && <> · <a href="/shop">Clear filters</a></>}</p>
        </div>

        {found.length === 0 ? (
          <div className="s-empty"><h2>{all.length ? "Nothing matches yet" : "No products yet"}</h2><p>{all.length ? "Try another word, or clear the filters." : "Products appear here once Gloma Online approves them."}</p></div>
        ) : sort !== "new" ? (
          <ul className="src-grid" aria-label="Products you can sell">{found.map((p, i) => <SourceCard key={p.id} p={p} shop={canAdd} showSupplier priority={i < 4} />)}</ul>
        ) : groups.map((g, n) => {
          const shown = supplier ? g.items : g.items.slice(0, PER_SUPPLIER);
          return (
            <section key={g.id} className="src-group" aria-labelledby={`sup-${g.id}`}>
              <header>
                <div>
                  <p className="kicker">Supplier</p>
                  <h2 id={`sup-${g.id}`}>{g.name}</h2>
                  <p><Icon id="shield" size={15} /> Approved by Gloma Online · {count(g.items.length)}</p>
                </div>
                {shown.length < g.items.length && <Link className="btn btn--outline btn--sm" href={href({ supplier: g.id })}>See all {g.items.length} <ArrowRight size={16} /></Link>}
              </header>
              <ul className="src-grid">{shown.map((p, i) => <SourceCard key={p.id} p={p} shop={canAdd} showSupplier={false} priority={n === 0 && i < 4} />)}</ul>
            </section>
          );
        })}
        <p className="lp-foot">You earn = suggested price − company price, before delivery. You choose your own price when you add a product.</p>
      </div>
    </div>
  );
}
