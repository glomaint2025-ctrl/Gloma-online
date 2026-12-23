import type { LegalDoc } from "@/content/legal";

/** The text of one legal document; used on its page and inside the sign-up pop-up. */
export default function LegalBody({ doc, idPrefix = "" }: { doc: LegalDoc; idPrefix?: string }) {
  return (
    <div className="lg-body">
      <p className="lg-lang">This translation is here to help you read. The English version is the official text.</p>
      <p className="lg-intro">{doc.intro}</p>
      {doc.sections.map((s, n) => (
        <section key={s.h} id={`${idPrefix}s${n + 1}`} aria-labelledby={`${idPrefix}h${n + 1}`}>
          <h2 id={`${idPrefix}h${n + 1}`}>{s.h}</h2>
          {s.p.map((t) => <p key={t.slice(0, 32)}>{t}</p>)}
        </section>
      ))}
    </div>
  );
}
