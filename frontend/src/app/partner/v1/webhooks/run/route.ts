import { timingSafeEqual } from "node:crypto";
import { getDb } from "@/server/db/client";
import { sha256 } from "@/server/lib/crypto";
import { runWebhooks } from "@/server/integrations/webhooks";
import { ApiError, respond } from "@/server/integrations/partner-api";

export const maxDuration = 60;

/** For hosts that stop between requests (Vercel): a scheduler calls this every minute with "Authorization: Bearer <CRON_SECRET>". */
export async function GET(req: Request) {
  return respond(async () => {
    const secret = process.env.CRON_SECRET;
    const given = req.headers.get("authorization") ?? "";
    if (!secret || !timingSafeEqual(Buffer.from(sha256(given)), Buffer.from(sha256(`Bearer ${secret}`)))) throw new ApiError(404, "not_found", "Not found.");
    return { body: await runWebhooks(await getDb()) };
  });
}
