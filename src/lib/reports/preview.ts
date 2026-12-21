import type { Report } from "@/lib/engine";
import { MIN_WORTHWHILE_SAVINGS } from "@/lib/engine/assumptions";
import { formatUsd } from "@/lib/engine/prices";

export interface PreviewText {
  /** The big line. */
  readonly figure: string;
  readonly label: string;
  readonly detail: string;
  readonly alt: string;
}

/** What the link preview image says. Honest when there's little to save. */
export function previewText({ verdict, totals }: Report): PreviewText {
  const spend = `${formatUsd(totals.currentMonthly)}/month today`;
  const [figure, label, detail] =
    verdict === "savings"
      ? [
          formatUsd(totals.annualSavings),
          "could be saved per year on LLM APIs",
          `${spend}, ${formatUsd(totals.optimisedMonthly)}/month after the changes`,
        ]
      : verdict === "small-savings"
        ? [
            "Little to save",
            "This LLM setup is close to the cheapest that works",
            `Under ${formatUsd(MIN_WORTHWHILE_SAVINGS)}/month of savings, on ${spend}`,
          ]
        : [
            "Already efficient",
            "This LLM setup is already the cheapest that works",
            `Nothing to change, on ${spend}`,
          ];
  const alt =
    verdict === "savings" ? `${figure} ${label}. ${detail}.` : `${figure}. ${label}. ${detail}.`;
  return { figure, label, detail, alt };
}
