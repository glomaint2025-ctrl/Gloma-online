"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Reloads the page's data now and then while it is on screen, so new conversations appear by themselves. */
export default function AutoRefresh({ seconds }: { seconds: number }) {
  const router = useRouter();
  useEffect(() => {
    const t = setInterval(() => { if (!document.hidden) router.refresh(); }, seconds * 1000);
    return () => clearInterval(t);
  }, [router, seconds]);
  return null;
}
