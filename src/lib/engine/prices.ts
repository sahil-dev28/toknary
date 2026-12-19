/**
 * Prices a workload: which price set applies, and what a set of slices costs
 * per month. Every lever uses `slicesCost`, so all savings come from one
 * formula.
 */

import { CACHE_HIT_RATE, HOURS_PER_MONTH } from "@/lib/engine/assumptions";
import type { EngineContext, Slice, WorkloadLine } from "@/lib/engine/types";
import type {
  BatchPricing,
  CachePricing,
  IsoDate,
  ModelId,
  PriceSet,
  UsdPerMTok,
} from "@/lib/pricing/models";
import type { KnownModel } from "@/lib/tiers/tiers";

const TOKENS_PER_MILLION = 1_000_000;

export function findModel(id: ModelId, ctx: EngineContext): KnownModel {
  const model = ctx.models.find((candidate) => candidate.id === id);
  if (!model) {
    throw new Error(`Unknown model: ${id}`);
  }
  return model;
}

/**
 * The price set in effect on `asOf`, switched to long-context prices when the
 * average prompt is larger than the model's threshold.
 */
export function priceSetFor(
  model: KnownModel,
  avgInputTokens: number,
  asOf: IsoDate,
): PriceSet {
  const inEffect = model.prices.filter(
    (period) =>
      period.effectiveFrom === undefined || period.effectiveFrom <= asOf,
  );
  const period = inEffect[inEffect.length - 1] ?? model.prices[0];
  const longContext = period.longContext;
  if (longContext && avgInputTokens > longContext.aboveInputTokens) {
    return longContext;
  }
  return period;
}

function batchRate(
  batch: BatchPricing,
  listRate: UsdPerMTok,
  side: "input" | "output",
): UsdPerMTok {
  switch (batch.kind) {
    case "prices":
      return batch[side];
    case "discount":
      return listRate * (1 - batch.discount);
    case "none":
      return listRate;
  }
}

/** Price per 1M prefix tokens on a cache hit and on a miss. */
function cacheRates(
  cache: CachePricing,
  input: UsdPerMTok,
): { hit: UsdPerMTok; miss: UsdPerMTok } {
  switch (cache.kind) {
    case "write-read":
      return {
        hit: cache.read,
        miss: Math.min(...cache.writes.map((write) => write.price)),
      };
    case "read":
      return { hit: cache.read, miss: input };
    case "discount":
      return { hit: input * (1 - cache.readDiscount), miss: input };
    case "none":
      return { hit: input, miss: input };
  }
}

function sliceCost(
  slice: Slice,
  line: WorkloadLine,
  ctx: EngineContext,
): number {
  const set = priceSetFor(
    findModel(slice.model, ctx),
    line.avgInputTokens,
    ctx.asOf,
  );
  const prefixTokens = line.avgInputTokens * line.repeatedPrefixShare;
  const restTokens = line.avgInputTokens - prefixTokens;

  const inputRate = slice.batched
    ? batchRate(set.batch, set.input, "input")
    : set.input;
  const outputRate = slice.batched
    ? batchRate(set.batch, set.output, "output")
    : set.output;

  let prefixCost: number;
  if (slice.cached) {
    const { hit, miss } = cacheRates(set.cache, set.input);
    prefixCost =
      prefixTokens * (CACHE_HIT_RATE * hit + (1 - CACHE_HIT_RATE) * miss);
    // Cached tokens keep their cache price in a batch, unless the provider
    // says the two discounts stack.
    if (
      slice.batched &&
      set.batch.kind !== "none" &&
      set.batch.stacksWithCacheDiscount === true
    ) {
      prefixCost *= inputRate / set.input;
    }
  } else {
    prefixCost = prefixTokens * inputRate;
  }

  const perRequest =
    (prefixCost +
      restTokens * inputRate +
      line.avgOutputTokens * outputRate) /
    TOKENS_PER_MILLION;
  return perRequest * slice.requests;
}

/** Hourly storage for one cached copy of the prefix, per model that caches. */
function storageCost(
  slices: readonly Slice[],
  line: WorkloadLine,
  ctx: EngineContext,
): number {
  const cachedModels = new Set(
    slices.filter((slice) => slice.cached).map((slice) => slice.model),
  );
  const prefixTokens = line.avgInputTokens * line.repeatedPrefixShare;
  let total = 0;
  for (const id of cachedModels) {
    const { cache } = priceSetFor(
      findModel(id, ctx),
      line.avgInputTokens,
      ctx.asOf,
    );
    if (cache.kind === "read" && cache.storagePerHour !== undefined) {
      total +=
        (prefixTokens * HOURS_PER_MONTH * cache.storagePerHour) /
        TOKENS_PER_MILLION;
    }
  }
  return total;
}

/** USD per month for a line split into slices. Never rounded. */
export function slicesCost(
  slices: readonly Slice[],
  line: WorkloadLine,
  ctx: EngineContext,
): number {
  const tokens = slices.reduce(
    (sum, slice) => sum + sliceCost(slice, line, ctx),
    0,
  );
  return tokens + storageCost(slices, line, ctx);
}

/** The starting slice: all requests on the current model, list price. */
export function currentSlice(line: WorkloadLine): Slice {
  return {
    model: line.model,
    requests: line.requestsPerMonth,
    cached: false,
    batched: false,
  };
}

/** What the line costs today, assuming no caching or batch. */
export function currentMonthlyCost(
  line: WorkloadLine,
  ctx: EngineContext,
): number {
  return slicesCost([currentSlice(line)], line, ctx);
}

/** A 0–1 share as a percentage for people to read, e.g. 0.07 → "7%". */
export function formatPercent(share: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "percent",
    maximumFractionDigits: 1,
  }).format(share);
}

/** Money for people to read: whole dollars, or cents under $10. */
export function formatUsd(amount: number): string {
  const digits = Math.abs(amount) < 10 ? 2 : 0;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(amount);
}
