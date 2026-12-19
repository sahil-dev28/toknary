import type { Ref } from "react";

import { LeverChart } from "@/components/calculator/lever-chart";
import { LineCard } from "@/components/calculator/line-card";
import { Button } from "@/components/ui/button";
import type { Report } from "@/lib/engine";
import { formatPercent, formatUsd } from "@/lib/engine/prices";
import type { IsoDate } from "@/lib/pricing/models";

function formatDate(date: IsoDate): string {
  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "long",
    timeZone: "UTC",
  }).format(new Date(`${date}T00:00:00Z`));
}

export function Results({
  report,
  outOfDate,
  formId,
  headingRef,
}: {
  readonly report: Report;
  /** True when the form changed after this report was made. */
  readonly outOfDate: boolean;
  readonly formId: string;
  readonly headingRef: Ref<HTMLHeadingElement>;
}) {
  return (
    <section aria-labelledby="results-title" className="flex flex-col gap-5">
      <div className="rounded-2xl border bg-card p-5 shadow-xs sm:p-8">
        <div role="status">
          {outOfDate && (
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950">
              <p>You changed the form, so these results are out of date.</p>
              <Button type="submit" form={formId} variant="outline" size="lg">
                Update results
              </Button>
            </div>
          )}
        </div>
        <h2
          id="results-title"
          ref={headingRef}
          tabIndex={-1}
          className="scroll-mt-8 text-2xl font-semibold tracking-tight text-balance outline-none"
        >
          {report.message}
        </h2>
        <Headline report={report} />
        <Assumptions report={report} />
        <div className="mt-8 border-t pt-8">
          <LeverChart report={report} />
        </div>
      </div>
      {report.lines.map((result, index) => (
        <LineCard key={index} result={result} position={index + 1} />
      ))}
    </section>
  );
}

function Headline({ report }: { readonly report: Report }) {
  const { currentMonthly, optimisedMonthly, monthlySavings, annualSavings } =
    report.totals;
  const savedShare = currentMonthly > 0 ? monthlySavings / currentMonthly : 0;

  return (
    <dl className="mt-8 grid gap-6 sm:grid-cols-3">
      <Figure label="You spend now" value={currentMonthly} unit="per month" />
      <Figure
        label="You could spend"
        value={optimisedMonthly}
        unit={
          savedShare > 0
            ? `per month, ${formatPercent(savedShare)} less`
            : "per month"
        }
      />
      <Figure
        label="You'd save"
        value={annualSavings}
        unit="per year"
        highlight={annualSavings > 0}
      />
    </dl>
  );
}

function Figure({
  label,
  value,
  unit,
  highlight = false,
}: {
  readonly label: string;
  readonly value: number;
  readonly unit: string;
  readonly highlight?: boolean;
}) {
  return (
    <div className="min-w-0">
      <dt className="text-sm font-medium">{label}</dt>
      <dd className="mt-1">
        <span
          className={`block text-4xl font-semibold tracking-tight wrap-anywhere sm:text-5xl ${highlight ? "text-brand" : ""}`}
        >
          {formatUsd(value)}
        </span>
        <span className="mt-1 block text-sm text-muted-foreground">{unit}</span>
      </dd>
    </div>
  );
}

function Assumptions({ report }: { readonly report: Report }) {
  const [currentCostNote, ...otherNotes] = report.assumptions.notes;
  return (
    <div className="mt-6 text-sm leading-6 text-muted-foreground">
      <p>
        {currentCostNote} If you already do, your real bill and savings are
        probably lower. Prices in effect on {formatDate(report.asOf)}.
      </p>
      <details className="mt-1">
        <summary className="w-fit cursor-pointer rounded-sm font-medium text-foreground underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-brand/30">
          Other assumptions
        </summary>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          {otherNotes.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
      </details>
    </div>
  );
}
