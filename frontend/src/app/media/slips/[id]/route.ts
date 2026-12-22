import { getDb } from "@/server/db/client";
import { getAuth } from "@/server/auth/session";
import { paymentSlip } from "@/server/orders/service";
import { storage } from "@/server/lib/files";
import { AccessDenied } from "@/server/auth/rbac";
import { audit } from "@/server/auth/service";

/** A reseller's bank slip, by order id: only Gloma Online staff and the shop that placed the order. Every view is audited. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const auth = await getAuth();
  if (!auth || auth.mfaPending) return new Response("Sign in required", { status: 401 });
  const db = await getDb();
  let o;
  try { o = await paymentSlip(db, { userId: auth.user.id, grants: auth.grants }, id); }
  catch (e) { if (e instanceof AccessDenied) return new Response("Forbidden", { status: 403 }); throw e; }
  const data = o?.key ? await storage.get(o.key) : null;
  if (!o || !data) return new Response("Not found", { status: 404 });
  await audit(db, { ip: req.headers.get("x-forwarded-for")?.split(",")[0] ?? null, userAgent: req.headers.get("user-agent") }, "order.slip_viewed", { actor: auth.user.id, targetType: "order", targetId: o.id });
  return new Response(new Uint8Array(data), {
    headers: {
      "Content-Type": o.type ?? "application/octet-stream", "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox",
      "Content-Disposition": `inline; filename="slip-${o.reference}.${o.type === "application/pdf" ? "pdf" : o.type === "image/png" ? "png" : "jpg"}"`,
    },
  });
}
