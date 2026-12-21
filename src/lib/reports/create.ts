/** Everything `POST /api/reports` does, with its dependencies passed in. */

import { z } from "zod";

import type { ReportStore } from "@/lib/db/reports";
import type { IsoDate } from "@/lib/pricing/models";
import { clientIp } from "@/lib/limits/client-ip";
import type { RateLimiter } from "@/lib/limits/rate-limit";
import { workloadLinesSchema } from "@/lib/workload/line";

/** 20 workloads take about 6 KB. */
export const MAX_BODY_BYTES = 32_000;

export type CreateReportFailure =
  | "bad-request"
  | "too-large"
  | "rate-limited"
  /** The database or the rate limit isn't available. */
  | "off"
  | "failed";

export type CreateReportResponse =
  | { readonly ok: true; readonly id: string; readonly path: string }
  | { readonly ok: false; readonly reason: CreateReportFailure };

export interface CreateReportDeps {
  readonly reports: ReportStore | null;
  readonly limiter: RateLimiter | null;
  readonly today: () => IsoDate;
}

const STATUS: Readonly<Record<CreateReportFailure, number>> = {
  "bad-request": 400,
  "too-large": 413,
  "rate-limited": 429,
  off: 503,
  failed: 500,
};

/** Only the workloads: totals are always worked out again from them. */
const requestSchema = z.object({ lines: workloadLinesSchema });

const fail = (reason: CreateReportFailure, headers?: HeadersInit) =>
  Response.json({ ok: false, reason } satisfies CreateReportResponse, {
    status: STATUS[reason],
    headers,
  });

function logError(action: string, error: unknown) {
  // The message only: errors from our stores never hold what a visitor sent.
  const message = error instanceof Error ? error.message : "Unknown";
  console.error(`Could not ${action}`, { message });
}

export async function handleCreateReport(
  request: Request,
  { reports, limiter, today }: CreateReportDeps,
): Promise<Response> {
  if (!reports || !limiter) return fail("off");

  const text = await request.text().catch(() => "");
  if (new TextEncoder().encode(text).length > MAX_BODY_BYTES) {
    return fail("too-large");
  }
  let json: unknown = null;
  try {
    json = JSON.parse(text);
  } catch {
    // Handled below as a bad request.
  }
  const body = requestSchema.safeParse(json);
  if (!body.success) return fail("bad-request");

  const limit = await limiter.check(clientIp(request)).catch((error: unknown) => {
    logError("check the report rate limit", error);
    return null;
  });
  if (!limit) return fail("off");
  if (!limit.allowed) {
    const seconds = Math.ceil(limit.retryAfterMs / 1000);
    return fail("rate-limited", { "Retry-After": String(seconds) });
  }

  try {
    const id = await reports.create(body.data.lines, today());
    return Response.json(
      { ok: true, id, path: `/r/${id}` } satisfies CreateReportResponse,
      { status: 201 },
    );
  } catch (error) {
    logError("save the report", error);
    return fail("failed");
  }
}
