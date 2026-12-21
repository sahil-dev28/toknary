import { analyse, type Report } from "@/lib/engine";
import { formatUsd } from "@/lib/engine/prices";
import type { SavedReport } from "@/lib/db/reports";
import {
  announcedChanges,
  pricingDate,
  type PriceChange,
} from "@/lib/pricing/pricing-date";

export interface ReportView {
  readonly report: Report;
  readonly priceChanges: readonly PriceChange[];
}

/** Priced exactly as the calculator did on the day the report was made. */
export function viewReport({ lines, madeOn }: SavedReport): ReportView {
  return {
    report: analyse(lines, { asOf: pricingDate(madeOn) }),
    priceChanges: announcedChanges(madeOn),
  };
}

/** For the page title and link previews. */
export function reportTitle({ verdict, totals }: Report): string {
  return verdict === "savings"
    ? `Save ${formatUsd(totals.annualSavings)} a year on LLM APIs`
    : "An LLM API bill, checked";
}
