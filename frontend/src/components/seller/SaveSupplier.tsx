"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { Icon } from "@/components/ui/Icons";
import { saveSupplierAction } from "@/server/marketplace/actions";

/** A star that keeps a supplier on the reseller's saved list. Changes at once; goes back if saving fails. */
export default function SaveSupplier({ shopId, id, name, saved, onChange, big }: {
  shopId: string; id: string; name: string; saved: boolean; onChange?: (saved: boolean) => void; big?: boolean;
}) {
  const router = useRouter();
  const [on, setOn] = useState(saved);
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  useEffect(() => setOn(saved), [saved]);
  const flip = () => {
    const next = !on;
    setOn(next); onChange?.(next); setError("");
    start(async () => {
      const r = await saveSupplierAction(shopId, id, next);
      if (r.error) { setOn(!next); onChange?.(!next); setError(r.error); return; }
      router.refresh();
    });
  };
  return (
    <button type="button" className={`ss-star${big ? " ss-star--big" : ""}`} data-on={on} aria-pressed={on} aria-busy={pending || undefined}
      onClick={flip} title={error || (on ? "Saved. Tap to remove from your saved suppliers." : "Save this supplier")}
      aria-label={on ? `Remove ${name} from saved suppliers` : `Save ${name}`}>
      <Icon id="star" size={big ? 18 : 17} />{big && <span>{on ? "Saved" : "Save supplier"}</span>}
      {error && <span className="sr-only" role="alert">{error}</span>}
    </button>
  );
}
