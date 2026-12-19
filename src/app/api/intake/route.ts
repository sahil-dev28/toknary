import { handleIntake } from "@/lib/intake/handler";
import { memoryRateLimiter, noSpendCap } from "@/lib/intake/limits";

/** Seconds. A little more than our own timeout, so we answer first. */
export const maxDuration = 20;

const limiter = memoryRateLimiter({ max: 5, windowMs: 10 * 60 * 1000 });

export async function POST(request: Request) {
  return handleIntake(request, {
    apiKey: process.env.LLM_API_KEY,
    limiter,
    spend: noSpendCap,
    timeoutMs: 15_000,
    retryDelayMs: 1_000,
  });
}
