import type { IsoDate, ModelId, ProviderId } from "@/lib/pricing/models";
import type {
  KnownModel,
  QualityRequirement,
  QualityTier,
  TaskType,
} from "@/lib/tiers/tiers";

/** One workload the customer runs today. */
export interface WorkloadLine {
  readonly provider: ProviderId;
  readonly model: ModelId;
  readonly requestsPerMonth: number;
  readonly avgInputTokens: number;
  readonly avgOutputTokens: number;
  readonly task: TaskType;
  readonly requirement: QualityRequirement;
  /** Share of input tokens that is a repeated prefix, 0–1. */
  readonly repeatedPrefixShare: number;
  /** Share of requests that can wait 24h, 0–1. */
  readonly deferrableShare: number;
}

/**
 * Part of a line's requests, all on one model and handled the same way.
 * Every slice of a line shares that line's token profile.
 */
export interface Slice {
  readonly model: ModelId;
  readonly requests: number;
  readonly cached: boolean;
  readonly batched: boolean;
}

export interface EngineContext {
  /** Prices are taken as of this date; the engine never reads the clock. */
  readonly asOf: IsoDate;
  readonly models: readonly KnownModel[];
}

export type LeverId = "downgrade" | "routing" | "caching" | "batch";

/** What a lever hands to the next one. */
export interface LeverStep {
  readonly slices: readonly Slice[];
  readonly applied: boolean;
  /** One sentence: what changed, or why nothing did. */
  readonly reason: string;
}

export interface LeverResult {
  readonly lever: LeverId;
  readonly applied: boolean;
  /** USD per month, unrounded. */
  readonly monthlySaving: number;
  readonly reason: string;
}

export interface DowngradeOption {
  readonly model: ModelId;
  readonly displayName: string;
  readonly provider: ProviderId;
  /** USD per month for the whole line at list price. */
  readonly monthlyCost: number;
  readonly tier: QualityTier;
  readonly tradeOff: string;
}

export interface LineResult {
  readonly line: WorkloadLine;
  readonly currentMonthly: number;
  /** After the four self-serve levers. */
  readonly optimisedMonthly: number;
  /** Exactly four, in lever order. */
  readonly levers: readonly LeverResult[];
  /** Up to three cheapest allowed alternatives to the current model. */
  readonly downgradeOptions: readonly DowngradeOption[];
  readonly slices: readonly Slice[];
}

/** Meterline committed capacity, reported apart from the self-serve levers. */
export interface CommittedResult {
  readonly applies: boolean;
  readonly monthlySaving: number;
  readonly annualSaving: number;
  readonly reason: string;
  readonly isAssumption: true;
}

export interface Report {
  readonly asOf: IsoDate;
  readonly lines: readonly LineResult[];
  readonly totals: {
    readonly currentMonthly: number;
    readonly optimisedMonthly: number;
    readonly monthlySavings: number;
    readonly annualSavings: number;
  };
  readonly committed: CommittedResult;
  readonly verdict: "savings" | "small-savings" | "already-efficient";
  /** The verdict in one sentence. */
  readonly headline: string;
  /** One sentence on committed capacity, or null when it isn't offered. */
  readonly committedMention: string | null;
  /** Headline and committed mention together. */
  readonly message: string;
  readonly assumptions: {
    readonly currentCostExcludesCachingAndBatch: true;
    readonly notes: readonly string[];
  };
}
