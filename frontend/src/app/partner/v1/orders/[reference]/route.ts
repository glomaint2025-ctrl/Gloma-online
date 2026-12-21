import { getDb } from "@/server/db/client";
import { authenticatePartner, readOrder, respond } from "@/server/integrations/partner-api";

export async function GET(req: Request, { params }: { params: Promise<{ reference: string }> }) {
  return respond(async () => {
    const db = await getDb();
    const partner = await authenticatePartner(db, req.headers.get("x-api-key"), "orders:read");
    return { body: { order: await readOrder(db, partner, (await params).reference) } };
  });
}
