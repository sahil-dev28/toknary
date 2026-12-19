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

function toIntakeWorkload({ note, ...fields }: AiWorkload): IntakeWorkload {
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
    guessed: (Object.keys(fields) as (keyof typeof fields)[]).filter(
      (field) => fields[field].source === "guessed",
    ),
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

export function parseIntakeOutput(text: string): IntakeOutput {
  const result = intakeOutputSchema.safeParse(parseJson(text));
  if (!result.success) return INVALID;

  const workloads = result.data.workloads.map(toIntakeWorkload);
  if (workloads.length === 0) return { ok: false, reason: "nothing-found" };
  if (workloads.length > MAX_WORKLOADS) return INVALID;

  const lines = workloads.map(({ values }, index) => ({
    id: `line-${index + 1}`,
    ...values,
  }));
  return parseWorkload(lines).ok ? { ok: true, workloads } : INVALID;
}
