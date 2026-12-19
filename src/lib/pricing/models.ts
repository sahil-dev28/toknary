/**
 * Official list prices for the models Toknary compares.
 *
 * Every number comes from the provider's official pricing page (see
 * PRICING_SOURCES.md). All prices are USD per 1M tokens unless noted.
 */

export type ProviderId =
  | "openai"
  | "anthropic"
  | "google"
  | "mistral"
  | "deepseek"
  | "groq";

export type ModelTier = "flagship" | "high" | "mid" | "small";

/** A price in USD per 1M tokens. */
export type UsdPerMTok = number;

/** ISO calendar date, e.g. "2026-12-16". */
export type IsoDate = string;

export interface CacheWrite {
  /** How long the cache entry lives, as the provider labels it (e.g. "5m", "1h"). */
  readonly ttl: string;
  readonly price: UsdPerMTok;
}

export type CachePricing =
  /** Separate prices for writing to and reading from the cache. */
  | {
      readonly kind: "write-read";
      readonly writes: readonly CacheWrite[];
      readonly read: UsdPerMTok;
    }
  /** Only a cached-input (cache hit) price; optionally an hourly storage fee. */
  | {
      readonly kind: "read";
      readonly read: UsdPerMTok;
      /** USD per 1M tokens stored per hour. */
      readonly storagePerHour?: number;
    }
  /** Provider gives only a percentage off cached input, as a fraction (0.5 = 50% off). */
  | { readonly kind: "discount"; readonly readDiscount: number }
  | { readonly kind: "none" };

export type BatchPricing =
  | {
      readonly kind: "prices";
      readonly input: UsdPerMTok;
      readonly output: UsdPerMTok;
      /** Set when the provider says whether it combines with the cache discount. */
      readonly stacksWithCacheDiscount?: boolean;
    }
  /** Provider gives only a percentage off, as a fraction (0.5 = 50% off). */
  | {
      readonly kind: "discount";
      readonly discount: number;
      /** Set when the provider says whether it combines with the cache discount. */
      readonly stacksWithCacheDiscount?: boolean;
    }
  | { readonly kind: "none" };

export interface PriceSet {
  readonly input: UsdPerMTok;
  readonly output: UsdPerMTok;
  readonly cache: CachePricing;
  readonly batch: BatchPricing;
}

/**
 * Higher prices that apply to the whole request once the prompt is larger
 * than `aboveInputTokens`.
 */
export interface LongContextPricing extends PriceSet {
  readonly aboveInputTokens: number;
}

export interface PricePeriod extends PriceSet {
  /** First day these prices apply. Omitted when already in effect on `checkedAt`. */
  readonly effectiveFrom?: IsoDate;
  readonly longContext?: LongContextPricing;
}

export interface ModelPricing {
  readonly provider: ProviderId;
  /** The id sent to the provider's API. */
  readonly id: string;
  readonly displayName: string;
  readonly tier: ModelTier;
  /** Oldest first. Only the first period may omit `effectiveFrom`. */
  readonly prices: readonly [PricePeriod, ...PricePeriod[]];
  /** Official page the input/output prices come from. */
  readonly sourceUrl: string;
  /** Set when cache prices come from a different official page. */
  readonly cacheSourceUrl?: string;
  /** Set when batch prices come from a different official page. */
  readonly batchSourceUrl?: string;
  readonly checkedAt: IsoDate;
  readonly notes: readonly string[];
  /**
   * Set only when the provider's own deprecations page marks the model as
   * deprecated. A deprecated model can still be a user's current model, but
   * must never be recommended.
   */
  readonly deprecated?: Deprecation;
}

export interface Deprecation {
  /** The provider's official deprecations page. */
  readonly sourceUrl: string;
  readonly checkedAt: IsoDate;
}

const CHECKED_AT = "2026-12-16";

const OPENAI_URL = "https://developers.openai.com/api/docs/pricing";
const ANTHROPIC_URL =
  "https://platform.claude.com/docs/en/about-claude/pricing";
const GOOGLE_URL = "https://aistudio.google.com/docs/pricing";
const MISTRAL_URL = "https://docs.mistral.ai/inference/pricing";
const MISTRAL_BATCH_URL = "https://docs.mistral.ai/capabilities/batch/";
const DEEPSEEK_URL = "https://api-docs.deepseek.com/quick_start/pricing";
const GROQ_URL = "https://console.groq.com/docs/models";
const GROQ_CACHE_URL = "https://console.groq.com/docs/prompt-caching";
const GROQ_BATCH_URL = "https://console.groq.com/docs/batch";

const OPENAI_LONG_CONTEXT_THRESHOLD = 272_000;
const OPENAI_NOTES = [
  "Short-context prices up to 272,000 input tokens; long-context prices apply to the entire request above that.",
  "Regional processing (data residency) adds 10%.",
] as const;

/** Anthropic's pricing page: cache multipliers stack with the Batch API discount. */
function anthropicBatch(input: UsdPerMTok, output: UsdPerMTok): BatchPricing {
  return { kind: "prices", input, output, stacksWithCacheDiscount: true };
}

const MISTRAL_BATCH: BatchPricing = { kind: "discount", discount: 0.5 };
const GROQ_CACHE: CachePricing = { kind: "discount", readDiscount: 0.5 };
const GROQ_BATCH: BatchPricing = {
  kind: "discount",
  discount: 0.5,
  stacksWithCacheDiscount: false,
};

export const MODELS = [
  // OpenAI
  {
    provider: "openai",
    id: "gpt-6.3-astra",
    displayName: "GPT-6.3 Astra",
    tier: "flagship",
    prices: [
      {
        input: 8,
        output: 40,
        cache: {
          kind: "write-read",
          writes: [
            { ttl: "30m", price: 10 },
            { ttl: "12h", price: 20 },
          ],
          read: 0.4,
        },
        batch: { kind: "prices", input: 4, output: 20 },
        longContext: {
          aboveInputTokens: OPENAI_LONG_CONTEXT_THRESHOLD,
          input: 16,
          output: 60,
          cache: {
            kind: "write-read",
            writes: [
              { ttl: "30m", price: 20 },
              { ttl: "12h", price: 40 },
            ],
            read: 0.8,
          },
          batch: { kind: "prices", input: 8, output: 30 },
        },
      },
    ],
    sourceUrl: OPENAI_URL,
    checkedAt: CHECKED_AT,
    notes: OPENAI_NOTES,
  },
  {
    provider: "openai",
    id: "gpt-6.2-sol",
    displayName: "GPT-6.2 Sol",
    tier: "high",
    prices: [
      {
        input: 2,
        output: 10,
        cache: {
          kind: "write-read",
          writes: [
            { ttl: "30m", price: 2.5 },
            { ttl: "12h", price: 5 },
          ],
          read: 0.1,
        },
        batch: { kind: "prices", input: 1, output: 5 },
        longContext: {
          aboveInputTokens: OPENAI_LONG_CONTEXT_THRESHOLD,
          input: 4,
          output: 15,
          cache: {
            kind: "write-read",
            writes: [
              { ttl: "30m", price: 5 },
              { ttl: "12h", price: 10 },
            ],
            read: 0.2,
          },
          batch: { kind: "prices", input: 2, output: 7.5 },
        },
      },
    ],
    sourceUrl: OPENAI_URL,
    checkedAt: CHECKED_AT,
    notes: OPENAI_NOTES,
  },
  {
    provider: "openai",
    id: "gpt-6.1-terra",
    displayName: "GPT-6.1 Terra",
    tier: "mid",
    prices: [
      {
        input: 1,
        output: 5,
        cache: {
          kind: "write-read",
          writes: [
            { ttl: "30m", price: 1.25 },
            { ttl: "12h", price: 2.5 },
          ],
          read: 0.05,
        },
        batch: { kind: "prices", input: 0.5, output: 2.5 },
        longContext: {
          aboveInputTokens: OPENAI_LONG_CONTEXT_THRESHOLD,
          input: 2,
          output: 7.5,
          cache: {
            kind: "write-read",
            writes: [
              { ttl: "30m", price: 2.5 },
              { ttl: "12h", price: 5 },
            ],
            read: 0.1,
          },
          batch: { kind: "prices", input: 1, output: 3.75 },
        },
      },
    ],
    sourceUrl: OPENAI_URL,
    checkedAt: CHECKED_AT,
    notes: OPENAI_NOTES,
  },
  {
    provider: "openai",
    id: "gpt-6-luna",
    displayName: "GPT-6 Luna",
    tier: "small",
    prices: [
      {
        input: 0.1,
        output: 0.5,
        cache: {
          kind: "write-read",
          writes: [
            { ttl: "30m", price: 0.125 },
            { ttl: "12h", price: 0.25 },
          ],
          read: 0.01,
        },
        batch: { kind: "prices", input: 0.05, output: 0.25 },
        longContext: {
          aboveInputTokens: OPENAI_LONG_CONTEXT_THRESHOLD,
          input: 0.2,
          output: 0.75,
          cache: {
            kind: "write-read",
            writes: [
              { ttl: "30m", price: 0.25 },
              { ttl: "12h", price: 0.5 },
            ],
            read: 0.02,
          },
          batch: { kind: "prices", input: 0.1, output: 0.375 },
        },
      },
    ],
    sourceUrl: OPENAI_URL,
    checkedAt: CHECKED_AT,
    notes: OPENAI_NOTES,
  },

  // Anthropic
  {
    provider: "anthropic",
    id: "claude-fable-5-2",
    displayName: "Claude Fable 5.2",
    tier: "flagship",
    prices: [
      {
        input: 8,
        output: 40,
        cache: {
          kind: "write-read",
          writes: [
            { ttl: "5m", price: 10 },
            { ttl: "1h", price: 16 },
          ],
          read: 0.2,
        },
        batch: anthropicBatch(4, 20),
      },
    ],
    sourceUrl: ANTHROPIC_URL,
    checkedAt: CHECKED_AT,
    notes: ["Cache reads are 0.025x base input."],
  },
  {
    provider: "anthropic",
    id: "claude-opus-5-5",
    displayName: "Claude Opus 5.5",
    tier: "high",
    prices: [
      {
        input: 4,
        output: 20,
        cache: {
          kind: "write-read",
          writes: [
            { ttl: "5m", price: 5 },
            { ttl: "1h", price: 8 },
          ],
          read: 0.2,
        },
        batch: anthropicBatch(2, 10),
      },
    ],
    sourceUrl: ANTHROPIC_URL,
    checkedAt: CHECKED_AT,
    notes: ["Cache reads are 0.05x base input."],
  },
  {
    provider: "anthropic",
    id: "claude-sonnet-5-5",
    displayName: "Claude Sonnet 5.5",
    tier: "mid",
    prices: [
      {
        input: 2,
        output: 10,
        cache: {
          kind: "write-read",
          writes: [
            { ttl: "5m", price: 2.5 },
            { ttl: "1h", price: 4 },
          ],
          read: 0.1,
        },
        batch: anthropicBatch(1, 5),
      },
    ],
    sourceUrl: ANTHROPIC_URL,
    checkedAt: CHECKED_AT,
    notes: ["Cache reads are 0.05x base input."],
  },
  {
    provider: "anthropic",
    id: "claude-haiku-5-5",
    displayName: "Claude Haiku 5.5",
    tier: "small",
    prices: [
      {
        input: 0.1,
        output: 0.5,
        cache: {
          kind: "write-read",
          writes: [
            { ttl: "5m", price: 0.125 },
            { ttl: "1h", price: 0.2 },
          ],
          read: 0.01,
        },
        batch: anthropicBatch(0.05, 0.25),
        longContext: {
          aboveInputTokens: 100_000,
          input: 0.5,
          output: 2.5,
          cache: {
            kind: "write-read",
            writes: [
              { ttl: "5m", price: 0.625 },
              { ttl: "1h", price: 1 },
            ],
            read: 0.05,
          },
          batch: anthropicBatch(0.25, 1.25),
        },
      },
    ],
    sourceUrl: ANTHROPIC_URL,
    checkedAt: CHECKED_AT,
    notes: [
      "Priced by prompt length: prompts over 100,000 tokens (including cache reads and writes) pay the long-context prices.",
    ],
  },

  // Google
  {
    provider: "google",
    id: "gemini-4-carbon",
    displayName: "Gemini 4 Carbon",
    tier: "flagship",
    prices: [
      {
        input: 4,
        output: 20,
        cache: { kind: "read", read: 0.2 },
        batch: { kind: "prices", input: 2, output: 10 },
      },
      {
        effectiveFrom: "2027-01-12",
        input: 4,
        output: 20,
        cache: {
          kind: "write-read",
          writes: [{ ttl: "5m", price: 5 }],
          read: 0.2,
        },
        batch: { kind: "prices", input: 2, output: 10 },
      },
    ],
    sourceUrl: GOOGLE_URL,
    checkedAt: CHECKED_AT,
    notes: [
      "Implicit caching only; no storage price listed.",
      "Output price includes thinking tokens.",
      "From 2027-01-12, cache writes on Gemini 4 models cost 1.25x base input.",
    ],
  },
  {
    provider: "google",
    id: "gemini-3.8-flash",
    displayName: "Gemini 3.8 Flash",
    tier: "mid",
    prices: [
      {
        input: 0.75,
        output: 3.75,
        cache: { kind: "read", read: 0.075, storagePerHour: 0.5 },
        batch: { kind: "prices", input: 0.375, output: 1.875 },
      },
      {
        effectiveFrom: "2027-01-01",
        input: 1.5,
        output: 7.5,
        cache: { kind: "read", read: 0.15, storagePerHour: 1 },
        batch: { kind: "prices", input: 0.75, output: 3.75 },
      },
    ],
    sourceUrl: GOOGLE_URL,
    checkedAt: CHECKED_AT,
    notes: [
      "Prices double on 2027-01-01 (announced on the pricing page).",
      "Output price includes thinking tokens.",
    ],
  },
  {
    provider: "google",
    id: "gemini-3.5-flash-lite",
    displayName: "Gemini 3.5 Flash-Lite",
    tier: "small",
    prices: [
      {
        input: 0.3,
        output: 2.5,
        cache: { kind: "read", read: 0.03, storagePerHour: 1 },
        batch: { kind: "prices", input: 0.15, output: 1.25 },
      },
    ],
    sourceUrl: GOOGLE_URL,
    checkedAt: CHECKED_AT,
    notes: ["Output price includes thinking tokens."],
  },

  // Mistral
  {
    provider: "mistral",
    id: "mistral-large-4-0",
    displayName: "Mistral Large 4",
    tier: "flagship",
    prices: [
      {
        input: 0.7,
        output: 2.1,
        cache: { kind: "read", read: 0.07 },
        batch: MISTRAL_BATCH,
      },
    ],
    sourceUrl: MISTRAL_URL,
    batchSourceUrl: MISTRAL_BATCH_URL,
    checkedAt: CHECKED_AT,
    notes: [
      "The mistral.ai pricing FAQ says $0.5 / $1.5; we use the docs pricing table, which matches the model card.",
    ],
  },
  {
    provider: "mistral",
    id: "mistral-small-2603",
    displayName: "Mistral Small 4",
    tier: "mid",
    prices: [
      {
        input: 0.15,
        output: 0.6,
        cache: { kind: "none" },
        batch: MISTRAL_BATCH,
      },
    ],
    sourceUrl: MISTRAL_URL,
    batchSourceUrl: MISTRAL_BATCH_URL,
    checkedAt: CHECKED_AT,
    notes: [],
  },
  {
    provider: "mistral",
    id: "ministral-3b-2512",
    displayName: "Ministral 3 (3B)",
    tier: "small",
    prices: [
      {
        input: 0.1,
        output: 0.1,
        cache: { kind: "none" },
        batch: MISTRAL_BATCH,
      },
    ],
    sourceUrl: MISTRAL_URL,
    batchSourceUrl: MISTRAL_BATCH_URL,
    checkedAt: CHECKED_AT,
    notes: [
      "API id from https://docs.mistral.ai/models/ministral-3-3b-25-12.",
    ],
  },

  // DeepSeek
  {
    provider: "deepseek",
    id: "deepseek-v4-pro",
    displayName: "DeepSeek V4 Pro",
    tier: "flagship",
    prices: [
      {
        input: 1.32,
        output: 3.96,
        cache: { kind: "read", read: 0.044 },
        batch: { kind: "none" },
      },
    ],
    sourceUrl: DEEPSEEK_URL,
    checkedAt: CHECKED_AT,
    notes: [
      "Peak prices. Off-peak rates are half (outside 01:00-04:00 and 06:00-10:00 UTC, Mon-Fri).",
    ],
  },
  {
    provider: "deepseek",
    id: "deepseek-flash",
    displayName: "DeepSeek V4.1 Flash",
    tier: "small",
    prices: [
      {
        input: 0.3,
        output: 1.2,
        cache: { kind: "read", read: 0.006 },
        batch: { kind: "none" },
      },
    ],
    sourceUrl: DEEPSEEK_URL,
    checkedAt: CHECKED_AT,
    notes: [
      "Peak prices. Off-peak rates are half (outside 01:00-04:00 and 06:00-10:00 UTC, Mon-Fri).",
    ],
  },

  // Groq (hosted open-weight)
  {
    provider: "groq",
    id: "openai/gpt-oss-120b",
    displayName: "GPT OSS 120B (Groq)",
    tier: "flagship",
    prices: [
      {
        input: 0.33,
        output: 0.71,
        cache: GROQ_CACHE,
        batch: GROQ_BATCH,
      },
    ],
    sourceUrl: GROQ_URL,
    cacheSourceUrl: GROQ_CACHE_URL,
    batchSourceUrl: GROQ_BATCH_URL,
    checkedAt: CHECKED_AT,
    notes: ["Prompt caching has no extra write cost."],
  },
  {
    provider: "groq",
    id: "openai/gpt-oss-20b",
    displayName: "GPT OSS 20B (Groq)",
    tier: "small",
    prices: [
      {
        input: 0.17,
        output: 0.36,
        cache: GROQ_CACHE,
        batch: GROQ_BATCH,
      },
    ],
    sourceUrl: GROQ_URL,
    cacheSourceUrl: GROQ_CACHE_URL,
    batchSourceUrl: GROQ_BATCH_URL,
    checkedAt: CHECKED_AT,
    notes: ["Prompt caching has no extra write cost."],
  },
] as const satisfies readonly ModelPricing[];

export type ModelId = (typeof MODELS)[number]["id"];

export const PROVIDERS = [
  "openai",
  "anthropic",
  "google",
  "mistral",
  "deepseek",
  "groq",
] as const satisfies readonly ProviderId[];
