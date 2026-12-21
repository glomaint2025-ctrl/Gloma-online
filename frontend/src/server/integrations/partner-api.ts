/**
 * The partner API for orders (OnlineXco and other stores): POST /partner/v1/orders and GET /partner/v1/orders/{reference}.
 * It lives in this app, not the Java backend, so partner orders go through the same pricing, stock and approval rules as
 * every other order. Keys, error format and X-API-Key header are the same as the backend's /api/v1.
 */
import { and, asc, desc, eq, ne, sql } from "drizzle-orm";
import { z } from "zod";
import { DISTRICTS } from "@/store/districts";
import type { Db } from "../db/open";
import { apiConnections, courierProviders, orderEvents, orders, shipments } from "../db/schema";
import { BusinessError } from "../auth/actor";
import { rateLimit, type Ctx } from "../auth/service";
import { sha256 } from "../lib/crypto";
import { customerSchema } from "../orders/validation";
import { createPartnerOrder, TotalMismatch } from "../orders/service";

export class ApiError extends Error {
  constructor(readonly status: number, readonly code: string, message: string, readonly extra: Record<string, unknown> = {}) { super(message); }
}
export type Partner = { connectionId: string; name: string; shopId: string };

/** The connection behind an X-API-Key. Orders need a key linked to a reseller shop, whose orders and earnings they become. */
export async function authenticatePartner(db: Db, rawKey: string | null, scope: string, now = new Date()): Promise<Partner> {
  const key = rawKey?.trim();
  if (!key) throw new ApiError(401, "missing_api_key", "Provide a valid X-API-Key header.");
  const [c] = await db.select().from(apiConnections).where(and(eq(apiConnections.keyHash, sha256(key)), eq(apiConnections.active, true)));
  if (!c) throw new ApiError(401, "invalid_api_key", "API key is invalid or revoked.");
  if (!c.scopes.split(",").includes(scope)) throw new ApiError(403, "insufficient_scope", `API key lacks scope: ${scope}`);
  if (!c.shopId) throw new ApiError(403, "no_shop", "This API key isn't linked to a reseller shop. Ask Gloma Online to link it in Admin > Integrations.");
  if (!(await rateLimit(db, `partner-api:${c.id}`, 120, 60_000, now))) throw new ApiError(429, "rate_limited", "Too many requests. Wait a minute and try again.");
  await db.update(apiConnections).set({ lastUsedAt: now }).where(eq(apiConnections.id, c.id));
  return { connectionId: c.id, name: c.name, shopId: c.shopId };
}

const orderSchema = z.object({
  externalId: z.string().trim().min(1, "Send your own order number.").max(64, "Keep it under 64 characters."),
  customer: z.object({
    name: z.string(), phone: z.string(), phone2: z.string().nullish(), address: z.string(), city: z.string(), district: z.string(),
    postalCode: z.string().nullish(), deliveryInstructions: z.string().nullish(),
  }),
  items: z.array(z.object({
    sku: z.string().trim().min(1).max(64).optional(), variantId: z.uuid().transform((v) => v.toLowerCase()).optional(),
    qty: z.number().int(), unitPriceCents: z.number().int(),
  }).refine((i) => !!i.sku !== !!i.variantId, "Send sku or variantId, not both.")).min(1, "Send at least one item."),
  note: z.string().trim().max(400, "Keep it under 400 characters.").nullish(),
  expectedTotalCents: z.number().int().optional(),
});
/** Our customer field names → the API's. */
const FIELD: Record<string, string> = { customerName: "name", customerPhone: "phone", customerPhone2: "phone2" };

const STATUS: Record<string, number> = { out_of_stock: 409, unavailable: 409, ordering_closed: 503, shop_not_approved: 403 };

export async function submitOrder(db: Db, partner: Partner, body: unknown, secret: Buffer, ctx: Ctx) {
  const invalid = (issues: readonly { path: PropertyKey[]; message: string }[], at: (p: PropertyKey[]) => string) =>
    new ApiError(400, "validation_error", "Please check the listed fields.", { fields: Object.fromEntries(issues.map((i) => [at(i.path), i.message])) });
  const parsed = orderSchema.safeParse(body);
  if (!parsed.success) throw invalid(parsed.error.issues, (p) => p.join("."));
  const { customer: c, ...o } = parsed.data;
  const customer = customerSchema.safeParse({
    customerName: c.name, customerPhone: c.phone, customerPhone2: c.phone2 ?? undefined, address: c.address, city: c.city,
    district: DISTRICTS.find((d) => d.toLowerCase() === c.district.trim().toLowerCase()) ?? c.district,
    postalCode: c.postalCode ?? undefined, deliveryInstructions: c.deliveryInstructions ?? undefined,
  });
  if (!customer.success) throw invalid(customer.error.issues, ([k]) => `customer.${FIELD[String(k)] ?? String(k)}`);
  try {
    const { order, duplicate } = await createPartnerOrder(db, partner, { externalId: o.externalId, customer: customer.data, note: o.note || null, expectedTotalCents: o.expectedTotalCents, lines: o.items }, secret, ctx);
    return { duplicate, order: (await orderView(db, order.id))! };
  } catch (e) {
    if (e instanceof TotalMismatch) throw new ApiError(409, e.code, e.message, { field: e.field, totalCents: e.totalCents, deliveryChargeCents: e.deliveryChargeCents });
    if (e instanceof BusinessError) throw new ApiError(STATUS[e.code] ?? 422, e.code, e.message, e.field ? { field: e.field } : {});
    throw e;
  }
}

/** One order as partners see it: no customer details, costs or earnings. Also the data of order webhooks. */
export async function orderView(db: Db, orderId: string) {
  const [o] = await db.select().from(orders).where(eq(orders.id, orderId));
  if (!o) return null;
  const [placed] = await db.select({ externalId: sql<string | null>`${orderEvents.metadata}->>'externalId'` }).from(orderEvents)
    .where(and(eq(orderEvents.orderId, orderId), eq(orderEvents.type, "placed"))).orderBy(asc(orderEvents.id)).limit(1);
  const parcels = await db.select({ courier: courierProviders.name, trackingNumber: shipments.trackingNumber, status: shipments.status, trackingUrl: courierProviders.trackingUrl })
    .from(shipments).innerJoin(courierProviders, eq(courierProviders.id, shipments.providerId))
    .where(and(eq(shipments.orderId, orderId), ne(shipments.status, "cancelled"))).orderBy(desc(shipments.bookedAt));
  return {
    reference: o.reference, externalId: placed?.externalId ?? null, status: o.status, paymentStatus: o.paymentStatus,
    itemsCents: o.itemsCents, deliveryChargeCents: o.deliveryChargeCents, totalCents: o.totalCents,
    placedAt: o.placedAt.toISOString(), updatedAt: o.updatedAt.toISOString(), cancelReason: o.cancelReason,
    parcels: parcels.map((p) => ({ ...p, trackingUrl: p.trackingUrl?.replace("{tracking}", encodeURIComponent(p.trackingNumber)) ?? null })),
  };
}

export async function readOrder(db: Db, partner: Partner, reference: string) {
  const [o] = await db.select({ id: orders.id }).from(orders).where(and(eq(orders.reference, reference.trim().toUpperCase()), eq(orders.shopId, partner.shopId)));
  if (!o) throw new ApiError(404, "not_found", "Order not found.");
  return (await orderView(db, o.id))!;
}

/** Runs a handler and turns its errors into the API's JSON. */
export async function respond(run: () => Promise<{ status?: number; body: Record<string, unknown> }>): Promise<Response> {
  const headers = { "Cache-Control": "no-store" };
  try {
    const { status = 200, body } = await run();
    return Response.json({ ok: true, ...body }, { status, headers });
  } catch (e) {
    if (e instanceof ApiError) return Response.json({ ok: false, code: e.code, error: e.message, ...e.extra }, { status: e.status, headers });
    console.error("partner api", e);
    return Response.json({ ok: false, code: "server_error", error: "Something went wrong. Send the request again." }, { status: 500, headers });
  }
}
