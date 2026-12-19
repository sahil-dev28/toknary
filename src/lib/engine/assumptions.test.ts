import { describe, expect, it } from "vitest";

import {
  ASSUMPTION_NOTES,
  CACHE_HIT_RATE,
  COMMITTED_DISCOUNT,
  COMMITTED_MIN_MONTHLY,
  HOURS_PER_MONTH,
  MIN_LEVER_SAVING,
  MIN_NOTICEABLE_SAVINGS,
  MIN_WORTHWHILE_SAVINGS,
  ROUTING_EASY_SHARE,
} from "@/lib/engine/assumptions";

describe("assumptions", () => {
  it("pins the agreed assumption values", () => {
    expect(ROUTING_EASY_SHARE).toBe(0.3);
    expect(CACHE_HIT_RATE).toBe(0.9);
    expect(HOURS_PER_MONTH).toBe(730);
    expect(COMMITTED_DISCOUNT).toBe(0.2);
    expect(COMMITTED_MIN_MONTHLY).toBe(1000);
    expect(MIN_WORTHWHILE_SAVINGS).toBe(50);
    expect(MIN_LEVER_SAVING).toBe(0.01);
    expect(MIN_NOTICEABLE_SAVINGS).toBe(1);
  });

  it("writes every assumption down as a plain sentence", () => {
    expect(ASSUMPTION_NOTES.length).toBeGreaterThanOrEqual(5);
    for (const note of ASSUMPTION_NOTES) {
      expect(note.trim()).not.toBe("");
    }
  });
});
