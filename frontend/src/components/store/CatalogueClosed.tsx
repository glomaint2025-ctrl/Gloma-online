import Link from "next/link";
import { Icon } from "@/components/ui/Icons";

/** Shown at /shop to anyone who isn't an approved reseller or staff: customers buy from a reseller's shop link. */
export default function CatalogueClosed({ next }: { next: string }) {
  return (
    <div className="s-wrap">
      <div className="s-done">
        <div className="s-done__icon" style={{ background: "var(--paper-2)", color: "var(--ink)" }}><Icon id="store" size={30} /></div>
        <h1>This catalogue is for resellers</h1>
        <p>Want to buy something? Open the link the shop sent you. You don&apos;t need an account.</p>
        <p>Want to sell these products? Open your own shop, or sign in if you already have one.</p>
        <div className="s-done__actions">
          <Link className="s-btn s-btn--ink" href={`/signin?next=${encodeURIComponent(next)}`}>Reseller sign in</Link>
          <Link className="s-btn s-btn--line" href="/create-shop">Create your own shop</Link>
          <Link className="s-btn s-btn--line" href="/track">Track an order</Link>
        </div>
      </div>
    </div>
  );
}
