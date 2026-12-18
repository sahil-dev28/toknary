/**
 * Quality tier of each model for each task type.
 *
 * Same placements as MODEL_TIERS.md; read that file for the sources, the cut
 * rule and every judgment call.
 */

import {
  MODELS,
  type IsoDate,
  type ModelId,
  type ModelPricing,
} from "@/lib/pricing/models";

export const TASK_TYPES = [
  "chat",
  "classification-extraction",
  "summarisation",
  "code-generation",
  "rag-qa",
  "agentic",
] as const;
export type TaskType = (typeof TASK_TYPES)[number];

export const QUALITY_TIERS = ["frontier", "good", "basic"] as const;
export type QualityTier = (typeof QUALITY_TIERS)[number];

export const QUALITY_REQUIREMENTS = [
  "must-stay-frontier", // "must stay frontier"
  "good-enough", // "good enough is fine"
  "cheapest-that-works", // "cheapest that works"
] as const;
export type QualityRequirement = (typeof QUALITY_REQUIREMENTS)[number];

export const ALLOWED_TIERS: Readonly<
  Record<QualityRequirement, readonly QualityTier[]>
> = {
  "must-stay-frontier": ["frontier"],
  "good-enough": ["frontier", "good"],
  "cheapest-that-works": ["frontier", "good", "basic"],
};

export interface TierPlacement {
  readonly tier: QualityTier;
  /** "benchmark": the model's own score on the task's main source. */
  readonly basis: "benchmark" | "judgment";
  readonly sourceUrl: string;
  readonly checkedAt: IsoDate;
  /** The score, or for a judgment placement, why it was placed there. */
  readonly note?: string;
}

/** A pricing entry whose id is one of our known models. */
export type KnownModel = ModelPricing & { readonly id: ModelId };

const CHECKED_AT = "2026-12-16";

const LMARENA_URL = "https://arena.ai/leaderboard/text";
const VECTARA_URL = "https://github.com/vectara/hallucination-leaderboard";
const MINISTRAL_CARD_URL =
  "https://docs.mistral.ai/models/ministral-3-3b-25-12";
const GROQ_MODELS_URL = "https://console.groq.com/docs/models";

/** Artificial Analysis page for each model. */
const AA_URL = {
  "gpt-6.3-astra": "https://artificialanalysis.ai/models/gpt-6-3-astra",
  "gpt-6.2-sol": "https://artificialanalysis.ai/models/gpt-6-2-sol",
  "gpt-6.1-terra": "https://artificialanalysis.ai/models/gpt-6-1-terra",
  "gpt-6-luna": "https://artificialanalysis.ai/models/gpt-6-luna",
  "claude-fable-5-2": "https://artificialanalysis.ai/models/claude-fable-5-2",
  "claude-opus-5-5": "https://artificialanalysis.ai/models/claude-opus-5-5",
  "claude-sonnet-5-5": "https://artificialanalysis.ai/models/claude-sonnet-5-5",
  "claude-haiku-5-5": "https://artificialanalysis.ai/models/claude-haiku-5-5",
  "gemini-4-carbon": "https://artificialanalysis.ai/models/gemini-4-carbon",
  "gemini-3.8-flash": "https://artificialanalysis.ai/models/gemini-3-8-flash",
  "gemini-3.5-flash-lite":
    "https://artificialanalysis.ai/models/gemini-3-5-flash-lite",
  "mistral-large-4-0": "https://artificialanalysis.ai/models/mistral-large-4",
  "mistral-small-2603": "https://artificialanalysis.ai/models/mistral-small-4",
  "ministral-3b-2512": "https://artificialanalysis.ai/models/ministral-3-3b",
  "deepseek-v4-pro": "https://artificialanalysis.ai/models/deepseek-v4-pro",
  "deepseek-flash": "https://artificialanalysis.ai/models/deepseek-v4-1-flash",
  "openai/gpt-oss-120b": "https://artificialanalysis.ai/models/gpt-oss-120b",
  "openai/gpt-oss-20b": "https://artificialanalysis.ai/models/gpt-oss-20b",
} as const satisfies Record<ModelId, string>;

function benchmark(
  tier: QualityTier,
  sourceUrl: string,
  note: string,
): TierPlacement {
  return { tier, basis: "benchmark", sourceUrl, checkedAt: CHECKED_AT, note };
}

function judgment(
  tier: QualityTier,
  sourceUrl: string,
  note: string,
): TierPlacement {
  return { tier, basis: "judgment", sourceUrl, checkedAt: CHECKED_AT, note };
}

const NOT_ON_LMARENA = "Not on LMArena; placed by AA Intelligence Index";
const EXTRACTION_PROXY =
  "No extraction benchmark covers enough of our models; placed by AA Intelligence Index";
const NOT_ON_VECTARA = "Not on Vectara; placed by AA-LCR";
const SMALL_BY_SIZE = "small model, placed by size";
const MISTRAL_LARGE_CAP =
  "capped at basic because its other scores are weak (II 26, FC 15.0)";
const GPT6_FAMILY = "siblings Terra and Luna are frontier on AA-LCR";

export const TIERS: Readonly<
  Record<TaskType, Readonly<Record<ModelId, TierPlacement>>>
> = {
  chat: {
    "gpt-6.3-astra": benchmark("frontier", LMARENA_URL, "LMArena 1549"),
    "gemini-4-carbon": benchmark("frontier", LMARENA_URL, "LMArena 1528"),
    "claude-fable-5-2": benchmark("good", LMARENA_URL, "LMArena 1507"),
    "claude-opus-5-5": benchmark("good", LMARENA_URL, "LMArena 1504"),
    "gemini-3.8-flash": benchmark("good", LMARENA_URL, "LMArena 1496"),
    "gpt-6.2-sol": judgment("good", AA_URL["gpt-6.2-sol"], `${NOT_ON_LMARENA} 57`),
    "claude-sonnet-5-5": judgment(
      "good",
      AA_URL["claude-sonnet-5-5"],
      `${NOT_ON_LMARENA} 55`,
    ),
    "gpt-6.1-terra": judgment(
      "good",
      AA_URL["gpt-6.1-terra"],
      `${NOT_ON_LMARENA} 51`,
    ),
    "deepseek-v4-pro": benchmark("basic", LMARENA_URL, "LMArena 1458"),
    "deepseek-flash": judgment(
      "basic",
      AA_URL["deepseek-flash"],
      `${NOT_ON_LMARENA} 41`,
    ),
    "claude-haiku-5-5": judgment(
      "basic",
      AA_URL["claude-haiku-5-5"],
      `${NOT_ON_LMARENA} 37`,
    ),
    "gpt-6-luna": judgment("basic", AA_URL["gpt-6-luna"], `${NOT_ON_LMARENA} 28`),
    "mistral-large-4-0": judgment(
      "basic",
      AA_URL["mistral-large-4-0"],
      `${NOT_ON_LMARENA} 26`,
    ),
    "gemini-3.5-flash-lite": judgment(
      "basic",
      AA_URL["gemini-3.5-flash-lite"],
      `${NOT_ON_LMARENA} 12`,
    ),
    "mistral-small-2603": judgment(
      "basic",
      AA_URL["mistral-small-2603"],
      `${NOT_ON_LMARENA} 4`,
    ),
    "openai/gpt-oss-120b": judgment(
      "basic",
      AA_URL["openai/gpt-oss-120b"],
      `${NOT_ON_LMARENA} 4`,
    ),
    "ministral-3b-2512": judgment(
      "basic",
      MINISTRAL_CARD_URL,
      `No LMArena or II score; ${SMALL_BY_SIZE}`,
    ),
    "openai/gpt-oss-20b": judgment(
      "basic",
      GROQ_MODELS_URL,
      `No LMArena or II score; ${SMALL_BY_SIZE}`,
    ),
  },

  "classification-extraction": {
    "claude-fable-5-2": judgment(
      "frontier",
      AA_URL["claude-fable-5-2"],
      `${EXTRACTION_PROXY} 65`,
    ),
    "gpt-6.3-astra": judgment(
      "frontier",
      AA_URL["gpt-6.3-astra"],
      `${EXTRACTION_PROXY} 64`,
    ),
    "gemini-4-carbon": judgment(
      "frontier",
      AA_URL["gemini-4-carbon"],
      `${EXTRACTION_PROXY} 60`,
    ),
    "claude-opus-5-5": judgment(
      "frontier",
      AA_URL["claude-opus-5-5"],
      `${EXTRACTION_PROXY} 59`,
    ),
    "gpt-6.2-sol": judgment(
      "frontier",
      AA_URL["gpt-6.2-sol"],
      `${EXTRACTION_PROXY} 57`,
    ),
    "claude-sonnet-5-5": judgment(
      "frontier",
      AA_URL["claude-sonnet-5-5"],
      `${EXTRACTION_PROXY} 55 (exactly on the frontier line)`,
    ),
    "gpt-6.1-terra": judgment(
      "good",
      AA_URL["gpt-6.1-terra"],
      `${EXTRACTION_PROXY} 51`,
    ),
    "deepseek-flash": judgment(
      "good",
      AA_URL["deepseek-flash"],
      `${EXTRACTION_PROXY} 41 (1 point above the good line)`,
    ),
    "claude-haiku-5-5": judgment(
      "basic",
      AA_URL["claude-haiku-5-5"],
      `${EXTRACTION_PROXY} 37`,
    ),
    "gemini-3.8-flash": judgment(
      "basic",
      AA_URL["gemini-3.8-flash"],
      `${EXTRACTION_PROXY} 31`,
    ),
    "gpt-6-luna": judgment(
      "basic",
      AA_URL["gpt-6-luna"],
      `${EXTRACTION_PROXY} 28`,
    ),
    "mistral-large-4-0": judgment(
      "basic",
      AA_URL["mistral-large-4-0"],
      `${EXTRACTION_PROXY} 26`,
    ),
    "deepseek-v4-pro": judgment(
      "basic",
      AA_URL["deepseek-v4-pro"],
      `${EXTRACTION_PROXY} 23`,
    ),
    "gemini-3.5-flash-lite": judgment(
      "basic",
      AA_URL["gemini-3.5-flash-lite"],
      `${EXTRACTION_PROXY} 12`,
    ),
    "mistral-small-2603": judgment(
      "basic",
      AA_URL["mistral-small-2603"],
      `${EXTRACTION_PROXY} 4`,
    ),
    "openai/gpt-oss-120b": judgment(
      "basic",
      AA_URL["openai/gpt-oss-120b"],
      `${EXTRACTION_PROXY} 4`,
    ),
    "ministral-3b-2512": judgment(
      "basic",
      MINISTRAL_CARD_URL,
      `No II score; ${SMALL_BY_SIZE}`,
    ),
    "openai/gpt-oss-20b": judgment(
      "basic",
      GROQ_MODELS_URL,
      `No II score; ${SMALL_BY_SIZE}`,
    ),
  },

  summarisation: {
    "deepseek-flash": benchmark("frontier", VECTARA_URL, "Vectara 4.2%"),
    "deepseek-v4-pro": benchmark("frontier", VECTARA_URL, "Vectara 8.6%"),
    "mistral-small-2603": benchmark("frontier", VECTARA_URL, "Vectara 9.5%"),
    "claude-opus-5-5": benchmark("frontier", VECTARA_URL, "Vectara 9.9%"),
    "openai/gpt-oss-120b": benchmark(
      "frontier",
      VECTARA_URL,
      "Vectara 14.2% (exactly on the frontier line)",
    ),
    "gpt-6-luna": judgment(
      "frontier",
      AA_URL["gpt-6-luna"],
      `${NOT_ON_VECTARA} 83.3`,
    ),
    "claude-fable-5-2": judgment(
      "frontier",
      AA_URL["claude-fable-5-2"],
      `${NOT_ON_VECTARA} 83.3`,
    ),
    "gpt-6.1-terra": judgment(
      "frontier",
      AA_URL["gpt-6.1-terra"],
      `${NOT_ON_VECTARA} 82.7`,
    ),
    "claude-sonnet-5-5": judgment(
      "frontier",
      AA_URL["claude-sonnet-5-5"],
      `${NOT_ON_VECTARA} 82.7`,
    ),
    "claude-haiku-5-5": judgment(
      "frontier",
      AA_URL["claude-haiku-5-5"],
      `${NOT_ON_VECTARA} 82.7`,
    ),
    "gemini-3.8-flash": judgment(
      "frontier",
      AA_URL["gemini-3.8-flash"],
      `${NOT_ON_VECTARA} 81.3`,
    ),
    "gemini-3.5-flash-lite": judgment(
      "frontier",
      AA_URL["gemini-3.5-flash-lite"],
      `${NOT_ON_VECTARA} 76.0`,
    ),
    "gpt-6.3-astra": judgment(
      "frontier",
      AA_URL["gpt-6.3-astra"],
      `No Vectara or LCR score; ${GPT6_FAMILY}`,
    ),
    "gpt-6.2-sol": judgment(
      "frontier",
      AA_URL["gpt-6.2-sol"],
      `No Vectara or LCR score; ${GPT6_FAMILY}`,
    ),
    "gemini-4-carbon": judgment(
      "frontier",
      AA_URL["gemini-4-carbon"],
      "No Vectara or LCR score; siblings 3.8 Flash and 3.5 Flash-Lite are frontier on AA-LCR",
    ),
    "ministral-3b-2512": benchmark("good", VECTARA_URL, "Vectara 24.2%"),
    "openai/gpt-oss-20b": judgment(
      "basic",
      AA_URL["openai/gpt-oss-20b"],
      `${NOT_ON_VECTARA} 34.7`,
    ),
    "mistral-large-4-0": judgment(
      "basic",
      AA_URL["mistral-large-4-0"],
      `No Vectara or LCR score; ${MISTRAL_LARGE_CAP}`,
    ),
  },

  "code-generation": {
    "claude-fable-5-2": benchmark(
      "frontier",
      AA_URL["claude-fable-5-2"],
      "FrontierCode-AA 48.8",
    ),
    "gpt-6.3-astra": benchmark(
      "frontier",
      AA_URL["gpt-6.3-astra"],
      'FrontierCode-AA 48.1 ("Persistent" setting)',
    ),
    "claude-opus-5-5": benchmark(
      "frontier",
      AA_URL["claude-opus-5-5"],
      "FrontierCode-AA 46.9",
    ),
    "gpt-6.2-sol": benchmark("good", AA_URL["gpt-6.2-sol"], "FrontierCode-AA 44.4"),
    "gpt-6.1-terra": benchmark(
      "good",
      AA_URL["gpt-6.1-terra"],
      "FrontierCode-AA 42.1",
    ),
    "claude-sonnet-5-5": benchmark(
      "good",
      AA_URL["claude-sonnet-5-5"],
      "FrontierCode-AA 41.9",
    ),
    "gemini-4-carbon": benchmark(
      "good",
      AA_URL["gemini-4-carbon"],
      "FrontierCode-AA 40.6",
    ),
    "claude-haiku-5-5": benchmark(
      "good",
      AA_URL["claude-haiku-5-5"],
      "FrontierCode-AA 34.9",
    ),
    "deepseek-flash": benchmark(
      "basic",
      AA_URL["deepseek-flash"],
      "FrontierCode-AA 28.4",
    ),
    "gpt-6-luna": benchmark("basic", AA_URL["gpt-6-luna"], "FrontierCode-AA 25.2"),
    "gemini-3.8-flash": benchmark(
      "basic",
      AA_URL["gemini-3.8-flash"],
      "FrontierCode-AA 18.7",
    ),
    "deepseek-v4-pro": benchmark(
      "basic",
      AA_URL["deepseek-v4-pro"],
      "FrontierCode-AA 17.1",
    ),
    "mistral-large-4-0": benchmark(
      "basic",
      AA_URL["mistral-large-4-0"],
      "FrontierCode-AA 15.0",
    ),
    "gemini-3.5-flash-lite": benchmark(
      "basic",
      AA_URL["gemini-3.5-flash-lite"],
      "FrontierCode-AA 6.0",
    ),
    "openai/gpt-oss-120b": benchmark(
      "basic",
      AA_URL["openai/gpt-oss-120b"],
      "FrontierCode-AA 0.0",
    ),
    "mistral-small-2603": judgment(
      "basic",
      AA_URL["mistral-small-2603"],
      "No FrontierCode score; II 4, placed by size",
    ),
    "ministral-3b-2512": judgment(
      "basic",
      MINISTRAL_CARD_URL,
      `No FrontierCode score; ${SMALL_BY_SIZE}`,
    ),
    "openai/gpt-oss-20b": judgment(
      "basic",
      GROQ_MODELS_URL,
      `No FrontierCode score; ${SMALL_BY_SIZE}`,
    ),
  },

  "rag-qa": {
    "claude-opus-5-5": benchmark("frontier", AA_URL["claude-opus-5-5"], "AA-LCR 84.7"),
    "gpt-6-luna": benchmark("frontier", AA_URL["gpt-6-luna"], "AA-LCR 83.3"),
    "claude-fable-5-2": benchmark(
      "frontier",
      AA_URL["claude-fable-5-2"],
      "AA-LCR 83.3",
    ),
    "gpt-6.1-terra": benchmark("frontier", AA_URL["gpt-6.1-terra"], "AA-LCR 82.7"),
    "claude-sonnet-5-5": benchmark(
      "frontier",
      AA_URL["claude-sonnet-5-5"],
      "AA-LCR 82.7",
    ),
    "claude-haiku-5-5": benchmark(
      "frontier",
      AA_URL["claude-haiku-5-5"],
      "AA-LCR 82.7",
    ),
    "gpt-6.3-astra": judgment(
      "frontier",
      AA_URL["gpt-6.3-astra"],
      `No LCR score; ${GPT6_FAMILY}`,
    ),
    "gpt-6.2-sol": judgment(
      "frontier",
      AA_URL["gpt-6.2-sol"],
      `No LCR score; ${GPT6_FAMILY}`,
    ),
    "gemini-3.8-flash": benchmark(
      "good",
      AA_URL["gemini-3.8-flash"],
      "AA-LCR 81.3 (0.4 below the frontier line)",
    ),
    "deepseek-v4-pro": benchmark("good", AA_URL["deepseek-v4-pro"], "AA-LCR 80.3"),
    "gemini-3.5-flash-lite": benchmark(
      "good",
      AA_URL["gemini-3.5-flash-lite"],
      "AA-LCR 76.0",
    ),
    "gemini-4-carbon": judgment(
      "good",
      AA_URL["gemini-4-carbon"],
      "No LCR score; siblings 3.8 Flash and 3.5 Flash-Lite are good on AA-LCR",
    ),
    "openai/gpt-oss-120b": benchmark(
      "basic",
      AA_URL["openai/gpt-oss-120b"],
      "AA-LCR 52.0",
    ),
    "mistral-small-2603": benchmark(
      "basic",
      AA_URL["mistral-small-2603"],
      "AA-LCR 49.7",
    ),
    "openai/gpt-oss-20b": benchmark(
      "basic",
      AA_URL["openai/gpt-oss-20b"],
      "AA-LCR 34.7",
    ),
    "ministral-3b-2512": benchmark(
      "basic",
      AA_URL["ministral-3b-2512"],
      "AA-LCR 17.0",
    ),
    "deepseek-flash": judgment(
      "basic",
      AA_URL["deepseek-flash"],
      `No LCR score; ${SMALL_BY_SIZE}`,
    ),
    "mistral-large-4-0": judgment(
      "basic",
      AA_URL["mistral-large-4-0"],
      `No LCR score; ${MISTRAL_LARGE_CAP}`,
    ),
  },

  agentic: {
    "gemini-4-carbon": benchmark(
      "frontier",
      AA_URL["gemini-4-carbon"],
      "Terminal-Bench 66.2, AutomationBench 77.8",
    ),
    "gpt-6.3-astra": benchmark(
      "frontier",
      AA_URL["gpt-6.3-astra"],
      'Terminal-Bench 63.6, AutomationBench 74.8 ("Persistent" setting; AB exactly on the frontier line)',
    ),
    "claude-fable-5-2": benchmark(
      "good",
      AA_URL["claude-fable-5-2"],
      "Terminal-Bench 61.6 (good), AutomationBench 76.4 (frontier); lower tier taken",
    ),
    "claude-sonnet-5-5": benchmark(
      "good",
      AA_URL["claude-sonnet-5-5"],
      "Terminal-Bench 65.2 (frontier), AutomationBench 71.8 (good); lower tier taken",
    ),
    "gpt-6.2-sol": benchmark(
      "good",
      AA_URL["gpt-6.2-sol"],
      "Terminal-Bench 60.1, AutomationBench 71.3",
    ),
    "claude-opus-5-5": benchmark(
      "good",
      AA_URL["claude-opus-5-5"],
      "Terminal-Bench 59.1, AutomationBench 69.5",
    ),
    "deepseek-flash": benchmark(
      "good",
      AA_URL["deepseek-flash"],
      "Terminal-Bench 53.0, AutomationBench 73.4",
    ),
    "gpt-6.1-terra": benchmark(
      "basic",
      AA_URL["gpt-6.1-terra"],
      "Terminal-Bench 56.6 (good), AutomationBench 60.2 (basic); lower tier taken",
    ),
    "gemini-3.8-flash": benchmark(
      "basic",
      AA_URL["gemini-3.8-flash"],
      "Terminal-Bench 18.2, AutomationBench 59.9",
    ),
    "mistral-large-4-0": benchmark(
      "basic",
      AA_URL["mistral-large-4-0"],
      "Terminal-Bench 24.7, AutomationBench 57.8",
    ),
    "deepseek-v4-pro": benchmark(
      "basic",
      AA_URL["deepseek-v4-pro"],
      "Terminal-Bench 14.1, AutomationBench 56.7",
    ),
    "gpt-6-luna": benchmark(
      "basic",
      AA_URL["gpt-6-luna"],
      "Terminal-Bench 12.6, AutomationBench 53.2",
    ),
    "claude-haiku-5-5": benchmark(
      "basic",
      AA_URL["claude-haiku-5-5"],
      "Terminal-Bench 33.3, AutomationBench 35.4",
    ),
    "gemini-3.5-flash-lite": benchmark(
      "basic",
      AA_URL["gemini-3.5-flash-lite"],
      "Terminal-Bench 1.0, AutomationBench 25.0",
    ),
    "mistral-small-2603": benchmark(
      "basic",
      AA_URL["mistral-small-2603"],
      "Terminal-Bench 0 (no AutomationBench score)",
    ),
    "ministral-3b-2512": benchmark(
      "basic",
      AA_URL["ministral-3b-2512"],
      "Terminal-Bench 0, AutomationBench 0.7",
    ),
    "openai/gpt-oss-120b": benchmark(
      "basic",
      AA_URL["openai/gpt-oss-120b"],
      "Terminal-Bench 0, AutomationBench 0.2",
    ),
    "openai/gpt-oss-20b": benchmark(
      "basic",
      AA_URL["openai/gpt-oss-20b"],
      "Terminal-Bench 0, AutomationBench 0.2",
    ),
  },
};

/**
 * Models allowed for a task at a quality requirement, in `models` order.
 * Deprecated models are never returned. `models` defaults to `MODELS`; tests
 * pass a modified copy.
 */
export function allowedModels(
  task: TaskType,
  requirement: QualityRequirement,
  models: readonly KnownModel[] = MODELS,
): ModelId[] {
  const allowed = ALLOWED_TIERS[requirement];
  return models
    .filter(
      (model) =>
        model.deprecated === undefined &&
        allowed.includes(TIERS[task][model.id].tier),
    )
    .map((model) => model.id);
}
