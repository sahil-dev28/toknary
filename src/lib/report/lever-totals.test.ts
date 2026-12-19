import { describe, expect, it } from "vitest";

import { analyse, type WorkloadLine } from "@/lib/engine";
import { leverTotals } from "@/lib/report/lever-totals";

const asOf = "2026-12-19";

const line: WorkloadLine = {
  provider: "anthropic",
  model: "claude-fable-5-2",
  requestsPerMonth: 10_000,
  avgInputTokens: 2000,
  avgOutputTokens: 500,
  task: "chat",
  requirement: "good-enough",
  repeatedPrefixShare: 0.4,
  deferrableShare: 0.2,
};

describe("leverTotals", () => {
  it("adds each lever up across lines, in lever order", () => {
    const report = analyse([line, { ...line, requestsPerMonth: 30_000 }], {
      asOf,
    });
    const totals = leverTotals(report);
    expect(totals.map((total) => total.lever)).toEqual([
      "downgrade",
      "routing",
      "caching",
      "batch",
    ]);
    const [first, second] = report.lines;
    totals.forEach((total, index) => {
      expect(total.monthlySaving).toBeCloseTo(
        first.levers[index].monthlySaving + second.levers[index].monthlySaving,
        9,
      );
    });
  });

  it("adds up to the headline savings", () => {
    const report = analyse([line], { asOf });
    const sum = leverTotals(report).reduce((s, t) => s + t.monthlySaving, 0);
    expect(sum).toBeGreaterThan(0);
    expect(sum).toBeCloseTo(report.totals.monthlySavings, 9);
  });

  it("makes the biggest lever a full bar and the rest relative to it", () => {
    const totals = leverTotals(analyse([line], { asOf }));
    const biggest = Math.max(...totals.map((total) => total.monthlySaving));
    expect(Math.max(...totals.map((total) => total.barShare))).toBe(1);
    for (const total of totals) {
      expect(total.barShare).toBeCloseTo(total.monthlySaving / biggest, 9);
    }
  });

  it("has empty bars, not NaN, when nothing saves money", () => {
    const totals = leverTotals(
      analyse([{ ...line, requestsPerMonth: 0 }], { asOf }),
    );
    expect(totals.map((total) => total.barShare)).toEqual([0, 0, 0, 0]);
  });
});
