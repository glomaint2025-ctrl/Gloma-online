"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { Icon } from "@/components/ui/Icons";

/** Copy the order number, and look again without reloading. The page also looks again when the customer comes back to it. */
export default function OrderTools({ reference }: { reference: string | null }) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [said, setSaid] = useState("");
  useEffect(() => {
    let left = 0;
    const seen = () => {
      if (document.visibilityState === "hidden") left = Date.now();
      else if (left && Date.now() - left > 30_000) start(() => router.refresh());
    };
    document.addEventListener("visibilitychange", seen);
    return () => document.removeEventListener("visibilitychange", seen);
  }, [router]);
  const copy = async () => {
    try { await navigator.clipboard.writeText(reference!); setSaid("Order number copied."); }
    catch { setSaid("Couldn't copy. Press and hold the number to copy it."); }
  };
  return (
    <div className="od-tools">
      <button type="button" className="s-btn s-btn--sm" disabled={busy} onClick={() => { setSaid(""); start(() => { router.refresh(); }); }}>{busy ? <span className="tk-spin" aria-hidden="true" /> : <Icon id="undo" size={16} />}{busy ? "Checking…" : "Check again"}</button>
      {reference && <button type="button" className="s-btn s-btn--sm" onClick={copy}><Icon id="link" size={16} />Copy order number</button>}
      <span role="status">{said}</span>
    </div>
  );
}
