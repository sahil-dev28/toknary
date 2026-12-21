import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { LeadStore } from "@/lib/db/leads";
import type { ReportStore } from "@/lib/db/reports";
import { handleCreateLead, type CreateLeadDeps } from "@/lib/leads/create";
import { memoryRateLimiter } from "@/lib/limits/rate-limit";
import { exampleLine, parseWorkload } from "@/lib/workload/schema";

const ID = "a".repeat(22);

function lines() {
  const form = parseWorkload([exampleLine()]);
  if (!form.ok) throw new Error("The example must be valid");
  return form.lines;
}

function setup(overrides: Partial<CreateLeadDeps> = {}) {
  const reports = {
    exists: vi.fn<ReportStore["exists"]>(async () => true),
    create: vi.fn<ReportStore["create"]>(),
    find: vi.fn<ReportStore["find"]>(async () => ({ lines: lines(), madeOn: "2026-12-21" })),
  };
  const leads = { save: vi.fn<LeadStore["save"]>(async () => "saved") };
  const send = vi.fn(async () => true);
  const deps: CreateLeadDeps = {
    reports,
    leads,
    ipLimiter: memoryRateLimiter({ max: 5, windowMs: 60_000 }),
    emailLimiter: memoryRateLimiter({ max: 3, windowMs: 60_000 }),
    send,
    siteUrl: new URL("https://toknary.example"),
    ...overrides,
  };
  return { deps, reports, leads, send };
}

const LEAD = { reportId: ID, kind: "report", email: " Visitor@Example.com " };

async function post(deps: CreateLeadDeps, body: unknown, ip = "1.2.3.4") {
  const response = await handleCreateLead(
    new Request("http://evil.example/api/leads", {
      method: "POST",
      headers: { "x-forwarded-for": ip, host: "evil.example" },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
    deps,
  );
  return { status: response.status, body: await response.json() };
}

beforeEach(() => void vi.spyOn(console, "error").mockImplementation(() => {}));
afterEach(() => void vi.restoreAllMocks());

describe("handleCreateLead", () => {
  it("saves the lead, then emails the link to the report", async () => {
    const { deps, leads, send } = setup();
    expect(await post(deps, { ...LEAD, company: "Example Ltd", spendBand: "1k-10k", wantsCall: true })).toEqual({
      status: 201,
      body: { ok: true, emailed: true, path: `/r/${ID}` },
    });
    expect(leads.save).toHaveBeenCalledWith({
      reportId: ID,
      kind: "report",
      email: "Visitor@Example.com",
      company: "Example Ltd",
      role: null,
      spendBand: "1k-10k",
      wantsCall: true,
    });
    const [message] = send.mock.calls[0] as unknown as [{ to: string; text: string }];
    expect(message.to).toBe("Visitor@Example.com");
    // Our own address, never the Host header a visitor sent.
    expect(message.text).toContain(`https://toknary.example/r/${ID}`);
    expect(message.text).not.toContain("evil.example");
  });

  it("keeps the lead when the email can't be sent, and says so", async () => {
    const { deps, leads, send } = setup();
    send.mockResolvedValue(false);
    expect(await post(deps, LEAD)).toEqual({
      status: 201,
      body: { ok: true, emailed: false, path: `/r/${ID}` },
    });
    expect(leads.save).toHaveBeenCalled();
  });

  it("saves the lead without trying when email isn't set up", async () => {
    const { deps, leads } = setup({ send: null });
    expect((await post(deps, LEAD)).body).toEqual({ ok: true, emailed: false, path: `/r/${ID}` });
    expect(leads.save).toHaveBeenCalled();
  });

  it("turns empty optional fields into nothing", async () => {
    const { deps, leads } = setup();
    await post(deps, { ...LEAD, kind: "price-drop", company: "  ", role: "" });
    expect(leads.save).toHaveBeenCalledWith(
      expect.objectContaining({ kind: "price-drop", company: null, role: null, spendBand: null, wantsCall: false }),
    );
  });

  it.each([
    ["not JSON", "hello"],
    ["a bad email", { ...LEAD, email: "not-an-email" }],
    ["a bad report id", { ...LEAD, reportId: "../x" }],
    ["an unknown kind", { ...LEAD, kind: "newsletter" }],
    ["an unknown spend band", { ...LEAD, spendBand: "lots" }],
    ["a long company name", { ...LEAD, company: "a".repeat(101) }],
  ])("refuses %s", async (_, body) => {
    const { deps, leads, send } = setup();
    expect(await post(deps, body)).toEqual({ status: 400, body: { ok: false, reason: "bad-request" } });
    expect(leads.save).not.toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
  });

  it("refuses a body that is too large", async () => {
    const { deps } = setup();
    expect((await post(deps, { ...LEAD, role: "a".repeat(20_000) })).status).toBe(413);
  });

  it("says when the report doesn't exist", async () => {
    const { deps, reports, leads } = setup();
    reports.find.mockResolvedValue(null);
    expect(await post(deps, LEAD)).toEqual({ status: 404, body: { ok: false, reason: "unknown-report" } });
    expect(leads.save).not.toHaveBeenCalled();
  });

  // Bots fill in every field. They get a normal answer, and nothing happens.
  it("quietly ignores a filled-in hidden field", async () => {
    const { deps, leads, send } = setup();
    expect((await post(deps, { ...LEAD, website: "http://spam.example" })).status).toBe(201);
    expect(leads.save).not.toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
  });

  it("limits requests per IP", async () => {
    const { deps } = setup({ ipLimiter: memoryRateLimiter({ max: 1, windowMs: 60_000 }) });
    await post(deps, LEAD);
    expect(await post(deps, { ...LEAD, email: "other@example.com" })).toEqual({
      status: 429,
      body: { ok: false, reason: "rate-limited" },
    });
  });

  // So nobody can flood someone else's inbox from many IP addresses.
  it("limits emails per address, whatever the case or IP", async () => {
    const { deps, send } = setup({ emailLimiter: memoryRateLimiter({ max: 1, windowMs: 60_000 }) });
    await post(deps, LEAD, "1.1.1.1");
    expect((await post(deps, { ...LEAD, email: "visitor@example.COM" }, "2.2.2.2")).status).toBe(429);
    expect(send).toHaveBeenCalledTimes(1);
  });

  // Otherwise anyone could use up someone else's daily emails with fake ids.
  it("doesn't count an email for a report that doesn't exist", async () => {
    const { deps, reports } = setup({ emailLimiter: memoryRateLimiter({ max: 1, windowMs: 60_000 }) });
    reports.find.mockResolvedValueOnce(null);
    expect((await post(deps, { ...LEAD, reportId: "b".repeat(22) })).status).toBe(404);
    expect((await post(deps, LEAD)).status).toBe(201);
  });

  it("never logs the visitor's IP address when a limit can't be checked", async () => {
    const down = { check: async () => Promise.reject(new Error("ERR, command was: [\"toknary:leads:1.2.3.4\"]")) };
    const { deps } = setup({ ipLimiter: down });
    expect((await post(deps, LEAD)).body).toEqual({ ok: false, reason: "off" });
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain("1.2.3.4");
  });

  it("never sends an email address to the rate limiter as it is", async () => {
    const check = vi.fn(async () => ({ allowed: true as const }));
    const { deps } = setup({ emailLimiter: { check } });
    await post(deps, LEAD);
    expect(JSON.stringify(check.mock.calls)).not.toMatch(/visitor/i);
  });

  it.each([
    ["the database", { leads: null }],
    ["the rate limit", { ipLimiter: null }],
  ])("is off when %s isn't set up", async (_, overrides) => {
    const { deps } = setup(overrides);
    expect(await post(deps, LEAD)).toEqual({ status: 503, body: { ok: false, reason: "off" } });
  });

  it("reports a database failure without details", async () => {
    const { deps, leads, send } = setup();
    leads.save.mockRejectedValue(new Error("database error 42501"));
    expect(await post(deps, LEAD)).toEqual({ status: 500, body: { ok: false, reason: "failed" } });
    expect(send).not.toHaveBeenCalled();
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toMatch(/visitor/i);
  });
});
