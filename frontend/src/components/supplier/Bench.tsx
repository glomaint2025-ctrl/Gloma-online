"use client";

import { useState } from "react";
import { Icon } from "@/components/ui/Icons";

export type BenchItem = { id: string; photo: string | null; title: string; box: React.ReactNode };

/** The parcel to work on now, and the ones waiting behind it. Tap a photo to work on that one instead. */
export default function Bench({ items }: { items: BenchItem[] }) {
  const [at, setAt] = useState(items[0].id);
  const now = items.find((x) => x.id === at) ?? items[0]; // a sent parcel leaves the list: move to the next
  return (
    <>
      <div key={now.id} className="rh-box">{now.box}</div>
      {items.length > 1 && (
        <div className="rh-belt" role="group" aria-label="Parcels waiting">
          {items.map((x) => <button key={x.id} type="button" aria-pressed={x.id === now.id} aria-label={x.title} onClick={() => setAt(x.id)}>{x.photo ? <img src={x.photo} alt="" width={58} height={58} /> : <Icon id="box" size={22} />}</button>)}
        </div>
      )}
    </>
  );
}
