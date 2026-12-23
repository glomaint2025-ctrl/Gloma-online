import type { Metadata } from "next";
import Link from "next/link";
import BackToShop from "@/components/store/BackToShop";
import TrackForm from "@/components/store/TrackForm";
import { Icon } from "@/components/ui/Icons";

export const metadata: Metadata = { title: "Track your order", description: "Check where your Gloma Online order is with your order number and phone number.", robots: { index: true, follow: false } };

const STEPS = [
  ["receipt", "Order received", "The shop may call you to confirm it."],
  ["box", "Being prepared", "Your items are picked and packed."],
  ["truck", "On the way", "The courier has your parcel."],
  ["home", "Delivered", "You pay in cash when it arrives."],
] as const;

export default function Track() {
  return (
    <div className="s-wrap">
      <div className="tk">
        <section className="tk__intro">
          <BackToShop />
          <p className="kicker">Order tracking</p>
          <h1>Where is my order?</h1>
          <p className="tk__lead">Type your order number and phone number to see where your parcel is now. You don&apos;t need an account.</p>
          <ol className="tk__steps" aria-label="What happens to an order">
            {STEPS.map(([icon, title, text]) => <li key={title}><span><Icon id={icon} size={20} /></span><div><b>{title}</b><p>{text}</p></div></li>)}
          </ol>
        </section>
        <section className="tk__form" aria-labelledby="tk-h">
          <h2 id="tk-h">Find your order</h2>
          <TrackForm />
          <p className="tk__help"><Icon id="help" size={18} /><span><span>Can&apos;t find your order number? Ask the shop you ordered from.</span> <Link href="/help">Or ask Gloma Online</Link></span></p>
        </section>
      </div>
    </div>
  );
}
