import { describe, expect, it } from "vitest";

import { memoryRateLimiter } from "@/lib/intake/limits";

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
