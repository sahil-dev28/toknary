/**
 * Lever 2: send the easy share of requests to the provider's small model.
 *
 * Easy requests may go below the line's quality tier; that is the point of
 * routing. Never for "must stay frontier".
 */

import { ROUTING_EASY_SHARE } from "@/lib/engine/assumptions";
import {
  findModel,
  formatPercent,
  formatUsd,
  slicesCost,
} from "@/lib/engine/prices";
import type {
  EngineContext,
  LeverStep,
  Slice,
  WorkloadLine,
} from "@/lib/engine/types";
import type { KnownModel } from "@/lib/tiers/tiers";

function smallModelFor(
  model: KnownModel,
  ctx: EngineContext,
): KnownModel | undefined {
  return ctx.models.find(
    (candidate) =>
      candidate.provider === model.provider && candidate.tier === "small",
  );
}

export function applyRouting(
  slices: readonly Slice[],
  line: WorkloadLine,
  ctx: EngineContext,
): LeverStep {
  if (line.requirement === "must-stay-frontier") {
    return {
      slices,
      applied: false,
      reason:
        "Routing is skipped because this workload must stay on frontier models.",
    };
  }

  const easyPercent = formatPercent(ROUTING_EASY_SHARE);
  const next: Slice[] = [];
  const notes: string[] = [];
  const routedTo: string[] = [];

  for (const slice of slices) {
    const model = findModel(slice.model, ctx);
    const small = smallModelFor(model, ctx);
    if (!small || small.deprecated !== undefined) {
      notes.push(
        `${model.displayName}'s provider has no current small model to route to.`,
      );
      next.push(slice);
      continue;
    }
    if (small.id === model.id) {
      notes.push(
        `Already on ${model.displayName}, the provider's small model.`,
      );
      next.push(slice);
      continue;
    }
    const easy = slice.requests * ROUTING_EASY_SHARE;
    const split: Slice[] = [
      { ...slice, requests: slice.requests - easy },
      { ...slice, model: small.id, requests: easy },
    ];
    if (slicesCost(split, line, ctx) < slicesCost([slice], line, ctx)) {
      next.push(...split);
      routedTo.push(small.displayName);
    } else {
      notes.push(`${small.displayName} would not be cheaper than ${model.displayName}.`);
      next.push(slice);
    }
  }

  if (routedTo.length === 0) {
    return { slices, applied: false, reason: notes.join(" ") };
  }

  const saving = slicesCost(slices, line, ctx) - slicesCost(next, line, ctx);
  return {
    slices: next,
    applied: true,
    reason: `Sending the easiest ${easyPercent} of requests to ${[...new Set(routedTo)].join(" and ")} saves ${formatUsd(saving)}/month; the rest stay where they are.`,
  };
}
