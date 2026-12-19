/**
 * Lever 3: cache the repeated prefix, priced with the cache prices of the
 * model each slice is on now (after downgrade and routing).
 */

import { CACHE_HIT_RATE } from "@/lib/engine/assumptions";
import {
  findModel,
  formatPercent,
  formatUsd,
  priceSetFor,
  slicesCost,
} from "@/lib/engine/prices";
import type {
  EngineContext,
  LeverStep,
  Slice,
  WorkloadLine,
} from "@/lib/engine/types";

export function applyCaching(
  slices: readonly Slice[],
  line: WorkloadLine,
  ctx: EngineContext,
): LeverStep {
  if (line.repeatedPrefixShare === 0) {
    return {
      slices,
      applied: false,
      reason: "No repeated prefix, so prompt caching has nothing to save.",
    };
  }

  let current: readonly Slice[] = slices;
  const cachedNames: string[] = [];
  const notes: string[] = [];

  // Decide per model, so one model's storage fee can't block another's saving.
  for (const id of new Set(slices.map((slice) => slice.model))) {
    const model = findModel(id, ctx);
    const { cache } = priceSetFor(model, line.avgInputTokens, ctx.asOf);
    if (cache.kind === "none") {
      notes.push(`${model.displayName} doesn't offer prompt caching.`);
      continue;
    }
    const candidate = current.map((slice) =>
      slice.model === id ? { ...slice, cached: true } : slice,
    );
    if (slicesCost(candidate, line, ctx) < slicesCost(current, line, ctx)) {
      current = candidate;
      cachedNames.push(model.displayName);
    } else {
      notes.push(
        cache.kind === "read" && cache.storagePerHour !== undefined
          ? `Caching on ${model.displayName} would cost more in storage than it saves at this traffic.`
          : `Caching on ${model.displayName} would not lower the cost.`,
      );
    }
  }

  if (cachedNames.length === 0) {
    return { slices, applied: false, reason: notes.join(" ") };
  }

  const saving = slicesCost(slices, line, ctx) - slicesCost(current, line, ctx);
  return {
    slices: current,
    applied: true,
    reason: `Caching the repeated ${formatPercent(line.repeatedPrefixShare)} of each prompt on ${cachedNames.join(" and ")} saves ${formatUsd(saving)}/month, assuming ${formatPercent(CACHE_HIT_RATE)} of requests hit the cache.`,
  };
}
