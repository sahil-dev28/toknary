/**
 * The hard daily limit on what the AI may cost.
 *
 * Checking first and counting afterwards would let parallel requests slip past
 * the cap together. So each call first reserves the most it could cost, in one
 * atomic step, and gives back what it didn't use when it ends.
 */

import type { Redis } from "@upstash/redis";

/** The brief's limit. The environment variable can lower it, never raise it. */
const MAX_DAILY_CAP_USD = 5;

export interface Reservation {
  /** Replaces the reserved amount with what the call really cost. */
  settle(actualUsd: number): Promise<void>;
}

export interface SpendGuard {
  /**
   * Null once today's budget can't cover `usd` any more. Throws when the
   * budget can't be checked.
   */
  reserve(usd: number): Promise<Reservation | null>;
}

/** Whole millionths of a dollar, so no rounding errors build up. */
export interface Ledger {
  /** Adds the amount only if the total stays within `limit`. Must be atomic. */
  add(key: string, amount: number, limit: number): Promise<boolean>;
  adjust(key: string, change: number): Promise<void>;
}

export function dailyCapUsd(text: string | undefined): number {
  const usd = text?.trim() ? Number(text) : MAX_DAILY_CAP_USD;
  if (Number.isNaN(usd)) return MAX_DAILY_CAP_USD;
  return Math.min(Math.max(usd, 0), MAX_DAILY_CAP_USD);
}

/** Rounds up, so the total can be a little too high but never too low. */
const toMicroUsd = (usd: number) => Math.ceil(Number((usd * 1_000_000).toFixed(3)));

export function spendCap({
  capUsd,
  ledger,
  now = Date.now,
}: {
  readonly capUsd: number;
  readonly ledger: Ledger;
  readonly now?: () => number;
}): SpendGuard {
  const limit = Math.floor(capUsd * 1_000_000);

  return {
    async reserve(usd) {
      // One key per UTC day, kept for settling even if midnight passes.
      const key = `toknary:ai-spend:${new Date(now()).toISOString().slice(0, 10)}`;
      const reserved = toMicroUsd(usd);
      if (!(await ledger.add(key, reserved, limit))) return null;
      return {
        settle: (actualUsd) => ledger.adjust(key, toMicroUsd(actualUsd) - reserved),
      };
    },
  };
}

/** For development and tests: forgets everything on a restart. */
export function memoryLedger(): Ledger {
  const totals = new Map<string, number>();
  return {
    async add(key, amount, limit) {
      const total = (totals.get(key) ?? 0) + amount;
      if (total > limit) return false;
      totals.set(key, total);
      return true;
    },
    async adjust(key, change) {
      totals.set(key, (totals.get(key) ?? 0) + change);
    },
  };
}

/** Redis runs a script as one step, so no other request can get in between. */
const ADD_WITHIN_LIMIT = `
local total = tonumber(redis.call("GET", KEYS[1]) or "0") + tonumber(ARGV[1])
if total > tonumber(ARGV[2]) then return 0 end
redis.call("INCRBY", KEYS[1], ARGV[1])
redis.call("EXPIRE", KEYS[1], ARGV[3])
return 1
`;

const TWO_DAYS_IN_SECONDS = 2 * 24 * 60 * 60;

/** Shared by every server instance. */
export function upstashLedger(redis: {
  eval(script: string, keys: string[], args: number[]): Promise<unknown>;
  incrby: Redis["incrby"];
}): Ledger {
  return {
    async add(key, amount, limit) {
      const answer = await redis.eval(
        ADD_WITHIN_LIMIT,
        [key],
        [amount, limit, TWO_DAYS_IN_SECONDS],
      );
      return answer === 1;
    },
    async adjust(key, change) {
      await redis.incrby(key, change);
    },
  };
}
