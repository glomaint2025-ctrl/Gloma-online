/**
 * Outgoing webhooks: tells partner stores when an order's status, a product's stock or a price changes.
 *
 * Changes are found by comparing the database with what each partner was last told (webhook_state), not by hooks in the
 * code that makes them. So a change is never missed, whoever makes it: this app, the Java backend, or an import.
 * runWebhooks() is called every minute by src/instrumentation.ts, or by a scheduler through /partner/v1/webhooks/run.
 * Running it twice at once is safe.
 */
import { and, asc, eq, inArray, isNotNull, isNull, lt, lte, sql } from "drizzle-orm";
import type { Db } from "../db/open";
import { apiConnections, webhookDeliveries, webhookState } from "../db/schema";
import { loadSellable } from "../marketplace/service";
import { unseal } from "../lib/seal";
import { orderView } from "./partner-api";
import { postWebhook, signature, type Post } from "./webhook-http";

type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
type Connection = typeof apiConnections.$inferSelect;
type Delivery = typeof webhookDeliveries.$inferSelect;
export type WebhookEvent = "ping" | "order.updated" | "stock.updated" | "price.updated";

const MIN = 60_000, HOUR = 60 * MIN, DAY = 24 * HOUR;
/** Wait after each failed try; after the last one the event is given up (staff can send it again). */
export const RETRY_AFTER = [MIN, 5 * MIN, 30 * MIN, 2 * HOUR, 6 * HOUR, 12 * HOUR, 24 * HOUR];
const ITEMS_PER_EVENT = 200, ORDERS_PER_RUN = 200, KEEP_LOG = 30 * DAY;
const LOCK = 72_616_001; // any number not used by another advisory lock

const listening = and(eq(apiConnections.active, true), isNotNull(apiConnections.webhookUrl), isNotNull(apiConnections.webhookSecret));
const has = (c: Connection, scope: string) => c.scopes.split(",").includes(scope);

export async function queueWebhook(db: Db | Tx, connectionId: string, event: WebhookEvent, data: Record<string, unknown>, now: Date) {
  const [row] = await db.insert(webhookDeliveries).values({ connectionId, event, payload: { event, occurredAt: now.toISOString(), data }, createdAt: now, nextAttemptAt: now }).returning();
  return row;
}

async function remember(tx: Tx, connectionId: string, values: [string, string][]) {
  for (let i = 0; i < values.length; i += 1000) {
    await tx.insert(webhookState).values(values.slice(i, i + 1000).map(([key, value]) => ({ connectionId, key, value })))
      .onConflictDoUpdate({ target: [webhookState.connectionId, webhookState.key], set: { value: sql`excluded.value` } });
  }
}

type Item = { variantId: string; sku: string; product: string };
type Catalogue = Map<string, { item: Item; stock: number; prices: { companyPriceCents: number; retailPriceCents: number | null; minPriceCents: number } }>;

async function catalogue(db: Db): Promise<Catalogue> {
  const out: Catalogue = new Map();
  for (const p of await loadSellable(db, { limit: 100_000 })) {
    for (const v of p.variants) {
      if (v.smartCents === null) continue; // no company price yet, so it can't be ordered
      out.set(v.id, {
        item: { variantId: v.id, sku: v.sku, product: p.slug }, stock: Math.max(0, v.stock),
        prices: { companyPriceCents: v.smartCents, retailPriceCents: v.recommendedCents, minPriceCents: Math.max(v.smartCents, v.minPriceCents ?? 0) },
      });
    }
  }
  return out;
}

/** Orders of the shop whose status, payment status or waybill differ from what the partner was told. */
async function changedOrders(tx: Tx, c: Connection, limit: number) {
  const r = await tx.execute<{ id: string; status: string; now_value: string; told: string | null }>(sql`
    SELECT * FROM (
      SELECT o.id, o.status::text AS status, o.updated_at, s.value AS told,
        o.status::text || '|' || o.payment_status::text || '|' || coalesce((
          SELECT string_agg(sh.tracking_number || ':' || sh.status::text, ',' ORDER BY sh.id) FROM shipments sh WHERE sh.order_id = o.id AND sh.status <> 'cancelled'), '') AS now_value
      FROM orders o LEFT JOIN webhook_state s ON s.connection_id = ${c.id} AND s.key = 'order:' || o.id::text
      WHERE o.shop_id = ${c.shopId}) x
    WHERE x.told IS DISTINCT FROM x.now_value ORDER BY x.updated_at LIMIT ${limit}`);
  return r.rows;
}

/** Queues an event for everything that changed since the last run. The first run only takes note of how things are. */
async function detect(db: Db, c: Connection, goods: Catalogue, now: Date) {
  await db.transaction(async (tx) => {
    const [{ ok }] = (await tx.execute<{ ok: boolean }>(sql`SELECT pg_try_advisory_xact_lock(${LOCK}, hashtext(${c.id})) AS ok`)).rows;
    if (!ok) return; // another server is doing this one
    const [ready] = await tx.select().from(webhookState).where(and(eq(webhookState.connectionId, c.id), eq(webhookState.key, "ready")));

    if (c.shopId && has(c, "orders:read")) {
      const changed = await changedOrders(tx, c, ready ? ORDERS_PER_RUN : 1_000_000);
      for (const o of changed) {
        // A new order isn't news yet: its answer to POST /orders already said it is waiting for approval.
        if (ready && !(o.told === null && o.status === "pending_confirmation")) await queueWebhook(tx, c.id, "order.updated", (await orderView(tx as unknown as Db, o.id))!, now);
      }
      await remember(tx, c.id, changed.map((o) => [`order:${o.id}`, o.now_value]));
    }

    const told = new Map((await tx.select().from(webhookState).where(and(eq(webhookState.connectionId, c.id), sql`(${webhookState.key} LIKE 'stock:%' OR ${webhookState.key} LIKE 'price:%')`))).map((s) => [s.key, s.value]));
    const send = async (event: WebhookEvent, items: Record<string, unknown>[]) => {
      if (ready) for (let i = 0; i < items.length; i += ITEMS_PER_EVENT) await queueWebhook(tx, c.id, event, { items: items.slice(i, i + ITEMS_PER_EVENT) }, now);
    };
    if (has(c, "inventory:read")) {
      // The item is kept with the figure, so a product taken off sale can still be named.
      const value = (g: { item: Item; stock: number }) => JSON.stringify([g.stock, g.item.sku, g.item.product]);
      const changed = [...goods.values()].filter((g) => told.get(`stock:${g.item.variantId}`) !== value(g));
      const gone = [...told].filter(([k]) => k.startsWith("stock:") && !goods.has(k.slice(6)));
      await send("stock.updated", [
        ...changed.map((g) => ({ ...g.item, availableStock: g.stock, forSale: true })),
        ...gone.map(([k, v]) => { const [, sku, product] = JSON.parse(v) as [number, string, string]; return { variantId: k.slice(6), sku, product, availableStock: 0, forSale: false }; }),
      ]);
      await remember(tx, c.id, changed.map((g) => [`stock:${g.item.variantId}`, value(g)]));
      const ids = gone.flatMap(([k]) => [k, `price:${k.slice(6)}`]); // both, so it is announced in full if it comes back
      for (let i = 0; i < ids.length; i += 1000) await tx.delete(webhookState).where(and(eq(webhookState.connectionId, c.id), inArray(webhookState.key, ids.slice(i, i + 1000))));
    }
    if (has(c, "products:read")) {
      const changed = [...goods.values()].filter((g) => told.get(`price:${g.item.variantId}`) !== JSON.stringify(g.prices));
      await send("price.updated", changed.map((g) => ({ ...g.item, ...g.prices })));
      await remember(tx, c.id, changed.map((g) => [`price:${g.item.variantId}`, JSON.stringify(g.prices)]));
    }
    if (!ready) await remember(tx, c.id, [["ready", now.toISOString()]]);
  });
}

/** Sends one claimed delivery and records the result. */
async function deliver(db: Db, c: Connection, d: Delivery, post: Post, now: Date) {
  const secret = unseal(c.webhookSecret!);
  const body = JSON.stringify({ id: d.id, ...d.payload });
  const r = secret === null
    ? { status: null, error: "The signing secret can't be read on this server. Create a new one." }
    : await post(c.webhookUrl!, { "Content-Type": "application/json", "User-Agent": "Gloma-Webhooks/1", "X-Gloma-Event": d.event, "X-Gloma-Delivery": d.id, "X-Gloma-Signature": signature(secret, body, now) }, body);
  const ok = r.error === null;
  const wait = RETRY_AFTER[d.attempts - 1]; // attempts already counts this try
  await db.update(webhookDeliveries).set({
    httpStatus: r.status, error: r.error, deliveredAt: ok ? now : null,
    nextAttemptAt: ok || wait === undefined || d.event === "ping" ? null : new Date(now.getTime() + wait),
  }).where(eq(webhookDeliveries.id, d.id));
  return ok;
}

/** Takes one delivery for this run: no other run gets it for 2 minutes, by when it has been sent or has timed out. */
async function claim(db: Db, connectionId: string, now: Date, id?: string): Promise<Delivery | undefined> {
  const due = db.select({ id: webhookDeliveries.id }).from(webhookDeliveries)
    .where(and(eq(webhookDeliveries.connectionId, connectionId), isNull(webhookDeliveries.deliveredAt), lte(webhookDeliveries.nextAttemptAt, now), id ? eq(webhookDeliveries.id, id) : undefined))
    .orderBy(asc(webhookDeliveries.createdAt), asc(webhookDeliveries.id)).limit(1).for("update", { skipLocked: true });
  const [d] = await db.update(webhookDeliveries).set({ attempts: sql`${webhookDeliveries.attempts} + 1`, nextAttemptAt: new Date(now.getTime() + 2 * MIN) })
    .where(inArray(webhookDeliveries.id, due)).returning();
  return d;
}

/** Finds changes, sends what is due, and tidies the log. */
export async function runWebhooks(db: Db, opts: { post?: Post; now?: Date } = {}) {
  const post = opts.post ?? postWebhook, clock = () => opts.now ?? new Date();
  const cs = await db.select().from(apiConnections).where(listening);
  const total = { sent: 0, failed: 0 };
  if (!cs.length) return total;
  const goods = await catalogue(db);
  const stopAt = Date.now() + 40_000;
  await Promise.all(cs.map(async (c) => {
    try {
      await detect(db, c, goods, clock());
      // In order, and no more this time after a failure, so a store that is down costs one try a minute.
      for (let i = 0; i < 50 && Date.now() < stopAt; i++) {
        const d = await claim(db, c.id, clock());
        if (!d) break;
        if (await deliver(db, c, d, post, clock())) total.sent++; else { total.failed++; break; }
      }
    } catch (e) { console.error(`webhooks: connection ${c.id}`, e); } // the other stores still get theirs
  }));
  await db.delete(webhookDeliveries).where(and(isNull(webhookDeliveries.nextAttemptAt), lt(webhookDeliveries.createdAt, new Date(clock().getTime() - KEEP_LOG))));
  return total;
}

/** Sends a test event now and says how it went. */
export async function sendTest(db: Db, connectionId: string, post: Post = postWebhook, now = new Date()): Promise<{ ok: boolean; error?: string }> {
  const [c] = await db.select().from(apiConnections).where(and(eq(apiConnections.id, connectionId), listening));
  if (!c) return { ok: false, error: "Save a webhook URL first." };
  const queued = await queueWebhook(db, c.id, "ping", { message: "Test from Gloma Online" }, now);
  const d = await claim(db, c.id, now, queued.id);
  if (d) await deliver(db, c, d, post, now);
  const [r] = await db.select().from(webhookDeliveries).where(eq(webhookDeliveries.id, queued.id));
  return r.deliveredAt ? { ok: true } : { ok: false, error: r.error ?? "It is being sent." };
}

/** Puts a given-up or waiting delivery back at the front, with its full set of tries. */
export async function retryDelivery(db: Db, id: string, now = new Date()) {
  const [d] = await db.update(webhookDeliveries).set({ attempts: 0, nextAttemptAt: now })
    .where(and(eq(webhookDeliveries.id, id), isNull(webhookDeliveries.deliveredAt))).returning({ id: webhookDeliveries.id });
  return !!d;
}
