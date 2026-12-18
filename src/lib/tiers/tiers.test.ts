import { describe, expect, it } from "vitest";

import { MODELS } from "@/lib/pricing/models";
import {
  ALLOWED_TIERS,
  QUALITY_REQUIREMENTS,
  QUALITY_TIERS,
  TASK_TYPES,
  TIERS,
  allowedModels,
  type KnownModel,
} from "@/lib/tiers/tiers";

const modelIds = MODELS.map((model) => model.id);

describe("TIERS data", () => {
  it("has a placement for every model for every task type", () => {
    for (const task of TASK_TYPES) {
      expect(Object.keys(TIERS[task]).sort()).toEqual([...modelIds].sort());
      for (const id of modelIds) {
        expect(QUALITY_TIERS).toContain(TIERS[task][id].tier);
      }
    }
  });

  it("gives every placement an https source URL and an ISO checkedAt date", () => {
    for (const task of TASK_TYPES) {
      for (const id of modelIds) {
        const placement = TIERS[task][id];
        expect(placement.sourceUrl).toMatch(/^https:\/\//);
        expect(placement.checkedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      }
    }
  });

  it("explains every judgment placement", () => {
    for (const task of TASK_TYPES) {
      for (const id of modelIds) {
        const placement = TIERS[task][id];
        if (placement.basis === "judgment") {
          expect(placement.note?.trim(), `${task} / ${id}`).toBeTruthy();
        }
      }
    }
  });

  it("has at least one frontier model for every task type", () => {
    for (const task of TASK_TYPES) {
      const frontier = modelIds.filter(
        (id) => TIERS[task][id].tier === "frontier",
      );
      expect(frontier.length, task).toBeGreaterThan(0);
    }
  });
});

describe("allowedModels", () => {
  it("'must stay frontier' returns only frontier models", () => {
    for (const task of TASK_TYPES) {
      const result = allowedModels(task, "must-stay-frontier");
      expect(result.length).toBeGreaterThan(0);
      for (const id of result) {
        expect(TIERS[task][id].tier).toBe("frontier");
      }
    }
  });

  it("allowed lists grow from frontier to good-enough to cheapest", () => {
    for (const task of TASK_TYPES) {
      const frontier = allowedModels(task, "must-stay-frontier");
      const good = allowedModels(task, "good-enough");
      const cheapest = allowedModels(task, "cheapest-that-works");
      expect(good).toEqual(expect.arrayContaining(frontier));
      expect(cheapest).toEqual(expect.arrayContaining(good));
      expect(good.length).toBeGreaterThanOrEqual(frontier.length);
      expect(cheapest.length).toBeGreaterThanOrEqual(good.length);
    }
  });

  it("'cheapest that works' returns all 18 models once each", () => {
    for (const task of TASK_TYPES) {
      const result = allowedModels(task, "cheapest-that-works");
      expect(result).toHaveLength(MODELS.length);
      expect(new Set(result).size).toBe(MODELS.length);
    }
  });

  it("returns models in MODELS order", () => {
    for (const task of TASK_TYPES) {
      for (const requirement of QUALITY_REQUIREMENTS) {
        const result = allowedModels(task, requirement);
        expect(result).toEqual(modelIds.filter((id) => result.includes(id)));
      }
    }
  });

  it("matches ALLOWED_TIERS mapping exactly", () => {
    expect(ALLOWED_TIERS).toEqual({
      "must-stay-frontier": ["frontier"],
      "good-enough": ["frontier", "good"],
      "cheapest-that-works": ["frontier", "good", "basic"],
    });
  });

  it("never returns a model marked deprecated", () => {
    const deprecatedId = "claude-opus-5-5";
    expect(TIERS["code-generation"][deprecatedId].tier).toBe("frontier");

    const models: KnownModel[] = MODELS.map((model) =>
      model.id === deprecatedId
        ? {
            ...model,
            deprecated: {
              sourceUrl: "https://example.com/deprecations",
              checkedAt: "2026-12-18",
            },
          }
        : model,
    );

    for (const task of TASK_TYPES) {
      for (const requirement of QUALITY_REQUIREMENTS) {
        expect(allowedModels(task, requirement, models)).not.toContain(
          deprecatedId,
        );
      }
    }
    // The real list is unchanged: Opus is still allowed there.
    expect(allowedModels("code-generation", "must-stay-frontier")).toContain(
      deprecatedId,
    );
    expect(
      allowedModels("code-generation", "must-stay-frontier", models),
    ).toEqual(["gpt-6.3-astra", "claude-fable-5-2"]);
  });
});
