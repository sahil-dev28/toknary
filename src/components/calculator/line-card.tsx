import { ArrowRight, Check, Info, Minus } from "lucide-react";
import type { ReactNode } from "react";

import type { DowngradeOption, LineResult } from "@/lib/engine";
import { PROVIDER_NAMES, TASK_NAMES } from "@/lib/engine/levers/downgrade";
import { formatPercent, formatUsd } from "@/lib/engine/prices";
import {
  costDifference,
  modelName,
  summariseLine,
  type LineSummary,
} from "@/lib/report/line-summary";
import {
  LEVER_LABELS,
  REQUIREMENT_LABELS,
  TASK_LABELS,
  TIER_LABELS,
} from "@/lib/workload/labels";

/** One workload: what it costs today, what to change, and why. */
export function LineCard({
  result,
  position,
}: {
  readonly result: LineResult;
  /** 1 for the first workload, as numbered in the form. */
  readonly position: number;
}) {
  const { line, currentMonthly, optimisedMonthly, levers, downgradeOptions } =
    result;
  const summary = summariseLine(result);
  const titleId = `result-${position}-title`;
  // The cheapest option is the one the first lever picks when it applies.
  const switchesModel = levers.some(
    (lever) => lever.lever === "downgrade" && lever.applied,
  );

  return (
    <article
      aria-labelledby={titleId}
      className="rounded-2xl border bg-card p-5 shadow-xs sm:p-8"
    >
      <h3 id={titleId} className="text-lg font-semibold">
        Workload {position}: {TASK_LABELS[line.task]}
      </h3>

      <div className="mt-5 grid gap-5 md:grid-cols-[1fr_auto_1.4fr_auto] md:items-start">
        <Setup label="Now" cost={currentMonthly}>
          {modelName(line.model)}
        </Setup>
        <ArrowRight
          aria-hidden="true"
          className="hidden size-5 self-center text-muted-foreground md:block"
        />
        <Setup label="Recommended" cost={optimisedMonthly}>
          {summary.changed ? <Recommendation summary={summary} /> : "No change"}
        </Setup>
        <div className="md:text-right">
          <p className="text-sm text-muted-foreground">You&apos;d save</p>
          <p
            className={`text-2xl font-semibold tracking-tight wrap-anywhere ${summary.changed ? "text-brand" : ""}`}
          >
            {formatUsd(currentMonthly - optimisedMonthly)}
          </p>
          <p className="text-sm text-muted-foreground">per month</p>
        </div>
      </div>

      {summary.belowRequestedTier && (
        <p className="mt-5 flex gap-2.5 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-950">
          <Info aria-hidden="true" className="mt-1 size-4 shrink-0" />
          <span>
            {modelName(line.model)} is in our {summary.currentTier} tier for{" "}
            {TASK_NAMES[line.task]}, below the &ldquo;
            {REQUIREMENT_LABELS[line.requirement].label}&rdquo; you asked for.
            {downgradeOptions.length > 0 &&
              " The model options below meet it."}
          </span>
        </p>
      )}

      <h4 className="mt-8 text-sm font-semibold">Why</h4>
      {line.requestsPerMonth === 0 ? (
        // Every lever gives the same reason, so say it once.
        <p className="mt-3 text-sm text-muted-foreground">{levers[0].reason}</p>
      ) : (
        <ul className="mt-3 flex flex-col gap-3 text-sm leading-6">
          {levers.map((lever) => (
            <li key={lever.lever} className="flex gap-2.5">
              {lever.applied ? (
                <Check
                  aria-hidden="true"
                  className="mt-1 size-4 shrink-0 text-brand"
                />
              ) : (
                <Minus
                  aria-hidden="true"
                  className="mt-1 size-4 shrink-0 text-muted-foreground"
                />
              )}
              <p>
                <span className="font-medium">
                  {LEVER_LABELS[lever.lever]}
                  {!lever.applied && " (no change)"}:
                </span>{" "}
                <span className="text-muted-foreground">{lever.reason}</span>
              </p>
            </li>
          ))}
        </ul>
      )}

      {downgradeOptions.length > 0 && (
        <>
          <h4 className="mt-8 text-sm font-semibold">
            Cheapest other models that meet your quality need
          </h4>
          <p className="mt-1 text-sm text-muted-foreground">
            Monthly cost at list price, before routing, caching and batch.
          </p>
          <ol className="mt-4 grid gap-4 md:grid-cols-3">
            {downgradeOptions.map((option, index) => (
              <Option
                key={option.model}
                option={option}
                currentMonthly={currentMonthly}
                picked={switchesModel && index === 0}
              />
            ))}
          </ol>
        </>
      )}
    </article>
  );
}

function Setup({
  label,
  cost,
  children,
}: {
  readonly label: string;
  readonly cost: number;
  readonly children: ReactNode;
}) {
  return (
    <div className="min-w-0">
      <p className="text-sm text-muted-foreground">{label}</p>
      <div className="font-medium">{children}</div>
      <p className="mt-0.5 text-sm wrap-anywhere">
        {formatUsd(cost)} per month
      </p>
    </div>
  );
}

function Recommendation({ summary }: { readonly summary: LineSummary }) {
  const { models, extras } = summary;
  return (
    <>
      {models.map(({ name, share }) => (
        <p key={name}>
          {name}
          {models.length > 1 && ` for ${formatPercent(share)} of requests`}
        </p>
      ))}
      {extras.length > 0 && (
        <p className="text-sm font-normal">With {extras.join(" and ")}</p>
      )}
    </>
  );
}

function Option({
  option,
  currentMonthly,
  picked,
}: {
  readonly option: DowngradeOption;
  readonly currentMonthly: number;
  readonly picked: boolean;
}) {
  return (
    <li
      className={`min-w-0 rounded-xl border p-4 text-sm ${picked ? "border-brand" : ""}`}
    >
      <p className="font-medium">{option.displayName}</p>
      <p className="text-muted-foreground">
        {PROVIDER_NAMES[option.provider]}
        {picked && <span className="font-medium text-brand"> · Our pick</span>}
      </p>
      <p className="mt-3 text-xl font-semibold tracking-tight wrap-anywhere">
        {formatUsd(option.monthlyCost)}
        <span className="text-sm font-normal tracking-normal text-muted-foreground">
          {" "}
          per month
        </span>
      </p>
      <p className="text-muted-foreground">
        {costDifference(option.monthlyCost, currentMonthly)}
      </p>
      <p className="mt-3 font-medium">{TIER_LABELS[option.tier]} tier</p>
      <p className="leading-6 text-muted-foreground">{option.tradeOff}</p>
    </li>
  );
}
