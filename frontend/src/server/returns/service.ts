/**
 * Phase 7: Returns management (warehouse receipt, mandatory inspection before restock,
 * damaged stock tracking, return delivery charge & refunds) and Dispute management.
 */
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import type { Db } from "../db/client";
import {
  disputes, inventoryBalances, ledgerEntries, orderEvents, orderItems,
  orders, returnCases, stockMovements, stockReservations, users, warehouses,
} from "../db/schema";
import { audit, type Ctx } from "../auth/service";
import { BusinessError, need, type Actor } from "../auth/actor";

export type ReturnReasonValue = "delivery_failed" | "customer_refused" | "damaged" | "wrong_item" | "other";
export type InspectionOutcomeValue = "good" | "damaged";

export async function openReturnCase(
  db: Db,
  actor: Actor,
  orderReference: string,
  reason: ReturnReasonValue,
  returnDeliveryChargeCents: number,
  ctx: Ctx,
) {
  need(actor, "returns.manage");
  const ref = orderReference.trim().toUpperCase();
  if (!ref) throw new BusinessError("Enter the order reference (e.g. ST-XXXXXXXX).", "invalid");
  if (!Number.isInteger(returnDeliveryChargeCents) || returnDeliveryChargeCents < 0) {
    throw new BusinessError("Return delivery charge cannot be negative.", "invalid");
  }

  const now = ctx.now ?? new Date();
  return db.transaction(async (tx) => {
    const [order] = await tx.select().from(orders).where(eq(orders.reference, ref));
    if (!order) throw new BusinessError(`Order ${ref} not found.`, "not_found");
    if (!["dispatched", "in_transit", "out_for_delivery", "delivery_failed", "delivered", "returning", "return_requested"].includes(order.status)) {
      throw new BusinessError(`Order ${ref} is in status "${order.status}" and cannot be returned.`, "invalid_state");
    }

    const [existing] = await tx.select().from(returnCases).where(eq(returnCases.orderId, order.id));
    if (existing) throw new BusinessError(`A return case already exists for ${ref}.`, "duplicate");

    const [rc] = await tx
      .insert(returnCases)
      .values({
        orderId: order.id,
        reason,
        status: "returning",
        returnDeliveryChargeCents,
        createdBy: actor.userId,
      })
      .returning();

    await tx.update(orders).set({ status: "returning", updatedAt: now }).where(eq(orders.id, order.id));
    await tx.insert(orderEvents).values({
      orderId: order.id,
      type: "return_opened",
      fromStatus: order.status,
      toStatus: "returning",
      actorUserId: actor.userId,
      note: `Return opened (${reason})`,
      metadata: { returnCaseId: rc.id, returnDeliveryChargeCents },
    });

    await audit(tx, ctx, "returns.opened", {
      actor: actor.userId,
      targetType: "return_case",
      targetId: rc.id,
      metadata: { orderReference: ref, reason, returnDeliveryChargeCents },
    });
    return rc;
  });
}

export async function receiveReturnAtWarehouse(
  db: Db,
  actor: Actor,
  returnCaseId: string,
  warehouseId: string,
  ctx: Ctx,
) {
  need(actor, "returns.manage");
  const now = ctx.now ?? new Date();
  return db.transaction(async (tx) => {
    const [rc] = await tx.select().from(returnCases).where(eq(returnCases.id, returnCaseId));
    if (!rc) throw new BusinessError("Return case not found.", "not_found");
    if (rc.status !== "returning") throw new BusinessError("Return parcel is already received or closed.", "invalid_state");

    const [wh] = await tx.select({ id: warehouses.id, name: warehouses.name }).from(warehouses).where(eq(warehouses.id, warehouseId));
    if (!wh) throw new BusinessError("Select a valid warehouse.", "invalid");

    await tx
      .update(returnCases)
      .set({ status: "received_at_warehouse", warehouseId, receivedBy: actor.userId, receivedAt: now, updatedAt: now })
      .where(eq(returnCases.id, returnCaseId));

    await tx.update(orders).set({ status: "returned", updatedAt: now }).where(eq(orders.id, rc.orderId));
    await tx.insert(orderEvents).values({
      orderId: rc.orderId,
      type: "return_received",
      fromStatus: "returning",
      toStatus: "returned",
      actorUserId: actor.userId,
      note: `Returned parcel received at ${wh.name} — awaiting inspection`,
    });

    await audit(tx, ctx, "returns.received", {
      actor: actor.userId,
      targetType: "return_case",
      targetId: returnCaseId,
      metadata: { warehouseId },
    });
  });
}

/**
 * Mandatory inspection before any returned stock can be added back to sellable inventory (PDF §15).
 */
export async function inspectReturn(
  db: Db,
  actor: Actor,
  returnCaseId: string,
  outcome: InspectionOutcomeValue,
  notes: string,
  refundCents: number,
  ctx: Ctx,
) {
  need(actor, "returns.manage");
  if (!Number.isInteger(refundCents) || refundCents < 0) {
    throw new BusinessError("Refund amount cannot be negative.", "invalid");
  }
  const now = ctx.now ?? new Date();

  return db.transaction(async (tx) => {
    const [rc] = await tx.select().from(returnCases).where(eq(returnCases.id, returnCaseId));
    if (!rc) throw new BusinessError("Return case not found.", "not_found");
    if (rc.status !== "received_at_warehouse") {
      throw new BusinessError("Parcel must be received at the warehouse before inspection.", "invalid_state");
    }
    if (!rc.warehouseId) throw new BusinessError("No receiving warehouse recorded.", "invalid_state");

    const [order] = await tx.select().from(orders).where(eq(orders.id, rc.orderId));
    const items = await tx.select().from(orderItems).where(eq(orderItems.orderId, rc.orderId));
    const totalQty = items.reduce((s, i) => s + i.qty, 0);

    let restockedQty = 0;
    let damagedQty = 0;

    if (outcome === "good") {
      // Restock each item back into the warehouse inventory balance + append-only stock movement
      for (const item of items) {
        const [res] = await tx
          .select({ warehouseId: stockReservations.warehouseId })
          .from(stockReservations)
          .where(eq(stockReservations.orderItemId, item.id))
          .limit(1);
        const targetWh = res?.warehouseId ?? rc.warehouseId;

        const [bal] = await tx
          .insert(inventoryBalances)
          .values({ variantId: item.variantId, warehouseId: targetWh, onHand: item.qty, reserved: 0, updatedAt: now })
          .onConflictDoUpdate({
            target: [inventoryBalances.variantId, inventoryBalances.warehouseId],
            set: { onHand: sql`${inventoryBalances.onHand} + ${item.qty}`, updatedAt: now },
          })
          .returning({ onHand: inventoryBalances.onHand });

        await tx.insert(stockMovements).values({
          variantId: item.variantId,
          warehouseId: targetWh,
          delta: item.qty,
          balanceAfter: bal.onHand,
          reason: "receipt",
          note: `Restocked after return inspection (${order?.reference ?? rc.orderId})`,
          actorUserId: actor.userId,
        });
        restockedQty += item.qty;
      }
    } else {
      // Damaged: do NOT re-enter sellable stock
      damagedQty = totalQty;
    }

    const nextStatus = refundCents > 0
      ? "refunded"
      : outcome === "good"
        ? "inspected_restocked"
        : "inspected_damaged";

    await tx
      .update(returnCases)
      .set({
        status: nextStatus,
        inspectionOutcome: outcome,
        inspectionNotes: notes.trim() || null,
        restockedQty,
        damagedQty,
        refundCents,
        inspectedBy: actor.userId,
        inspectedAt: now,
        updatedAt: now,
      })
      .where(eq(returnCases.id, returnCaseId));

    if (refundCents > 0 && order) {
      await tx
        .update(orders)
        .set({ status: "refunded", paymentStatus: "refunded", updatedAt: now })
        .where(eq(orders.id, order.id));
    }

    // Record return delivery charge deduction on the seller's ledger when applicable
    if (rc.returnDeliveryChargeCents > 0 && order?.shopId) {
      await tx.insert(ledgerEntries).values({
        ownerType: "shop",
        ownerId: order.shopId,
        bucket: "available",
        kind: "return_deduction",
        amountCents: -rc.returnDeliveryChargeCents,
        orderId: order.id,
        note: `Return delivery charge for ${order.reference}`,
        createdBy: actor.userId,
      });
    }

    await tx.insert(orderEvents).values({
      orderId: rc.orderId,
      type: "return_inspected",
      fromStatus: "returned",
      toStatus: refundCents > 0 ? "refunded" : "returned",
      actorUserId: actor.userId,
      note: outcome === "good"
        ? `Inspection passed: ${restockedQty} unit(s) restocked. ${notes.trim()}`
        : `Inspection failed (damaged): ${damagedQty} unit(s) kept out of stock. ${notes.trim()}`,
      metadata: { outcome, restockedQty, damagedQty, refundCents },
    });

    await audit(tx, ctx, "returns.inspected", {
      actor: actor.userId,
      targetType: "return_case",
      targetId: returnCaseId,
      metadata: { outcome, restockedQty, damagedQty, refundCents },
    });
  });
}

export async function createDispute(
  db: Db,
  actor: Actor,
  input: { orderReference?: string; subject: string; description: string; holdCents?: number },
  ctx: Ctx,
) {
  need(actor, "returns.manage");
  const subject = input.subject.trim();
  const description = input.description.trim();
  if (subject.length < 3) throw new BusinessError("Enter a dispute subject.", "invalid");
  if (description.length < 5) throw new BusinessError("Describe the issue.", "invalid");

  let orderId: string | null = null;
  let shopId: string | null = null;
  if (input.orderReference?.trim()) {
    const [o] = await db
      .select({ id: orders.id, shopId: orders.shopId })
      .from(orders)
      .where(eq(orders.reference, input.orderReference.trim().toUpperCase()));
    if (!o) throw new BusinessError("Order reference not found.", "not_found");
    orderId = o.id;
    shopId = o.shopId;
  }

  const holdCents = Math.max(0, Math.round(input.holdCents ?? 0));
  const [row] = await db
    .insert(disputes)
    .values({
      orderId,
      shopId,
      subject,
      description,
      holdCents,
      raisedBy: actor.userId,
      status: "open",
    })
    .returning();

  await audit(db, ctx, "disputes.created", {
    actor: actor.userId,
    targetType: "dispute",
    targetId: row.id,
    metadata: { orderId, subject, holdCents },
  });
  return row;
}

export async function resolveDispute(db: Db, actor: Actor, disputeId: string, resolution: string, ctx: Ctx) {
  need(actor, "returns.manage");
  const clean = resolution.trim();
  if (clean.length < 3) throw new BusinessError("Enter a resolution note.", "invalid");
  const now = ctx.now ?? new Date();

  const [row] = await db.select().from(disputes).where(eq(disputes.id, disputeId));
  if (!row) throw new BusinessError("Dispute not found.", "not_found");

  await db
    .update(disputes)
    .set({ status: "resolved", resolution: clean, resolvedBy: actor.userId, resolvedAt: now, updatedAt: now })
    .where(eq(disputes.id, disputeId));

  await audit(db, ctx, "disputes.resolved", {
    actor: actor.userId,
    targetType: "dispute",
    targetId: disputeId,
    metadata: { resolution: clean },
  });
}

export async function getAdminReturnsAndDisputes(db: Db) {
  const [allReturns, allDisputes, allWarehouses] = await Promise.all([
    db
      .select({
        id: returnCases.id,
        orderId: returnCases.orderId,
        orderReference: orders.reference,
        customerName: orders.customerName,
        reason: returnCases.reason,
        status: returnCases.status,
        inspectionOutcome: returnCases.inspectionOutcome,
        inspectionNotes: returnCases.inspectionNotes,
        restockedQty: returnCases.restockedQty,
        damagedQty: returnCases.damagedQty,
        returnDeliveryChargeCents: returnCases.returnDeliveryChargeCents,
        refundCents: returnCases.refundCents,
        warehouseId: returnCases.warehouseId,
        createdAt: returnCases.createdAt,
      })
      .from(returnCases)
      .innerJoin(orders, eq(orders.id, returnCases.orderId))
      .orderBy(desc(returnCases.createdAt))
      .limit(50),
    db
      .select({
        id: disputes.id,
        orderId: disputes.orderId,
        subject: disputes.subject,
        description: disputes.description,
        status: disputes.status,
        holdCents: disputes.holdCents,
        resolution: disputes.resolution,
        createdAt: disputes.createdAt,
        raisedByName: users.fullName,
      })
      .from(disputes)
      .innerJoin(users, eq(users.id, disputes.raisedBy))
      .orderBy(desc(disputes.createdAt))
      .limit(50),
    db
      .select({ id: warehouses.id, name: warehouses.name, code: warehouses.code })
      .from(warehouses)
      .where(eq(warehouses.active, true))
      .orderBy(warehouses.name),
  ]);

  const orderIds = allDisputes.map((d) => d.orderId).filter((id): id is string => !!id);
  const refMap = new Map(
    orderIds.length
      ? (await db.select({ id: orders.id, ref: orders.reference }).from(orders).where(inArray(orders.id, orderIds))).map((o) => [o.id, o.ref])
      : [],
  );

  return {
    returns: allReturns,
    disputes: allDisputes.map((d) => ({ ...d, orderReference: d.orderId ? (refMap.get(d.orderId) ?? null) : null })),
    warehouses: allWarehouses,
  };
}
