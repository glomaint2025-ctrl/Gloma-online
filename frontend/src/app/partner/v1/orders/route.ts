import { getDb } from "@/server/db/client";
import { requestCtx } from "@/server/auth/session";
import { encryptionKey } from "@/server/env";
import { ApiError, authenticatePartner, respond, submitOrder } from "@/server/integrations/partner-api";

const MAX_BYTES = 64 * 1024;

/** Partner stores send their orders here. See docs/PARTNER_API.md. */
export async function POST(req: Request) {
  return respond(async () => {
    const db = await getDb();
    const partner = await authenticatePartner(db, req.headers.get("x-api-key"), "orders:write");
    if (Number(req.headers.get("content-length") ?? 0) > MAX_BYTES) throw new ApiError(413, "too_large", "The order is too large.");
    const text = await req.text();
    if (text.length > MAX_BYTES) throw new ApiError(413, "too_large", "The order is too large.");
    let body: unknown;
    try { body = JSON.parse(text); } catch { throw new ApiError(400, "invalid_json", "Send the order as JSON."); }
    const { duplicate, order } = await submitOrder(db, partner, body, encryptionKey(), await requestCtx());
    return { status: duplicate ? 200 : 201, body: { duplicate, order } };
  });
}
