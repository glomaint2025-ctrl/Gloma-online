/**
 * Sends partner webhooks every minute while the server runs (the Docker/VPS setup). Not on Vercel, which stops between
 * requests: there a scheduler calls /partner/v1/webhooks/run. Not in development either, where the database may be the
 * live one, unless WEBHOOKS_WORKER=true.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.VERCEL || process.env.NEXT_PHASE === "phase-production-build") return;
  if (process.env.NODE_ENV !== "production" && process.env.WEBHOOKS_WORKER !== "true") return;
  const [{ getDb }, { runWebhooks }] = await Promise.all([import("@/server/db/client"), import("@/server/integrations/webhooks")]);
  let busy = false, lastError = "";
  setInterval(async () => {
    if (busy) return;
    busy = true;
    try { await runWebhooks(await getDb()); lastError = ""; } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      if (message !== lastError) console.error("webhooks:", e); // once, not every minute
      lastError = message;
    } finally { busy = false; }
  }, 60_000).unref();
}
