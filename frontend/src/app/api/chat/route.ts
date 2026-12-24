import { getAuth } from "@/server/auth/session";
import { actorOf } from "@/server/auth/guard";
import { AccessDenied } from "@/server/auth/rbac";
import { getDb } from "@/server/db/client";
import { shopChat, staffChat } from "@/server/support/chat";

const UUID = /^[0-9a-f-]{36}$/;
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });

/** An open chat window asks here for new messages: ?product=… for the reseller's own shop, ?chat=… for staff. */
export async function GET(req: Request) {
  const auth = await getAuth();
  if (!auth || auth.mfaPending || auth.user.mustChangePassword) return json({ error: "signin" }, 401);
  const q = new URL(req.url).searchParams, product = q.get("product") ?? "", chat = q.get("chat") ?? "";
  const db = await getDb(), actor = actorOf(auth);
  try {
    if (UUID.test(chat)) {
      const r = await staffChat(db, actor, chat);
      return r ? json({ lines: r.lines }) : json({ error: "not_found" }, 404);
    }
    const shopId = auth.grants.find((g) => g.role === "seller" && g.shopId)?.shopId;
    if (!UUID.test(product) || !shopId) return json({ error: "not_found" }, 404);
    return json({ lines: await shopChat(db, actor, shopId, product) });
  } catch (e) {
    if (e instanceof AccessDenied) return json({ error: "denied" }, 403);
    throw e;
  }
}
