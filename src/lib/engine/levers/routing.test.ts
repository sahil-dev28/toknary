import { describe, expect, it } from "vitest";

import { applyRouting } from "@/lib/engine/levers/routing";
import { currentSlice, slicesCost } from "@/lib/engine/prices";
import type { EngineContext, Slice, WorkloadLine } from "@/lib/engine/types";
import { MODELS } from "@/lib/pricing/models";
import type { KnownModel } from "@/lib/tiers/tiers";

const ctx: EngineContext = { asOf: "2026-12-18", models: MODELS };

const sonnetChat: WorkloadLine = {
  provider: "anthropic",
  model: "claude-sonnet-5-5",
  requestsPerMonth: 1000,
  avgInputTokens: 2000,
  avgOutputTokens: 500,
  task: "chat",
  requirement: "good-enough",
  repeatedPrefixShare: 0,
  deferrableShare: 0,
};

function slice(model: Slice["model"], requests = 1000): Slice {
  return { model, requests, cached: false, batched: false };
}

describe("applyRouting", () => {
  it("routes 30% of requests to the provider's small model", () => {
    const before = [currentSlice(sonnetChat)];
    const step = applyRouting(before, sonnetChat, ctx);
    expect(step.applied).toBe(true);
    expect(step.slices).toEqual([
      slice("claude-sonnet-5-5", 700),
      slice("claude-haiku-5-5", 300),
    ]);
    const saving =
      slicesCost(before, sonnetChat, ctx) -
      slicesCost(step.slices, sonnetChat, ctx);
    expect(saving).toBeCloseTo(2.565, 9);
    expect(step.reason).toContain("Claude Haiku 5.5");
  });

  it("uses the new provider after a downgrade", () => {
    const fableLine: WorkloadLine = {
      ...sonnetChat,
      model: "claude-fable-5-2",
    };
    const step = applyRouting([slice("gpt-6.2-sol")], fableLine, ctx);
    expect(step.slices).toEqual([
      slice("gpt-6.2-sol", 700),
      slice("gpt-6-luna", 300),
    ]);
  });

  it('skips "must stay frontier"', () => {
    const strict: WorkloadLine = {
      ...sonnetChat,
      requirement: "must-stay-frontier",
    };
    const before = [currentSlice(strict)];
    const step = applyRouting(before, strict, ctx);
    expect(step.applied).toBe(false);
    expect(step.slices).toEqual(before);
    expect(step.reason).toMatch(/frontier/i);
  });

  it("skips when already on the small model", () => {
    const before = [slice("claude-haiku-5-5")];
    const step = applyRouting(before, sonnetChat, ctx);
    expect(step.applied).toBe(false);
    expect(step.slices).toEqual(before);
  });

  it("skips when the small model is deprecated", () => {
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
    const before = [currentSlice(sonnetChat)];
    const step = applyRouting(before, sonnetChat, { ...ctx, models });
    expect(step.applied).toBe(false);
    expect(step.slices).toEqual(before);
  });
});
