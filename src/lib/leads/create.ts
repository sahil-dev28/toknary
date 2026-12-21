/** Everything `POST /api/leads` does, with its dependencies passed in. */

import { createHash } from "node:crypto";

import { z } from "zod";

import type { LeadStore } from "@/lib/db/leads";
import { LEAD_KINDS, SPEND_BANDS } from "@/lib/leads/fields";
import { isReportId } from "@/lib/db/report-id";
import type { ReportStore } from "@/lib/db/reports";
import { checkLimit, logError, readJson, type LimitCheck } from "@/lib/http";
import { reportEmail, type SendEmail } from "@/lib/leads/email";
import { clientIp } from "@/lib/limits/client-ip";
import type { RateLimiter } from "@/lib/limits/rate-limit";
import { viewReport } from "@/lib/reports/view";

export const MAX_BODY_BYTES = 4_000;

export type CreateLeadFailure =
  | "bad-request"
  | "too-large"
  | "rate-limited"
  | "unknown-report"
  /** The database or a rate limit isn't available. */
  | "off"
  | "failed";

export type CreateLeadResponse =
  | {
      readonly ok: true;
      /** False when the lead was saved but the email couldn't be sent. */
      readonly emailed: boolean;
      readonly path: string;
    }
  | { readonly ok: false; readonly reason: CreateLeadFailure };

export interface CreateLeadDeps {
  readonly reports: ReportStore | null;
  readonly leads: LeadStore | null;
  readonly ipLimiter: RateLimiter | null;
  /** Per address, so nobody can flood someone's inbox from many IPs. */
  readonly emailLimiter: RateLimiter | null;
  /** Null when email isn't set up: leads are still saved. */
  readonly send: SendEmail | null;
  /** Links in emails use this, never the request's Host header. */
  readonly siteUrl: URL;
}

const STATUS: Readonly<Record<CreateLeadFailure, number>> = {
  "bad-request": 400,
  "too-large": 413,
  "rate-limited": 429,
  "unknown-report": 404,
  off: 503,
  failed: 500,
};

/** Blank optional text counts as not given. */
const optionalText = z
  .string()
  .trim()
  .max(100)
  .nullish()
  .transform((text) => text || null);

const requestSchema = z.object({
  reportId: z.string().refine(isReportId),
  kind: z.enum(LEAD_KINDS),
  email: z.string().trim().max(254).pipe(z.email()),
  company: optionalText,
  role: optionalText,
  spendBand: z.enum(SPEND_BANDS).nullish().transform((band) => band ?? null),
  wantsCall: z.boolean().default(false),
  /** Hidden from people. Bots fill in every field. */
  website: z.string().max(500).optional(),
});

function reply(body: CreateLeadResponse, headers?: HeadersInit): Response {
  return Response.json(body, { status: body.ok ? 201 : STATUS[body.reason], headers });
}

const fail = (reason: CreateLeadFailure, headers?: HeadersInit) =>
  reply({ ok: false, reason }, headers);

const limitFailure = (limit: Exclude<LimitCheck, { ok: true }>) =>
  fail(limit.reason, limit.reason === "rate-limited" ? limit.headers : undefined);

/** The rate limit sees a hash, so addresses never sit in Redis. */
const emailKey = (email: string) =>
  createHash("sha256").update(email.toLowerCase()).digest("hex");

export async function handleCreateLead(
  request: Request,
  { reports, leads, ipLimiter, emailLimiter, send, siteUrl }: CreateLeadDeps,
): Promise<Response> {
  if (!reports || !leads || !ipLimiter || !emailLimiter) return fail("off");

  const { tooLarge, json } = await readJson(request, MAX_BODY_BYTES);
  if (tooLarge) return fail("too-large");
  const body = requestSchema.safeParse(json);
  if (!body.success) return fail("bad-request");
  const { website, ...lead } = body.data;
  const path = `/r/${lead.reportId}`;
  if (website) return reply({ ok: true, emailed: true, path });

  const ipLimit = await checkLimit(ipLimiter, clientIp(request), "lead");
  if (!ipLimit.ok) return limitFailure(ipLimit);

  let headline: string;
  try {
    const saved = await reports.find(lead.reportId);
    if (!saved) return fail("unknown-report");
    headline = viewReport(saved).report.headline;
  } catch (error) {
    logError("read the report", error);
    return fail("failed");
  }

  // Only for real reports, so fake ids can't use up someone's daily emails.
  const emailLimit = await checkLimit(emailLimiter, emailKey(lead.email), "email");
  if (!emailLimit.ok) return limitFailure(emailLimit);

  try {
    if ((await leads.save(lead)) === "unknown-report") return fail("unknown-report");
  } catch (error) {
    logError("save the lead", error);
    return fail("failed");
  }

  const link = new URL(path, siteUrl).href;
  const emailed = send
    ? await send({ to: lead.email, ...reportEmail({ kind: lead.kind, headline, link }) })
    : false;
  return reply({ ok: true, emailed, path });
}
