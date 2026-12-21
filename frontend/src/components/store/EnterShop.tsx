"use client";

import { useEffect } from "react";
import { useStore } from "@/store/state";

/** Remembers the shop a customer is in, so the header, cart, checkout and tracking pages lead back to it. */
export default function EnterShop({ handle, name }: { handle: string; name: string }) {
  const { enterShop, ready } = useStore();
  useEffect(() => { if (ready) enterShop({ handle, name }); }, [ready, enterShop, handle, name]);
  return null;
}
