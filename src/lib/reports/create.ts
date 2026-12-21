/** Everything `POST /api/reports` does, with its dependencies passed in. */

import { z } from "zod";

import type { ReportStore } from "@/lib/db/reports";
import { checkLimit, logError, readJson } from "@/lib/http";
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

export async function handleCreateReport(
  request: Request,
  { reports, limiter, today }: CreateReportDeps,
): Promise<Response> {
  if (!reports || !limiter) return fail("off");

  const { tooLarge, json } = await readJson(request, MAX_BODY_BYTES);
  if (tooLarge) return fail("too-large");
  const body = requestSchema.safeParse(json);
  if (!body.success) return fail("bad-request");

  const limit = await checkLimit(limiter, clientIp(request), "report");
  if (!limit.ok) {
    return fail(limit.reason, limit.reason === "rate-limited" ? limit.headers : undefined);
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
