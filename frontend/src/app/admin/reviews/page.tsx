import Link from "next/link";
import { requirePermission } from "@/server/auth/session";
import { actorOf } from "@/server/auth/guard";
import { getDb } from "@/server/db/client";
import { adminReviews } from "@/server/reviews/service";
import { hideReviewAction } from "@/server/reviews/actions";
import { ActionForm } from "@/components/admin/ActionForm";
import { Empty, fmtDate, PageHead } from "@/components/admin/ui";
import Stars from "@/components/store/Stars";
import { Icon } from "@/components/ui/Icons";

export const metadata = { title: "Reviews" };
const TABS = [["all", "All"], ["low", "1–2 stars"], ["hidden", "Hidden"]] as const;

export default async function AdminReviews({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const auth = await requirePermission("products.review", "/admin/reviews");
  const want = (await searchParams).tab;
  const tab = TABS.find(([k]) => k === want)?.[0] ?? "all";
  const db = await getDb();
  const rows = await adminReviews(db, actorOf(auth), tab === "hidden" ? { hidden: true } : tab === "low" ? { hidden: false, low: true } : {});
  const shown = rows.filter((r) => !r.hidden);
  const avg = shown.length ? shown.reduce((a, r) => a + r.rating, 0) / shown.length : 0;
  return (
    <>
      <PageHead kicker="Catalogue" title="Reviews" lead="What customers say after delivery. Only customers whose order was delivered can review. Hide a review that is rude, off-topic or shares private details; it disappears from the product page." />
      {tab === "all" && rows.length > 0 && (
        <div className="p-stats">
          <div className="p-stat"><span>Reviews</span><b>{rows.length}</b></div>
          <div className="p-stat"><span>Average shown</span><b style={{ display: "flex", alignItems: "center", gap: ".5rem" }}>{avg.toFixed(1)} <Stars value={avg} size={18} /></b></div>
          <div className="p-stat"><span>Hidden</span><b>{rows.length - shown.length}</b></div>
        </div>
      )}
      <div className="pg-tabs"><nav className="p-tabs" aria-label="Filter">{TABS.map(([k, l]) => <Link key={k} href={`/admin/reviews?tab=${k}`} aria-current={k === tab ? "page" : undefined}>{l}</Link>)}</nav></div>
      {rows.length === 0 ? <Empty>{tab === "hidden" ? "No hidden reviews." : tab === "low" ? "No low ratings. Good news." : "No reviews yet. Customers can review once their order is delivered."}</Empty> : (
        <ul className="ar-list">
          {rows.map((r, k) => (
            <li key={r.id} data-hidden={r.hidden} style={{ ["--i" as string]: Math.min(k, 12) }}>
              {r.imageId ? <img src={`/media/products/${r.imageId}-sm.webp`} alt="" width={56} height={56} loading="lazy" /> : <span className="ar-ph"><Icon id="box" size={20} /></span>}
              <div className="ar-main">
                <p className="ar-top"><Stars value={r.rating} size={16} /> <b>{r.author}</b> <span>· {fmtDate(r.at)} · <Link href={`/admin/products/${r.productId}`}>{r.product}</Link>{r.shop ? ` · via ${r.shop}` : ""} · <span className="mono">{r.reference}</span></span></p>
                {r.body ? <p className="ar-body">{r.body}</p> : <p className="ar-body ar-body--none">Stars only, no text.</p>}
              </div>
              <ActionForm action={hideReviewAction} className="ar-act">
                <input type="hidden" name="id" value={r.id} />
                <input type="hidden" name="hide" value={r.hidden ? "0" : "1"} />
                <button type="submit" className={`p-btn p-btn--sm${r.hidden ? "" : " p-btn--line"}`}>{r.hidden ? "Show again" : "Hide"}</button>
              </ActionForm>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
