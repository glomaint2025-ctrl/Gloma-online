import { supplierContext } from "@/server/auth/current";
import StockList from "@/components/supplier/StockList";
import { productPhotos } from "@/server/orders/photos";
import { inventoryFor, listWarehouses, movementsFor } from "@/server/inventory/service";
import { saveWarehouseAction } from "@/server/inventory/actions";
import { DISTRICTS } from "@/server/auth/validation";
import { ActionForm, FieldError } from "@/components/admin/ActionForm";
import { Empty, fmtDateTime } from "@/components/admin/ui";

export const metadata = { title: "Inventory" };
const REASON: Record<string, string> = { opening: "Opening stock", receipt: "Stock received", adjustment: "Count adjustment", damage: "Damaged / lost", correction: "Correction", import: "CSV import", transfer_in: "Transfer in", transfer_out: "Transfer out", dispatch: "Order dispatched" };

export default async function Inventory() {
  const { actor, org, db } = await supplierContext();
  const [whs, rows, moves] = await Promise.all([listWarehouses(db, actor, org.id), inventoryFor(db, actor, org.id), movementsFor(db, actor, org.id, 30)]);
  const active = whs.filter((w) => w.active);
  // One line per variant, one column per warehouse.
  const variants = new Map<string, { sku: string; product: string; productId: string; option: string; stock: Map<string, { onHand: number; reserved: number }> }>();
  for (const r of rows) {
    const v = variants.get(r.variantId) ?? { sku: r.sku, product: r.productName, productId: r.productId, option: r.optionLabel, stock: new Map() };
    if (r.warehouseId) v.stock.set(r.warehouseId, { onHand: r.onHand ?? 0, reserved: r.reserved ?? 0 });
    variants.set(r.variantId, v);
  }
  const canManage = actor.grants.some((g) => g.organizationId === org.id && ["supplier_owner", "supplier_staff", "warehouse_operator"].includes(g.role));
  const pics = await productPhotos(db, [...new Set(rows.map((r) => r.productId))]);
  const items = [...variants.entries()].map(([id, v]) => ({
    id, sku: v.sku, name: v.product, option: v.option, photo: pics.get(v.productId) ?? null,
    stock: active.map((w) => ({ warehouseId: w.id, onHand: v.stock.get(w.id)?.onHand ?? 0, reserved: v.stock.get(w.id)?.reserved ?? 0 })),
  }));
  return (
    <>
      <header className="rh-ph"><div><h1>Stock</h1><p>Every change is recorded. Stock can never go below zero, or below what is kept aside for orders.</p></div></header>
      <div className="p-grid">
        <section className="rh-card" aria-label="Stock on hand">
          {variants.size === 0 ? <Empty>Add products first; their variants appear here.</Empty> : active.length === 0 ? <Empty>Add a warehouse to start recording stock.</Empty>
            : <StockList items={items} warehouses={active.map((w) => ({ id: w.id, code: w.code, name: w.name }))} canManage={canManage} />}
        </section>
        <aside>
          <section className="p-card" aria-labelledby="wh-h">
            <h2 id="wh-h">Warehouses</h2>
            {whs.length === 0 ? <p style={{ marginBottom: "1rem" }}>None yet.</p> : (
              <ul style={{ listStyle: "none", padding: 0, display: "grid", gap: ".5rem", marginBottom: "1rem" }}>
                {whs.map((w) => <li key={w.id}><b className="mono">{w.code}</b> · {w.name}{w.district ? `, ${w.district}` : ""}{!w.active && " (inactive)"}</li>)}
              </ul>
            )}
            {canManage && (
              <ActionForm action={saveWarehouseAction} success="Warehouse added." reset>
                <input type="hidden" name="organizationId" value={org.id} />
                <div className="p-row">
                  <div className="s-field"><label htmlFor="wh-code">Code</label><input id="wh-code" name="code" placeholder="MAIN" maxLength={16} className="mono" style={{ textTransform: "uppercase" }} /><FieldError name="code" /></div>
                  <div className="s-field"><label htmlFor="wh-name">Name</label><input id="wh-name" name="name" placeholder="Main store" /><FieldError name="name" /></div>
                </div>
                <div className="s-field"><label htmlFor="wh-d">District</label><select id="wh-d" name="district"><option value="">Choose…</option>{DISTRICTS.map((d) => <option key={d}>{d}</option>)}</select></div>
                <div className="s-field"><label htmlFor="wh-a">Address</label><input id="wh-a" name="address" /></div>
                <div><button className="p-btn p-btn--line" type="submit">Add warehouse</button></div>
              </ActionForm>
            )}
          </section>
          <section className="p-card" aria-labelledby="mv-h">
            <h2 id="mv-h">Recent changes</h2>
            {moves.length === 0 ? <p>—</p> : (
              <ul style={{ listStyle: "none", padding: 0, display: "grid", gap: ".6rem", fontSize: ".86rem" }}>
                {moves.map(({ m, sku, warehouse }) => (
                  <li key={m.id}><b className="mono" style={{ color: m.delta > 0 ? "var(--good)" : "var(--bad)" }}>{m.delta > 0 ? "+" : ""}{m.delta}</b> <span className="mono">{sku}</span> @ {warehouse} → {m.balanceAfter}<br />
                    <span style={{ color: "var(--muted)" }}>{REASON[m.reason]}{m.note ? `: ${m.note}` : ""} · {fmtDateTime(m.createdAt)}</span></li>
                ))}
              </ul>
            )}
          </section>
        </aside>
      </div>
    </>
  );
}
