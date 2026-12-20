/** Asks Gemini to read a description. Server only: it needs the API key. */

import { setTimeout as sleep } from "node:timers/promises";

import { z } from "zod";

import type { IntakeResponse } from "@/lib/intake/contract";
import { intakeOutputSchema, parseIntakeOutput } from "@/lib/intake/output";
import { SYSTEM_PROMPT, userMessage } from "@/lib/intake/prompt";
import type { Reservation, SpendGuard } from "@/lib/limits/spend-cap";

const API_URL = "https://generativelanguage.googleapis.com/v1beta/interactions";
const API_REVISION = "2026-05-20";
const MODEL = "gemini-3.5-flash-lite";
const MAX_OUTPUT_TOKENS = 6000;

/** Gemini 3.5 Flash-Lite, USD per token. Thinking is billed as output. */
const INPUT_PRICE = 0.3 / 1_000_000;
const OUTPUT_PRICE = 2.5 / 1_000_000;

/**
 * More than any call can cost. Reserved before each call, and kept when a call
 * ends without a usage report.
 */
const WORST_CASE_USD = 10_000 * INPUT_PRICE + MAX_OUTPUT_TOKENS * OUTPUT_PRICE;

/** The parts of Google's answer we read. */
const interactionSchema = z.object({
  status: z.string(),
  steps: z
    .array(
      z.object({
        type: z.string(),
        content: z.array(z.object({ text: z.string().optional() })).optional(),
      }),
    )
    .default([]),
  usage: z.object({
    total_input_tokens: z.number().default(0),
    total_output_tokens: z.number().default(0),
    total_thought_tokens: z.number().default(0),
  }),
});

interface Call {
  readonly response: IntakeResponse;
  readonly costUsd: number;
  /** Google had no room for the request. Usually gone a moment later. */
  readonly overloaded?: boolean;
}

async function callGemini(
  text: string,
  apiKey: string,
  signal: AbortSignal,
  fetch: typeof globalThis.fetch,
): Promise<Call> {
  try {
    const response = await fetch(API_URL, {
      method: "POST",
      signal,
      headers: {
        "Content-Type": "application/json",
        "Api-Revision": API_REVISION,
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        model: MODEL,
        system_instruction: SYSTEM_PROMPT,
        input: userMessage(text),
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: z.toJSONSchema(intakeOutputSchema),
        },
        generation_config: {
          max_output_tokens: MAX_OUTPUT_TOKENS,
          thinking_level: "minimal",
        },
        store: false,
      }),
    });
    if (!response.ok) {
      // Only the status: Google's message could repeat the user's text.
      console.error("AI intake failed", { status: response.status });
      return {
        response: { ok: false, reason: "failed" },
        costUsd: WORST_CASE_USD,
        overloaded: response.status === 503,
      };
    }

    const { status, steps, usage } = interactionSchema.parse(
      await response.json(),
    );
    const costUsd =
      usage.total_input_tokens * INPUT_PRICE +
      (usage.total_output_tokens + usage.total_thought_tokens) * OUTPUT_PRICE;

    if (status !== "completed") {
      console.error("AI intake failed", { status });
      const reason = status === "incomplete" ? "invalid" : "failed";
      return { response: { ok: false, reason }, costUsd };
    }
    const answer = steps
      .filter((step) => step.type === "model_output")
      .flatMap((step) => step.content ?? [])
      .map((content) => content.text ?? "")
      .join("");
    return { response: parseIntakeOutput(answer, text), costUsd };
  } catch (error) {
    const reason = signal.aborted ? "timeout" : "failed";
    const name = error instanceof Error ? error.name : "Unknown";
    console.error("AI intake failed", { reason, name });
    return { response: { ok: false, reason }, costUsd: WORST_CASE_USD };
  }
}

/** Only the error's name: Upstash's message repeats the visitor's IP address. */
export function logLimitError(limit: string, error: unknown): void {
  const name = error instanceof Error ? error.name : "Unknown";
  console.error("Could not check a limit", { limit, name });
}

/** Resolves early when the time limit hits. */
function wait(ms: number, signal: AbortSignal): Promise<void> {
  return sleep(ms, undefined, { signal }).catch(() => {});
}

export interface ExtractOptions {
  readonly apiKey: string;
  readonly spend: SpendGuard;
  /** For everything together: both calls and the pause between them. */
  readonly timeoutMs: number;
  readonly retryDelayMs: number;
  readonly fetch?: typeof globalThis.fetch;
}

/** Calls the AI, and once more if it was overloaded. Every call is counted. */
export async function extractWorkloads(
  text: string,
  {
    apiKey,
    spend,
    timeoutMs,
    retryDelayMs,
    fetch = globalThis.fetch,
  }: ExtractOptions,
): Promise<IntakeResponse> {
  const signal = AbortSignal.timeout(timeoutMs);

  const attempt = async (): Promise<Call> => {
    const refuse = (reason: "off" | "spend-cap"): Call => ({
      response: { ok: false, reason },
      costUsd: 0,
    });
    let reservation: Reservation | null;
    try {
      reservation = await spend.reserve(WORST_CASE_USD);
    } catch (error) {
      logLimitError("spend cap", error);
      return refuse("off");
    }
    if (!reservation) return refuse("spend-cap");

    const call = await callGemini(text, apiKey, signal, fetch);
    try {
      await reservation.settle(call.costUsd);
    } catch (error) {
      // The full reservation stays counted, which is the safe side.
      logLimitError("spend cap", error);
    }
    return call;
  };

  const first = await attempt();
  if (!first.overloaded) return first.response;

  await wait(retryDelayMs, signal);
  if (signal.aborted) return { ok: false, reason: "timeout" };
  return (await attempt()).response;
}
