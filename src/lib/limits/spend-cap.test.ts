import { describe, expect, it, vi } from "vitest";

import {
  dailyCapUsd,
  memoryLedger,
  spendCap,
  upstashLedger,
} from "@/lib/limits/spend-cap";

describe("dailyCapUsd", () => {
  it.each([
    ["2.5", 2.5],
    ["5", 5],
    ["0", 0],
  ])("reads %j", (text, usd) => {
    expect(dailyCapUsd(text)).toBe(usd);
  });

  it.each([undefined, "", "  ", "five", "NaN"])("uses $5 for %j", (text) => {
    expect(dailyCapUsd(text)).toBe(5);
  });

  it.each(["5.01", "500", "Infinity"])("never goes above $5 (%s)", (text) => {
    expect(dailyCapUsd(text)).toBe(5);
  });

  it("allows nothing for a negative amount", () => {
    expect(dailyCapUsd("-1")).toBe(0);
  });
});

describe("spendCap", () => {
  function setup(capUsd: number) {
    let now = Date.parse("2026-12-20T12:00:00Z");
    const guard = spendCap({ capUsd, ledger: memoryLedger(), now: () => now });
    return { guard, setTime: (iso: string) => (now = Date.parse(iso)) };
  }

  it("allows calls up to the cap and no further", async () => {
    const { guard } = setup(0.03);
    expect(await guard.reserve(0.01)).not.toBeNull();
    expect(await guard.reserve(0.02)).not.toBeNull();
    expect(await guard.reserve(0.01)).toBeNull();
  });

  it("counts calls that are still running", async () => {
    const { guard } = setup(5);
    const calls = await Promise.all(
      Array.from({ length: 400 }, () => guard.reserve(0.018)),
    );
    // 277 * $0.018 = $4.986. One more would pass $5.
    expect(calls.filter(Boolean)).toHaveLength(277);
  });

  it("gives back what a call didn't use", async () => {
    const { guard } = setup(0.02);
    const call = await guard.reserve(0.018);
    expect(await guard.reserve(0.018)).toBeNull();
    await call?.settle(0.002);
    expect(await guard.reserve(0.018)).not.toBeNull();
  });

  it("keeps the full reservation when a call is never settled", async () => {
    const { guard } = setup(0.02);
    await guard.reserve(0.018);
    expect(await guard.reserve(0.01)).toBeNull();
  });

  it("starts again at midnight UTC", async () => {
    const { guard, setTime } = setup(0.018);
    await guard.reserve(0.018);
    setTime("2026-12-20T23:59:59Z");
    expect(await guard.reserve(0.018)).toBeNull();
    setTime("2026-12-21T00:00:00Z");
    expect(await guard.reserve(0.018)).not.toBeNull();
  });

  it("settles on the day the call started", async () => {
    const { guard, setTime } = setup(0.018);
    setTime("2026-12-20T23:59:59Z");
    const late = await guard.reserve(0.018);
    setTime("2026-12-21T00:00:01Z");
    await guard.reserve(0.018);
    await late?.settle(0);
    expect(await guard.reserve(0.001)).toBeNull();
  });
});

describe("upstashLedger", () => {
  it("only accepts a clear yes from Redis", async () => {
    const evaluate = vi.fn(async (): Promise<unknown> => 1);
    const ledger = upstashLedger({ eval: evaluate, incrby: vi.fn() });
    expect(await ledger.add("day", 18_000, 5_000_000)).toBe(true);
    for (const answer of [0, null, "Aborted"]) {
      evaluate.mockResolvedValueOnce(answer);
      expect(await ledger.add("day", 18_000, 5_000_000)).toBe(false);
    }
  });
});
