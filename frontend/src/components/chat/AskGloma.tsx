"use client";

import { useCallback, useState } from "react";
import ChatWindow, { type ChatProduct } from "./ChatWindow";
import { Icon } from "@/components/ui/Icons";

/** "Ask Gloma Online" on a product page. */
export function AskGloma({ product }: { product: ChatProduct }) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  return (
    <>
      <button type="button" className="rh-btn rh-btn--gold ask-btn" aria-expanded={open} onClick={() => setOpen(true)}><Icon id="chat" size={19} /> <span>Ask Gloma Online</span></button>
      {open && <ChatWindow product={product} onClose={close} />}
    </>
  );
}

/** Reseller > Messages: each conversation opens in the same window. */
export function ChatList({ items }: { items: (ChatProduct & { last: string; fromStaff: boolean; at: string; unread: number })[] }) {
  const [open, setOpen] = useState<string | null>(null);
  const close = useCallback(() => setOpen(null), []);
  const now = items.find((x) => x.id === open);
  return (
    <>
      <ul className="cl">
        {items.map((x) => (
          <li key={x.id}>
            <button type="button" className="cl__row" onClick={() => setOpen(x.id)} aria-current={x.id === open || undefined}>
              {x.photo ? <img src={x.photo} alt="" width={56} height={56} loading="lazy" /> : <span className="cl__none"><Icon id="box" size={22} /></span>}
              <span className="cl__t"><b translate="no">{x.name}</b><small>{!x.fromStaff && <><span>You</span>: </>}<span translate="no">{x.last}</span></small></span>
              <span className="cl__e"><small translate="no">{x.at}</small>{x.unread > 0 && <i>{x.unread}</i>}</span>
            </button>
          </li>
        ))}
      </ul>
      {now && <ChatWindow product={now} onClose={close} />}
    </>
  );
}
