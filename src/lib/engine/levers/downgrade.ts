/**
 * Lever 1: move the line to the cheapest model its quality requirement allows.
 *
 * Models are compared on list price for this line's token mix only; caching
 * and batch don't influence the pick.
 */

import { MIN_LEVER_SAVING } from "@/lib/engine/assumptions";
import { currentSlice, findModel, formatUsd, slicesCost } from "@/lib/engine/prices";
import type {
  DowngradeOption,
  EngineContext,
  LeverStep,
  Slice,
  WorkloadLine,
} from "@/lib/engine/types";
import type { ModelId, ProviderId } from "@/lib/pricing/models";
import {
  ALLOWED_TIERS,
  QUALITY_TIERS,
  TIERS,
  allowedModels,
  type QualityTier,
  type TaskType,
} from "@/lib/tiers/tiers";

const MAX_OPTIONS = 3;

export const PROVIDER_NAMES: Readonly<Record<ProviderId, string>> = {
  openai: "OpenAI",
  anthropic: "Anthropic",
  google: "Google",
  mistral: "Mistral",
  deepseek: "DeepSeek",
  groq: "Groq",
};

export const TASK_NAMES: Readonly<Record<TaskType, string>> = {
  chat: "chat",
  "classification-extraction": "classification and extraction",
  summarisation: "summarisation",
  "code-generation": "code generation",
  "rag-qa": "RAG and Q&A",
  agentic: "agentic work",
};

function tradeOff(
  line: WorkloadLine,
  currentTier: QualityTier,
  optionTier: QualityTier,
  optionProvider: ProviderId,
): string {
  const task = TASK_NAMES[line.task];
  const rank = (tier: QualityTier) => QUALITY_TIERS.indexOf(tier);
  let tierPart: string;
  if (optionTier === currentTier) {
    tierPart = `Same ${optionTier} tier for ${task}`;
  } else if (rank(optionTier) > rank(currentTier)) {
    tierPart = `Drops from ${currentTier} to ${optionTier} for ${task}`;
  } else {
    tierPart = `Higher tier (${optionTier}) for ${task}`;
  }
  const providerPart =
    optionProvider === line.provider
      ? "same provider, only the model id changes."
      : `different provider (${PROVIDER_NAMES[optionProvider]}): new API key and prompts need re-testing.`;
  return `${tierPart}; ${providerPart}`;
}

export function applyDowngrade(
  slices: readonly Slice[],
  line: WorkloadLine,
  ctx: EngineContext,
): LeverStep & { readonly options: readonly DowngradeOption[] } {
  const current = findModel(line.model, ctx);
  const currentTier = TIERS[line.task][line.model].tier;
  const currentCost = slicesCost([currentSlice(line)], line, ctx);
  const task = TASK_NAMES[line.task];

  const lineOn = (model: ModelId): Slice[] => [
    { ...currentSlice(line), model },
  ];

  // Stable sort keeps `ctx.models` order for equal costs.
  const candidates = allowedModels(line.task, line.requirement, ctx.models)
    .map((id) => {
      const model = findModel(id, ctx);
      return { model, cost: slicesCost(lineOn(id), line, ctx) };
    })
    .sort((a, b) => a.cost - b.cost);

  const options: DowngradeOption[] = candidates
    .filter((candidate) => candidate.model.id !== line.model)
    .slice(0, MAX_OPTIONS)
    .map(({ model, cost }) => {
      const tier = TIERS[line.task][model.id].tier;
      return {
        model: model.id,
        displayName: model.displayName,
        provider: model.provider,
        monthlyCost: cost,
        tier,
        tradeOff: tradeOff(line, currentTier, tier, model.provider),
      };
    });

  const cheapest = candidates[0];
  if (
    current.deprecated !== undefined &&
    (!cheapest || currentCost - cheapest.cost < MIN_LEVER_SAVING)
  ) {
    // Switching wouldn't save money, so we don't apply it, but we say so.
    let replacement = `No replacement is allowed for ${task} at this quality level.`;
    if (cheapest) {
      const extra = cheapest.cost - currentCost;
      const price =
        extra < MIN_LEVER_SAVING
          ? "costs about the same"
          : `costs ${formatUsd(extra)}/month more`;
      replacement = `The cheapest allowed replacement for ${task} is ${cheapest.model.displayName}, which ${price} at list price.`;
    }
    return {
      slices,
      applied: false,
      reason: `${current.displayName} is deprecated. ${replacement}`,
      options,
    };
  }
  if (!cheapest || cheapest.cost >= currentCost) {
    const isBelow = !ALLOWED_TIERS[line.requirement].includes(currentTier);
    const reason = !cheapest
      ? `No other model is allowed for ${task} at this quality level, so ${current.displayName} stays.`
      : isBelow
        ? `${current.displayName} is below the requested tier for ${task}, but every model at that tier costs more, so we don't suggest an upgrade here.`
        : `${current.displayName} is already the cheapest model allowed for ${task}.`;
    return { slices, applied: false, reason, options };
  }

  const saving = currentCost - cheapest.cost;
  const newTier = TIERS[line.task][cheapest.model.id].tier;
  return {
    slices: slices.map((slice) => ({ ...slice, model: cheapest.model.id })),
    applied: true,
    reason: `Switching from ${current.displayName} to ${cheapest.model.displayName} (${newTier} tier for ${task}) saves ${formatUsd(saving)}/month at list price.`,
    options,
  };
}
