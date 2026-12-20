/** What the browser and `POST /api/intake` agree on. Safe to import anywhere. */

import type { IntakeWorkload } from "@/lib/intake/output";

export const MAX_TEXT_LENGTH = 2000;

export type IntakeFailure =
  | "bad-request"
  | "too-long"
  /** No API key, or the limits that keep it safe can't be checked. */
  | "off"
  /** The visitor is somewhere Google's free tier may not be offered. */
  | "region"
  | "rate-limited"
  | "spend-cap"
  | "timeout"
  /** The AI's API returned an error or declined. */
  | "failed"
  /** The AI answered, but not with data we can use. */
  | "invalid"
  | "nothing-found";

export type IntakeResponse =
  | { readonly ok: true; readonly workloads: readonly IntakeWorkload[] }
  | { readonly ok: false; readonly reason: IntakeFailure };
