import Link from "next/link";
import { Icon } from "@/components/ui/Icons";
import { lkr } from "./money";
import { Empty } from "./ui";

export type Tile = {
  id: string; name: string; meta: string | null; cover: { id: string; width: number; height: number; tint: string | null } | null;
  tag: React.ReactNode; price: number | null; priceLabel: string; cells: [string, number | null][]; stock: number | null;
};

/** One supplier's or reseller's products as cards. Each opens the product's admin page. */
export default function ProductTiles({ items, empty }: { items: Tile[]; empty: string }) {
  return (
    <section className="pt" aria-labelledby="pt-h">
      <h2 id="pt-h">Products <span className="qr-count">{items.length}</span></h2>
      {items.length === 0 ? <Empty>{empty}</Empty> : (
        <ul className="gx-grid">
          {items.map((p) => (
            <li key={p.id} className="gx-card">
              <div className="gx-card__img" style={{ background: p.cover?.tint ?? undefined }}>
                {p.cover ? <img src={`/media/products/${p.cover.id}-sm.webp`} alt="" width={p.cover.width} height={p.cover.height} loading="lazy" /> : <Icon id="camera" size={28} />}
                <span className="pt__tag">{p.tag}</span>
              </div>
              <div className="gx-card__body">
                <p className="gx-card__meta">{p.meta ?? "No category"}</p>
                <h3 className="gx-card__name"><Link href={`/admin/products/${p.id}`}>{p.name}</Link></h3>
                <p className="gx-card__price"><b>{p.price === null ? "Not set" : lkr(p.price)}</b><small>{p.priceLabel}</small></p>
                <dl className="gx-card__cells">
                  {p.cells.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v === null ? "Not set" : lkr(v)}</dd></div>)}
                  <div><dt>Stock</dt><dd>{p.stock ?? "—"}</dd></div>
                </dl>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
