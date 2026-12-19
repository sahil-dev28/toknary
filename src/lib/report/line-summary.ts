import type { LineResult } from "@/lib/engine";
import { formatPercent, formatUsd } from "@/lib/engine/prices";
import { MODELS, type ModelId } from "@/lib/pricing/models";
import { ALLOWED_TIERS, TIERS, type QualityTier } from "@/lib/tiers/tiers";

export interface LineSummary {
  /** False when the advice is to keep things as they are. */
  readonly changed: boolean;
  /** Models to run on, with each one's share of requests, 0–1. */
  readonly models: readonly { readonly name: string; readonly share: number }[];
  /** What to switch on besides the models, e.g. "prompt caching". */
  readonly extras: readonly string[];
  /** The current model's tier for this line's task. */
  readonly currentTier: QualityTier;
  readonly belowRequestedTier: boolean;
}

export function modelName(id: ModelId): string {
  return MODELS.find((model) => model.id === id)?.displayName ?? id;
}

/** Turns a line's final slices into a short recommendation. */
export function summariseLine({ line, levers, slices }: LineResult): LineSummary {
  const total = slices.reduce((sum, slice) => sum + slice.requests, 0);
  const requestsByModel = new Map<ModelId, number>();
  let batched = 0;
  for (const slice of slices) {
    requestsByModel.set(
      slice.model,
      (requestsByModel.get(slice.model) ?? 0) + slice.requests,
    );
    if (slice.batched) batched += slice.requests;
  }

  const extras: string[] = [];
  if (slices.some((slice) => slice.cached)) extras.push("prompt caching");
  if (batched > 0) {
    extras.push(`batch for ${formatPercent(batched / total)} of requests`);
  }

  const currentTier = TIERS[line.task][line.model].tier;
  return {
    changed: levers.some((lever) => lever.applied),
    models: [...requestsByModel].map(([id, requests]) => ({
      name: modelName(id),
      share: total > 0 ? requests / total : 1,
    })),
    extras,
    currentTier,
    belowRequestedTier: !ALLOWED_TIERS[line.requirement].includes(currentTier),
  };
}

/** How a monthly cost compares with today's, for people to read. */
export function costDifference(cost: number, currentCost: number): string {
  const difference = cost - currentCost;
  if (Math.abs(difference) < 0.01) return "same as now";
  return `${formatUsd(Math.abs(difference))} ${difference < 0 ? "less" : "more"} than now`;
}
