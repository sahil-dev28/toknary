/** The browser's side of `POST /api/intake`. */

import type { IntakeResponse } from "@/lib/intake/contract";
import { FAILURE_MESSAGES } from "@/lib/intake/messages";

/** Longer than the server may take, so its own answer normally comes first. */
const TIMEOUT_MS = 25_000;

const FAILED: IntakeResponse = { ok: false, reason: "failed" };

/** The host can answer with its own error page, so don't trust the shape. */
function isIntakeResponse(body: unknown): body is IntakeResponse {
  if (typeof body !== "object" || body === null || !("ok" in body)) return false;
  if (body.ok === true) return "workloads" in body && Array.isArray(body.workloads);
  return (
    "reason" in body &&
    typeof body.reason === "string" &&
    Object.hasOwn(FAILURE_MESSAGES, body.reason)
  );
}

/** Never throws: every problem comes back as a reason. */
export async function requestIntake(
  text: string,
  fetch: typeof globalThis.fetch = globalThis.fetch,
): Promise<IntakeResponse> {
  try {
    const response = await fetch("/api/intake", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const body: unknown = await response.json();
    return isIntakeResponse(body) ? body : FAILED;
  } catch {
    return FAILED;
  }
}
