import type { Report } from "@/lib/engine";

/** The brief's threshold: Meterline gets its own box above this saving. */
const METERLINE_MIN_MONTHLY_SAVINGS = 1000;

export function showsMeterlineBox(report: Report): boolean {
  return report.totals.monthlySavings > METERLINE_MIN_MONTHLY_SAVINGS;
}
