import { requirePermission } from "@/server/auth/session";
import { getDb } from "@/server/db/client";
import { listCategories } from "@/server/catalog/service";
import { addSubCategoriesAction, reviewCategoryAction, saveCategoryAction } from "@/server/catalog/actions";
import { count, inArray } from "drizzle-orm";
import { organizations, products } from "@/server/db/schema";
import { Icon } from "@/components/ui/Icons";
import { ActionForm, FieldError } from "@/components/admin/ActionForm";
import { Empty, PageHead } from "@/components/admin/ui";

export const metadata = { title: "Categories" };

export default async function Categories() {
  await requirePermission("categories.manage", "/admin/categories");
  const db = await getDb();
  const all = await listCategories(db);
  const live = all.filter((c) => !c.pending);
  // Each main category, then what is inside it.
  const cats = live.filter((c) => !c.parentId).flatMap((m) => [m, ...live.filter((c) => c.parentId === m.id)]);
  const waiting = all.filter((c) => c.pending);
  const names = new Map(all.map((c) => [c.id, c.name]));
  const ids = waiting.map((c) => c.id), orgIds = [...new Set(waiting.map((c) => c.suggestedBy).filter((x): x is string => !!x))];
  const [uses, orgs] = await Promise.all([
    ids.length ? db.select({ id: products.categoryId, n: count() }).from(products).where(inArray(products.categoryId, ids)).groupBy(products.categoryId) : [],
    orgIds.length ? db.select({ id: organizations.id, name: organizations.name }).from(organizations).where(inArray(organizations.id, orgIds)) : [],
  ]);
  const used = new Map(uses.map((u) => [u.id, u.n])), orgName = new Map(orgs.map((o) => [o.id, o.name]));
  return (
    <>
      <PageHead kicker="Admin" title="Categories" lead="Suppliers choose a main category and a sub category for each product. Only Gloma Online can add them." />
      {waiting.length > 0 && (
        <section className="p-card cg-wait" aria-labelledby="cg-wait">
          <h2 id="cg-wait"><Icon id="clock" size={18} /> Suggested by suppliers <span className="cg-wait__n">{waiting.length}</span></h2>
          <p className="o-sub">Sent before only Gloma Online could add categories. Shops show it once you approve it. Products in it can&apos;t be approved until then. Turning one down moves its products to the main category above it.</p>
          <ul>
            {waiting.map((c) => (
              <li key={c.id}>
                <div className="cg-wait__who">
                  <b>{c.parentId ? <span className="o-sub">{names.get(c.parentId)} › </span> : null}{c.name}</b>
                  <small>From {orgName.get(c.suggestedBy ?? "") ?? "a supplier"} · {used.get(c.id) ?? 0} product{(used.get(c.id) ?? 0) === 1 ? "" : "s"} use it</small>
                </div>
                <ActionForm action={reviewCategoryAction} className="cg-wait__form" success="Done.">
                  <input type="hidden" name="id" value={c.id} />
                  <input name="name" defaultValue={c.name} aria-label={`Name for ${c.name}`} maxLength={60} />
                  <button className="p-btn p-btn--sm" type="submit" name="decision" value="approve">Approve</button>
                  <button className="p-btn p-btn--sm p-btn--line" type="submit" name="decision" value="reject">Turn down</button>
                  <FieldError name="name" />
                </ActionForm>
              </li>
            ))}
          </ul>
        </section>
      )}
      <div className="p-grid">
        <section className="p-card"><h2>All categories</h2>
          {cats.length === 0 ? <Empty>No categories yet.</Empty> : (
            <div style={{ display: "grid", gap: ".8rem" }}>
              {cats.map((c) => (
                <details key={c.id} className="p-card" style={{ margin: 0 }}>
                  <summary style={{ cursor: "pointer", fontWeight: 600 }}>{c.parentId ? `${names.get(c.parentId)} › ` : ""}{c.name} {!c.parentId && <span className="cg-n">{`${cats.filter((x) => x.parentId === c.id).length} sub categories`}</span>} <span className="mono" style={{ color: "var(--muted)", fontWeight: 400 }}>/{c.slug}</span>{!c.active && " (hidden)"}</summary>
                  {!c.parentId && (
                    <ActionForm action={addSubCategoriesAction} className="cg-sub" success="Added." reset>
                      <input type="hidden" name="parentId" value={c.id} />
                      <div className="s-field"><label htmlFor={`sub-${c.id}`}>Add sub categories</label><input id={`sub-${c.id}`} name="names" placeholder="e.g. Shirts, Trousers, Shoes" autoComplete="off" />
                        <span className="s-field__hint">Put a comma between them to add several at once.</span><FieldError name="names" /></div>
                      <button className="p-btn" type="submit">Add</button>
                    </ActionForm>
                  )}
                  <div style={{ marginTop: ".8rem" }}><CategoryForm cats={cats} c={c} /></div>
                </details>
              ))}
            </div>
          )}
        </section>
        <aside className="p-card"><h2>Add a category</h2><CategoryForm cats={cats} /></aside>
      </div>
    </>
  );
}

function CategoryForm({ cats, c }: { cats: Awaited<ReturnType<typeof listCategories>>; c?: Awaited<ReturnType<typeof listCategories>>[number] }) {
  const p = c?.id ?? "new";
  return (
    <ActionForm action={saveCategoryAction} success="Saved." reset={!c}>
      {c && <input type="hidden" name="id" value={c.id} />}
      <div className="p-row">
        <div className="s-field"><label htmlFor={`n-${p}`}>Name</label><input id={`n-${p}`} name="name" defaultValue={c?.name} /><FieldError name="name" /></div>
        <div className="s-field"><label htmlFor={`s-${p}`}>Web address</label><input id={`s-${p}`} name="slug" defaultValue={c?.slug} className="mono" /><FieldError name="slug" /></div>
      </div>
      <div className="p-row">
        <div className="s-field"><label htmlFor={`p-${p}`}>Inside which main category</label>
          <select id={`p-${p}`} name="parentId" defaultValue={c?.parentId ?? ""}><option value="">None (main category)</option>{cats.filter((x) => x.id !== c?.id && !x.parentId).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select><FieldError name="parentId" /></div>
        <div className="s-field"><label htmlFor={`o-${p}`}>Sort order</label><input id={`o-${p}`} name="sortOrder" inputMode="numeric" defaultValue={c?.sortOrder ?? 0} /></div>
        <div className="s-field"><label htmlFor={`a-${p}`}>Visible</label><select id={`a-${p}`} name="active" defaultValue={c && !c.active ? "off" : "on"}><option value="on">Yes</option><option value="off">No (hidden)</option></select></div>
      </div>
      <div><button className="p-btn p-btn--line" type="submit">{c ? "Save" : "Add category"}</button></div>
    </ActionForm>
  );
}
