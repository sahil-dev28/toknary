import { Redis } from "@upstash/redis";

export interface UpstashEnv {
  readonly UPSTASH_REDIS_REST_URL?: string;
  readonly UPSTASH_REDIS_REST_TOKEN?: string;
}

/** Null when Upstash isn't set up. */
export function upstashRedis({
  UPSTASH_REDIS_REST_URL: url,
  UPSTASH_REDIS_REST_TOKEN: token,
}: UpstashEnv): Redis | null {
  if (!url || !token) return null;
  return new Redis({
    url,
    token,
    // Fail fast: a visitor is waiting. A function, so that a timeout throws.
    signal: () => AbortSignal.timeout(1500),
    retry: { retries: 1, backoff: () => 100 },
  });
}
