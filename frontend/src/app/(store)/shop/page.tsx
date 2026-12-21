import type { Metadata } from "next";
import Link from "next/link";
import LiveFilter from "@/components/admin/LiveFilter";
import CatalogueClosed from "@/components/store/CatalogueClosed";
import SourceCard from "@/components/store/SourceCard";
import { ArrowRight, Icon } from "@/components/ui/Icons";
import { sellerShops } from "@/server/auth/current";
import { actorOf } from "@/server/auth/guard";
import { getAuth } from "@/server/auth/session";
import { listCategories } from "@/server/catalog/service";
import { getDb } from "@/server/db/client";
import { discover, hasCataloguePage, type DiscoverItem, type DiscoverSort } from "@/server/marketplace/service";
import { viewerMayBrowse } from "@/server/marketplace/viewer";
import { ORIGINS, type Origin } from "@/store/data";
import { rs } from "@/store/item";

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

  // Products to show off at the top: the best earners in stock, ones not yet in the shop first.
  const picks = all.filter((p) => p.images[0] && p.totalStock > 0 && (p.profitCents ?? 0) > 0 && hasCataloguePage(p))
    .sort((a, b) => Number(a.inShop) - Number(b.inShop) || b.profitCents! - a.profitCents!).slice(0, 4);
  const inCategory = new Map<string, number>();
  for (const p of all) if (p.categorySlug) inCategory.set(p.categorySlug, (inCategory.get(p.categorySlug) ?? 0) + 1);
  const categories = cats.filter((c) => inCategory.has(c.slug) || c.slug === cat);

  const href = (patch: Record<string, string>) => {
    const n = new URLSearchParams();
    for (const [k, v] of Object.entries({ q, cat, origin, supplier: supplier?.id ?? "", sort: sort === "new" ? "" : sort, stock: inStock ? "1" : "", ...patch })) if (v) n.set(k, v);
    return n.size ? `/shop?${n}` : "/shop";
  };

  return (
    <div className="src">
      <section className="src-hero" aria-labelledby="src-title">
        <div className="s-wrap src-hero__in">
          <div>
          <p className="kicker">For {shop?.name ?? "resellers"}</p>
          <h1 id="src-title">Pick a product. <span className="accent-light">Set your price.</span></h1>
          <p className="src-hero__lead">Add products to your shop without buying stock. You see what you pay and what you earn before you sell.</p>
          <dl className="src-hero__stats">
            <div><dt>Products</dt><dd>{all.length}</dd></div>
            <div><dt>Suppliers</dt><dd>{suppliers.length}</dd></div>
            {shop && <div><dt>In your shop</dt><dd><Link href="/seller/products">{all.filter((p) => p.inShop).length}</Link></dd></div>}
          </dl>
          </div>
          {picks.length === 4 && (
            <div className="src-picks">
              <p>Earn the most per sale</p>
              <ul>
                {picks.map((p) => (
                  <li key={p.id}><Link href={`/shop/${p.slug}`}>
                    <img src={`/media/products/${p.images[0].id}-sm.webp`} alt="" width={p.images[0].width} height={p.images[0].height} />
                    <span><b>{p.name}</b><small>You earn {rs(p.profitCents! / 100)}</small></span>
                  </Link></li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </section>

      <div className="s-wrap src-body">
        <LiveFilter action="/shop" label="Find products" className="src-bar">
          <label className="gx-search"><Icon id="search" size={18} /><span className="sr-only">Search products</span><input name="q" type="search" defaultValue={q} placeholder="Search products or brands" /></label>
          <select name="sort" aria-label="Show" defaultValue={sort === "new" ? "" : sort}>{SORTS.map((s) => <option key={s.id} value={s.id === "new" ? "" : s.id}>{s.label}</option>)}</select>
          <label className="src-switch"><input type="checkbox" role="switch" name="stock" value="1" defaultChecked={inStock} /><i aria-hidden="true" />In stock only</label>
          <input type="hidden" name="cat" value={cat} />
          <input type="hidden" name="supplier" value={supplier?.id ?? ""} />
          <input type="hidden" name="origin" value={origin} />
        </LiveFilter>

        {categories.length > 1 && (
          <nav className="src-cats" aria-label="Categories">
            <Link href={href({ cat: "" })} aria-current={!cat ? "true" : undefined} scroll={false}>All</Link>
            {categories.map((c) => <Link key={c.id} href={href({ cat: c.slug })} aria-current={cat === c.slug ? "true" : undefined} scroll={false}>{c.name}<span>{inCategory.get(c.slug) ?? ""}</span></Link>)}
          </nav>
        )}

        {/* With one supplier there is nothing to choose between. */}
        {suppliers.length > 1 && (
          <nav className="src-sups" aria-label="Suppliers">
            <Link href={href({ supplier: "" })} className="src-sup src-sup--all" aria-current={!supplier ? "true" : undefined} scroll={false}>
              <span className="src-sup__mark"><Icon id="grid" size={20} /></span><span><b>All suppliers</b><small>{count(all.length)}</small></span>
            </Link>
            {suppliers.map((s) => (
              <Link key={s.id} href={href({ supplier: s.id })} className="src-sup" aria-current={supplier?.id === s.id ? "true" : undefined} scroll={false}>
                <span className="src-sup__mark">{s.name.slice(0, 1).toUpperCase()}</span>
                <span><b>{s.name}</b><small>{count(s.items.length)}</small></span>
                <span className="src-sup__pics" aria-hidden="true">{s.items.filter((p) => p.images[0]).slice(0, 3).map((p) => <img key={p.id} src={`/media/products/${p.images[0].id}-sm.webp`} alt="" width={40} height={40} loading="lazy" />)}</span>
              </Link>
            ))}
          </nav>
        )}

        <div className="src-chips">
          <div className="src-seg" role="group" aria-label="Origin">
            {(["", "imported", "local", "branded"] as const).filter((o) => !o || all.some((p) => p.origin === o)).map((o) => (
              <Link key={o || "all"} href={href({ origin: o })} aria-current={origin === o ? "true" : undefined} scroll={false}>{o ? ORIGINS[o].label : "All origins"}</Link>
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
                <span className="src-group__mark" aria-hidden="true">{g.name.slice(0, 1).toUpperCase()}</span>
                <div>
                  <h2 id={`sup-${g.id}`}>{g.name}</h2>
                  <p><Icon id="shield" size={15} /> Approved by Gloma Online · {count(g.items.length)}</p>
                </div>
                {shown.length < g.items.length && <Link className="s-btn s-btn--line s-btn--sm" href={href({ supplier: g.id })}>See all {g.items.length} <ArrowRight size={16} /></Link>}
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
