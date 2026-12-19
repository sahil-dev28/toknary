import { describe, expect, it } from "vitest";

import { analyse, type WorkloadLine } from "@/lib/engine";
import { showsMeterlineBox } from "@/lib/report/offers";

/** Saves $35.55 a month per 1,000 requests by moving to Claude Haiku 5.5. */
function report(requestsPerMonth: number, overrides: Partial<WorkloadLine> = {}) {
  const line: WorkloadLine = {
    provider: "anthropic",
    model: "claude-fable-5-2",
    requestsPerMonth,
    avgInputTokens: 2000,
    avgOutputTokens: 500,
    task: "code-generation",
    requirement: "good-enough",
    repeatedPrefixShare: 0,
    deferrableShare: 0,
    ...overrides,
  };
  return analyse([line], { asOf: "2027-01-01" });
}

describe("showsMeterlineBox", () => {
  it("shows above $1,000 a month of savings, even without an estimate", () => {
    const result = report(30_000);
    expect(result.totals.monthlySavings).toBeCloseTo(1066.5, 9);
    expect(result.committed.applies).toBe(false);
    expect(showsMeterlineBox(result)).toBe(true);
  });

  it("stays hidden at $1,000 or less", () => {
    const result = report(28_000);
    expect(result.totals.monthlySavings).toBeCloseTo(995.4, 9);
    expect(showsMeterlineBox(result)).toBe(false);
  });

  it("stays hidden for an efficient setup with high spend", () => {
    const result = report(20_000_000, {
      provider: "mistral",
      model: "ministral-3b-2512",
      avgInputTokens: 500,
      avgOutputTokens: 100,
      task: "classification-extraction",
      requirement: "cheapest-that-works",
    });
    expect(result.committed.applies).toBe(true);
    expect(showsMeterlineBox(result)).toBe(false);
  });
});
