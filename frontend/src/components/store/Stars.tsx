/** Read-only stars, e.g. 4.5 → four and a half gold stars. The number is given in words for screen readers. */
export default function Stars({ value, size = 16, label }: { value: number; size?: number; label?: string }) {
  const pct = Math.max(0, Math.min(100, (value / 5) * 100));
  return (
    <span className="rs-stars" style={{ ["--pct" as string]: `${pct}%`, fontSize: size }} role="img" aria-label={label ?? `${value} out of 5 stars`}>
      <span className="rs-stars__bg" aria-hidden="true">★★★★★</span>
      <span className="rs-stars__fg" aria-hidden="true">★★★★★</span>
    </span>
  );
}
