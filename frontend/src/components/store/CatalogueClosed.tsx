import Link from "next/link";
import { site } from "@/config/site";
import { ArrowRight, Icon } from "@/components/ui/Icons";

/**
 * Shown at /shop to anyone who isn't an approved reseller or staff: customers buy from a reseller's shop link.
 * `picked` is the category or origin they clicked on the landing page, so the page talks about it.
 */
export default function CatalogueClosed({ next, picked }: { next: string; picked?: { label: string; icon: string; hint?: string } | null }) {
  const others = site.categories.items.filter((c) => c.label !== picked?.label).slice(0, 8);
  return (
    <div className="cc">
      <section className="cc-hero">
        <div className="s-wrap cc-hero__in">
          <Link href="/#categories" className="cc-back"><Icon id="arrowLeft" size={16} /> Back to Gloma Online</Link>
          {picked ? (
            <span className="cc-pick"><span><Icon id={picked.icon} size={22} /></span>{picked.label}</span>
          ) : <span className="cc-pick"><span><Icon id="grid" size={22} /></span>All categories</span>}
          <h1>{picked ? <>{picked.label}, <span className="accent-light">ready for your shop.</span></> : <>101+ categories, <span className="accent-light">ready for your shop.</span></>}</h1>
          <p>The full catalogue, with prices and your profit on every product, opens once you have a reseller shop.</p>
        </div>
      </section>

      <div className="s-wrap cc-body">
        <div className="cc-cards">
          <article className="cc-card cc-card--sell">
            <span className="cc-card__ic"><Icon id="store" size={24} /></span>
            <h2>I want to sell these</h2>
            <p>Open your own shop, pick products and share them. No stock to buy first.</p>
            <ul>
              <li><Icon id="check" size={16} /> See your profit before you sell</li>
              <li><Icon id="check" size={16} /> Share to Facebook and WhatsApp</li>
              <li><Icon id="check" size={16} /> We deliver, you earn</li>
            </ul>
            <div className="cc-card__acts">
              <Link className="s-btn s-btn--ink" href="/create-shop">Create your own shop <ArrowRight size={16} /></Link>
              <Link className="s-btn s-btn--line" href={`/signin?next=${encodeURIComponent(next)}`}>Reseller sign in</Link>
            </div>
          </article>
          <article className="cc-card">
            <span className="cc-card__ic cc-card__ic--gold"><Icon id="bag" size={24} /></span>
            <h2>I want to buy</h2>
            <p>Open the link a reseller sent you. Order in a few taps and pay cash when it arrives. No account needed.</p>
            <ul>
              <li><Icon id="check" size={16} /> Cash on delivery</li>
              <li><Icon id="check" size={16} /> Island-wide courier</li>
              <li><Icon id="check" size={16} /> Track with your order number</li>
            </ul>
            <div className="cc-card__acts">
              <Link className="s-btn s-btn--line" href="/track">Track an order <ArrowRight size={16} /></Link>
            </div>
          </article>
        </div>

        <section className="cc-more" aria-labelledby="cc-more-h">
          <h2 id="cc-more-h">More you can sell</h2>
          <ul>
            {others.map((c) => (
              <li key={c.label}><Link href={c.href}><Icon id={c.icon} size={18} />{c.label}</Link></li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
