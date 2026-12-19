import { Button } from "@/components/ui/button";
import type { Report } from "@/lib/engine";
import {
  MIN_LEVER_SAVING,
  MIN_WORTHWHILE_SAVINGS,
} from "@/lib/engine/assumptions";
import { formatUsd } from "@/lib/engine/prices";

/** Shown when there is little or nothing to save, instead of a sales pitch. */
export function EfficientBox({ report }: { readonly report: Report }) {
  const { monthlySavings } = report.totals;
  return (
    <aside
      aria-labelledby="efficient-title"
      className="rounded-2xl border bg-card p-5 shadow-xs sm:p-8"
    >
      <h3
        id="efficient-title"
        className="text-xl font-semibold tracking-tight text-balance"
      >
        {monthlySavings < MIN_LEVER_SAVING
          ? "Nothing to change right now"
          : "Probably not worth changing right now"}
      </h3>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
        {monthlySavings < MIN_LEVER_SAVING
          ? "We checked cheaper models, routing, caching and batch, and none of them would lower this bill."
          : `The changes above would save ${formatUsd(monthlySavings)}/month. That is under ${formatUsd(MIN_WORTHWHILE_SAVINGS)}, so they may not be worth the work.`}{" "}
        Prices change often, though.
      </p>
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <Button
          type="button"
          variant="outline"
          disabled
          aria-describedby="price-drop-soon"
          className="h-11 px-4 whitespace-normal"
        >
          Tell me when prices drop for my stack
        </Button>
        <p id="price-drop-soon" className="text-sm font-medium">
          Coming soon
        </p>
      </div>
    </aside>
  );
}
