import { describe, expect, it } from "vitest";

import { committedCapacity } from "@/lib/engine/levers/committed";

describe("committedCapacity", () => {
  it("takes 20% off when $1,000+/month is left", () => {
    const result = committedCapacity(5000);
    expect(result.applies).toBe(true);
    expect(result.monthlySaving).toBeCloseTo(1000, 9);
    expect(result.annualSaving).toBeCloseTo(12000, 9);
    expect(result.reason).toMatch(/assum/i);
  });

  it("applies at exactly $1,000/month", () => {
    const result = committedCapacity(1000);
    expect(result.applies).toBe(true);
    expect(result.monthlySaving).toBeCloseTo(200, 9);
  });

  it("is not offered below $1,000/month", () => {
    const result = committedCapacity(999.99);
    expect(result.applies).toBe(false);
    expect(result.monthlySaving).toBe(0);
    expect(result.annualSaving).toBe(0);
    expect(result.reason).toMatch(/1,000/);
  });

  it("is always labelled as an assumption", () => {
    for (const amount of [0, 999.99, 1000, 5000]) {
      const result = committedCapacity(amount);
      expect(result.isAssumption).toBe(true);
      expect(result.reason.trim()).not.toBe("");
    }
  });
});
