"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { smartPricesAction } from "@/server/marketplace/actions";

/**
 * Browser-side store state: the cart and the shopper/seller price view.
 * A cart line keeps what was shown when it was added (name, option, price, photo, shop) so the drawer can draw it
 * without a request. These prices are for display only: checkout asks the server for current prices and stock
 * (`refresh`), and the server prices the order again when it is placed.
 */
export type CartLine = {
  key: string; // shop handle (or "smarttime") + variant id
  variantId: string;
  productId: string;
  qty: number;
  name: string;
  option: string;
  price: number; // rupees, as displayed
  img: string; // thumbnail URL, may be empty
  tint: string;
  href: string;
  shop: string | null; // seller handle; always set in the cart, null only on catalogue items (not for sale there)
  max: number; // stock when added (or when last checked)
  problem?: string | null; // set by refresh(): unavailable, out_of_stock, not_enough
};
export type NewLine = Omit<CartLine, "key" | "qty">;

export type ShopRef = { handle: string; name: string; logo?: string | null };

type Store = {
  ready: boolean;
  cart: CartLine[];
  add: (line: NewLine, qty?: number) => void;
  setQty: (key: string, qty: number) => void;
  remove: (key: string) => void;
  clear: () => void;
  /** Removes these lines only (after "Order now" checks out one product). */
  drop: (keys: string[]) => void;
  /** Applies current prices and stock from the server; lines that can't be bought are kept but marked. */
  refresh: (quotes: { shop: string | null; variantId: string; price: number | null; available: number; ok: boolean; problem: string | null }[]) => void;
  count: number;
  drawer: boolean;
  setDrawer: (v: boolean) => void;
  canSeeSmart: boolean; // signed-in seller: may switch to the seller view
  canBrowse: boolean; // approved reseller or staff: may open Gloma Online's own catalogue
  shop: ShopRef | null; // the reseller's shop the customer came to last
  enterShop: (s: ShopRef) => void;
  seller: boolean; // seller view on: show Smart Price and margin on cards
  /** Company prices fetched for the Reseller view on public shop pages, by variant id. */
  smartOf: Record<string, number>;
  /** Asks for the company prices of these variants (once each) when the Reseller view is on. */
  wantSmart: (variantIds: string[]) => void;
  setSeller: (v: boolean) => void;
};

const Ctx = createContext<Store | null>(null);
const KEY = "st-store-v2";
export const MAX_QTY = 20;
export const lineKey = (l: Pick<NewLine, "shop" | "variantId">) => `${l.shop ?? "smarttime"}:${l.variantId}`;
const valid = (l: unknown): l is CartLine => {
  const x = l as CartLine;
  return !!x && typeof x.key === "string" && typeof x.variantId === "string" && typeof x.name === "string" && typeof x.shop === "string" && Number.isFinite(x.price) && Number.isInteger(x.qty) && x.qty > 0;
};

export function StoreProvider({ children, canSeeSmart = false, canBrowse = false }: { children: React.ReactNode; canSeeSmart?: boolean; canBrowse?: boolean }) {
  const [ready, setReady] = useState(false);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [drawer, setDrawer] = useState(false);
  const [seller, setSellerState] = useState(false);
  const [shop, setShop] = useState<ShopRef | null>(null);
  const [smartOf, setSmartOf] = useState<Record<string, number>>({});
  const [wanted, setWanted] = useState<string[]>([]);
  const asked = useRef(new Set<string>());
  const wantSmart = useCallback((ids: string[]) => {
    const fresh = ids.filter((id) => !asked.current.has(id));
    if (fresh.length) setWanted((w) => [...new Set([...w, ...fresh])]);
  }, []);
  const on = canSeeSmart && seller;
  useEffect(() => {
    if (!on) return;
    const todo = wanted.filter((id) => !asked.current.has(id));
    if (!todo.length) return;
    todo.forEach((id) => asked.current.add(id));
    smartPricesAction(todo).then((m) => setSmartOf((o) => ({ ...o, ...m }))).catch(() => todo.forEach((id) => asked.current.delete(id)));
  }, [on, wanted]);

  useEffect(() => {
    try {
      localStorage.removeItem("st-demo-v1"); // the earlier sample store's data
      const s = JSON.parse(localStorage.getItem(KEY) || "{}");
      if (Array.isArray(s.cart)) setCart(s.cart.filter(valid).slice(0, 50));
      if (typeof s.shop?.handle === "string" && /^[a-z0-9-]{3,40}$/.test(s.shop.handle) && typeof s.shop.name === "string") setShop({ handle: s.shop.handle, name: s.shop.name, logo: typeof s.shop.logo === "string" && s.shop.logo.startsWith("/media/shops/") ? s.shop.logo : null });
      if (typeof s.seller === "boolean") setSellerState(s.seller);
    } catch {}
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try { localStorage.setItem(KEY, JSON.stringify({ cart, seller, shop })); } catch {}
  }, [ready, cart, seller, shop]);

  const add = useCallback((line: NewLine, qty = 1) => {
    const key = lineKey(line);
    const cap = Math.max(1, Math.min(MAX_QTY, line.max || MAX_QTY));
    setCart((c) => (c.some((l) => l.key === key)
      ? c.map((l) => (l.key === key ? { ...l, ...line, qty: Math.min(l.qty + qty, cap) } : l))
      : [...c, { ...line, key, qty: Math.min(qty, cap) }]));
  }, []);
  const setQty = useCallback((key: string, qty: number) => {
    setCart((c) => (qty <= 0 ? c.filter((l) => l.key !== key) : c.map((l) => (l.key === key ? { ...l, qty: Math.min(qty, Math.max(1, Math.min(MAX_QTY, l.max || MAX_QTY))) } : l))));
  }, []);
  const remove = useCallback((key: string) => setCart((c) => c.filter((l) => l.key !== key)), []);
  const clear = useCallback(() => setCart([]), []);
  const drop = useCallback((keys: string[]) => setCart((c) => c.filter((l) => !keys.includes(l.key))), []);
  const refresh = useCallback<Store["refresh"]>((quotes) => {
    setCart((c) => c.map((l) => {
      const q = quotes.find((x) => x.variantId === l.variantId && x.shop === l.shop);
      if (!q) return l;
      const problem = q.problem === "price_changed" ? null : q.problem;
      return { ...l, price: q.price ?? l.price, max: q.available, qty: q.available > 0 ? Math.min(l.qty, q.available, MAX_QTY) : l.qty, problem };
    }));
  }, []);
  const enterShop = useCallback((s: ShopRef) => setShop((c) => (c?.handle === s.handle && c.name === s.name && c.logo === s.logo ? c : s)), []);
  const setSeller = useCallback((v: boolean) => setSellerState(v), []);

  const value = useMemo<Store>(() => ({
    ready, cart, add, setQty, remove, clear, drop, refresh, count: cart.reduce((s, l) => s + l.qty, 0),
    drawer, setDrawer, canSeeSmart, canBrowse, shop, enterShop, seller: canSeeSmart && seller, setSeller, smartOf, wantSmart,
  }), [ready, cart, add, setQty, remove, clear, drop, refresh, drawer, canSeeSmart, canBrowse, shop, enterShop, seller, setSeller, smartOf, wantSmart]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useStore must be used inside <StoreProvider>");
  return v;
}
