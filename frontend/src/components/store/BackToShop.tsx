"use client";

import Link from "next/link";
import { Icon } from "@/components/ui/Icons";
import { useStore } from "@/store/state";

/** A way back to the shop this browser came from. It names no shop on the order: the order may be from another one. */
export default function BackToShop() {
  const { shop } = useStore();
  if (!shop) return null;
  return <Link className="tk-back" href={`/s/${shop.handle}`}><Icon id="arrowLeft" size={16} /> Back to {shop.name}</Link>;
}
