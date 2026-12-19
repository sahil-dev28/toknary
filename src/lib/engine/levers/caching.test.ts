import { describe, expect, it } from "vitest";

import { applyCaching } from "@/lib/engine/levers/caching";
import { currentSlice, slicesCost } from "@/lib/engine/prices";
import type { EngineContext, Slice, WorkloadLine } from "@/lib/engine/types";
import { MODELS, type ModelId } from "@/lib/pricing/models";

const ctx: EngineContext = { asOf: "2026-12-18", models: MODELS };

function line(model: ModelId, requestsPerMonth = 1000): WorkloadLine {
  const found = MODELS.find((m) => m.id === model);
  if (!found) throw new Error(model);
  return {
    provider: found.provider,
    model,
    requestsPerMonth,
    avgInputTokens: 2000,
    avgOutputTokens: 0,
    task: "chat",
    requirement: "cheapest-that-works",
    repeatedPrefixShare: 0.5,
    deferrableShare: 0,
  };
}

function run(l: WorkloadLine) {
  const before = [currentSlice(l)];
  const step = applyCaching(before, l, ctx);
  return {
    step,
    before: slicesCost(before, l, ctx),
    after: slicesCost(step.slices, l, ctx),
  };
}

describe("applyCaching", () => {
  it("write + read (Anthropic)", () => {
    const { step, before, after } = run(line("claude-sonnet-5-5"));
    expect(step.applied).toBe(true);
    expect(step.slices.every((s) => s.cached)).toBe(true);
    expect(before).toBeCloseTo(4, 9);
    expect(after).toBeCloseTo(2.34, 9);
    expect(before - after).toBeCloseTo(1.66, 9);
  });

  it("read + storage (Gemini 3.8 Flash)", () => {
    const { step, before, after } = run(line("gemini-3.8-flash"));
    expect(step.applied).toBe(true);
    expect(before).toBeCloseTo(1.5, 9);
    expect(after).toBeCloseTo(1.2575, 9);
    expect(before - after).toBeCloseTo(0.2425, 9);
  });

  it("skips storage-priced caching when traffic is too low to pay for it", () => {
    const low = line("gemini-3.8-flash", 10);
    const { step, before, after } = run(low);
    expect(step.applied).toBe(false);
    expect(after).toBe(before);
    expect(step.reason).toMatch(/storage/i);
  });

  it("decides per model: keeps caching only where it saves money", () => {
    // After routing a Gemini 4 Carbon line: 70 requests on Carbon (no storage
    // fee) and 30 easy ones on Flash-Lite ($1/hour storage per 1M tokens).
    const carbon: WorkloadLine = { ...line("gemini-4-carbon"), requestsPerMonth: 100 };
    const routed: Slice[] = [
      { model: "gemini-4-carbon", requests: 70, cached: false, batched: false },
      { model: "gemini-3.5-flash-lite", requests: 30, cached: false, batched: false },
    ];
    const step = applyCaching(routed, carbon, ctx);

    expect(step.applied).toBe(true);
    expect(step.slices).toEqual([
      { model: "gemini-4-carbon", requests: 70, cached: true, batched: false },
      { model: "gemini-3.5-flash-lite", requests: 30, cached: false, batched: false },
    ]);
    const before = slicesCost(routed, carbon, ctx);
    expect(before - slicesCost(step.slices, carbon, ctx)).toBeCloseTo(0.2394, 9);

    // Caching both at once would cost more than it saves (0.73 storage).
    const allCached = routed.map((s) => ({ ...s, cached: true }));
    expect(slicesCost(allCached, carbon, ctx)).toBeGreaterThan(before);
  });

  it("shows the prefix share as a clean percentage", () => {
    const l: WorkloadLine = { ...line("claude-sonnet-5-5"), repeatedPrefixShare: 0.07 };
    const { step } = run(l);
    expect(step.reason).toContain("repeated 7% of each prompt");
    expect(step.reason).toContain("90% of requests");
  });

  it("discount (Groq)", () => {
    const { step, before, after } = run(line("openai/gpt-oss-120b"));
    expect(step.applied).toBe(true);
    expect(before).toBeCloseTo(0.66, 9);
    expect(after).toBeCloseTo(0.5115, 9);
    expect(before - after).toBeCloseTo(0.1485, 9);
  });

  it("none (Mistral Small 4)", () => {
    const { step, before, after } = run(line("mistral-small-2603"));
    expect(step.applied).toBe(false);
    expect(before - after).toBe(0);
    expect(step.reason).toMatch(/caching/i);
  });

  it("does nothing without a repeated prefix", () => {
    const noPrefix: WorkloadLine = {
      ...line("claude-sonnet-5-5"),
      repeatedPrefixShare: 0,
    };
    const { step } = run(noPrefix);
    expect(step.applied).toBe(false);
    expect(step.reason).toMatch(/no repeated prefix/i);
  });
});
