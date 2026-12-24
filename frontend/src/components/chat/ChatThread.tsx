"use client";

import { useRouter } from "next/navigation";
import { use, useCallback, useEffect, useRef, useState } from "react";
import { DictContext } from "@/i18n/context";
import { tr } from "@/i18n/translate";
import { sendChatAction } from "@/server/support/chat-actions";
import type { ChatLine } from "@/server/support/chat";

const EVERY = 6000; // how often an open, visible chat looks for new messages
const QUICK = ["Is it in stock?", "Other colours?", "Delivery time?"];

const day = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "Asia/Colombo" });
const clock = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Colombo" });
const when = (iso: string) => { const d = new Date(iso); return day.format(d) === day.format(new Date()) ? clock.format(d) : `${day.format(d)}, ${clock.format(d)}`; };

/** The messages and the box to write in. `to` says which side this is: a reseller about a product, or staff in a conversation. */
export default function ChatThread({ to, start = null }: { to: { product: string } | { chat: string }; start?: ChatLine[] | null }) {
  const staff = "chat" in to;
  const url = `/api/chat?${staff ? `chat=${to.chat}` : `product=${to.product}`}`;
  const [lines, setLines] = useState<ChatLine[] | null>(start);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [offline, setOffline] = useState(false);
  const [sending, setSending] = useState(false);
  const log = useRef<HTMLDivElement>(null), box = useRef<HTMLTextAreaElement>(null);
  const seen = useRef(start?.at(-1)?.id ?? 0);
  const dict = use(DictContext);
  const router = useRouter();

  // Messages only ever get added, so an answer that arrives late can't take newer ones away.
  const show = useCallback((next: ChatLine[]) => {
    const last = next.at(-1)?.id ?? 0;
    setLines((now) => (now && last < (now.at(-1)?.id ?? 0) ? now : next));
    if (last > seen.current) { seen.current = last; router.refresh(); } // the numbers in the menu
  }, [router]);

  useEffect(() => {
    let off = false;
    const look = async () => {
      if (document.hidden) return;
      try {
        const r = await fetch(url, { cache: "no-store" });
        if (!r.ok) throw new Error(String(r.status));
        const d = await r.json() as { lines: ChatLine[] };
        if (!off) { show(d.lines); setOffline(false); }
      } catch { if (!off) setOffline(true); }
    };
    look();
    const t = setInterval(look, EVERY);
    document.addEventListener("visibilitychange", look);
    return () => { off = true; clearInterval(t); document.removeEventListener("visibilitychange", look); };
  }, [url, show]);
  const count = lines?.length ?? 0;
  useEffect(() => { log.current?.scrollTo({ top: log.current.scrollHeight }); }, [count]);

  const send = async () => {
    if (!text.trim() || sending) return;
    setSending(true); setError(null);
    try {
      const r = await sendChatAction(to, text);
      if (r.lines) { show(r.lines); setText(""); } else setError(r.error ?? "Something went wrong. Please try again.");
    } catch { setError("Couldn't send it. Check your connection and try again."); }
    setSending(false);
    box.current?.focus();
  };

  return (
    <div className="ct">
      <div className="ct__log" ref={log} role="log" aria-label="Messages" tabIndex={0}>
        {!staff && <p className="ct__note">The Gloma Online team answers here, usually within the working day.</p>}
        {lines?.map((m) => (
          <div key={m.id} className="ct__m" data-me={m.staff === staff || undefined}>
            <p translate="no">{m.text}</p><small suppressHydrationWarning translate="no">{when(m.at)}</small>
          </div>
        ))}
        {lines === null && !offline && <p className="ct__wait">Loading…</p>}
      </div>
      {offline && <p className="ct__err" role="status">Can&apos;t reach Gloma Online right now. Trying again…</p>}
      {error && <p className="ct__err" role="alert">{error}</p>}
      {!staff && lines !== null && count === 0 && (
        <div className="ct__quick">{QUICK.map((q) => <button key={q} type="button" onClick={() => { setText(tr(dict, q)); box.current?.focus(); }}>{q}</button>)}</div>
      )}
      <form className="ct__form" onSubmit={(e) => { e.preventDefault(); send(); }}>
        <textarea ref={box} rows={1} maxLength={1000} value={text} placeholder="Write a message…" aria-label="Write a message…" onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } }} />
        <button type="submit" disabled={sending || !text.trim()}>Send</button>
      </form>
    </div>
  );
}
