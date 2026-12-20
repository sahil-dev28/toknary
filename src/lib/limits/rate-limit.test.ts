import { describe, expect, it, vi } from "vitest";

import { memoryRateLimiter, upstashRateLimiter } from "@/lib/limits/rate-limit";

describe("memoryRateLimiter", () => {
  function setup() {
    let now = 0;
    const limiter = memoryRateLimiter({ max: 2, windowMs: 1000, now: () => now });
    return { limiter, waitUntil: (time: number) => (now = time) };
  }

  it("blocks after the limit and says how long to wait", async () => {
    const { limiter, waitUntil } = setup();
    expect(await limiter.check("a")).toEqual({ allowed: true });
    expect(await limiter.check("a")).toEqual({ allowed: true });
    waitUntil(400);
    expect(await limiter.check("a")).toEqual({ allowed: false, retryAfterMs: 600 });
  });

  it("counts each visitor separately", async () => {
    const { limiter } = setup();
    await limiter.check("a");
    await limiter.check("a");
    expect(await limiter.check("b")).toEqual({ allowed: true });
  });

  it("allows requests again once the window has passed", async () => {
    const { limiter, waitUntil } = setup();
    await limiter.check("a");
    await limiter.check("a");
    waitUntil(1000);
    expect(await limiter.check("a")).toEqual({ allowed: true });
  });
});

describe("upstashRateLimiter", () => {
  const answer = (result: { success: boolean; reset: number; reason?: "timeout" }) =>
    upstashRateLimiter({ limit: vi.fn(async () => result) }, () => 1000);

  it("passes on what Upstash decided", async () => {
    expect(await answer({ success: true, reset: 5000 }).check("a")).toEqual({ allowed: true });
    expect(await answer({ success: false, reset: 5000 }).check("a")).toEqual({
      allowed: false,
      retryAfterMs: 4000,
    });
  });

  it("never reports a negative wait", async () => {
    expect(await answer({ success: false, reset: 500 }).check("a")).toEqual({
      allowed: false,
      retryAfterMs: 0,
    });
  });

  // Upstash's library says "success" when it gets no answer in time.
  it("treats a timeout as an error, not as allowed", async () => {
    const limiter = answer({ success: true, reset: 0, reason: "timeout" });
    await expect(limiter.check("a")).rejects.toThrow();
  });
});
