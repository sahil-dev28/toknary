import { describe, expect, it } from "vitest";

import { sharedRateLimiter } from "@/lib/limits/setup";

const RULE = { name: "test", max: 1, windowMs: 1000 };

describe("sharedRateLimiter", () => {
  it("is null in production without Upstash", () => {
    expect(sharedRateLimiter({ NODE_ENV: "production" }, RULE)).toBeNull();
  });

  it("counts in memory during development", async () => {
    const limiter = sharedRateLimiter({ NODE_ENV: "development" }, RULE);
    expect(await limiter?.check("a")).toEqual({ allowed: true });
    expect((await limiter?.check("a"))?.allowed).toBe(false);
  });
});
