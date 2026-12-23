/* eslint-disable @next/next/no-img-element */
import { site } from "@/config/site";

const { example } = site.story;
const rs = (n: number) => `Rs ${n.toLocaleString("en-US")}`;
const cut = (img: string) => <img src={`/showcase/${img}.webp`} alt="" loading="lazy" decoding="async" />;

/** Small drawings of the real screens, one per feature. Figures are the example from site.ts. */
const VISUAL: Record<string, React.ReactNode> = {
  store: (
    <div className="ld-card"><span className="ld-url">{example.shop}</span>
      <div className="ld-shop"><i style={{ background: "#1f4476" }}>{cut("desk-lamp")}</i><i style={{ background: "#f3e7cf" }}>{cut("handbag")}</i><i style={{ background: "#e3b557" }}>{cut("speaker")}</i></div>
    </div>
  ),
  coins: (
    <div className="ld-card"><small>Example</small>
      <p>Company price<span>{rs(example.company)}</span></p><p>You sell for<span>{rs(example.company + example.profit)}</span></p><p>You keep<span>{rs(example.profit)}</span></p>
    </div>
  ),
  box: <div className="ld-zero">Rs 0<small>of stock to buy before you start</small></div>,
  share: <div className="ld-share">{cut("handbag")}<span>WhatsApp</span><span>Facebook</span></div>,
  truck: (
    <div className="ld-card ld-track"><small>Example order</small>
      <ol>{site.sellerTools.statuses.map((s) => <li key={s}>{s}</li>)}</ol>
      <p>Payment<span>Cash on delivery</span></p>
    </div>
  ),
  receipt: (
    <div className="ld-receipt"><b>Invoice (example)</b>
      <p>{example.product}<span>{rs(example.company + example.profit)}</span></p><p>Company price<span>{rs(example.company)}</span></p><p>Your profit<span>{rs(example.profit)}</span></p><i />
    </div>
  ),
};

/** Each feature is a panel that sticks under the bar while the next one slides over it. */
export default function Features() {
  const { features } = site;
  return (
    <section id="features" className="ld ld-features" aria-labelledby="features-title">
      <h2 id="features-title" className="h2 ld-h" data-reveal>{features.title}</h2>
      <ul>
        {features.items.map((f, i) => (
          <li key={f.title} className="ld-panel" data-panel style={{ "--i": i, "--bg": f.bg, "--c": f.on } as React.CSSProperties}>
            <div><h3>{f.title}</h3><p>{f.copy}</p></div>
            <div className="ld-visual" aria-hidden="true">{VISUAL[f.icon]}</div>
          </li>
        ))}
      </ul>
    </section>
  );
}
