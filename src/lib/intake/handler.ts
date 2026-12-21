/** Everything `POST /api/intake` does, with its dependencies passed in. */

import { z } from "zod";

import {
  MAX_TEXT_LENGTH,
  type IntakeFailure,
  type IntakeResponse,
} from "@/lib/intake/contract";
import { extractWorkloads, logLimitError } from "@/lib/intake/extract";
import { needsPaidTier } from "@/lib/intake/region";
import { readJson } from "@/lib/http";
import { clientIp } from "@/lib/limits/client-ip";
import type { IntakeLimits } from "@/lib/intake/setup";

export interface IntakeDeps {
  readonly apiKey: string | undefined;
  /** Null when there is no safe way to limit use: the AI is then off. */
  readonly limits: IntakeLimits | null;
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

export async function handleIntake(
  request: Request,
  { apiKey, limits, timeoutMs, retryDelayMs, fetch }: IntakeDeps,
): Promise<Response> {
  // 2,000 characters fit in 8 KB even when every one takes 4 bytes.
  const { tooLarge, json } = await readJson(request, 4 * MAX_TEXT_LENGTH);
  if (tooLarge) return fail("too-long");
  const body = requestSchema.safeParse(json);
  if (!body.success) return fail("bad-request");
  const { text } = body.data;
  if (text.length > MAX_TEXT_LENGTH) return fail("too-long");
  if (!apiKey || !limits) return fail("off");
  // Set by Vercel. Missing elsewhere, such as on localhost.
  if (needsPaidTier(request.headers.get("x-vercel-ip-country"))) {
    return fail("region");
  }

  const limit = await limits.limiter
    .check(clientIp(request))
    .catch((error: unknown) => {
      logLimitError("rate limit", error);
      return null;
    });
  if (!limit) return fail("off");
  if (!limit.allowed) {
    const seconds = Math.ceil(limit.retryAfterMs / 1000);
    return fail("rate-limited", { "Retry-After": String(seconds) });
  }

  return reply(
    await extractWorkloads(text, {
      apiKey,
      spend: limits.spend,
      timeoutMs,
      retryDelayMs,
      fetch,
    }),
  );
}
