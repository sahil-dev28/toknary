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

const formValuesSchema = z.object({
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

/** What a saved line must look like. Numbers may still be invalid text. */
export const formLineSchema = formValuesSchema.extend({
  id: z.string().min(1),
  /** Values the AI inferred and the user hasn't edited yet. */
  guessed: z.array(formValuesSchema.keyof()).readonly().optional(),
  /** How the AI read the description, in one or two sentences. */
  note: z.string().optional(),
});

export type FormValues = z.infer<typeof formValuesSchema>;
export type FormLine = z.infer<typeof formLineSchema>;
export type FormField = keyof FormValues;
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

const EXAMPLE: FormValues = {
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
  return (
    !line.guessed &&
    (Object.keys(EXAMPLE) as FormField[]).every(
      (field) => line[field] === EXAMPLE[field],
    )
  );
}

/**
 * Sets a field. An edited value is the user's own, so it is no longer guessed,
 * and once nothing is guessed the note has nothing left to explain.
 */
export function editLine(
  { guessed, note, ...line }: FormLine,
  field: FormField,
  value: string,
): FormLine {
  const stillGuessed = guessed?.filter((other) => other !== field) ?? [];
  return {
    ...line,
    [field]: value,
    ...(stillGuessed.length > 0 && { guessed: stillGuessed, note }),
  };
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
