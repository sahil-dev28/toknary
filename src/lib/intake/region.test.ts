import { describe, expect, it } from "vitest";

import { PAID_TIER_ONLY_COUNTRIES, needsPaidTier } from "@/lib/intake/region";

describe("needsPaidTier", () => {
  it.each(["DE", "FR", "GR", "IS", "LI", "NO", "CH", "GB", "RE"])("is true for %s", (country) => {
    expect(needsPaidTier(country)).toBe(true);
  });

  it.each(["US", "IN", "CA", "TR", "UA"])("is false for %s", (country) => {
    expect(needsPaidTier(country)).toBe(false);
  });

  it("ignores case and allows a missing country", () => {
    expect(needsPaidTier("de")).toBe(true);
    expect(needsPaidTier(null)).toBe(false);
    expect(needsPaidTier("")).toBe(false);
  });

  it("holds two-letter codes only", () => {
    for (const code of PAID_TIER_ONLY_COUNTRIES) expect(code).toMatch(/^[A-Z]{2}$/);
  });
});
