/**
 * Meterline committed capacity: a flat discount on what is left after the
 * self-serve levers. An assumption, reported apart from the other levers and
 * only offered when there is enough spend for a commitment.
 */

import {
  COMMITTED_DISCOUNT,
  COMMITTED_MIN_MONTHLY,
} from "@/lib/engine/assumptions";
import { formatPercent, formatUsd } from "@/lib/engine/prices";
import type { CommittedResult } from "@/lib/engine/types";

const MONTHS_PER_YEAR = 12;

export function committedCapacity(remainingMonthly: number): CommittedResult {
  const percent = formatPercent(COMMITTED_DISCOUNT);
  const minimum = formatUsd(COMMITTED_MIN_MONTHLY);

  if (remainingMonthly < COMMITTED_MIN_MONTHLY) {
    return {
      applies: false,
      monthlySaving: 0,
      annualSaving: 0,
      reason: `Committed capacity needs at least ${minimum}/month of spend, so it isn't offered here.`,
      isAssumption: true,
    };
  }

  const monthlySaving = remainingMonthly * COMMITTED_DISCOUNT;
  return {
    applies: true,
    monthlySaving,
    annualSaving: monthlySaving * MONTHS_PER_YEAR,
    reason: `Assuming Meterline's committed capacity takes ${percent} off the remaining ${formatUsd(remainingMonthly)}/month, you'd save ${formatUsd(monthlySaving)}/month. This is an assumption, not a quote.`,
    isAssumption: true,
  };
}
