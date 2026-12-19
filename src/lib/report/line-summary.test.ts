import { describe, expect, it } from "vitest";

import { analyse, type WorkloadLine } from "@/lib/engine";
import { costDifference, summariseLine } from "@/lib/report/line-summary";

function summary(overrides: Partial<WorkloadLine>) {
  const line: WorkloadLine = {
    provider: "anthropic",
    model: "claude-fable-5-2",
    requestsPerMonth: 10_000,
    avgInputTokens: 2000,
    avgOutputTokens: 500,
    task: "code-generation",
    requirement: "good-enough",
    repeatedPrefixShare: 0,
    deferrableShare: 0,
    ...overrides,
  };
  const [result] = analyse([line], { asOf: "2026-12-19" }).lines;
  return { result, ...summariseLine(result) };
}

describe("summariseLine", () => {
  it("names the new model and the extras that apply", () => {
    const { changed, models, extras } = summary({
      repeatedPrefixShare: 0.5,
      deferrableShare: 0.2,
    });
    expect(changed).toBe(true);
    expect(models).toEqual([{ name: "Claude Haiku 5.5", share: 1 }]);
    expect(extras).toEqual(["prompt caching", "batch for 20% of requests"]);
  });

  it("shows each model's share after routing, batched or not", () => {
    const { result, models, extras } = summary({
      model: "claude-sonnet-5-5",
      task: "chat",
      deferrableShare: 0.2,
    });
    expect(result.levers[1].applied).toBe(true);
    expect(models).toHaveLength(2);
    expect(models[0].share).toBeCloseTo(0.7, 9);
    expect(models[1].share).toBeCloseTo(0.3, 9);
    expect(extras).toEqual(["batch for 20% of requests"]);
  });

  it("says nothing changes when no lever applies", () => {
    const { changed, models, extras } = summary({
      provider: "mistral",
      model: "ministral-3b-2512",
      task: "classification-extraction",
      requirement: "cheapest-that-works",
    });
    expect(changed).toBe(false);
    expect(models).toEqual([{ name: "Ministral 3 (3B)", share: 1 }]);
    expect(extras).toEqual([]);
  });

  it("copes with no traffic", () => {
    const { changed, models } = summary({ requestsPerMonth: 0 });
    expect(changed).toBe(false);
    expect(models).toEqual([{ name: "Claude Fable 5.2", share: 1 }]);
  });

  it("knows when the current model is below the requested tier", () => {
    expect(summary({}).belowRequestedTier).toBe(false);
    const ministral = summary({
      provider: "mistral",
      model: "ministral-3b-2512",
      task: "rag-qa",
      requirement: "must-stay-frontier",
    });
    expect(ministral.belowRequestedTier).toBe(true);
    expect(ministral.currentTier).toBe("basic");
  });
});

describe("costDifference", () => {
  it("compares an option with today's cost in words", () => {
    expect(costDifference(24, 90)).toBe("$66 less than now");
    expect(costDifference(92.5, 90)).toBe("$2.50 more than now");
    expect(costDifference(90.004, 90)).toBe("same as now");
  });
});
