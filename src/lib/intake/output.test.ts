import { describe, expect, it } from "vitest";

import { MAX_WORKLOADS, parseIntakeOutput } from "@/lib/intake/output";
import { parseWorkload } from "@/lib/workload/schema";

const stated = <T>(value: T) => ({ value, source: "stated" });
const guessed = <T>(value: T) => ({ value, source: "guessed" });

const SUPPORT_BOT = {
  model: guessed("gpt-6.2-sol"),
  requestsPerMonth: stated(40_000),
  avgInputTokens: guessed(3_000),
  avgOutputTokens: guessed(300),
  task: stated("chat"),
  requirement: guessed("good-enough"),
  repeatedPrefixPercent: guessed(60),
  deferrablePercent: guessed(0),
  note: "GPT-4-class read as GPT-6.2 Sol, change it if you use a different model.",
};

const NIGHTLY_TAGGING = {
  ...SUPPORT_BOT,
  requestsPerMonth: guessed(6_000_000),
  task: stated("classification-extraction"),
  deferrablePercent: guessed(100),
  note: "200,000 tickets a night × 30 nights = 6,000,000 a month.",
};

const output = (...workloads: unknown[]) => JSON.stringify({ workloads });

const INVALID = { ok: false, reason: "invalid" };

const DESCRIPTION =
  "A support bot on GPT-4-class models, 40k chats a month, and a nightly job that tags 200k tickets.";

const parse = (answer: string, description = DESCRIPTION) =>
  parseIntakeOutput(answer, description);

describe("parseIntakeOutput", () => {
  it("turns valid output into form lines and lists the guessed fields", () => {
    const result = parse(output(SUPPORT_BOT, NIGHTLY_TAGGING));

    if (!result.ok) throw new Error("Expected valid output");
    expect(result.workloads).toHaveLength(2);
    expect(result.workloads[0]).toEqual({
      values: {
        model: "gpt-6.2-sol",
        requestsPerMonth: "40,000",
        avgInputTokens: "3,000",
        avgOutputTokens: "300",
        task: "chat",
        requirement: "good-enough",
        repeatedPrefixPercent: "60",
        deferrablePercent: "0",
      },
      guessed: [
        "model",
        "avgInputTokens",
        "avgOutputTokens",
        "requirement",
        "repeatedPrefixPercent",
        "deferrablePercent",
      ],
      note: SUPPORT_BOT.note,
    });
    expect(result.workloads[1].values.requestsPerMonth).toBe("6,000,000");
  });

  it("returns lines the form accepts as they are", () => {
    const result = parse(output(SUPPORT_BOT, NIGHTLY_TAGGING));

    if (!result.ok) throw new Error("Expected valid output");
    const lines = result.workloads.map(({ values }, index) => ({
      id: `line-${index + 1}`,
      ...values,
    }));
    expect(parseWorkload(lines).ok).toBe(true);
  });

  it.each([
    ["text that is not JSON", "Sure! Here are your workloads:"],
    ["cut-off JSON", output(SUPPORT_BOT).slice(0, -20)],
    ["JSON of the wrong shape", JSON.stringify([SUPPORT_BOT])],
    ["a missing field", output({ ...SUPPORT_BOT, task: undefined })],
    ["a number sent as text", output({ ...SUPPORT_BOT, avgInputTokens: stated("3k") })],
    ["an unknown source", output({ ...SUPPORT_BOT, task: { value: "chat", source: "sure" } })],
  ])("rejects %s", (_, text) => {
    expect(parse(text)).toEqual(INVALID);
  });

  it.each([
    ["negative requests", { requestsPerMonth: stated(-1) }],
    ["negative tokens", { avgOutputTokens: stated(-300) }],
    ["a percentage over 100", { repeatedPrefixPercent: stated(140) }],
    ["a percentage below 0", { deferrablePercent: stated(-5) }],
  ])("rejects %s", (_, change) => {
    expect(parse(output({ ...SUPPORT_BOT, ...change }))).toEqual(INVALID);
  });

  it.each([
    ["model", { model: stated("gpt-4o") }],
    ["task", { task: stated("translation") }],
    ["quality requirement", { requirement: stated("best") }],
  ])("rejects an unknown %s", (_, change) => {
    expect(parse(output({ ...SUPPORT_BOT, ...change }))).toEqual(INVALID);
  });

  it("rejects everything when only one workload is bad", () => {
    const bad = { ...SUPPORT_BOT, model: stated("gpt-4o") };
    expect(parse(output(SUPPORT_BOT, bad))).toEqual(INVALID);
  });

  it("limits how many workloads one answer can add", () => {
    const many = (count: number) => output(...Array(count).fill(SUPPORT_BOT));
    expect(parse(many(MAX_WORKLOADS)).ok).toBe(true);
    expect(parse(many(MAX_WORKLOADS + 1))).toEqual(INVALID);
  });

  it("says when the description held no workload", () => {
    expect(parse(output())).toEqual({
      ok: false,
      reason: "nothing-found",
    });
  });

  it("shortens a long note instead of rejecting the answer", () => {
    const result = parse(output({ ...SUPPORT_BOT, note: "a".repeat(900) }));

    if (!result.ok) throw new Error("Expected valid output");
    expect(result.workloads[0].note.length).toBeLessThanOrEqual(200);
  });

  it("marks a number as guessed when the user never wrote it", () => {
    const claimed = { ...NIGHTLY_TAGGING, requestsPerMonth: stated(6_000_000) };
    const result = parse(output(claimed));

    if (!result.ok) throw new Error("Expected valid output");
    expect(result.workloads[0].guessed).toContain("requestsPerMonth");
  });

  it.each([
    ["40k chats", 40_000],
    ["40K chats", 40_000],
    ["40,000 chats", 40_000],
    ["40000 chats", 40_000],
    ["1.5M chats", 1_500_000],
    ["1.5 million chats", 1_500_000],
    ["3 thousand chats", 3_000],
  ])("keeps a number from the text as stated: %s", (description, value) => {
    const workload = { ...SUPPORT_BOT, requestsPerMonth: stated(value) };
    const result = parse(output(workload), description);

    if (!result.ok) throw new Error("Expected valid output");
    expect(result.workloads[0].guessed).not.toContain("requestsPerMonth");
  });
});
