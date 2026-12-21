/** Which limits guard the AI intake, depending on what is set up. */

import type { RateLimiter } from "@/lib/limits/rate-limit";
import { sharedRateLimiter, type LimitsEnv } from "@/lib/limits/setup";
import {
  dailyCapUsd,
  memoryLedger,
  spendCap,
  upstashLedger,
  type SpendGuard,
} from "@/lib/limits/spend-cap";
import { upstashRedis } from "@/lib/limits/upstash";

export interface IntakeEnv extends LimitsEnv {
  readonly LLM_API_KEY?: string;
  readonly LLM_DAILY_SPEND_CAP_USD?: string;
}

export interface IntakeLimits {
  readonly limiter: RateLimiter;
  readonly spend: SpendGuard;
}

/**
 * Null in production without Upstash: counting in memory would not hold there,
 * so the AI stays off rather than run without a real cap.
 */
export function intakeLimits(env: IntakeEnv): IntakeLimits | null {
  const limiter = sharedRateLimiter(env, {
    name: "intake",
    max: 5,
    windowMs: 10 * 60 * 1000,
  });
  if (!limiter) return null;
  const capUsd = dailyCapUsd(env.LLM_DAILY_SPEND_CAP_USD);
  const redis = upstashRedis(env);
  return {
    limiter,
    spend: spendCap({ capUsd, ledger: redis ? upstashLedger(redis) : memoryLedger() }),
  };
}

/** False hides the AI box, so nobody types into something that can't work. */
export function aiIsSetUp(env: IntakeEnv): boolean {
  return Boolean(env.LLM_API_KEY) && intakeLimits(env) !== null;
}
