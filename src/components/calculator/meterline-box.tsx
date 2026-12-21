import { LeadForm } from "@/components/calculator/report-sharing";
import type { Report } from "@/lib/engine";
import { formatUsd } from "@/lib/engine/prices";

/** Shown for big savings. The dollar estimate only when the engine has one. */
export function MeterlineBox({ report }: { readonly report: Report }) {
  const { committed } = report;
  return (
    <aside
      aria-labelledby="meterline-title"
      className="rounded-2xl bg-foreground p-5 text-background sm:p-8"
    >
      <h3
        id="meterline-title"
        className="text-xl font-semibold tracking-tight text-balance"
      >
        {committed.applies
          ? "You could save even more with Meterline"
          : "At this scale, Meterline is worth a look"}
      </h3>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-background/80">
        Meterline sells committed capacity: you commit to a steady amount of
        usage and pay less for it.
      </p>
      {committed.applies ? (
        <>
          <p className="mt-6 text-4xl font-semibold tracking-tight wrap-anywhere sm:text-5xl">
            {formatUsd(committed.annualSaving)}
          </p>
          <p className="mt-1 text-sm text-background/80">
            more per year, on top of the savings above
          </p>
          <p className="mt-5 max-w-2xl text-sm leading-6 text-background/80">
            {committed.reason}
          </p>
        </>
      ) : (
        <p className="mt-4 max-w-2xl text-sm leading-6 text-background/80">
          We don&apos;t show an estimate here: after the changes above, you
          would spend {formatUsd(report.totals.optimisedMonthly)}/month, which
          is too little for us to assume a committed discount.
        </p>
      )}
      <div className="mt-6 max-w-xl rounded-xl bg-background p-5 text-foreground">
        <LeadForm
          kind="report"
          wantsCall
          title="Book a call with Meterline"
          intro="Leave your email and Meterline will get in touch to set up a 20-minute call about this report. We also send you the report link."
          submitLabel="Book a call with Meterline"
        />
      </div>
    </aside>
  );
}
