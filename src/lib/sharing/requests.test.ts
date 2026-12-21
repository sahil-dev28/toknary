import { describe, expect, it, vi } from "vitest";

import { requestLead, requestReport } from "@/lib/sharing/requests";
import { exampleLine, parseWorkload } from "@/lib/workload/schema";

function lines() {
  const form = parseWorkload([exampleLine()]);
  if (!form.ok) throw new Error("The example must be valid");
  return form.lines;
}

const answer = (body: unknown, status = 200) =>
  vi.fn<typeof globalThis.fetch>(async () => Response.json(body, { status }));

describe("requestReport", () => {
  it("sends the workloads and returns the new report", async () => {
    const fetch = answer({ ok: true, id: "a".repeat(22), path: "/r/x" }, 201);
    expect(await requestReport(lines(), fetch)).toEqual({ ok: true, id: "a".repeat(22), path: "/r/x" });
    const [url, init] = fetch.mock.calls[0];
    expect(url).toBe("/api/reports");
    expect(JSON.parse(String(init?.body))).toEqual({ lines: lines() });
  });

  it.each([
    ["the server's reason", answer({ ok: false, reason: "rate-limited" }, 429), "That's a lot of tries in a short time. Please wait a few minutes."],
    ["saving being off", answer({ ok: false, reason: "off" }, 503), "Saving isn't available right now. Please try again later."],
    ["an error page", vi.fn<typeof globalThis.fetch>(async () => new Response("<html>", { status: 500 })), "Something went wrong. Please try again."],
    ["no network", vi.fn<typeof globalThis.fetch>(async () => Promise.reject(new TypeError("offline"))), "Something went wrong. Please try again."],
  ])("turns %s into a message", async (_, fetch, message) => {
    expect(await requestReport(lines(), fetch)).toEqual({ ok: false, message });
  });
});

describe("requestLead", () => {
  const LEAD = { reportId: "a".repeat(22), kind: "report", email: "a@example.com", website: "" } as const;

  it("returns whether the email went out", async () => {
    const fetch = answer({ ok: true, emailed: false, path: "/r/x" }, 201);
    expect(await requestLead(LEAD, fetch)).toEqual({ ok: true, emailed: false, path: "/r/x" });
    expect(JSON.parse(String(fetch.mock.calls[0][1]?.body))).toEqual(LEAD);
  });

  it("asks for a call when the visitor wants one", async () => {
    const fetch = answer({ ok: true, emailed: true, path: "/r/x" }, 201);
    await requestLead({ ...LEAD, wantsCall: true }, fetch);
    expect(JSON.parse(String(fetch.mock.calls[0][1]?.body)).wantsCall).toBe(true);
  });

  it("explains a refused address", async () => {
    expect(await requestLead(LEAD, answer({ ok: false, reason: "bad-request" }, 400))).toEqual({
      ok: false,
      message: "Please check the email address.",
    });
  });
});
