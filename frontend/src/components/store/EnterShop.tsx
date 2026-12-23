"use client";

import { useEffect } from "react";
import { useStore } from "@/store/state";

/** Remembers the shop a customer is in, so the header, cart, checkout and tracking pages lead back to it. */
export default function EnterShop({ handle, name, logo }: { handle: string; name: string; logo: string | null }) {
  const { enterShop, ready } = useStore();
  useEffect(() => { if (ready) enterShop({ handle, name, logo }); }, [ready, enterShop, handle, name, logo]);
  return null;
}
