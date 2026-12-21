"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useTransition } from "react";

/**
 * A search / filter form that updates the list by itself: shortly after typing stops, or at once when a choice changes.
 * The filters stay in the address, so a filtered list can be bookmarked. Without JavaScript, Enter submits the plain form.
 */
export default function LiveFilter({ action, className = "gx-filters", label = "Filter", children }: { action: string; className?: string; label?: string; children: React.ReactNode }) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const apply = (form: HTMLFormElement, wait: number) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const q = new URLSearchParams();
      for (const [k, v] of new FormData(form)) if (typeof v === "string" && v.trim()) q.set(k, v.trim());
      start(() => router.replace(q.size ? `${action}?${q}` : action, { scroll: false }));
    }, wait);
  };
  return (
    <form className={className} role="search" aria-label={label} action={action} data-busy={busy} aria-busy={busy}
      onChange={(e) => apply(e.currentTarget, e.target instanceof HTMLInputElement && e.target.type !== "checkbox" ? 350 : 0)}
      onSubmit={(e) => { e.preventDefault(); apply(e.currentTarget, 0); }}>
      {children}
    </form>
  );
}
