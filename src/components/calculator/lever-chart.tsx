import type { LeverId, Report } from "@/lib/engine";
import { formatUsd } from "@/lib/engine/prices";
import { leverTotals } from "@/lib/report/lever-totals";

const LEVER_LABELS: Readonly<Record<LeverId, string>> = {
  downgrade: "Cheaper model",
  routing: "Routing easy requests",
  caching: "Prompt caching",
  batch: "Batch",
};

/** Plain HTML bars: every value is written out, so nothing hides in a hover. */
export function LeverChart({ report }: { readonly report: Report }) {
  const totals = leverTotals(report);
  const hasSavings = totals.some((total) => total.monthlySaving > 0);

  return (
    <div>
      <h3 className="font-semibold">Where the savings come from</h3>
      {hasSavings ? (
        <>
          <p className="mt-1 text-sm text-muted-foreground">
            Saved per month, all workloads together. Each step builds on the one
            above, so nothing is counted twice.
          </p>
          <ul className="mt-5 flex flex-col gap-4 sm:gap-3">
            {totals.map(({ lever, monthlySaving, barShare }) => (
              <li
                key={lever}
                className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1.5 text-sm sm:grid-cols-[11rem_1fr_6rem]"
              >
                <span>{LEVER_LABELS[lever]}</span>
                <span
                  aria-hidden="true"
                  className="order-last col-span-2 h-4 border-l border-input sm:order-none sm:col-span-1 sm:h-5"
                >
                  <span
                    className="block h-full rounded-r-sm bg-brand forced-color-adjust-none"
                    style={{ width: `${barShare * 100}%` }}
                  />
                </span>
                <span className="text-right font-medium tabular-nums">
                  {formatUsd(monthlySaving)}
                </span>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="mt-1 text-sm text-muted-foreground">
          None of the four changes we check would lower this bill.
        </p>
      )}
    </div>
  );
}
