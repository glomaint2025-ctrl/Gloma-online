import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { passedRobotCheck, robotSiteKey } from "@/server/auth/robot";

const says = (body: unknown) => vi.fn(async () => new Response(JSON.stringify(body))) as unknown as typeof fetch;

describe("the robot check on sign-in", () => {
  beforeEach(() => { vi.stubEnv("TURNSTILE_SITE_KEY", "site"); vi.stubEnv("TURNSTILE_SECRET_KEY", "secret"); vi.spyOn(console, "error").mockImplementation(() => {}); });
  afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); });

  it("is off until both keys are set", async () => {
    vi.stubEnv("TURNSTILE_SECRET_KEY", "");
    expect(robotSiteKey()).toBeNull();
    expect(await passedRobotCheck(null, says({ success: false }))).toBe(true);
  });
  it("refuses a missing token without asking Cloudflare", async () => {
    const f = says({ success: true });
    expect(await passedRobotCheck(null, f)).toBe(false);
    expect(await passedRobotCheck("x".repeat(3000), f)).toBe(false);
    expect(f).not.toHaveBeenCalled();
  });
  it("follows Cloudflare's answer", async () => {
    expect(await passedRobotCheck("t", says({ success: true }))).toBe(true);
    expect(await passedRobotCheck("t", says({ success: false, "error-codes": ["invalid-input-response"] }))).toBe(false);
    expect(await passedRobotCheck("t", says({ success: false, "error-codes": ["timeout-or-duplicate"] }))).toBe(false);
  });
  it("does not lock everyone out when Cloudflare or our key is broken", async () => {
    expect(await passedRobotCheck("t", says({ success: false, "error-codes": ["invalid-input-secret"] }))).toBe(true);
    expect(await passedRobotCheck("t", vi.fn(async () => { throw new Error("down"); }) as unknown as typeof fetch)).toBe(true);
  });
});
