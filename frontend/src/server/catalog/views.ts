import "server-only";
import type { Db } from "../db/open";
import { listCategories } from "./service";

/** Categories to pick for a product: the live ones, plus (for a supplier) any it suggested earlier that are still waiting. */
export async function categoryOptions(db: Db, organizationId?: string) {
  const all = await listCategories(db);
  return all.filter((c) => (c.active && !c.pending) || (organizationId && c.pending && c.suggestedBy === organizationId))
    .map((c) => ({ id: c.id, name: c.name, parentId: c.parentId, pending: c.pending }));
}
