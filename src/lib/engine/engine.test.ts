import { describe, expect, it } from "vitest";

import { ASSUMPTION_NOTES } from "@/lib/engine/assumptions";
import { analyse } from "@/lib/engine";
import type { WorkloadLine } from "@/lib/engine/types";
import { MODELS, type ModelId } from "@/lib/pricing/models";
import type { QualityRequirement, TaskType } from "@/lib/tiers/tiers";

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
    expect(report.verdict).toBe("already-efficient");
    expect(report.totals.monthlySavings).toBeCloseTo(35.55, 9);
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
});
