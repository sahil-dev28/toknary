import { describe, expect, it } from "vitest";

import { applyBatch } from "@/lib/engine/levers/batch";
import { slicesCost } from "@/lib/engine/prices";
import type { EngineContext, Slice, WorkloadLine } from "@/lib/engine/types";
import { MODELS, type ModelId } from "@/lib/pricing/models";

const ctx: EngineContext = { asOf: "2026-12-18", models: MODELS };

function line(
  model: ModelId,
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
    task: "chat",
    requirement: "cheapest-that-works",
    repeatedPrefixShare: 0,
    deferrableShare: 0.4,
    ...overrides,
  };
}

function slice(model: ModelId, cached = false): Slice {
  return { model, requests: 1000, cached, batched: false };
}

function run(l: WorkloadLine, before: Slice[]) {
  const step = applyBatch(before, l, ctx);
  return {
    step,
    before: slicesCost(before, l, ctx),
    after: slicesCost(step.slices, l, ctx),
  };
}

describe("applyBatch", () => {
  it("batch prices (Anthropic)", () => {
    const { step, before, after } = run(line("claude-sonnet-5-5"), [
      slice("claude-sonnet-5-5"),
    ]);
    expect(step.applied).toBe(true);
    expect(step.slices).toEqual([
      { model: "claude-sonnet-5-5", requests: 600, cached: false, batched: false },
      { model: "claude-sonnet-5-5", requests: 400, cached: false, batched: true },
    ]);
    expect(before).toBeCloseTo(9, 9);
    expect(after).toBeCloseTo(7.2, 9);
  });

  it("stacks batch with caching on the cached prefix (Anthropic)", () => {
    const l = line("claude-sonnet-5-5", {
      avgOutputTokens: 0,
      repeatedPrefixShare: 0.5,
      deferrableShare: 1,
    });
    const { step, before, after } = run(l, [slice("claude-sonnet-5-5", true)]);
    expect(step.applied).toBe(true);
    expect(step.slices.every((s) => s.batched && s.cached)).toBe(true);
    expect(before).toBeCloseTo(2.34, 9);
    // Half of everything: cache reads, cache writes and the uncached rest.
    expect(after).toBeCloseTo(1.17, 9);
  });

  it("stacks on long-context prices too (Anthropic)", () => {
    const l = line("claude-haiku-5-5", {
      avgInputTokens: 200_000,
      repeatedPrefixShare: 0.5,
      deferrableShare: 1,
    });
    const { before, after } = run(l, [slice("claude-haiku-5-5", true)]);
    expect(after).toBeCloseTo(before / 2, 9);
  });

  it("keeps the cache price where stacking isn't confirmed (OpenAI)", () => {
    const l = line("gpt-6.1-terra", {
      avgOutputTokens: 0,
      repeatedPrefixShare: 0.5,
      deferrableShare: 1,
    });
    const { step, before, after } = run(l, [slice("gpt-6.1-terra", true)]);
    expect(step.applied).toBe(true);
    expect(step.slices.every((s) => s.batched && s.cached)).toBe(true);
    expect(before).toBeCloseTo(1.17, 9);
    expect(after).toBeCloseTo(0.67, 9);
  });

  it("discount (Mistral)", () => {
    const { step, before, after } = run(line("ministral-3b-2512"), [
      slice("ministral-3b-2512"),
    ]);
    expect(step.applied).toBe(true);
    expect(before).toBeCloseTo(0.25, 9);
    expect(after).toBeCloseTo(0.2, 9);
    expect(before - after).toBeCloseTo(0.05, 9);
  });

  it("drops caching where batch doesn't stack with it (Groq)", () => {
    const l = line("openai/gpt-oss-120b", {
      avgOutputTokens: 0,
      repeatedPrefixShare: 0.5,
      deferrableShare: 1,
    });
    const { step, before, after } = run(l, [slice("openai/gpt-oss-120b", true)]);
    expect(step.applied).toBe(true);
    expect(step.slices).toEqual([
      { model: "openai/gpt-oss-120b", requests: 1000, cached: false, batched: true },
    ]);
    expect(before).toBeCloseTo(0.5115, 9);
    expect(after).toBeCloseTo(0.33, 9);
    expect(before - after).toBeCloseTo(0.1815, 9);
  });

  it("shows the deferrable share as a clean percentage", () => {
    const { step } = run(line("claude-sonnet-5-5", { deferrableShare: 0.29 }), [
      slice("claude-sonnet-5-5"),
    ]);
    expect(step.reason).toContain("the 29% of requests");
  });

  it("no batch (DeepSeek)", () => {
    const before = [slice("deepseek-v4-pro")];
    const { step } = run(line("deepseek-v4-pro"), before);
    expect(step.applied).toBe(false);
    expect(step.slices).toEqual(before);
    expect(step.reason).toMatch(/batch/i);
  });

  it("does nothing when no requests can wait", () => {
    const before = [slice("claude-sonnet-5-5")];
    const { step } = run(
      line("claude-sonnet-5-5", { deferrableShare: 0 }),
      before,
    );
    expect(step.applied).toBe(false);
    expect(step.slices).toEqual(before);
    expect(step.reason).toMatch(/wait/i);
  });
});
