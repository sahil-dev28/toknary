/**
 * Which date to take prices from.
 *
 * Savings are shown per year, so a price that ends in a few weeks would make
 * both the advice and the yearly figure wrong. We price everything, today's
 * spend included, with the latest change announced for the next 12 months.
 */

import { MODELS, type IsoDate, type ModelId } from "@/lib/pricing/models";
import type { KnownModel } from "@/lib/tiers/tiers";

export interface PriceChange {
  readonly model: ModelId;
  readonly displayName: string;
  readonly from: IsoDate;
  /** True when both input and output prices become exactly twice as high. */
  readonly doubles: boolean;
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
      const previous = model.prices[index - 1];
      return {
        model: model.id,
        displayName: model.displayName,
        from,
        doubles:
          previous !== undefined &&
          period.input === previous.input * 2 &&
          period.output === previous.output * 2,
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

/** One sentence for the note next to the numbers. */
export function describeChanges(changes: readonly PriceChange[]): string {
  const parts = changes.map(
    ({ displayName, from, doubles }) =>
      `${displayName} ${doubles ? "doubles" : "changes"} on ${formatDate(from)}`,
  );
  return `Prices include announced changes: ${parts.join("; ")}.`;
}
