import { describe, expect, it } from "vitest";

import {
  currentMonthlyCost,
  slicesCost,
  formatPercent,
  formatUsd,
} from "@/lib/engine/prices";
import type { EngineContext, WorkloadLine } from "@/lib/engine/types";
import { MODELS, type ModelId, type ProviderId } from "@/lib/pricing/models";

const ctx: EngineContext = { asOf: "2026-12-18", models: MODELS };

function line(
  provider: ProviderId,
  model: ModelId,
  requestsPerMonth: number,
  avgInputTokens: number,
  avgOutputTokens: number,
): WorkloadLine {
  return {
    provider,
    model,
    requestsPerMonth,
    avgInputTokens,
    avgOutputTokens,
    task: "chat",
    requirement: "good-enough",
    repeatedPrefixShare: 0,
    deferrableShare: 0,
  };
}

describe("currentMonthlyCost", () => {
  it("uses list prices", () => {
    const fable = line("anthropic", "claude-fable-5-2", 1000, 2000, 500);
    expect(currentMonthlyCost(fable, ctx)).toBeCloseTo(36, 9);
  });

  it("still bills input tokens when there is no output", () => {
    const sonnet = line("anthropic", "claude-sonnet-5-5", 1000, 2000, 0);
    expect(currentMonthlyCost(sonnet, ctx)).toBeCloseTo(4, 9);
  });

  it("uses the price period in effect on asOf", () => {
    const flash = line("google", "gemini-3.8-flash", 1000, 1000, 1000);
    expect(
      currentMonthlyCost(flash, { ...ctx, asOf: "2026-12-31" }),
    ).toBeCloseTo(4.5, 9);
    expect(
      currentMonthlyCost(flash, { ...ctx, asOf: "2027-01-01" }),
    ).toBeCloseTo(9, 9);
  });

  it("charges Gemini 4 Carbon cache writes from 12 January 2027", () => {
    const carbon: WorkloadLine = {
      ...line("google", "gemini-4-carbon", 1000, 2000, 0),
      repeatedPrefixShare: 0.5,
    };
    const cached = (asOf: string) =>
      slicesCost(
        [{ model: carbon.model, requests: 1000, cached: true, batched: false }],
        carbon,
        { ...ctx, asOf },
      );
    // $4 uncached + prefix: 90% reads at $0.20, 10% misses at $4, then $5.
    expect(cached("2027-01-11")).toBeCloseTo(4.58, 9);
    expect(cached("2027-01-12")).toBeCloseTo(4.68, 9);
    expect(currentMonthlyCost(carbon, { ...ctx, asOf: "2027-01-12" })).toBe(8);
  });

  it("applies long-context prices above the threshold only", () => {
    const astra = (input: number) =>
      line("openai", "gpt-6.3-astra", 1, input, 0);
    expect(currentMonthlyCost(astra(300_000), ctx)).toBeCloseTo(4.8, 9);
    expect(currentMonthlyCost(astra(272_000), ctx)).toBeCloseTo(2.176, 9);

    const haiku = line("anthropic", "claude-haiku-5-5", 1, 100_001, 0);
    expect(currentMonthlyCost(haiku, ctx)).toBeCloseTo(0.0500005, 12);
  });
});

describe("formatPercent", () => {
  it("rounds away floating-point noise", () => {
    expect(formatPercent(0.07)).toBe("7%");
    expect(formatPercent(0.29)).toBe("29%");
    expect(formatPercent(0.575)).toBe("57.5%");
    expect(formatPercent(1)).toBe("100%");
  });
});

describe("formatUsd", () => {
  it("shows whole dollars, or cents under $10", () => {
    expect(formatUsd(240)).toBe("$240");
    expect(formatUsd(1234.4)).toBe("$1,234");
    expect(formatUsd(4.5)).toBe("$4.50");
  });
});
