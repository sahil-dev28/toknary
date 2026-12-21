import { describe, expect, it } from "vitest";

import { previewText } from "@/lib/reports/preview";
import { viewReport } from "@/lib/reports/view";
import { exampleLine, parseWorkload } from "@/lib/workload/schema";

function reportWith(requestsPerMonth: number) {
  const form = parseWorkload([exampleLine()]);
  if (!form.ok) throw new Error("The example must be valid");
  const lines = form.lines.map((line) => ({ ...line, requestsPerMonth }));
  return viewReport({ lines, madeOn: "2026-12-21" }).report;
}

describe("previewText", () => {
  it("puts the yearly saving first", () => {
    const report = reportWith(400_000);
    const text = previewText(report);
    expect(text.figure).toBe("$31,050");
    expect(text.label).toBe("could be saved per year on LLM APIs");
    expect(text.detail).toBe("$3,600/month today, $1,013/month after the changes");
  });

  it("never shows a big $0", () => {
    const text = previewText(reportWith(0));
    expect(text.figure).toBe("Already efficient");
    expect(text.figure).not.toContain("$0");
  });

  it("calls a small saving small", () => {
    const report = reportWith(1_000);
    expect(report.verdict).toBe("small-savings");
    const text = previewText(report);
    expect(text.figure).toBe("Little to save");
    expect(text.detail).toMatch(/^Under \$50\/month of savings/);
  });

  it("has a plain text version for screen readers and alt text", () => {
    expect(previewText(reportWith(400_000)).alt).toBe(
      "$31,050 could be saved per year on LLM APIs. $3,600/month today, $1,013/month after the changes.",
    );
  });
});
