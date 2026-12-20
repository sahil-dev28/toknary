/** How many requests one visitor may send. */

import type { Ratelimit } from "@upstash/ratelimit";

export type RateLimitResult =
  | { readonly allowed: true }
  | { readonly allowed: false; readonly retryAfterMs: number };

export interface RateLimiter {
  /** Throws when the limit can't be checked. The caller decides what then. */
  check(key: string): Promise<RateLimitResult>;
}

/**
 * Counts requests in this process only. Fine for development and tests. On a
 * host with several server instances each one would count separately.
 */
export function memoryRateLimiter({
  max,
  windowMs,
  now = Date.now,
}: {
  readonly max: number;
  readonly windowMs: number;
  readonly now?: () => number;
}): RateLimiter {
  const windows = new Map<string, { count: number; endsAt: number }>();

  return {
    async check(key) {
      const time = now();
      // Drop finished windows so the map can't grow forever.
      for (const [other, { endsAt }] of windows) {
        if (endsAt <= time) windows.delete(other);
      }
      const current = windows.get(key) ?? { count: 0, endsAt: time + windowMs };
      if (current.count >= max) {
        return { allowed: false, retryAfterMs: current.endsAt - time };
      }
      windows.set(key, { ...current, count: current.count + 1 });
      return { allowed: true };
    },
  };
}

/** Shared by every server instance. */
export function upstashRateLimiter(
  ratelimit: {
    limit(
      key: string,
    ): Promise<Pick<Awaited<ReturnType<Ratelimit["limit"]>>, "success" | "reset" | "reason">>;
  },
  now: () => number = Date.now,
): RateLimiter {
  return {
    async check(key) {
      const { success, reset, reason } = await ratelimit.limit(key);
      // The library lets requests through when Redis is slow. We don't.
      if (reason === "timeout") throw new Error("Rate limit check timed out");
      return success
        ? { allowed: true }
        : { allowed: false, retryAfterMs: Math.max(0, reset - now()) };
    },
  };
}
