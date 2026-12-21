import { describe, expect, it } from "vitest";

import { siteUrl } from "@/lib/site-url";

describe("siteUrl", () => {
  it("uses the production domain Vercel provides", () => {
    expect(siteUrl({ VERCEL_PROJECT_PRODUCTION_URL: "toknary.vercel.app" }).href).toBe(
      "https://toknary.vercel.app/",
    );
  });

  it("prefers an explicit SITE_URL", () => {
    expect(
      siteUrl({ SITE_URL: "https://example.com", VERCEL_PROJECT_PRODUCTION_URL: "x.vercel.app" }).href,
    ).toBe("https://example.com/");
  });

  it("falls back to localhost", () => {
    expect(siteUrl({}).href).toBe("http://localhost:3000/");
  });
});
