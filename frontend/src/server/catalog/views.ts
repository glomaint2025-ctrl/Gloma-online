import "server-only";
import type { Db } from "../db/open";
import { listCategories } from "./service";

/** Active categories with their parent's name, for select boxes. */
/** Categories to pick for a product: the live ones, plus (for a supplier) the ones it suggested that are still waiting. */
export async function categoryOptions(db: Db, organizationId?: string) {
  const all = await listCategories(db);
  const byId = new Map(all.map((c) => [c.id, c.name]));
  return all.filter((c) => (c.active && !c.pending) || (organizationId && c.pending && c.suggestedBy === organizationId))
    .map((c) => ({ id: c.id, name: c.name, parentName: c.parentId ? byId.get(c.parentId) ?? null : null, pending: c.pending, top: !c.parentId }));
}
