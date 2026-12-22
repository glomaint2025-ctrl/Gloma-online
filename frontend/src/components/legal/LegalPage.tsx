import Link from "next/link";
import { LEGAL, LEGAL_ORDER, type LegalSlug } from "@/content/legal";
import { Icon } from "@/components/ui/Icons";
import LegalBody from "./LegalBody";

const ICON: Record<LegalSlug, string> = { terms: "receipt", privacy: "shield", "reseller-agreement": "store", "supplier-agreement": "box" };

export default function LegalPage({ slug }: { slug: LegalSlug }) {
  const doc = LEGAL[slug];
  return (
    <div className="lg">
      <header className="lg-hero">
        <div className="s-wrap">
          <span className="lg-ic" aria-hidden="true"><Icon id={ICON[slug]} size={24} /></span>
          <h1>{doc.title}</h1>
          <p>Last updated {doc.updated} · Version {doc.version}</p>
          <p className="lg-draft"><Icon id="clock" size={15} /> Draft: the final text is being reviewed and may change.</p>
        </div>
      </header>
      <div className="s-wrap lg-grid">
        <aside className="lg-side">
          <nav aria-label="Legal documents">
            {LEGAL_ORDER.map((s) => (
              <Link key={s} href={`/${s}`} aria-current={s === slug ? "page" : undefined}><Icon id={ICON[s]} size={16} />{LEGAL[s].title}</Link>
            ))}
          </nav>
          <nav aria-label="On this page" className="lg-toc">
            <p>On this page</p>
            {doc.sections.map((s, n) => <a key={s.h} href={`#s${n + 1}`}>{s.h}</a>)}
          </nav>
        </aside>
        <article className="lg-doc"><LegalBody doc={doc} /></article>
      </div>
    </div>
  );
}
