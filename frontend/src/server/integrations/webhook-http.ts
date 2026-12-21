/** Sends one webhook. The address comes from an admin's form, so it may only reach public servers over HTTPS. */
import { createHmac } from "node:crypto";
import { lookup as dnsLookup } from "node:dns";
import https from "node:https";
import http from "node:http";
import { BlockList, isIP, type LookupFunction } from "node:net";
import { isProduction } from "../env";

const blocked = new BlockList();
for (const [net, bits] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.0.2.0", 24],
  ["192.168.0.0", 16], ["198.18.0.0", 15], ["198.51.100.0", 24], ["203.0.113.0", 24], ["224.0.0.0", 3],
] as const) blocked.addSubnet(net, bits, "ipv4");
const publicV6 = new BlockList();
publicV6.addSubnet("2000::", 3, "ipv6");
for (const [net, bits] of [["2001:db8::", 32], ["2002::", 16], ["2001::", 32]] as const) blocked.addSubnet(net, bits, "ipv6");

export function isPublicAddress(ip: string) {
  const v = isIP(ip);
  if (v === 4) return !blocked.check(ip, "ipv4");
  return v === 6 && publicV6.check(ip, "ipv6") && !blocked.check(ip, "ipv6");
}

/** Local addresses work only on a developer's own computer. */
const localAllowed = () => !isProduction();

/** Why the address can't be used, or null. */
export function webhookUrlProblem(raw: string): string | null {
  let u: URL;
  try { u = new URL(raw); } catch { return "Enter a full web address, starting with https://"; }
  if (u.username || u.password) return "Remove the user name and password from the address.";
  if (localAllowed() && ["localhost", "127.0.0.1"].includes(u.hostname) && ["http:", "https:"].includes(u.protocol)) return null;
  if (u.protocol !== "https:") return "Webhook URL must start with https://";
  const host = u.hostname.replace(/^\[|\]$/g, "");
  if (isIP(host) ? !isPublicAddress(host) : !host.includes(".")) return "Webhook URL must be a public web address.";
  return null;
}

/** Resolves the name and connects to that same address, so a name can't point somewhere private after being checked. */
const publicLookup: LookupFunction = (host, options, cb) => {
  dnsLookup(host, { ...options, all: true }, (err, found) => {
    if (err) return cb(err, "", 0);
    const ok = found.filter((a) => isPublicAddress(a.address));
    if (!ok.length) return cb(Object.assign(new Error("The address is not public"), { code: "EPRIVATE" }), "", 0);
    if (options.all) return (cb as unknown as (e: null, a: typeof ok) => void)(null, ok);
    cb(null, ok[0].address, ok[0].family);
  });
};

/** X-Gloma-Signature: t=<unix seconds>,v1=<HMAC-SHA256 of "<t>.<body>" with the signing secret, hex>. */
export const signature = (secret: string, body: string, now: Date) => {
  const t = Math.floor(now.getTime() / 1000);
  return `t=${t},v1=${createHmac("sha256", secret).update(`${t}.${body}`).digest("hex")}`;
};

export type PostResult = { status: number | null; error: string | null };
export type Post = (url: string, headers: Record<string, string>, body: string) => Promise<PostResult>;

/** Any 2xx answer within 10 seconds counts as received. Redirects are not followed. */
export const postWebhook: Post = (url, headers, body) => new Promise((resolve) => {
  const problem = webhookUrlProblem(url);
  if (problem) return resolve({ status: null, error: problem });
  const u = new URL(url);
  const local = localAllowed() && ["localhost", "127.0.0.1"].includes(u.hostname);
  const req = (u.protocol === "http:" ? http : https).request(u, {
    method: "POST", headers: { ...headers, "Content-Length": Buffer.byteLength(body) }, signal: AbortSignal.timeout(10_000), agent: false,
    ...(local ? {} : { lookup: publicLookup }),
  }, (res) => {
    const status = res.statusCode ?? 0;
    res.destroy(); // the answer's body doesn't matter
    resolve({ status, error: status >= 200 && status < 300 ? null : `The server answered ${status}` });
  });
  req.on("error", (e: NodeJS.ErrnoException) => resolve({ status: null, error: e.name === "TimeoutError" || e.name === "AbortError" ? "No answer within 10 seconds" : (e.code ?? e.message).slice(0, 200) }));
  req.end(body);
});
