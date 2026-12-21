import { LeadForm } from "@/components/calculator/report-sharing";
import type { Report } from "@/lib/engine";
import {
  MIN_LEVER_SAVING,
  MIN_WORTHWHILE_SAVINGS,
} from "@/lib/engine/assumptions";
import { formatUsd } from "@/lib/engine/prices";

function explanation({ verdict, totals }: Report): string {
  if (verdict === "small-savings") {
    return `The changes above would save less than ${formatUsd(MIN_WORTHWHILE_SAVINGS)}/month, and switching takes time and testing.`;
  }
  return totals.monthlySavings < MIN_LEVER_SAVING
    ? "We checked cheaper models, routing, caching and batch, and none of them would lower this bill."
    : "The changes above would save less than a dollar a month.";
}

/** Shown when there is little or nothing to save, instead of a sales pitch. */
export function EfficientBox({ report }: { readonly report: Report }) {
  return (
    <aside
      aria-labelledby="efficient-title"
      className="rounded-2xl border bg-card p-5 shadow-xs sm:p-8"
    >
      <h3
        id="efficient-title"
        className="text-xl font-semibold tracking-tight text-balance"
      >
        {report.verdict === "small-savings"
          ? "Probably not worth changing right now"
          : "Nothing to change right now"}
      </h3>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
        {explanation(report)} Prices change often, though.
      </p>
      <div className="mt-6 max-w-xl">
        <LeadForm
          kind="price-drop"
          title="Hear when prices drop"
          intro="Leave your email and we keep it with this report. Alerts aren't automatic yet, so we can't promise when you'll hear from us."
          submitLabel="Tell me when prices drop for my stack"
        />
      </div>
    </aside>
  );
}
