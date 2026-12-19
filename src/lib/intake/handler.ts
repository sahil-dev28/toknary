/** Everything `POST /api/intake` does, with its dependencies passed in. */

import { z } from "zod";

import {
  MAX_TEXT_LENGTH,
  type IntakeFailure,
  type IntakeResponse,
} from "@/lib/intake/contract";
import { extractWorkloads } from "@/lib/intake/extract";
import type { RateLimiter, SpendGuard } from "@/lib/intake/limits";
import { needsPaidTier } from "@/lib/intake/region";

export interface IntakeDeps {
  readonly apiKey: string | undefined;
  readonly limiter: RateLimiter;
  readonly spend: SpendGuard;
  /** For the whole AI step, a retry included. */
  readonly timeoutMs: number;
  readonly retryDelayMs: number;
  /** Replaced in tests. */
  readonly fetch?: typeof globalThis.fetch;
}

const STATUS: Readonly<Record<IntakeFailure, number>> = {
  "bad-request": 400,
  "too-long": 413,
  off: 503,
  region: 451,
  "rate-limited": 429,
  "spend-cap": 503,
  timeout: 504,
  failed: 502,
  invalid: 502,
  "nothing-found": 422,
};

const requestSchema = z.object({ text: z.string().trim().min(1) });

function reply(body: IntakeResponse, headers?: HeadersInit): Response {
  return Response.json(body, {
    status: body.ok ? 200 : STATUS[body.reason],
    headers,
  });
}

const fail = (reason: IntakeFailure, headers?: HeadersInit) =>
  reply({ ok: false, reason }, headers);

/** Vercel sets this header itself, so a visitor can't fake it there. */
function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  return forwarded?.split(",")[0].trim() || "unknown";
}

export async function handleIntake(
  request: Request,
  { apiKey, limiter, spend, timeoutMs, retryDelayMs, fetch }: IntakeDeps,
): Promise<Response> {
  const body = requestSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return fail("bad-request");
  const { text } = body.data;
  if (text.length > MAX_TEXT_LENGTH) return fail("too-long");
  if (!apiKey) return fail("off");
  // Set by Vercel. Missing elsewhere, such as on localhost.
  if (needsPaidTier(request.headers.get("x-vercel-ip-country"))) {
    return fail("region");
  }

  const limit = await limiter.check(clientIp(request));
  if (!limit.allowed) {
    const seconds = Math.ceil(limit.retryAfterMs / 1000);
    return fail("rate-limited", { "Retry-After": String(seconds) });
  }

  return reply(
    await extractWorkloads(text, {
      apiKey,
      spend,
      timeoutMs,
      retryDelayMs,
      fetch,
    }),
  );
}
