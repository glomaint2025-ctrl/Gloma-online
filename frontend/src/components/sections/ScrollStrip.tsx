import { site } from "@/config/site";

/** Two lines of big text that slide against each other as the page scrolls (moved by MotionProvider). They never move on their own. */
export default function ScrollStrip() {
  const { strip } = site;
  return (
    <div className="strip">
      <p className="sr-only">{strip.join(". ")}.</p>
      {[strip, [...strip].reverse()].map((line, n) => (
        <div key={n} className="strip__line" data-strip={n ? "right" : "left"} aria-hidden="true">
          {[...line, ...line, ...line].map((t, k) => <span key={k}>{t}<i /></span>)}
        </div>
      ))}
    </div>
  );
}
