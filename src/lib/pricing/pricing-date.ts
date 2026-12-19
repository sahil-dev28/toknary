/**
 * Which date to take prices from.
 *
 * Savings are shown per year, so a price that ends in a few weeks would make
 * both the advice and the yearly figure wrong. We price everything, today's
 * spend included, with the latest change announced for the next 12 months.
 */

import {
  MODELS,
  type IsoDate,
  type ModelId,
  type PricePeriod,
} from "@/lib/pricing/models";
import type { KnownModel } from "@/lib/tiers/tiers";

export interface PriceChange {
  readonly model: ModelId;
  readonly displayName: string;
  readonly from: IsoDate;
  /**
   * "doubles": input and output both become twice as high. "cache": input,
   * output and batch stay the same, only cache prices move.
   */
  readonly kind: "doubles" | "cache" | "other";
}

function kindOfChange(
  before: PricePeriod | undefined,
  after: PricePeriod,
): PriceChange["kind"] {
  if (!before) return "other";
  if (
    after.input === before.input * 2 &&
    after.output === before.output * 2
  ) {
    return "doubles";
  }
  const withoutCache = ({ input, output, batch, longContext }: PricePeriod) =>
    JSON.stringify([input, output, batch, longContext]);
  return withoutCache(before) === withoutCache(after) ? "cache" : "other";
}

/** Changes after `today`, up to the same day next year. Model order. */
export function announcedChanges(
  today: IsoDate,
  models: readonly KnownModel[] = MODELS,
): PriceChange[] {
  // ISO dates sort as text, so comparing strings compares dates.
  const limit = `${Number(today.slice(0, 4)) + 1}${today.slice(4)}`;
  return models.flatMap((model) =>
    model.prices.flatMap((period, index) => {
      const from = period.effectiveFrom;
      if (from === undefined || from <= today || from > limit) return [];
      return {
        model: model.id,
        displayName: model.displayName,
        from,
        kind: kindOfChange(model.prices[index - 1], period),
      };
    }),
  );
}

export function pricingDate(
  today: IsoDate,
  models: readonly KnownModel[] = MODELS,
): IsoDate {
  return announcedChanges(today, models).reduce(
    (latest, change) => (change.from > latest ? change.from : latest),
    today,
  );
}

export function formatDate(date: IsoDate): string {
  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "long",
    timeZone: "UTC",
  }).format(new Date(`${date}T00:00:00Z`));
}

const CHANGE_WORDS: Readonly<Record<PriceChange["kind"], string>> = {
  doubles: " doubles",
  cache: "'s cache prices change",
  other: " changes",
};

/** One sentence for the note next to the numbers. */
export function describeChanges(changes: readonly PriceChange[]): string {
  const parts = [...changes]
    .sort((a, b) => a.from.localeCompare(b.from))
    .map(
      ({ displayName, from, kind }) =>
        `${displayName}${CHANGE_WORDS[kind]} on ${formatDate(from)}`,
    );
  return `Prices include announced changes: ${parts.join("; ")}.`;
}
