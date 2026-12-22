import { site } from "@/config/site";
import { ArrowRight, Check, Icon } from "@/components/ui/Icons";
import ProfitCalc from "./ProfitCalc";

/** "Built for sellers": profit per product and order tracking, drawn as an illustrative dashboard. */
export default function SellerTools() {
  const t = site.sellerTools;
  return (
    <section id="sellers" className="tools section" aria-labelledby="tools-title">
      <div className="container tools__grid">
        <div className="tools__text">
          <p className="kicker" data-reveal>{t.kicker}</p>
          <h2 id="tools-title" className="h2" data-reveal>
            {t.title[0]}<br /><span className="accent">{t.title[1]}</span>
          </h2>
          <p className="lead" data-reveal>{t.copy}</p>
          <ul className="tools__points" data-stagger>
            {t.points.map((p) => (
              <li key={p}><Check size={20} /> {p}</li>
            ))}
          </ul>
          <a className="btn btn--pill btn--primary" href={t.cta.href} data-reveal>
            {t.cta.label} <ArrowRight size={18} />
          </a>
        </div>

        {/* Illustration of the seller screens; the figures are an example, not real data. */}
        <div className="tools__stage" data-reveal="zoom">
          <ProfitCalc product={t.example.product} cost={t.example.smart} min={t.example.smart} max={t.example.smart * 2} />

          <figure className="tcard tcard--order" data-inview aria-label={`Example order moving through ${t.statuses.join(", ")}`}>
            <div className="tcard__row" aria-hidden="true">
              <span className="tcard__title"><Icon id="truck" size={20} /> Order tracking</span>
              <span className="tcard__tag tcard__tag--inline">Example</span>
            </div>
            <ol className="track" aria-hidden="true">
              {t.statuses.map((s, n) => (
                <li key={s} style={{ ["--d" as string]: `${0.35 + n * 0.45}s` }}><span className="track__dot" />{s}</li>
              ))}
              <span className="track__line"><span className="track__fill" /></span>
            </ol>
            <dl className="tcard__meta" aria-hidden="true">
              <div><dt>Courier</dt><dd>Assigned</dd></div>
              <div><dt>Tracking ID</dt><dd>On every order</dd></div>
              <div><dt>Payment</dt><dd>Cash on delivery</dd></div>
            </dl>
          </figure>
        </div>
      </div>
    </section>
  );
}
