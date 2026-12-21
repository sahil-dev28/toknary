import { describe, expect, it, vi } from "vitest";

import type { ReportStore } from "@/lib/db/reports";
import { memoryRateLimiter } from "@/lib/limits/rate-limit";
import { handleCreateReport, MAX_BODY_BYTES, type CreateReportDeps } from "@/lib/reports/create";
import { exampleLine, parseWorkload } from "@/lib/workload/schema";

const ID = "a".repeat(22);

function lines() {
  const form = parseWorkload([exampleLine()]);
  if (!form.ok) throw new Error("The example must be valid");
  return form.lines;
}

function setup(overrides: Partial<CreateReportDeps> = {}) {
  const store = {
    exists: vi.fn<ReportStore["exists"]>(async () => true),
    create: vi.fn<ReportStore["create"]>(async () => ID),
    find: vi.fn<ReportStore["find"]>(async () => null),
  };
  const deps: CreateReportDeps = {
    reports: store,
    limiter: memoryRateLimiter({ max: 10, windowMs: 60_000 }),
    today: () => "2026-12-21",
    ...overrides,
  };
  return { deps, store };
}

const post = (body: unknown, ip = "1.2.3.4") =>
  new Request("http://localhost/api/reports", {
    method: "POST",
    headers: { "x-forwarded-for": ip },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });

async function send(deps: CreateReportDeps, body: unknown, ip?: string) {
  const response = await handleCreateReport(post(body, ip), deps);
  return { status: response.status, body: await response.json(), headers: response.headers };
}

describe("handleCreateReport", () => {
  it("saves the workloads with today's date and returns the link", async () => {
    const { deps, store } = setup();
    expect(await send(deps, { lines: lines() })).toMatchObject({
      status: 201,
      body: { ok: true, id: ID, path: `/r/${ID}` },
    });
    expect(store.create).toHaveBeenCalledWith(lines(), "2026-12-21");
  });

  // Totals are never accepted, so nobody can share a made-up saving.
  it("saves only the workloads, whatever else is sent", async () => {
    const { deps, store } = setup();
    const sent = lines().map((line) => ({ ...line, note: "Acme's support bot" }));
    await send(deps, { lines: sent, totals: { annualSavings: 1e9 }, madeOn: "2020-01-01" });
    expect(store.create).toHaveBeenCalledWith(lines(), "2026-12-21");
  });

  it.each([
    ["text that isn't JSON", "hello"],
    ["no workloads", { lines: [] }],
    ["a bad workload", { lines: [{ ...lines()[0], model: "gpt-2" }] }],
  ])("refuses %s", async (_, body) => {
    const { deps, store } = setup();
    expect(await send(deps, body)).toMatchObject({ status: 400, body: { ok: false, reason: "bad-request" } });
    expect(store.create).not.toHaveBeenCalled();
  });

  it("refuses a body that is too large before reading it as JSON", async () => {
    const { deps, store } = setup();
    const result = await send(deps, `{"lines":"${"a".repeat(MAX_BODY_BYTES)}"}`);
    expect(result).toMatchObject({ status: 413, body: { ok: false, reason: "too-large" } });
    expect(store.create).not.toHaveBeenCalled();
  });

  it("limits reports per IP and says when to retry", async () => {
    const { deps, store } = setup({
      limiter: memoryRateLimiter({ max: 1, windowMs: 60_000, now: () => 0 }),
    });
    await send(deps, { lines: lines() });
    const blocked = await send(deps, { lines: lines() });
    expect(blocked).toMatchObject({ status: 429, body: { ok: false, reason: "rate-limited" } });
    expect(blocked.headers.get("retry-after")).toBe("60");
    expect((await send(deps, { lines: lines() }, "5.6.7.8")).status).toBe(201);
    expect(store.create).toHaveBeenCalledTimes(2);
  });

  it.each([
    ["the database", { reports: null }],
    ["the rate limit", { limiter: null }],
  ])("is off when %s isn't set up", async (_, overrides) => {
    const { deps } = setup(overrides);
    expect(await send(deps, { lines: lines() })).toMatchObject({
      status: 503,
      body: { ok: false, reason: "off" },
    });
  });

  it("says so when the rate limit can't be checked", async () => {
    const { deps, store } = setup({
      limiter: { check: async () => Promise.reject(new Error("down")) },
    });
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect((await send(deps, { lines: lines() })).body).toEqual({ ok: false, reason: "off" });
    expect(store.create).not.toHaveBeenCalled();
  });

  it("reports a database failure without details", async () => {
    const { deps, store } = setup();
    store.create.mockRejectedValue(new Error("database error 42501"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await send(deps, { lines: lines() })).toMatchObject({
      status: 500,
      body: { ok: false, reason: "failed" },
    });
  });
});
