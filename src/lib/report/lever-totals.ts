import type { LeverId, Report } from "@/lib/engine";

const LEVER_ORDER: readonly LeverId[] = [
  "downgrade",
  "routing",
  "caching",
  "batch",
];

export interface LeverTotal {
  readonly lever: LeverId;
  /** USD per month across all lines, unrounded. */
  readonly monthlySaving: number;
  /** Bar length as a share of the biggest lever, 0–1. */
  readonly barShare: number;
}

/** What each lever saves over the whole report, for the chart. */
export function leverTotals(report: Report): LeverTotal[] {
  const savings = LEVER_ORDER.map((lever) =>
    report.lines
      .flatMap((line) => line.levers)
      .filter((result) => result.lever === lever)
      .reduce((sum, result) => sum + result.monthlySaving, 0),
  );
  const biggest = Math.max(...savings);
  return LEVER_ORDER.map((lever, index) => ({
    lever,
    monthlySaving: savings[index],
    barShare: biggest > 0 ? savings[index] / biggest : 0,
  }));
}
