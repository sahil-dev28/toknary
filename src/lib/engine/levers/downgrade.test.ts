import { describe, expect, it } from "vitest";

import { applyDowngrade } from "@/lib/engine/levers/downgrade";
import { currentSlice, slicesCost } from "@/lib/engine/prices";
import type { EngineContext, WorkloadLine } from "@/lib/engine/types";
import { MODELS, type ModelId } from "@/lib/pricing/models";
import {
  TASK_TYPES,
  TIERS,
  type KnownModel,
  type QualityRequirement,
  type TaskType,
} from "@/lib/tiers/tiers";

const ctx: EngineContext = { asOf: "2026-12-18", models: MODELS };

function line(
  model: ModelId,
  task: TaskType,
  requirement: QualityRequirement,
  models: readonly KnownModel[] = MODELS,
): WorkloadLine {
  const found = models.find((m) => m.id === model);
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
  };
}

function run(l: WorkloadLine, c: EngineContext = ctx) {
  const before = [currentSlice(l)];
  const step = applyDowngrade(before, l, c);
  const saving = slicesCost(before, l, c) - slicesCost(step.slices, l, c);
  return { step, saving };
}

const fableCode = line("claude-fable-5-2", "code-generation", "good-enough");

describe("applyDowngrade", () => {
  it("picks the cheapest allowed model", () => {
    const { step, saving } = run(fableCode);
    expect(step.applied).toBe(true);
    expect(step.slices).toEqual([
      {
        model: "claude-haiku-5-5",
        requests: 1000,
        cached: false,
        batched: false,
      },
    ]);
    expect(saving).toBeCloseTo(35.55, 9);
    expect(step.reason).toContain("Claude Haiku 5.5");
  });

  it("returns the 3 cheapest other options in order", () => {
    const { options } = run(fableCode).step;
    expect(options.map((o) => o.model)).toEqual([
      "claude-haiku-5-5",
      "gpt-6.1-terra",
      "gpt-6.2-sol",
    ]);
    expect(options[0].monthlyCost).toBeCloseTo(0.45, 9);
    expect(options[1].monthlyCost).toBeCloseTo(4.5, 9);
    expect(options[2].monthlyCost).toBeCloseTo(9, 9);
    expect(options.map((o) => o.tier)).toEqual(["good", "good", "good"]);
    for (const option of options) {
      expect(option.tradeOff.trim()).not.toBe("");
    }
    expect(options[0].tradeOff).toMatch(/same provider/i);
    expect(options[1].tradeOff).toMatch(/different provider/i);
  });

  it("never upgrades", () => {
    const ministral = line("ministral-3b-2512", "rag-qa", "must-stay-frontier");
    const { step, saving } = run(ministral);
    expect(step.applied).toBe(false);
    expect(step.slices).toEqual([currentSlice(ministral)]);
    expect(saving).toBe(0);
    expect(step.reason).toMatch(/below/i);
  });

  it('"must stay frontier" only uses frontier models', () => {
    for (const task of TASK_TYPES) {
      for (const model of MODELS) {
        const l = line(model.id, task, "must-stay-frontier");
        const { step } = run(l);
        if (step.applied) {
          for (const slice of step.slices) {
            expect(TIERS[task][slice.model].tier, `${task} ${model.id}`).toBe(
              "frontier",
            );
          }
        }
        for (const option of step.options) {
          expect(option.tier, `${task} ${model.id}`).toBe("frontier");
          expect(TIERS[task][option.model].tier).toBe("frontier");
        }
      }
    }
  });

  it("skips deprecated models", () => {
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
    const c: EngineContext = { ...ctx, models };

    const { step } = run(fableCode, c);
    expect(step.slices[0].model).toBe("gpt-6.1-terra");
    expect(step.options.map((o) => o.model)).not.toContain("claude-haiku-5-5");

    // A customer still on the deprecated model is priced as they are today.
    const haikuLine = line(
      "claude-haiku-5-5",
      "code-generation",
      "good-enough",
      models,
    );
    const haiku = run(haikuLine, c);
    expect(slicesCost([currentSlice(haikuLine)], haikuLine, c)).toBeCloseTo(
      0.45,
      9,
    );
    expect(haiku.step.applied).toBe(false);
    expect(haiku.step.options.map((o) => o.model)).not.toContain(
      "claude-haiku-5-5",
    );
  });
});
