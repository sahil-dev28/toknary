import type { Ref } from "react";

import { EfficientBox } from "@/components/calculator/efficient-box";
import { LeverChart } from "@/components/calculator/lever-chart";
import { LineCard } from "@/components/calculator/line-card";
import { MeterlineBox } from "@/components/calculator/meterline-box";
import { SaveAndShare } from "@/components/calculator/report-sharing";
import { Button } from "@/components/ui/button";
import type { Report } from "@/lib/engine";
import { formatPercent, formatUsd } from "@/lib/engine/prices";
import {
  describeChanges,
  formatDate,
  type PriceChange,
} from "@/lib/pricing/pricing-date";
import { showsMeterlineBox } from "@/lib/report/offers";

export function Results({
  report,
  priceChanges,
  outOfDate = false,
  formId,
  headingRef,
}: {
  readonly report: Report;
  /** Announced changes the report's prices already include. */
  readonly priceChanges: readonly PriceChange[];
  /** True when the form changed after this report was made. */
  readonly outOfDate?: boolean;
  /** The form that "Update results" submits. Not on a shared report. */
  readonly formId?: string;
  readonly headingRef?: Ref<HTMLHeadingElement>;
}) {
  const meterlineBox = showsMeterlineBox(report);
  return (
    <section aria-labelledby="results-title" className="flex flex-col gap-5">
      <div className="rounded-2xl border bg-card p-5 shadow-xs sm:p-8">
        <div role="status">
          {outOfDate && formId && (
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
          {report.headline}
        </h2>
        {report.committedMention && !meterlineBox && (
          <p className="mt-2 text-muted-foreground">
            {report.committedMention} That is an assumption, not a quote.
          </p>
        )}
        <Headline report={report} />
        <Assumptions report={report} priceChanges={priceChanges} />
        <div className="mt-8 border-t pt-8">
          <LeverChart report={report} />
        </div>
      </div>
      <SaveAndShare />
      {report.lines.map((result, index) => (
        <LineCard key={index} result={result} position={index + 1} />
      ))}
      {meterlineBox && <MeterlineBox report={report} />}
      {report.verdict !== "savings" && (
        <EfficientBox report={report} />
      )}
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

function Assumptions({
  report,
  priceChanges,
}: {
  readonly report: Report;
  readonly priceChanges: readonly PriceChange[];
}) {
  const usesChangingModel = report.lines.some(({ line }) =>
    priceChanges.some(
      // Current spend assumes no caching, so cache prices don't affect it.
      (change) => change.model === line.model && change.kind !== "cache",
    ),
  );
  const [currentCostNote, ...otherNotes] = report.assumptions.notes;
  return (
    <div className="mt-6 text-sm leading-6 text-muted-foreground">
      <p>
        {currentCostNote} If you already do, your real bill and savings are
        probably lower.{" "}
        {priceChanges.length === 0 &&
          `Prices in effect on ${formatDate(report.asOf)}.`}
      </p>
      {priceChanges.length > 0 && (
        <p className="mt-2 font-medium text-foreground">
          {describeChanges(priceChanges)}
          {usesChangingModel &&
            " You use a model that changes, so “You spend now” shows its new price, not today’s bill."}
        </p>
      )}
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
