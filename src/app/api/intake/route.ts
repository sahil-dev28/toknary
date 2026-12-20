import { handleIntake } from "@/lib/intake/handler";
import { intakeLimits } from "@/lib/intake/setup";

/** Seconds. A little more than our own timeout, so we answer first. */
export const maxDuration = 20;

const limits = intakeLimits(process.env);

export async function POST(request: Request) {
  return handleIntake(request, {
    apiKey: process.env.LLM_API_KEY,
    limits,
    timeoutMs: 15_000,
    retryDelayMs: 1_000,
  });
}
