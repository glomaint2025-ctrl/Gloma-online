import { afterEach, describe, expect, it, vi } from "vitest";
import { appUrl, emailFrom } from "@/server/env";

afterEach(() => vi.unstubAllEnvs());

describe("public app URL", () => {
  it("uses the Vercel production domain instead of a localhost build-time URL", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("VERCEL_ENV", "production");
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "gloma-online.vercel.app");
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "http://localhost:3100");
    vi.stubEnv("APP_URL", "");

    expect(appUrl()).toBe("https://gloma-online.vercel.app");
  });

  it("uses the deployment host for preview emails", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("VERCEL_ENV", "preview");
    vi.stubEnv("VERCEL_URL", "gloma-online-feature.vercel.app");
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "http://localhost:3100");
    vi.stubEnv("APP_URL", "");

    expect(appUrl()).toBe("https://gloma-online-feature.vercel.app");
  });

  it("rejects localhost as a production email origin", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("VERCEL_ENV", "");
    vi.stubEnv("VERCEL_URL", "");
    vi.stubEnv("APP_URL", "http://localhost:3100");

    expect(() => appUrl()).toThrow(/HTTPS|public website address/);
  });
});

describe("email sender", () => {
  it.each([["Smarttime <a@b.lk>"], ["a@b.lk"], ["Gloma Online <a@b.lk>"]])("always shows Gloma Online (%s)", (from) => {
    vi.stubEnv("EMAIL_FROM", from);
    expect(emailFrom()).toBe("Gloma Online <a@b.lk>");
  });
});
