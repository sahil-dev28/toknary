/**
 * Every assumption the cost engine makes, in one place.
 *
 * Each value is a guess we chose on purpose; the comment says why. The
 * README lists the same values for readers of the report.
 */

/**
 * Share of a line's requests treated as "easy" and sent to the provider's
 * small model by the routing lever. We can't see the prompts, so we guess low
 * on purpose rather than promise savings we can't back up.
 */
export const ROUTING_EASY_SHARE = 0.3;

/**
 * Share of requests whose repeated prefix is found in the cache. The other
 * requests miss and write the prefix to the cache. Flat on purpose; with very
 * low traffic and short cache lifetimes (e.g. 5 minutes) real hit rates are
 * lower.
 */
export const CACHE_HIT_RATE = 0.9;

/** Hours in an average month (8,760 hours a year / 12), for cache storage fees. */
export const HOURS_PER_MONTH = 730;

/**
 * Meterline committed capacity: flat discount off the cost left after the
 * self-serve levers. An assumption, not a quoted price.
 */
export const COMMITTED_DISCOUNT = 0.2;

/**
 * Committed capacity is only offered when the cost left after the self-serve
 * levers is at least this much per month: real commitments need volume, and
 * it matches the brief's $1,000 threshold for surfacing Meterline.
 */
export const COMMITTED_MIN_MONTHLY = 1000;

/**
 * Below this monthly saving (self-serve levers only) the report says the
 * change may not be worth the work instead of selling a small number.
 */
export const MIN_WORTHWHILE_SAVINGS = 50;

/** Below this monthly saving the report calls the setup already efficient. */
export const MIN_NOTICEABLE_SAVINGS = 1;

/** A lever saving less than this per month (one cent) counts as not applied. */
export const MIN_LEVER_SAVING = 0.01;

/** The same assumptions as plain sentences, for the results page. */
export const ASSUMPTION_NOTES: readonly string[] = [
  "Current cost uses list prices and assumes you don't use prompt caching or batch today.",
  `Routing assumes ${ROUTING_EASY_SHARE * 100}% of requests are easy enough for the provider's small model.`,
  `Caching assumes ${CACHE_HIT_RATE * 100}% of requests reuse a cached prefix; the rest pay to write it to the cache.`,
  "Batch and cache discounts are combined only where the provider says they stack (Anthropic); elsewhere cached tokens get no extra batch discount.",
  `Committed capacity is an assumed ${COMMITTED_DISCOUNT * 100}% discount, only offered when spend left is at least $${COMMITTED_MIN_MONTHLY.toLocaleString("en-US")}/month.`,
];
