import { describe, expect, it } from "vitest";

import { addWorkloads } from "@/lib/intake/lines";
import type { IntakeWorkload } from "@/lib/intake/output";
import { createLine, editLine, exampleLine } from "@/lib/workload/schema";

const WORKLOAD: IntakeWorkload = {
  values: {
    model: "gpt-6.2-sol",
    requestsPerMonth: "40,000",
    avgInputTokens: "2,000",
    avgOutputTokens: "300",
    task: "chat",
    requirement: "good-enough",
    repeatedPrefixPercent: "50",
    deferrablePercent: "0",
  },
  guessed: ["model"],
  note: "GPT-4-class read as GPT-6.2 Sol.",
};

describe("addWorkloads", () => {
  it("replaces the untouched example", () => {
    const lines = addWorkloads([exampleLine()], [WORKLOAD, WORKLOAD]);
    expect(lines.map(({ id }) => id)).toEqual(["line-1", "line-2"]);
    expect(lines[0]).toEqual({
      id: "line-1",
      ...WORKLOAD.values,
      guessed: ["model"],
      note: WORKLOAD.note,
    });
  });

  it("keeps the user's own workloads and adds below them", () => {
    const own = editLine(exampleLine(), "requestsPerMonth", "77");
    const second = createLine([own]);
    const lines = addWorkloads([own, second], [WORKLOAD]);
    expect(lines.slice(0, 2)).toEqual([own, second]);
    expect(lines[2].id).toBe("line-3");
  });

  it("leaves out the note when nothing was guessed", () => {
    const [line] = addWorkloads([exampleLine()], [{ ...WORKLOAD, guessed: [] }]);
    expect(line.guessed).toBeUndefined();
    expect(line.note).toBeUndefined();
  });
});
