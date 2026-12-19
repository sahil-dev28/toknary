/**
 * Checks what the AI sends back before any of it reaches the form.
 *
 * The API can force the shape of the JSON but not number ranges, and it may
 * still return something cut off. So every answer is validated here, with the
 * workload form's own rules, and one bad value rejects the whole answer.
 */

import { z } from "zod";

import {
  formLineSchema,
  parseWorkload,
  type FormField,
  type FormLine,
} from "@/lib/workload/schema";

export const MAX_WORKLOADS = 10;
const MAX_NOTE_LENGTH = 200;

/** "stated": the user said it. "guessed": the AI worked it out or assumed it. */
const sourced = <T extends z.ZodType>(value: T) =>
  z.object({ value, source: z.enum(["stated", "guessed"]) });

const { model, task, requirement } = formLineSchema.shape;

/** The shape we ask the AI for. Number ranges are checked by the form's rules. */
export const intakeOutputSchema = z.object({
  workloads: z.array(
    z.object({
      model: sourced(model),
      requestsPerMonth: sourced(z.number()),
      avgInputTokens: sourced(z.number()),
      avgOutputTokens: sourced(z.number()),
      task: sourced(task),
      requirement: sourced(requirement),
      repeatedPrefixPercent: sourced(z.number()),
      deferrablePercent: sourced(z.number()),
      note: z.string(),
    }),
  ),
});

type AiWorkload = z.infer<typeof intakeOutputSchema>["workloads"][number];

export interface IntakeWorkload {
  /** A form line without its id; the form gives it one. */
  readonly values: Omit<FormLine, "id">;
  readonly guessed: readonly FormField[];
  /** One plain sentence about how the text was read. May be empty. */
  readonly note: string;
}

export type IntakeOutput =
  | { readonly ok: true; readonly workloads: IntakeWorkload[] }
  | { readonly ok: false; readonly reason: "invalid" | "nothing-found" };

const INVALID: IntakeOutput = { ok: false, reason: "invalid" };

/** As a person would type it: 40000 becomes "40,000". */
const asTyped = (value: number) => value.toLocaleString("en-US");

const MULTIPLIERS: Readonly<Record<string, number>> = {
  k: 1_000,
  thousand: 1_000,
  m: 1_000_000,
  million: 1_000_000,
};

/** Every number written in the text: "40k", "1.5 million" and "200,000" count. */
function numbersIn(text: string): Set<number> {
  const matches = text.matchAll(
    /(\d[\d,]*(?:\.\d+)?)\s*(k|m|thousand|million)?\b/gi,
  );
  return new Set(
    Array.from(matches, ([, digits, unit]) =>
      Math.round(
        Number(digits.replaceAll(",", "")) *
          (unit ? MULTIPLIERS[unit.toLowerCase()] : 1),
      ),
    ),
  );
}

function toIntakeWorkload(
  { note, ...fields }: AiWorkload,
  writtenNumbers: ReadonlySet<number>,
): IntakeWorkload {
  return {
    values: {
      model: fields.model.value,
      requestsPerMonth: asTyped(fields.requestsPerMonth.value),
      avgInputTokens: asTyped(fields.avgInputTokens.value),
      avgOutputTokens: asTyped(fields.avgOutputTokens.value),
      task: fields.task.value,
      requirement: fields.requirement.value,
      repeatedPrefixPercent: asTyped(fields.repeatedPrefixPercent.value),
      deferrablePercent: asTyped(fields.deferrablePercent.value),
    },
    // The AI sometimes calls its own math "stated", so numbers are checked.
    guessed: (Object.keys(fields) as (keyof typeof fields)[]).filter((field) => {
      const { value, source } = fields[field];
      return (
        source === "guessed" ||
        (typeof value === "number" && !writtenNumbers.has(value))
      );
    }),
    note: note.trim().slice(0, MAX_NOTE_LENGTH),
  };
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

/** `description` is what the user wrote, `answer` what the AI made of it. */
export function parseIntakeOutput(
  answer: string,
  description: string,
): IntakeOutput {
  const result = intakeOutputSchema.safeParse(parseJson(answer));
  if (!result.success) return INVALID;

  const writtenNumbers = numbersIn(description);
  const workloads = result.data.workloads.map((workload) =>
    toIntakeWorkload(workload, writtenNumbers),
  );
  if (workloads.length === 0) return { ok: false, reason: "nothing-found" };
  if (workloads.length > MAX_WORKLOADS) return INVALID;

  const lines = workloads.map(({ values }, index) => ({
    id: `line-${index + 1}`,
    ...values,
  }));
  return parseWorkload(lines).ok ? { ok: true, workloads } : INVALID;
}
