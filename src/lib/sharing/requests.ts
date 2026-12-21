/** The browser's side of saving a report and leaving an email. */

import type { LeadKind, SpendBand } from "@/lib/leads/fields";
import type { WorkloadLine } from "@/lib/engine";

const TIMEOUT_MS = 15_000;

const MESSAGES: Readonly<Record<string, string>> = {
  "rate-limited": "That's a lot of tries in a short time. Please wait a few minutes.",
  off: "Saving isn't available right now. Please try again later.",
  "bad-request": "Please check the email address.",
  "unknown-report": "We couldn't find this report. Please make it again.",
};
const FAILED = "Something went wrong. Please try again.";

export type Failure = { readonly ok: false; readonly message: string };

async function post<T>(
  url: string,
  body: unknown,
  isSuccess: (body: Record<string, unknown>) => boolean,
  fetch: typeof globalThis.fetch,
): Promise<T | Failure> {
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    // The host can answer with its own error page, so don't trust the shape.
    const answer: unknown = await response.json();
    if (typeof answer !== "object" || answer === null) throw new Error("No JSON");
    const record = answer as Record<string, unknown>;
    if (record.ok === true && isSuccess(record)) return answer as T;
    const reason = typeof record.reason === "string" ? record.reason : "";
    return { ok: false, message: MESSAGES[reason] ?? FAILED };
  } catch {
    return { ok: false, message: FAILED };
  }
}

export type SavedReportLink = { readonly ok: true; readonly id: string; readonly path: string };

/** Never throws. */
export function requestReport(
  lines: readonly WorkloadLine[],
  fetch: typeof globalThis.fetch = globalThis.fetch,
): Promise<SavedReportLink | Failure> {
  return post(
    "/api/reports",
    { lines },
    (body) => typeof body.id === "string" && typeof body.path === "string",
    fetch,
  );
}

export interface LeadRequest {
  readonly reportId: string;
  readonly kind: LeadKind;
  readonly email: string;
  readonly company?: string;
  readonly role?: string;
  readonly spendBand?: SpendBand | null;
  /** Asks Meterline for a call. */
  readonly wantsCall?: boolean;
  /** The hidden field for bots. */
  readonly website: string;
}

export type LeadSaved = { readonly ok: true; readonly emailed: boolean; readonly path: string };

/** Never throws. */
export function requestLead(
  lead: LeadRequest,
  fetch: typeof globalThis.fetch = globalThis.fetch,
): Promise<LeadSaved | Failure> {
  return post(
    "/api/leads",
    lead,
    (body) => typeof body.emailed === "boolean" && typeof body.path === "string",
    fetch,
  );
}
