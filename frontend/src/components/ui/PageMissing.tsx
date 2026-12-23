import Link from "next/link";

/** What someone sees at an address that doesn't exist. */
export default function PageMissing() {
  return (
    <div style={{ display: "grid", placeItems: "center", minHeight: "62vh", padding: "3rem 1.2rem", textAlign: "center", color: "var(--ink)" }}>
      <div>
        <h1 style={{ fontSize: "clamp(1.9rem, 5vw, 3rem)", fontWeight: 600, letterSpacing: "-.04em", lineHeight: 1.1 }}>We can&apos;t find this page</h1>
        <p style={{ maxWidth: "34rem", margin: "1rem auto 1.8rem", color: "var(--muted)" }}>The link may be old or typed wrongly. Check it, or ask the person who sent it to send it again.</p>
        <Link href="/" style={{ display: "inline-flex", alignItems: "center", minHeight: 52, padding: "0 1.7rem", borderRadius: 99, background: "var(--ink)", color: "#fff", fontWeight: 600 }}>Go to Gloma Online</Link>
      </div>
    </div>
  );
}
