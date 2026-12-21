/**
 * Checks workloads that come from outside: from a browser, or from the
 * database. The form has its own, friendlier rules in `schema.ts`.
 */

import { z } from "zod";

import type { WorkloadLine } from "@/lib/engine";
import { MODELS } from "@/lib/pricing/models";
import { QUALITY_REQUIREMENTS, TASK_TYPES } from "@/lib/tiers/tiers";

export const MAX_LINES = 20;
/** Far above any real workload, and low enough that every cost stays finite. */
export const MAX_AMOUNT = 1e12;

const amount = z.number().min(0).max(MAX_AMOUNT);
const share = z.number().min(0).max(1);

/** Unknown fields are dropped, so nothing private can ride along. */
const workloadLineSchema = z
  .object({
    provider: z.enum(MODELS.map((model) => model.provider)),
    model: z.enum(MODELS.map((model) => model.id)),
    requestsPerMonth: amount,
    avgInputTokens: amount,
    avgOutputTokens: amount,
    task: z.enum(TASK_TYPES),
    requirement: z.enum(QUALITY_REQUIREMENTS),
    repeatedPrefixShare: share,
    deferrableShare: share,
  })
  .refine(
    ({ provider, model }) =>
      MODELS.find((candidate) => candidate.id === model)?.provider === provider,
    { error: "This provider doesn't offer that model.", path: ["model"] },
  ) satisfies z.ZodType<WorkloadLine>;

export const workloadLinesSchema = z
  .array(workloadLineSchema)
  .min(1)
  .max(MAX_LINES);
