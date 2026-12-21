import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { MAX_TEXT_LENGTH } from "@/lib/intake/contract";
import { handleIntake, type IntakeDeps } from "@/lib/intake/handler";
import { memoryRateLimiter } from "@/lib/limits/rate-limit";
import type { Reservation } from "@/lib/limits/spend-cap";

const field = <T>(value: T, source = "stated") => ({ value, source });

const WORKLOAD = {
  model: field("gpt-6.2-sol", "guessed"),
  requestsPerMonth: field(40_000),
  avgInputTokens: field(3_000, "guessed"),
  avgOutputTokens: field(300, "guessed"),
  task: field("chat"),
  requirement: field("good-enough", "guessed"),
  repeatedPrefixPercent: field(60, "guessed"),
  deferrablePercent: field(0, "guessed"),
  note: "GPT-4-class read as GPT-6.2 Sol.",
};

/** What the Gemini API would send back. Nothing here touches the network. */
function apiMessage({
  text = JSON.stringify({ workloads: [WORKLOAD] }),
  status = "completed",
} = {}) {
  return Response.json({
    id: "test",
    status,
    steps: [
      { type: "thought", signature: "abc" },
      { type: "model_output", content: [{ type: "text", text }] },
    ],
    usage: {
      total_input_tokens: 2_000_000,
      total_output_tokens: 600_000,
      total_thought_tokens: 400_000,
    },
  });
}

function setup(overrides: Partial<IntakeDeps> = {}) {
  const fetch = vi.fn<typeof globalThis.fetch>(async () => apiMessage());
  const settle = vi.fn(async () => {});
  const reserve = vi.fn(async (): Promise<Reservation | null> => ({ settle }));
  const spend = { reserve, settle };
  const deps: IntakeDeps = {
    apiKey: "test-key",
    limits: {
      limiter: memoryRateLimiter({ max: 5, windowMs: 1000 }),
      spend: { reserve },
    },
    fetch,
    timeoutMs: 1000,
    retryDelayMs: 1,
    ...overrides,
  };
  return { deps, fetch, spend };
}

function post(body: unknown, ip = "1.2.3.4", country?: string) {
  return new Request("http://localhost/api/intake", {
    method: "POST",
    headers: {
      "x-forwarded-for": ip,
      ...(country && { "x-vercel-ip-country": country }),
    },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

const REQUEST = { text: "A support bot, 40k chats a month." };

async function reasonFor(deps: IntakeDeps, body: unknown = REQUEST) {
  const response = await handleIntake(post(body), deps);
  return { status: response.status, body: await response.json() };
}

const failure = (status: number, reason: string) => ({
  status,
  body: { ok: false, reason },
});

beforeEach(() => void vi.spyOn(console, "error").mockImplementation(() => {}));
afterEach(() => void vi.restoreAllMocks());

describe("handleIntake", () => {
  it("returns the workloads the AI found", async () => {
    const { deps, fetch } = setup();
    const response = await handleIntake(post(REQUEST), deps);

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.ok).toBe(true);
    expect(body.workloads[0].values.requestsPerMonth).toBe("40,000");
    expect(body.workloads[0].guessed).toContain("model");

    const [url, init] = fetch.mock.calls[0];
    // The key travels in a header: URLs end up in logs.
    expect(String(url)).not.toContain("test-key");
    expect(new Headers(init?.headers).get("x-goog-api-key")).toBe("test-key");
    const sent = JSON.parse(String(init?.body));
    expect(sent.model).toBe("gemini-3.5-flash-lite");
    expect(sent.store).toBe(false);
    expect(sent.response_format.schema.properties).toHaveProperty("workloads");
    expect(sent.input).toContain(REQUEST.text);
  });

  it("reserves the highest possible cost first, then settles the real one", async () => {
    const { deps, spend } = setup();
    await handleIntake(post(REQUEST), deps);
    expect(spend.reserve).toHaveBeenCalledWith(expect.closeTo(0.018));
    // 2M tokens in at $0.30 + 1M out, thinking included, at $2.50.
    expect(spend.settle).toHaveBeenCalledWith(expect.closeTo(3.1));
  });

  it.each([undefined, ""])("is off without an API key (%j)", async (apiKey) => {
    const { deps, fetch } = setup({ apiKey });
    expect(await reasonFor(deps)).toEqual(failure(503, "off"));
    expect(fetch).not.toHaveBeenCalled();
  });

  it.each([
    ["not JSON", "hello", 400, "bad-request"],
    ["no text", {}, 400, "bad-request"],
    ["blank text", { text: "   " }, 400, "bad-request"],
    ["too much text", { text: "a".repeat(MAX_TEXT_LENGTH + 1) }, 413, "too-long"],
  ])("refuses a request with %s before calling the AI", async (_, body, status, reason) => {
    const { deps, fetch } = setup();
    expect(await reasonFor(deps, body)).toEqual(failure(status, reason));
    expect(fetch).not.toHaveBeenCalled();
  });

  it.each(["DE", "NO", "CH", "GB"])("never calls the AI for a visitor in %s", async (country) => {
    const { deps, fetch, spend } = setup();
    const response = await handleIntake(post(REQUEST, "1.2.3.4", country), deps);

    expect(response.status).toBe(451);
    expect(await response.json()).toEqual({ ok: false, reason: "region" });
    expect(fetch).not.toHaveBeenCalled();
    expect(spend.reserve).not.toHaveBeenCalled();
  });

  it("works in other countries, and when the country is unknown", async () => {
    const { deps } = setup();
    expect((await handleIntake(post(REQUEST, "1.2.3.4", "IN"), deps)).status).toBe(200);
    expect((await handleIntake(post(REQUEST), deps)).status).toBe(200);
  });

  it("limits requests per IP and says when to retry", async () => {
    const { fetch, spend, ...rest } = setup();
    const limiter = memoryRateLimiter({ max: 1, windowMs: 60_000, now: () => 0 });
    const deps = { ...rest.deps, limits: { limiter, spend } };
    await handleIntake(post(REQUEST), deps);
    const blocked = await handleIntake(post(REQUEST), deps);

    expect(blocked.status).toBe(429);
    expect(blocked.headers.get("retry-after")).toBe("60");
    expect(await blocked.json()).toEqual({ ok: false, reason: "rate-limited" });
    expect((await handleIntake(post(REQUEST, "5.6.7.8"), deps)).status).toBe(200);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("does not call the AI once the spend cap is reached", async () => {
    const { deps, fetch, spend } = setup();
    spend.reserve.mockResolvedValue(null);
    expect(await reasonFor(deps)).toEqual(failure(503, "spend-cap"));
    expect(fetch).not.toHaveBeenCalled();
  });

  it("gives up when the AI is too slow, and still counts a cost", async () => {
    const { deps, spend } = setup({
      timeoutMs: 20,
      fetch: (_, init) =>
        new Promise((_, reject) => {
          init?.signal?.addEventListener("abort", () => reject(init.signal?.reason));
        }),
    });
    expect(await reasonFor(deps)).toEqual(failure(504, "timeout"));
    expect(spend.settle).toHaveBeenCalledWith(expect.closeTo(0.018));
  });

  describe("when the limits can't be checked", () => {
    const down = async () => {
      throw new Error("no connection, command was: 1.2.3.4");
    };

    it("turns the AI off instead of calling it unchecked", async () => {
      const { deps, fetch, spend } = setup();
      const noLimiter = { ...deps, limits: { limiter: { check: down }, spend } };
      expect(await reasonFor(noLimiter)).toEqual(failure(503, "off"));

      spend.reserve.mockImplementation(down);
      expect(await reasonFor(deps)).toEqual(failure(503, "off"));
      expect(fetch).not.toHaveBeenCalled();
      // Upstash's errors repeat the command, which holds the IP address.
      expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain("1.2.3.4");
    });

    it("still returns the answer when only settling fails", async () => {
      const { deps, spend } = setup();
      spend.settle.mockImplementation(down);
      expect((await handleIntake(post(REQUEST), deps)).status).toBe(200);
    });
  });

  it("is off when no limits are set up", async () => {
    const { deps, fetch } = setup({ limits: null });
    expect(await reasonFor(deps)).toEqual(failure(503, "off"));
    expect(fetch).not.toHaveBeenCalled();
  });

  describe("when Gemini is overloaded (503)", () => {
    const overloaded = () =>
      Response.json({ error: { code: "service_unavailable" } }, { status: 503 });

    it("tries once more and counts both calls", async () => {
      const { deps, fetch, spend } = setup();
      fetch.mockImplementationOnce(async () => overloaded());

      expect((await handleIntake(post(REQUEST), deps)).status).toBe(200);
      expect(fetch).toHaveBeenCalledTimes(2);
      expect(spend.settle).toHaveBeenCalledTimes(2);
    });

    it("gives up after the second 503", async () => {
      const { deps, fetch, spend } = setup();
      fetch.mockImplementation(async () => overloaded());

      expect(await reasonFor(deps)).toEqual(failure(502, "failed"));
      expect(fetch).toHaveBeenCalledTimes(2);
      expect(spend.settle).toHaveBeenCalledTimes(2);
    });

    it("does not try again once the spend cap is reached", async () => {
      const { deps, fetch, spend } = setup();
      fetch.mockImplementation(async () => overloaded());
      spend.reserve.mockResolvedValueOnce({ settle: spend.settle }).mockResolvedValueOnce(null);

      expect(await reasonFor(deps)).toEqual(failure(503, "spend-cap"));
      expect(fetch).toHaveBeenCalledTimes(1);
    });

    it("waits no longer than the time limit for both calls together", async () => {
      const { deps, fetch } = setup({ timeoutMs: 20, retryDelayMs: 60_000 });
      fetch.mockImplementation(async () => overloaded());

      expect(await reasonFor(deps)).toEqual(failure(504, "timeout"));
      expect(fetch).toHaveBeenCalledTimes(1);
    });
  });

  it("refuses a huge body before reading it as JSON", async () => {
    const { deps, fetch } = setup();
    const huge = JSON.stringify({ text: "a".repeat(50_000) });
    expect(await reasonFor(deps, huge)).toEqual(failure(413, "too-long"));
    expect(fetch).not.toHaveBeenCalled();
  });

  it.each([400, 429, 500])("reports a %i from the AI as a failure, without retrying", async (status) => {
    const { deps, fetch } = setup();
    fetch.mockImplementation(async () => Response.json({ error: { code: status, message: "no" } }, { status }));
    expect(await reasonFor(deps)).toEqual(failure(502, "failed"));
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["a failed run", { status: "failed" }, 502, "failed"],
    ["a cut-off answer", { status: "incomplete" }, 502, "invalid"],
    ["text that is not JSON", { text: "Sure!" }, 502, "invalid"],
    ["no workloads", { text: '{"workloads":[]}' }, 422, "nothing-found"],
  ])("handles %s", async (_, message, status, reason) => {
    const { deps, fetch } = setup();
    fetch.mockImplementation(async () => apiMessage(message));
    expect(await reasonFor(deps)).toEqual(failure(status, reason));
  });

  it("never logs what the user wrote or the key", async () => {
    const { deps, fetch } = setup();
    fetch.mockImplementation(async () => Response.json({ error: { message: REQUEST.text } }, { status: 400 }));
    await handleIntake(post(REQUEST), deps);

    const logged = JSON.stringify(vi.mocked(console.error).mock.calls);
    expect(logged).not.toContain(REQUEST.text);
    expect(logged).not.toContain("test-key");
  });
});
