/** Small pieces the JSON routes share. */

import type { RateLimiter } from "@/lib/limits/rate-limit";

/** Reads a JSON body. Null JSON means it wasn't JSON. */
export async function readJson(
  request: Request,
  maxBytes: number,
): Promise<{ readonly tooLarge: boolean; readonly json: unknown }> {
  const text = await request.text().catch(() => "");
  if (new TextEncoder().encode(text).length > maxBytes) {
    return { tooLarge: true, json: null };
  }
  try {
    return { tooLarge: false, json: JSON.parse(text) };
  } catch {
    return { tooLarge: false, json: null };
  }
}

/** The message only: errors from our stores never hold what a visitor sent. */
export function logError(action: string, error: unknown): void {
  const message = error instanceof Error ? error.message : "Unknown";
  console.error(`Could not ${action}`, { message });
}

export type LimitCheck =
  | { readonly ok: true }
  | { readonly ok: false; readonly reason: "off" }
  | { readonly ok: false; readonly reason: "rate-limited"; readonly headers: HeadersInit };

/** A limit that can't be checked counts as closed. */
export async function checkLimit(
  limiter: RateLimiter,
  key: string,
  name: string,
): Promise<LimitCheck> {
  const limit = await limiter.check(key).catch((error: unknown) => {
    // The name only: Upstash's message repeats the key, which holds the IP.
    const errorName = error instanceof Error ? error.name : "Unknown";
    console.error(`Could not check the ${name} rate limit`, { name: errorName });
    return null;
  });
  if (!limit) return { ok: false, reason: "off" };
  if (limit.allowed) return { ok: true };
  const seconds = Math.ceil(limit.retryAfterMs / 1000);
  return { ok: false, reason: "rate-limited", headers: { "Retry-After": String(seconds) } };
}
