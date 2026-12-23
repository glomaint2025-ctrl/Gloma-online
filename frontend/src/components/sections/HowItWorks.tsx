/* eslint-disable @next/next/no-img-element */
import { site } from "@/config/site";

/** Four steps on one line. MotionProvider draws the gold line as the section scrolls in. */
export default function HowItWorks() {
  const { how } = site;
  return (
    <section id="how" className="ld ld-how" aria-labelledby="how-title">
      <h2 id="how-title" className="h2 ld-h" data-reveal>{how.title}</h2>
      <ol className="ld-line">
        {how.steps.map((s) => (
          <li key={s.title}><img src={`/posters/${s.img}-step.webp`} alt="" width={300} height={300} loading="lazy" decoding="async" /><h3>{s.title}</h3><p>{s.copy}</p></li>
        ))}
      </ol>
    </section>
  );
}
