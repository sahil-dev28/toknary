import { describe, expect, it } from "vitest";

import { ASSUMPTION_NOTES } from "@/lib/engine/assumptions";
import { analyse } from "@/lib/engine";
import type { WorkloadLine } from "@/lib/engine/types";
import { MODELS, type IsoDate, type ModelId } from "@/lib/pricing/models";
import type {
  KnownModel,
  QualityRequirement,
  TaskType,
} from "@/lib/tiers/tiers";

const asOf = "2026-12-18";

function line(
  model: ModelId,
  task: TaskType,
  requirement: QualityRequirement,
  overrides: Partial<WorkloadLine> = {},
): WorkloadLine {
  const found = MODELS.find((m) => m.id === model);
  if (!found) throw new Error(model);
  return {
    provider: found.provider,
    model,
    requestsPerMonth: 1000,
    avgInputTokens: 2000,
    avgOutputTokens: 500,
    task,
    requirement,
    repeatedPrefixShare: 0,
    deferrableShare: 0,
    ...overrides,
  };
}

const fableCode = line("claude-fable-5-2", "code-generation", "good-enough");
const ministralEasy = line(
  "ministral-3b-2512",
  "classification-extraction",
  "cheapest-that-works",
  { requestsPerMonth: 100_000, avgInputTokens: 500, avgOutputTokens: 100 },
);

describe("analyse", () => {
  it("lever savings add up to current minus optimised", () => {
    const report = analyse(
      [
        { ...fableCode, repeatedPrefixShare: 0.5, deferrableShare: 0.4 },
        line("claude-sonnet-5-5", "chat", "good-enough", {
          repeatedPrefixShare: 0.3,
          deferrableShare: 0.2,
        }),
        line("gemini-3.8-flash", "rag-qa", "cheapest-that-works", {
          repeatedPrefixShare: 0.6,
          deferrableShare: 0.5,
        }),
      ],
      { asOf },
    );
    let current = 0;
    let optimised = 0;
    for (const result of report.lines) {
      expect(result.levers.map((l) => l.lever)).toEqual([
        "downgrade",
        "routing",
        "caching",
        "batch",
      ]);
      const leverSum = result.levers.reduce((s, l) => s + l.monthlySaving, 0);
      expect(leverSum).toBeCloseTo(
        result.currentMonthly - result.optimisedMonthly,
        9,
      );
      for (const lever of result.levers) {
        expect(lever.monthlySaving).toBeGreaterThanOrEqual(0);
        expect(lever.reason.trim()).not.toBe("");
      }
      current += result.currentMonthly;
      optimised += result.optimisedMonthly;
    }
    expect(report.totals.currentMonthly).toBeCloseTo(current, 9);
    expect(report.totals.optimisedMonthly).toBeCloseTo(optimised, 9);
    expect(report.totals.monthlySavings).toBeCloseTo(current - optimised, 9);
    expect(report.totals.annualSavings).toBeCloseTo(
      (current - optimised) * 12,
      9,
    );
  });

  it("caching uses the new model's prices", () => {
    const report = analyse([{ ...fableCode, repeatedPrefixShare: 0.5 }], {
      asOf,
    });
    const [result] = report.lines;
    expect(result.slices.map((s) => s.model)).toEqual(["claude-haiku-5-5"]);
    const caching = result.levers.find((l) => l.lever === "caching");
    // Haiku's cache prices. With Fable's it would be $6.82.
    expect(caching?.monthlySaving).toBeCloseTo(0.0785, 9);
  });

  it("already efficient gives near-zero savings", () => {
    const report = analyse([ministralEasy], { asOf });
    expect(report.totals.currentMonthly).toBeCloseTo(6, 9);
    expect(report.totals.monthlySavings).toBeCloseTo(0, 9);
    expect(report.verdict).toBe("already-efficient");
    expect(report.committed.applies).toBe(false);
    expect(report.message).toBe("Your setup is already efficient.");
  });

  it("reports savings under $50 honestly", () => {
    const report = analyse([fableCode], { asOf });
    expect(report.verdict).toBe("small-savings");
    expect(report.totals.monthlySavings).toBeCloseTo(35.55, 9);
    expect(report.message).toBe(
      "You could save $36/month, but it may not be worth the work.",
    );
  });

  it("calls a setup efficient when it would save less than $1 a month", () => {
    const report = analyse([{ ...fableCode, requestsPerMonth: 28 }], { asOf });
    expect(report.totals.monthlySavings).toBeCloseTo(0.9954, 9);
    expect(report.verdict).toBe("already-efficient");
    expect(report.message).toBe("Your setup is already efficient.");
    expect(
      analyse([{ ...fableCode, requestsPerMonth: 29 }], { asOf }).verdict,
    ).toBe("small-savings");
  });

  it("mentions committed pricing when spend is high but efficient", () => {
    const report = analyse(
      [{ ...ministralEasy, requestsPerMonth: 20_000_000 }],
      { asOf },
    );
    expect(report.totals.currentMonthly).toBeCloseTo(1200, 9);
    expect(report.totals.monthlySavings).toBeCloseTo(0, 9);
    expect(report.committed.applies).toBe(true);
    expect(report.committed.monthlySaving).toBeCloseTo(240, 9);
    expect(report.message).toBe(
      "Your setup is already efficient. Meterline's committed pricing could still save you $240/month.",
    );
  });

  it("keeps the committed mention apart from the headline", () => {
    const efficient = analyse(
      [{ ...ministralEasy, requestsPerMonth: 20_000_000 }],
      { asOf },
    );
    expect(efficient.headline).toBe("Your setup is already efficient.");
    expect(efficient.committedMention).toBe(
      "Meterline's committed pricing could still save you $240/month.",
    );
    const small = analyse([fableCode], { asOf });
    expect(small.message).toBe(small.headline);
    expect(small.committedMention).toBeNull();
  });

  it("reports savings above $50", () => {
    const report = analyse([{ ...fableCode, requestsPerMonth: 10_000 }], {
      asOf,
    });
    expect(report.verdict).toBe("savings");
    expect(report.totals.monthlySavings).toBeCloseTo(355.5, 9);
    expect(report.message).toBe("You could save $356/month ($4,266/year).");
  });

  it("flags the current-cost assumption", () => {
    const report = analyse([fableCode], { asOf });
    expect(report.assumptions.currentCostExcludesCachingAndBatch).toBe(true);
    expect(report.assumptions.notes).toEqual(ASSUMPTION_NOTES);
    expect(report.asOf).toBe(asOf);
  });

  it("is deterministic", () => {
    const lines = [{ ...fableCode, repeatedPrefixShare: 0.5, deferrableShare: 0.4 }];
    expect(analyse(lines, { asOf })).toEqual(analyse(lines, { asOf }));
  });

  it("rejects bad input", () => {
    expect(() =>
      analyse([{ ...fableCode, provider: "openai" }], { asOf }),
    ).toThrow(/line 1/i);
    expect(() =>
      analyse([{ ...fableCode, deferrableShare: 1.5 }], { asOf }),
    ).toThrow(/deferrableShare/);
    expect(() =>
      analyse([{ ...fableCode, requestsPerMonth: -1 }], { asOf }),
    ).toThrow(/requestsPerMonth/);
    expect(() =>
      analyse([{ ...fableCode, avgInputTokens: Number.NaN }], { asOf }),
    ).toThrow(/avgInputTokens/);
  });

  it("handles empty and zero input", () => {
    const empty = analyse([], { asOf });
    expect(empty.totals).toEqual({
      currentMonthly: 0,
      optimisedMonthly: 0,
      monthlySavings: 0,
      annualSavings: 0,
    });
    expect(empty.verdict).toBe("already-efficient");
    expect(empty.committed.applies).toBe(false);

    const zero = analyse(
      [{ ...fableCode, requestsPerMonth: 0, repeatedPrefixShare: 0.5, deferrableShare: 0.5 }],
      { asOf },
    );
    expect(zero.totals.currentMonthly).toBe(0);
    expect(zero.totals.monthlySavings).toBe(0);
    for (const lever of zero.lines[0].levers) {
      expect(Number.isNaN(lever.monthlySaving)).toBe(false);
    }
    expect(zero.verdict).toBe("already-efficient");
  });

  it("is honest when the current model is deprecated and cheapest", () => {
    const models: KnownModel[] = MODELS.map((model) =>
      model.id === "claude-haiku-5-5"
        ? {
            ...model,
            deprecated: {
              sourceUrl: "https://example.com/deprecations",
              checkedAt: "2026-12-18",
            },
          }
        : model,
    );
    const haiku = line("claude-haiku-5-5", "code-generation", "good-enough", {
      repeatedPrefixShare: 0.5,
      deferrableShare: 0.4,
    });
    const [result] = analyse([haiku], { asOf, models }).lines;
    const [downgrade, , caching, batch] = result.levers;
    expect(downgrade.applied).toBe(false);
    expect(downgrade.monthlySaving).toBe(0);
    expect(downgrade.reason).toBe(
      "Claude Haiku 5.5 is deprecated. The cheapest allowed replacement for code generation is GPT-6.1 Terra, which costs $4.05/month more at list price.",
    );
    expect(caching.applied).toBe(true);
    expect(caching.monthlySaving).toBeCloseTo(0.0785, 9);
    expect(batch.applied).toBe(true);
    expect(batch.monthlySaving).toBeGreaterThan(0);
    expect(result.slices.every((s) => s.model === "claude-haiku-5-5")).toBe(
      true,
    );
  });

  it("gives one reason and skips the levers when there is no traffic", () => {
    const [result] = analyse(
      [
        {
          ...fableCode,
          requestsPerMonth: 0,
          repeatedPrefixShare: 0.5,
          deferrableShare: 0.5,
        },
      ],
      { asOf },
    ).lines;
    expect(result.levers).toHaveLength(4);
    for (const lever of result.levers) {
      expect(lever.applied).toBe(false);
      expect(lever.monthlySaving).toBe(0);
      expect(lever.reason).toBe("No traffic, so there is nothing to save.");
    }
    expect(result.downgradeOptions).toEqual([]);
  });

  it("doesn't apply a lever that saves less than a cent", () => {
    const tiny = line("claude-haiku-5-5", "code-generation", "good-enough", {
      requestsPerMonth: 10,
      repeatedPrefixShare: 0.5,
    });
    const [result] = analyse([tiny], { asOf }).lines;
    const caching = result.levers[2];
    expect(caching.applied).toBe(false);
    expect(caching.monthlySaving).toBe(0);
    expect(caching.reason).toBe("Saves less than a cent a month.");
    expect(result.slices.some((s) => s.cached)).toBe(false);
    expect(result.optimisedMonthly).toBe(result.currentMonthly);
  });

  it("rejects an asOf that isn't a real YYYY-MM-DD date", () => {
    for (const bad of [
      "12/18/2026",
      "Jan 5 2027",
      "2026-1-5",
      "2026-13-01",
      "2026-02-30",
      "2026-12-18T00:00:00Z",
      "",
    ]) {
      expect(() => analyse([fableCode], { asOf: bad as IsoDate }), bad).toThrow(
        /asOf/,
      );
    }
    expect(() => analyse([fableCode], { asOf: "2028-02-29" })).not.toThrow();
  });
});
