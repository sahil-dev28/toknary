import { describe, expect, it } from "vitest";

import { MAX_AMOUNT, MAX_LINES, workloadLinesSchema } from "@/lib/workload/line";
import { exampleLine, parseWorkload } from "@/lib/workload/schema";

const LINE = {
  provider: "anthropic",
  model: "claude-sonnet-5-5",
  requestsPerMonth: 10_000,
  avgInputTokens: 2_000,
  avgOutputTokens: 500,
  task: "chat",
  requirement: "good-enough",
  repeatedPrefixShare: 0.4,
  deferrableShare: 0.2,
};

const accepts = (lines: unknown) => workloadLinesSchema.safeParse(lines).success;

describe("workloadLinesSchema", () => {
  it("accepts what the form produces, unchanged", () => {
    const form = parseWorkload([exampleLine()]);
    if (!form.ok) throw new Error("The example must be valid");
    expect(workloadLinesSchema.parse(form.lines)).toEqual(form.lines);
    expect(form.lines).toEqual([LINE]);
  });

  // The AI's note can repeat private text, and reports are public.
  it("drops everything that isn't part of a workload", () => {
    const parsed = workloadLinesSchema.parse([
      { ...LINE, note: "Bot for Acme Corp", email: "a@example.com", monthlySavings: 1e6 },
    ]);
    expect(parsed).toEqual([LINE]);
  });

  it("limits the number of workloads", () => {
    expect(accepts([])).toBe(false);
    expect(accepts(Array(MAX_LINES).fill(LINE))).toBe(true);
    expect(accepts(Array(MAX_LINES + 1).fill(LINE))).toBe(false);
  });

  it.each([
    ["an unknown model", { model: "gpt-2" }],
    ["a model from another provider", { provider: "openai" }],
    ["an unknown task", { task: "poetry" }],
    ["an unknown requirement", { requirement: "whatever" }],
    ["a negative amount", { requestsPerMonth: -1 }],
    ["a huge amount", { avgInputTokens: MAX_AMOUNT + 1 }],
    ["text instead of a number", { avgOutputTokens: "500" }],
    ["a share above 1", { repeatedPrefixShare: 1.01 }],
    ["a share below 0", { deferrableShare: -0.01 }],
    ["a missing field", { requestsPerMonth: undefined }],
  ])("rejects %s", (_, change) => {
    expect(accepts([{ ...LINE, ...change }])).toBe(false);
  });
});
