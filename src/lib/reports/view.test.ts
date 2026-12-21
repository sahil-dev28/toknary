import { describe, expect, it } from "vitest";

import { analyse } from "@/lib/engine";
import { pricingDate } from "@/lib/pricing/pricing-date";
import { reportTitle, viewReport } from "@/lib/reports/view";
import { exampleLine, parseWorkload } from "@/lib/workload/schema";

function lines() {
  const form = parseWorkload([exampleLine()]);
  if (!form.ok) throw new Error("The example must be valid");
  return form.lines;
}

describe("viewReport", () => {
  // The same numbers the visitor saw when they shared it.
  it("prices a saved report as of the day it was made", () => {
    const { report, priceChanges } = viewReport({ lines: lines(), madeOn: "2026-12-21" });
    expect(report).toEqual(analyse(lines(), { asOf: pricingDate("2026-12-21") }));
    expect(priceChanges.map((change) => change.from)).toContain("2027-01-01");
  });
});

describe("reportTitle", () => {
  it("leads with the yearly saving when there is one worth sharing", () => {
    const { report } = viewReport({ lines: lines(), madeOn: "2026-12-21" });
    expect(report.verdict).toBe("savings");
    expect(reportTitle(report)).toMatch(/^Save \$[\d,]+ a year on LLM APIs$/);
  });

  it("doesn't brag about a small or zero saving", () => {
    const tiny = lines().map((line) => ({ ...line, requestsPerMonth: 10 }));
    const { report } = viewReport({ lines: tiny, madeOn: "2026-12-21" });
    expect(report.verdict).not.toBe("savings");
    expect(reportTitle(report)).toBe("An LLM API bill, checked");
  });
});
