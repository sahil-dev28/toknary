import { describe, expect, it } from "vitest";

import {
  MODELS,
  PROVIDERS,
  type BatchPricing,
  type CachePricing,
  type ModelPricing,
  type PriceSet,
} from "@/lib/pricing/models";

const models: readonly ModelPricing[] = MODELS;

function priceSets(model: ModelPricing): PriceSet[] {
  return model.prices.flatMap((period) =>
    period.longContext ? [period, period.longContext] : [period],
  );
}

function cachePrices(cache: CachePricing): number[] {
  switch (cache.kind) {
    case "write-read":
      return [...cache.writes.map((write) => write.price), cache.read];
    case "read":
      return cache.storagePerHour === undefined
        ? [cache.read]
        : [cache.read, cache.storagePerHour];
    case "discount":
    case "none":
      return [];
  }
}

function batchPrices(batch: BatchPricing): number[] {
  return batch.kind === "prices" ? [batch.input, batch.output] : [];
}

function isFraction(value: number): boolean {
  return value > 0 && value < 1;
}

function isOfficialUrl(url: string): boolean {
  return new URL(url).protocol === "https:";
}

describe("model pricing data", () => {
  it("every model has positive input and output prices", () => {
    for (const model of models) {
      for (const set of priceSets(model)) {
        expect(set.input, model.id).toBeGreaterThan(0);
        expect(set.output, model.id).toBeGreaterThan(0);
      }
    }
  });

  it("every cache and batch price is positive", () => {
    for (const model of models) {
      for (const set of priceSets(model)) {
        for (const price of [
          ...cachePrices(set.cache),
          ...batchPrices(set.batch),
        ]) {
          expect(price, model.id).toBeGreaterThan(0);
        }
      }
    }
  });

  it("discounts are stored as fractions between 0 and 1", () => {
    for (const model of models) {
      for (const set of priceSets(model)) {
        if (set.cache.kind === "discount") {
          expect(isFraction(set.cache.readDiscount), model.id).toBe(true);
        }
        if (set.batch.kind === "discount") {
          expect(isFraction(set.batch.discount), model.id).toBe(true);
        }
      }
    }
  });

  it("covers all six providers", () => {
    const providers = new Set(models.map((model) => model.provider));
    expect([...providers].sort()).toEqual([...PROVIDERS].sort());
  });

  it("every provider has exactly one flagship and one small model", () => {
    for (const provider of PROVIDERS) {
      const tiers = models
        .filter((model) => model.provider === provider)
        .map((model) => model.tier);
      expect(tiers.filter((tier) => tier === "flagship"), provider).toHaveLength(1);
      expect(tiers.filter((tier) => tier === "small"), provider).toHaveLength(1);
    }
  });

  it("every provider has at most one mid and one high model", () => {
    for (const provider of PROVIDERS) {
      const tiers = models
        .filter((model) => model.provider === provider)
        .map((model) => model.tier);
      expect(tiers.filter((tier) => tier === "mid").length, provider).toBeLessThanOrEqual(1);
      expect(tiers.filter((tier) => tier === "high").length, provider).toBeLessThanOrEqual(1);
    }
  });

  it("model ids are unique within each provider", () => {
    const keys = models.map((model) => `${model.provider}:${model.id}`);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("every model has an https source URL", () => {
    for (const model of models) {
      expect(isOfficialUrl(model.sourceUrl), model.id).toBe(true);
      for (const url of [model.cacheSourceUrl, model.batchSourceUrl]) {
        if (url !== undefined) {
          expect(isOfficialUrl(url), model.id).toBe(true);
        }
      }
    }
  });

  it("every deprecated model cites an official source and a valid date", () => {
    for (const model of models) {
      if (model.deprecated === undefined) continue;
      expect(isOfficialUrl(model.deprecated.sourceUrl), model.id).toBe(true);
      expect(model.deprecated.checkedAt, model.id).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(
        Number.isNaN(Date.parse(model.deprecated.checkedAt)),
        model.id,
      ).toBe(false);
    }
  });

  it("every model has a valid checkedAt date", () => {
    for (const model of models) {
      expect(model.checkedAt, model.id).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(Number.isNaN(Date.parse(model.checkedAt)), model.id).toBe(false);
    }
  });

  it("price periods are in date order and only the first may omit effectiveFrom", () => {
    for (const model of models) {
      const later = model.prices.slice(1);
      expect(
        later.every((period) => period.effectiveFrom !== undefined),
        model.id,
      ).toBe(true);
      const dates = model.prices
        .map((period) => period.effectiveFrom)
        .filter((date): date is string => date !== undefined);
      expect(new Set(dates).size, model.id).toBe(dates.length);
      expect(dates, model.id).toEqual([...dates].sort());
      for (const date of dates) {
        expect(date > model.checkedAt, model.id).toBe(true);
      }
    }
  });

  it("long-context prices start above a positive token threshold and cost at least the base price", () => {
    for (const model of models) {
      for (const period of model.prices) {
        const long = period.longContext;
        if (long === undefined) continue;
        expect(long.aboveInputTokens, model.id).toBeGreaterThan(0);
        expect(long.input, model.id).toBeGreaterThanOrEqual(period.input);
        expect(long.output, model.id).toBeGreaterThanOrEqual(period.output);
      }
    }
  });

  it("stores the Gemini 3.8 Flash price change on 2027-01-01", () => {
    const flash = models.find((model) => model.id === "gemini-3.8-flash");
    expect(flash?.prices.map((period) => period.effectiveFrom)).toEqual([
      undefined,
      "2027-01-01",
    ]);
    expect(flash?.prices[1]?.input).toBe(1.5);
    expect(flash?.prices[1]?.output).toBe(7.5);
  });

  it("stores the Gemini 4 Carbon cache-write price from 2027-01-12", () => {
    const carbon = models.find((model) => model.id === "gemini-4-carbon");
    if (!carbon) throw new Error("Gemini 4 Carbon is missing");
    expect(carbon.prices).toHaveLength(2);
    const [now, later] = carbon.prices;
    expect(now.cache).toEqual({ kind: "read", read: 0.2 });
    expect(later.effectiveFrom).toBe("2027-01-12");
    expect(later.cache).toEqual({
      kind: "write-read",
      writes: [{ ttl: "5m", price: now.input * 1.25 }],
      read: 0.2,
    });
    // Only cache writes change.
    expect([later.input, later.output, later.batch]).toEqual([
      now.input,
      now.output,
      now.batch,
    ]);
  });
});
