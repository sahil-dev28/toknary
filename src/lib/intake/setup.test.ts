import { describe, expect, it } from "vitest";

import { aiIsSetUp, intakeLimits } from "@/lib/intake/setup";

const UPSTASH = {
  UPSTASH_REDIS_REST_URL: "https://example.upstash.io",
  UPSTASH_REDIS_REST_TOKEN: "token",
};

describe("intakeLimits", () => {
  it("has no limits to offer in production without Upstash", () => {
    expect(intakeLimits({ NODE_ENV: "production" })).toBeNull();
    expect(
      intakeLimits({ NODE_ENV: "production", ...UPSTASH, UPSTASH_REDIS_REST_TOKEN: "" }),
    ).toBeNull();
  });

  it("uses Upstash when it is set up, and memory during development", () => {
    expect(intakeLimits({ NODE_ENV: "production", ...UPSTASH })).not.toBeNull();
    expect(intakeLimits({ NODE_ENV: "development" })).not.toBeNull();
  });
});

describe("aiIsSetUp", () => {
  it("needs a key and limits that work", () => {
    const key = { LLM_API_KEY: "key" };
    expect(aiIsSetUp({ NODE_ENV: "production", ...key, ...UPSTASH })).toBe(true);
    expect(aiIsSetUp({ NODE_ENV: "production", ...key })).toBe(false);
    expect(aiIsSetUp({ NODE_ENV: "production", ...UPSTASH })).toBe(false);
    expect(aiIsSetUp({ NODE_ENV: "development", ...key })).toBe(true);
  });
});
