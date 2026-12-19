/**
 * Abuse limits for the AI intake.
 *
 * The route only knows the two interfaces, so shared storage (Upstash) can
 * replace what is here without touching the route.
 */

export type RateLimitResult =
  | { readonly allowed: true }
  | { readonly allowed: false; readonly retryAfterMs: number };

export interface RateLimiter {
  check(key: string): Promise<RateLimitResult>;
}

export interface SpendGuard {
  /** False once today's budget is used up. */
  mayCall(): Promise<boolean>;
  record(usd: number): Promise<void>;
}

/**
 * Counts requests in this process only. On a host that runs several server
 * instances each one counts separately, so the real limit can be higher.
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

/** Placeholder: allows every call until the daily cap has shared storage. */
export const noSpendCap: SpendGuard = {
  mayCall: async () => true,
  record: async () => {},
};
