import { Ratelimit } from "@upstash/ratelimit";

import {
  memoryRateLimiter,
  upstashRateLimiter,
  type RateLimiter,
} from "@/lib/limits/rate-limit";
import { upstashRedis, type UpstashEnv } from "@/lib/limits/upstash";

export interface LimitsEnv extends UpstashEnv {
  readonly NODE_ENV?: string;
}

export interface RateRule {
  /** Keeps each limit's counts apart in Redis. */
  readonly name: string;
  readonly max: number;
  readonly windowMs: number;
}

/**
 * Upstash when it is set up, memory during development, and null in
 * production without Upstash: counting in memory would not hold there.
 */
export function sharedRateLimiter(
  env: LimitsEnv,
  { name, max, windowMs }: RateRule,
): RateLimiter | null {
  const redis = upstashRedis(env);
  if (redis) {
    return upstashRateLimiter(
      new Ratelimit({
        redis,
        limiter: Ratelimit.slidingWindow(max, `${windowMs} ms`),
        prefix: `toknary:${name}`,
      }),
    );
  }
  return env.NODE_ENV === "production" ? null : memoryRateLimiter({ max, windowMs });
}
