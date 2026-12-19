import { describe, expect, it } from "vitest";

import { analyse, type WorkloadLine } from "@/lib/engine";
import { MODELS } from "@/lib/pricing/models";
import {
  announcedChanges,
  describeChanges,
  pricingDate,
} from "@/lib/pricing/pricing-date";
import type { KnownModel } from "@/lib/tiers/tiers";

/** The real models, with made-up later prices for some of them. */
function withPeriods(
  periods: Partial<Record<KnownModel["id"], { from: string; input: number }[]>>,
): KnownModel[] {
  return MODELS.map((model: KnownModel) => {
    const [first] = model.prices;
    return {
      ...model,
      prices: [
        first,
        ...(periods[model.id] ?? []).map(({ from, input }) => ({
          ...first,
          effectiveFrom: from,
          input,
        })),
      ],
    };
  });
}

describe("pricingDate", () => {
  it("uses the last change announced: Gemini 4 Carbon on 12 January 2027", () => {
    expect(pricingDate("2026-12-19")).toBe("2027-01-12");
  });

  it("uses today once every announced change is in effect", () => {
    expect(pricingDate("2027-01-12")).toBe("2027-01-12");
    expect(pricingDate("2027-03-10")).toBe("2027-03-10");
  });

  it("uses today when nothing is announced", () => {
    expect(pricingDate("2026-12-19", withPeriods({}))).toBe("2026-12-19");
  });

  it("picks the latest change within 12 months and ignores later ones", () => {
    const models = withPeriods({
      "gpt-6-luna": [{ from: "2027-02-01", input: 1 }],
      "claude-opus-5-5": [
        { from: "2027-12-19", input: 5 },
        { from: "2027-12-20", input: 6 },
      ],
    });
    expect(pricingDate("2026-12-19", models)).toBe("2027-12-19");
  });

  it("keeps the advice and the yearly figure the same across the change", () => {
    const line: WorkloadLine = {
      provider: "anthropic",
      model: "claude-sonnet-5-5",
      requestsPerMonth: 10_000,
      avgInputTokens: 2000,
      avgOutputTokens: 500,
      task: "chat",
      requirement: "good-enough",
      repeatedPrefixShare: 0.4,
      deferrableShare: 0.2,
    };
    const before = analyse([line], { asOf: pricingDate("2026-12-19") });
    const after = analyse([line], { asOf: pricingDate("2027-01-12") });
    expect(before).toEqual(after);
    expect(before.lines[0].slices[0].model).toBe("gpt-6.1-terra");
  });
});

describe("announcedChanges", () => {
  it("says which model changes, when and how", () => {
    const changes = announcedChanges("2026-12-19");
    expect(changes.map((change) => [change.model, change.kind])).toEqual([
      ["gemini-4-carbon", "cache"],
      ["gemini-3.8-flash", "doubles"],
    ]);
    expect(describeChanges(changes)).toBe(
      "Prices include announced changes: Gemini 3.8 Flash doubles on 1 January 2027; Gemini 4 Carbon's cache prices change on 12 January 2027.",
    );
  });

  it("is empty once every change is in effect", () => {
    expect(announcedChanges("2027-01-12")).toEqual([]);
  });

  it("describes changes that aren't a doubling, and several at once", () => {
    const models = withPeriods({
      "gpt-6-luna": [{ from: "2027-02-01", input: 0.15 }],
      "claude-opus-5-5": [{ from: "2027-03-01", input: 3 }],
    });
    expect(describeChanges(announcedChanges("2026-12-19", models))).toBe(
      "Prices include announced changes: GPT-6 Luna changes on 1 February 2027; Claude Opus 5.5 changes on 1 March 2027.",
    );
  });
});
