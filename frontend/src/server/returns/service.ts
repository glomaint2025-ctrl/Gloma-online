/**
 * Phase 7: Returns management (warehouse receipt, mandatory inspection before restock,
 * damaged stock tracking, return delivery charge & refunds) and Dispute management.
 */
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import type { Db } from "../db/client";
import {
  disputes, fulfilmentGroups, inventoryBalances, ledgerEntries, orderEvents, orderItems,
  orders, returnCases, stockMovements, stockReservations, users, warehouses,
} from "../db/schema";
import { audit, type Ctx } from "../auth/service";
import { BusinessError, need, type Actor } from "../auth/actor";
import { lockOwner, type AccountOwnerType } from "../finance/service";
import { formatLkr } from "../lib/money";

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
    const [order] = await tx.select().from(orders).where(eq(orders.reference, ref)).for("update"); // not while its cash is being confirmed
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
    const [rc] = await tx.select().from(returnCases).where(eq(returnCases.id, returnCaseId)).for("update");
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
    const [rc] = await tx.select().from(returnCases).where(eq(returnCases.id, returnCaseId)).for("update");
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
      await lockOwner(tx, "shop", order.shopId);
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

export type HoldFrom = "shop" | "supplier";
export type HoldOutcome = "release" | "deduct";

/**
 * Opens a dispute. With a hold amount, that much moves from the reseller's (or supplier's) available balance to their
 * hold balance, where it can't be withdrawn. If the order isn't settled yet, their available balance can go below zero:
 * the order's earnings then fill it first, so the held money can't be withdrawn in the meantime.
 */
export async function createDispute(
  db: Db,
  actor: Actor,
  input: { orderReference?: string; subject: string; description: string; holdCents?: number; holdFrom?: HoldFrom },
  ctx: Ctx,
) {
  need(actor, "returns.manage");
  const subject = input.subject.trim();
  const description = input.description.trim();
  const holdCents = input.holdCents ?? 0;
  if (subject.length < 3) throw new BusinessError("Enter a dispute subject.", "invalid");
  if (description.length < 5) throw new BusinessError("Describe the issue.", "invalid");
  if (!Number.isInteger(holdCents) || holdCents < 0) throw new BusinessError("The hold amount must be a positive number.", "invalid");
  const ref = input.orderReference?.trim().toUpperCase();
  if (holdCents > 0 && !ref) throw new BusinessError("Enter the order the money is held for.", "invalid");

  return db.transaction(async (tx) => {
    const [order] = ref ? await tx.select().from(orders).where(eq(orders.reference, ref)).for("update") : [];
    if (ref && !order) throw new BusinessError("Order reference not found.", "not_found");

    let owner: { type: AccountOwnerType; id: string } | null = null;
    if (order && holdCents > 0) {
      if (holdCents > order.totalCents) throw new BusinessError(`You can hold at most the order's total, ${formatLkr(order.totalCents)}.`, "invalid");
      if ((input.holdFrom ?? "shop") === "shop") {
        if (!order.shopId) throw new BusinessError("This order has no reseller. Hold the money from the supplier instead.", "invalid");
        owner = { type: "shop", id: order.shopId };
      } else {
        const orgs = await tx.selectDistinct({ id: fulfilmentGroups.organizationId }).from(fulfilmentGroups).where(eq(fulfilmentGroups.orderId, order.id));
        if (orgs.length !== 1) throw new BusinessError("This order has parcels from more than one supplier, so the money can't be held from one of them here.", "invalid");
        owner = { type: "organization", id: orgs[0].id };
      }
    }

    const [row] = await tx
      .insert(disputes)
      .values({
        orderId: order?.id ?? null,
        shopId: owner?.type === "organization" ? null : (order?.shopId ?? null),
        organizationId: owner?.type === "organization" ? owner.id : null,
        subject, description, holdCents, raisedBy: actor.userId, status: "open",
      })
      .returning();

    if (owner && order) {
      await lockOwner(tx, owner.type, owner.id);
      const entry = { ownerType: owner.type, ownerId: owner.id, kind: "hold_placed" as const, orderId: order.id, createdBy: actor.userId, note: `Held for a dispute on ${order.reference}` };
      await tx.insert(ledgerEntries).values([
        { ...entry, bucket: "available", amountCents: -holdCents },
        { ...entry, id: row.id, bucket: "hold", amountCents: holdCents }, // same id as the dispute: that is how resolveDispute finds it
      ]);
    }

    await audit(tx, ctx, "disputes.created", {
      actor: actor.userId,
      targetType: "dispute",
      targetId: row.id,
      metadata: { orderId: row.orderId, subject, holdCents, heldFrom: owner?.type ?? null },
    });
    return row;
  });
}

/** Closes a dispute. Held money goes back to the owner's available balance, or is taken from them for good. */
export async function resolveDispute(db: Db, actor: Actor, disputeId: string, resolution: string, ctx: Ctx, outcome: HoldOutcome = "release") {
  need(actor, "returns.manage");
  const clean = resolution.trim();
  if (clean.length < 3) throw new BusinessError("Enter a resolution note.", "invalid");
  const now = ctx.now ?? new Date();

  await db.transaction(async (tx) => {
    const [row] = await tx.select().from(disputes).where(eq(disputes.id, disputeId)).for("update");
    if (!row) throw new BusinessError("Dispute not found.", "not_found");
    if (row.status === "resolved" || row.status === "closed") throw new BusinessError("This dispute is already closed.", "invalid_state");

    await tx
      .update(disputes)
      .set({ status: "resolved", resolution: clean, resolvedBy: actor.userId, resolvedAt: now, updatedAt: now })
      .where(eq(disputes.id, disputeId));

    const [held] = await tx.select().from(ledgerEntries).where(and(eq(ledgerEntries.id, disputeId), eq(ledgerEntries.kind, "hold_placed")));
    if (held?.ownerId && held.ownerType !== "platform") {
      await lockOwner(tx, held.ownerType, held.ownerId);
      const entry = { ownerType: held.ownerType, ownerId: held.ownerId, orderId: held.orderId, createdBy: actor.userId };
      await tx.insert(ledgerEntries).values(outcome === "release"
        ? [
          { ...entry, bucket: "hold" as const, kind: "hold_released" as const, amountCents: -held.amountCents, note: "Dispute resolved" },
          { ...entry, bucket: "available" as const, kind: "hold_released" as const, amountCents: held.amountCents, note: "Dispute resolved: money released" },
        ]
        : [{ ...entry, bucket: "hold" as const, kind: "adjustment" as const, amountCents: -held.amountCents, note: "Dispute resolved: held money deducted" }]);
    }

    await audit(tx, ctx, "disputes.resolved", {
      actor: actor.userId,
      targetType: "dispute",
      targetId: disputeId,
      metadata: { resolution: clean, ...(held ? { outcome, heldCents: held.amountCents } : {}) },
    });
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
        organizationId: disputes.organizationId,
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
