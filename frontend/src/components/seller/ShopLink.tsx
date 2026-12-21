import Link from "next/link";
import { Icon } from "@/components/ui/Icons";
import ShareTiles from "./ShareTiles";

/** The seller's shop link with copy and share buttons, once the shop is approved. */
export default function ShopLink({ url, name, approved }: { url: string; name: string; approved: boolean }) {
  return (
    <section className="d-card" aria-labelledby="sl-title">
      <div className="d-card__head"><h2 id="sl-title">Your shop link</h2>{approved && <Link href={new URL(url).pathname}>Open</Link>}</div>
      {approved ? <ShareTiles url={url} text={`Shop ${name} on Gloma Online: cash on delivery, island-wide.`} label="Your shop link" /> : (
        <>
          <div className="d-link"><Icon id="link" size={18} /><code>{url}</code></div>
          <p style={{ fontSize: ".85rem", color: "var(--muted)", marginTop: "1rem" }}>Your shop goes live at this link once Gloma Online approves it. You can set it up now.</p>
        </>
      )}
    </section>
  );
}
