/** Which limits guard the AI intake, depending on what is set up. */

import { Ratelimit } from "@upstash/ratelimit";

import {
  memoryRateLimiter,
  upstashRateLimiter,
  type RateLimiter,
} from "@/lib/limits/rate-limit";
import {
  dailyCapUsd,
  memoryLedger,
  spendCap,
  upstashLedger,
  type SpendGuard,
} from "@/lib/limits/spend-cap";
import { upstashRedis, type UpstashEnv } from "@/lib/limits/upstash";

export interface IntakeEnv extends UpstashEnv {
  readonly NODE_ENV?: string;
  readonly LLM_API_KEY?: string;
  readonly LLM_DAILY_SPEND_CAP_USD?: string;
}

export interface IntakeLimits {
  readonly limiter: RateLimiter;
  readonly spend: SpendGuard;
}

const MAX_REQUESTS = 5;
const WINDOW_MS = 10 * 60 * 1000;

/**
 * Null in production without Upstash: counting in memory would not hold there,
 * so the AI stays off rather than run without a real cap.
 */
export function intakeLimits(env: IntakeEnv): IntakeLimits | null {
  const capUsd = dailyCapUsd(env.LLM_DAILY_SPEND_CAP_USD);
  const redis = upstashRedis(env);
  if (redis) {
    return {
      limiter: upstashRateLimiter(
        new Ratelimit({
          redis,
          limiter: Ratelimit.slidingWindow(MAX_REQUESTS, `${WINDOW_MS} ms`),
          prefix: "toknary:intake",
        }),
      ),
      spend: spendCap({ capUsd, ledger: upstashLedger(redis) }),
    };
  }
  if (env.NODE_ENV === "production") return null;
  return {
    limiter: memoryRateLimiter({ max: MAX_REQUESTS, windowMs: WINDOW_MS }),
    spend: spendCap({ capUsd, ledger: memoryLedger() }),
  };
}

/** False hides the AI box, so nobody types into something that can't work. */
export function aiIsSetUp(env: IntakeEnv): boolean {
  return Boolean(env.LLM_API_KEY) && intakeLimits(env) !== null;
}
