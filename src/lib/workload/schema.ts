/**
 * The workload form's state, and how it becomes engine input.
 *
 * The form keeps numbers as the text people typed, so half-finished input
 * survives a reload. `parseWorkload` applies the engine's rules and returns
 * either engine lines or one clear message per bad field.
 */

import { z } from "zod";

import type { WorkloadLine } from "@/lib/engine";
import { MODELS } from "@/lib/pricing/models";
import { QUALITY_REQUIREMENTS, TASK_TYPES } from "@/lib/tiers/tiers";

/** What a saved line must look like. Numbers may still be invalid text. */
export const formLineSchema = z.object({
  id: z.string().min(1),
  model: z.enum(MODELS.map((model) => model.id)),
  requestsPerMonth: z.string(),
  avgInputTokens: z.string(),
  avgOutputTokens: z.string(),
  task: z.enum(TASK_TYPES),
  requirement: z.enum(QUALITY_REQUIREMENTS),
  /** 0–100, as typed. */
  repeatedPrefixPercent: z.string(),
  /** 0–100, as typed. */
  deferrablePercent: z.string(),
});

export type FormLine = z.infer<typeof formLineSchema>;
export type FormField = Exclude<keyof FormLine, "id">;
export type LineErrors = Partial<Record<FormField, string>>;

export type ParsedWorkload =
  | { readonly ok: true; readonly lines: WorkloadLine[] }
  | {
      readonly ok: false;
      /** Keyed by form line id. */
      readonly errors: Record<string, LineErrors>;
    };

const NUMBER_MESSAGE = "Enter a number, like 10,000.";
const PERCENT_MESSAGE = "Must be between 0 and 100.";

/** Digits with optional thousands separators and decimals. No "1e3" or "0x10". */
const PLAIN_NUMBER = /^-?(\d+|\d{1,3}(,\d{3})+)(\.\d+)?$/;

const numberText = z
  .string()
  .trim()
  .regex(PLAIN_NUMBER, { error: NUMBER_MESSAGE, abort: true })
  .transform((text) => Number(text.replaceAll(",", "")));

const amount = numberText.pipe(
  z.number({ error: "That number is too large." }).min(0, {
    error: "Must be 0 or more.",
  }),
);

const share = numberText
  .pipe(
    z
      .number({ error: PERCENT_MESSAGE })
      .min(0, { error: PERCENT_MESSAGE })
      .max(100, { error: PERCENT_MESSAGE }),
  )
  .transform((percent) => percent / 100);

const lineSchema = formLineSchema.extend({
  requestsPerMonth: amount,
  avgInputTokens: amount,
  avgOutputTokens: amount,
  repeatedPrefixPercent: share,
  deferrablePercent: share,
});

function toEngineLine(line: z.infer<typeof lineSchema>): WorkloadLine {
  const model = MODELS.find((candidate) => candidate.id === line.model);
  if (!model) throw new Error(`Unknown model: ${line.model}`);
  return {
    provider: model.provider,
    model: line.model,
    requestsPerMonth: line.requestsPerMonth,
    avgInputTokens: line.avgInputTokens,
    avgOutputTokens: line.avgOutputTokens,
    task: line.task,
    requirement: line.requirement,
    repeatedPrefixShare: line.repeatedPrefixPercent,
    deferrableShare: line.deferrablePercent,
  };
}

export function parseWorkload(lines: readonly FormLine[]): ParsedWorkload {
  const parsed: WorkloadLine[] = [];
  const errors: Record<string, LineErrors> = {};

  for (const line of lines) {
    const result = lineSchema.safeParse(line);
    if (result.success) {
      parsed.push(toEngineLine(result.data));
      continue;
    }
    const lineErrors: LineErrors = {};
    for (const issue of result.error.issues) {
      const field = issue.path[0] as FormField;
      lineErrors[field] ??= issue.message;
    }
    errors[line.id] = lineErrors;
  }

  return Object.keys(errors).length > 0
    ? { ok: false, errors }
    : { ok: true, lines: parsed };
}

const EXAMPLE: Omit<FormLine, "id"> = {
  model: "claude-sonnet-5-5",
  requestsPerMonth: "10,000",
  avgInputTokens: "2,000",
  avgOutputTokens: "500",
  task: "chat",
  requirement: "good-enough",
  repeatedPrefixPercent: "40",
  deferrablePercent: "20",
};

/** The support-bot style line a first-time visitor sees. Same id every time. */
export function exampleLine(): FormLine {
  return { id: "line-1", ...EXAMPLE };
}

/** True until the visitor changes something, so the card can say "example". */
export function isExampleLine(line: FormLine): boolean {
  return (Object.keys(EXAMPLE) as FormField[]).every(
    (field) => line[field] === EXAMPLE[field],
  );
}

/** A plain starting line with an id none of `existing` uses. */
export function createLine(existing: readonly FormLine[]): FormLine {
  const used = existing.map((line) => Number(line.id.replace("line-", "")) || 0);
  return {
    id: `line-${Math.max(0, ...used) + 1}`,
    model: "claude-sonnet-5-5",
    requestsPerMonth: "1,000",
    avgInputTokens: "1,000",
    avgOutputTokens: "300",
    task: "chat",
    requirement: "good-enough",
    repeatedPrefixPercent: "0",
    deferrablePercent: "0",
  };
}
