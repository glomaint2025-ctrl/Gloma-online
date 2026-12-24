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
            <div className="cg-list">
              {cats.filter((c) => !c.parentId).map((c) => {
                const subs = cats.filter((x) => x.parentId === c.id);
                return (
                  <details key={c.id} className="cg-main">
                    <summary>
                      <span className="cg-main__t"><b>{c.name}</b>{!c.active && <em>Hidden</em>}<span className="cg-n">{`${subs.length} sub categories`}</span></span>
                      {subs.length > 0 && <small>{subs.map((x) => x.name).join(" · ")}</small>}
                      <Icon id="chevron" size={18} />
                    </summary>
                    <div className="cg-main__in">
                      {subs.length > 0 && (
                        <div className="cg-subs">
                          {subs.map((x) => (
                            <details key={x.id} name={`sub-${c.id}`}>
                              <summary><span>{x.name}</span>{!x.active && <em>Hidden</em>}<span className="cg-edit">Edit</span></summary>
                              <div className="cg-form"><CategoryForm cats={cats} c={x} /></div>
                            </details>
                          ))}
                        </div>
                      )}
                      <ActionForm action={addSubCategoriesAction} className="cg-sub" success="Added." reset>
                        <input type="hidden" name="parentId" value={c.id} />
                        <div className="s-field"><label htmlFor={`sub-${c.id}`}>Add sub categories</label><input id={`sub-${c.id}`} name="names" placeholder="e.g. Shirts, Trousers, Shoes" autoComplete="off" />
                          <span className="s-field__hint">Put a comma between them to add several at once.</span><FieldError name="names" /></div>
                        <button className="p-btn" type="submit">Add</button>
                      </ActionForm>
                      <details className="cg-self">
                        <summary>Edit this main category</summary>
                        <div className="cg-form"><CategoryForm cats={cats} c={c} /></div>
                      </details>
                    </div>
                  </details>
                );
              })}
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
      <div className="s-field"><label htmlFor={`n-${p}`}>Name</label><input id={`n-${p}`} name="name" defaultValue={c?.name} maxLength={60} placeholder="e.g. Baby care" autoComplete="off" /><FieldError name="name" /></div>
      {/* One with sub categories stays a main category. */}
      {!(c && cats.some((x) => x.parentId === c.id)) && (
        <div className="s-field"><label htmlFor={`p-${p}`}>Inside which main category</label>
          <select id={`p-${p}`} name="parentId" defaultValue={c?.parentId ?? ""}><option value="">None (main category)</option>{cats.filter((x) => x.id !== c?.id && !x.parentId).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select><FieldError name="parentId" /></div>
      )}
      {c && <label className="s-check"><input type="checkbox" name="shown" defaultChecked={c.active} /><span>Show in shops</span></label>}
      <div><button className={c ? "p-btn p-btn--line" : "p-btn"} type="submit">{c ? "Save" : "Add category"}</button></div>
    </ActionForm>
  );
}
