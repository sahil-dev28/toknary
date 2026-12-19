/**
 * Lever 4: move the requests that can wait 24h to the batch API.
 *
 * Batch prices apply to tokens that aren't cached; cached tokens keep their
 * cache price. Where the provider says batch doesn't stack with the cache
 * discount, batched requests lose caching, and we keep whichever is cheaper.
 */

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

export function applyBatch(
  slices: readonly Slice[],
  line: WorkloadLine,
  ctx: EngineContext,
): LeverStep {
  if (line.deferrableShare === 0) {
    return {
      slices,
      applied: false,
      reason: "No requests can wait 24 hours, so batch doesn't apply.",
    };
  }

  let current: Slice[] = [...slices];
  const batchedNames: string[] = [];
  const notes: string[] = [];

  for (const slice of slices) {
    if (slice.batched) continue;
    const model = findModel(slice.model, ctx);
    const { batch } = priceSetFor(model, line.avgInputTokens, ctx.asOf);
    if (batch.kind === "none") {
      notes.push(`${model.displayName} has no batch pricing.`);
      continue;
    }
    const dropsCache =
      slice.cached &&
      batch.kind === "discount" &&
      batch.stacksWithCacheDiscount === false;
    const waiting = slice.requests * line.deferrableShare;
    const parts: Slice[] = [
      { ...slice, requests: slice.requests - waiting },
      {
        ...slice,
        requests: waiting,
        batched: true,
        cached: dropsCache ? false : slice.cached,
      },
    ].filter((part) => part.requests > 0);

    const index = current.indexOf(slice);
    const candidate = [
      ...current.slice(0, index),
      ...parts,
      ...current.slice(index + 1),
    ];
    // Compare the whole line, so a storage fee is counted once.
    if (slicesCost(candidate, line, ctx) < slicesCost(current, line, ctx)) {
      current = candidate;
      batchedNames.push(model.displayName);
    } else {
      notes.push(
        dropsCache
          ? `On ${model.displayName}, batch can't be combined with caching, and caching is cheaper.`
          : `Batch would not lower the cost on ${model.displayName}.`,
      );
    }
  }

  if (batchedNames.length === 0) {
    return { slices, applied: false, reason: notes.join(" ") };
  }

  const saving = slicesCost(slices, line, ctx) - slicesCost(current, line, ctx);
  return {
    slices: current,
    applied: true,
    reason: `Sending the ${formatPercent(line.deferrableShare)} of requests that can wait 24 hours to the batch API on ${[...new Set(batchedNames)].join(" and ")} saves ${formatUsd(saving)}/month.`,
  };
}
