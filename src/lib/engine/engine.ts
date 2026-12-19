/**
 * The cost engine: prices each workload line, runs the four self-serve levers
 * in a fixed order, and adds Meterline committed capacity separately.
 *
 * Order: downgrade → routing → caching → batch. Each lever works on the
 * slices the previous one left, and its saving is the cost before minus the
 * cost after, so the savings add up exactly to current − optimised.
 */

import {
  ASSUMPTION_NOTES,
  MIN_LEVER_SAVING,
  MIN_NOTICEABLE_SAVINGS,
  MIN_WORTHWHILE_SAVINGS,
} from "@/lib/engine/assumptions";
import { applyBatch } from "@/lib/engine/levers/batch";
import { applyCaching } from "@/lib/engine/levers/caching";
import { committedCapacity } from "@/lib/engine/levers/committed";
import { applyDowngrade } from "@/lib/engine/levers/downgrade";
import { applyRouting } from "@/lib/engine/levers/routing";
import {
  currentSlice,
  formatUsd,
  slicesCost,
} from "@/lib/engine/prices";
import type {
  EngineContext,
  LeverId,
  LeverResult,
  LeverStep,
  LineResult,
  Report,
  Slice,
  WorkloadLine,
} from "@/lib/engine/types";
import { MODELS, type IsoDate } from "@/lib/pricing/models";
import {
  QUALITY_REQUIREMENTS,
  TASK_TYPES,
  type KnownModel,
} from "@/lib/tiers/tiers";

const MONTHS_PER_YEAR = 12;

type Lever = (
  slices: readonly Slice[],
  line: WorkloadLine,
  ctx: EngineContext,
) => LeverStep;

const SELF_SERVE_LEVERS: readonly (readonly [LeverId, Lever])[] = [
  ["routing", applyRouting],
  ["caching", applyCaching],
  ["batch", applyBatch],
];

/** Price periods are picked by comparing date strings, so the format matters. */
function validateAsOf(asOf: IsoDate) {
  const parsed = new Date(`${asOf}T00:00:00Z`);
  const isRealDate =
    /^\d{4}-\d{2}-\d{2}$/.test(asOf) &&
    !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === asOf;
  if (!isRealDate) {
    throw new Error(`asOf must be a real YYYY-MM-DD date, got "${asOf}"`);
  }
}

function validate(line: WorkloadLine, index: number, ctx: EngineContext) {
  const fail = (problem: string): never => {
    throw new Error(`Line ${index + 1}: ${problem}`);
  };
  const model = ctx.models.find((candidate) => candidate.id === line.model);
  if (!model) fail(`unknown model "${line.model}"`);
  else if (model.provider !== line.provider) {
    fail(`model "${line.model}" is not a ${line.provider} model`);
  }
  if (!TASK_TYPES.includes(line.task)) fail(`unknown task "${line.task}"`);
  if (!QUALITY_REQUIREMENTS.includes(line.requirement)) {
    fail(`unknown requirement "${line.requirement}"`);
  }
  for (const field of [
    "requestsPerMonth",
    "avgInputTokens",
    "avgOutputTokens",
  ] as const) {
    const value = line[field];
    if (!Number.isFinite(value) || value < 0) {
      fail(`${field} must be a number 0 or above`);
    }
  }
  for (const field of ["repeatedPrefixShare", "deferrableShare"] as const) {
    const value = line[field];
    if (!Number.isFinite(value) || value < 0 || value > 1) {
      fail(`${field} must be between 0 and 1`);
    }
  }
}

function analyseLine(line: WorkloadLine, ctx: EngineContext): LineResult {
  const start = [currentSlice(line)];
  const currentMonthly = slicesCost(start, line, ctx);

  if (line.requestsPerMonth === 0) {
    const ids: LeverId[] = ["downgrade", ...SELF_SERVE_LEVERS.map(([id]) => id)];
    return {
      line,
      currentMonthly,
      optimisedMonthly: currentMonthly,
      levers: ids.map((lever) => ({
        lever,
        applied: false,
        monthlySaving: 0,
        reason: "No traffic, so there is nothing to save.",
      })),
      downgradeOptions: [],
      slices: start,
    };
  }

  const levers: LeverResult[] = [];
  let slices: readonly Slice[] = start;
  let cost = currentMonthly;

  const record = (lever: LeverId, step: LeverStep) => {
    const after = slicesCost(step.slices, line, ctx);
    if (step.applied && cost - after < MIN_LEVER_SAVING) {
      // Not worth a change: keep the slices the previous lever left.
      levers.push({
        lever,
        applied: false,
        monthlySaving: 0,
        reason: "Saves less than a cent a month.",
      });
      return;
    }
    levers.push({
      lever,
      applied: step.applied,
      monthlySaving: cost - after,
      reason: step.reason,
    });
    slices = step.slices;
    cost = after;
  };

  const downgrade = applyDowngrade(slices, line, ctx);
  record("downgrade", downgrade);
  for (const [id, lever] of SELF_SERVE_LEVERS) {
    record(id, lever(slices, line, ctx));
  }

  return {
    line,
    currentMonthly,
    optimisedMonthly: cost,
    levers,
    downgradeOptions: downgrade.options,
    slices,
  };
}

export function analyse(
  lines: readonly WorkloadLine[],
  options: { asOf: IsoDate; models?: readonly KnownModel[] },
): Report {
  const ctx: EngineContext = {
    asOf: options.asOf,
    models: options.models ?? MODELS,
  };
  validateAsOf(options.asOf);
  lines.forEach((line, index) => validate(line, index, ctx));

  const results = lines.map((line) => analyseLine(line, ctx));
  const currentMonthly = results.reduce((s, r) => s + r.currentMonthly, 0);
  const optimisedMonthly = results.reduce((s, r) => s + r.optimisedMonthly, 0);
  const monthlySavings = currentMonthly - optimisedMonthly;
  const committed = committedCapacity(optimisedMonthly);

  let verdict: Report["verdict"];
  let headline: string;
  if (monthlySavings < MIN_NOTICEABLE_SAVINGS) {
    verdict = "already-efficient";
    headline = "Your setup is already efficient.";
  } else if (monthlySavings < MIN_WORTHWHILE_SAVINGS) {
    verdict = "small-savings";
    headline = `You could save ${formatUsd(monthlySavings)}/month, but it may not be worth the work.`;
  } else {
    verdict = "savings";
    headline = `You could save ${formatUsd(monthlySavings)}/month (${formatUsd(monthlySavings * MONTHS_PER_YEAR)}/year).`;
  }
  let committedMention: string | null = null;
  if (committed.applies) {
    committedMention = verdict === "already-efficient"
      ? `Meterline's committed pricing could still save you ${formatUsd(committed.monthlySaving)}/month.`
      : `Meterline's committed pricing could save a further ${formatUsd(committed.monthlySaving)}/month.`;
  }

  return {
    asOf: options.asOf,
    lines: results,
    totals: {
      currentMonthly,
      optimisedMonthly,
      monthlySavings,
      annualSavings: monthlySavings * MONTHS_PER_YEAR,
    },
    committed,
    verdict,
    headline,
    committedMention,
    message: committedMention ? `${headline} ${committedMention}` : headline,
    assumptions: {
      currentCostExcludesCachingAndBatch: true,
      notes: ASSUMPTION_NOTES,
    },
  };
}
