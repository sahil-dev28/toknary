import { describe, expect, it, vi } from "vitest";

import { FAILURE_MESSAGES } from "@/lib/intake/messages";
import { requestIntake } from "@/lib/intake/request";

const answering = (response: () => Response) =>
  vi.fn<typeof globalThis.fetch>(async () => response());

const FAILED = { ok: false, reason: "failed" };

describe("requestIntake", () => {
  it("sends the text and returns the workloads", async () => {
    const body = { ok: true, workloads: [] };
    const fetch = answering(() => Response.json(body));
    expect(await requestIntake("a bot", fetch)).toEqual(body);
    expect(fetch.mock.calls[0][0]).toBe("/api/intake");
    expect(fetch.mock.calls[0][1]?.body).toBe(JSON.stringify({ text: "a bot" }));
  });

  it("passes on the server's reason", async () => {
    const body = { ok: false, reason: "region" };
    const fetch = answering(() => Response.json(body, { status: 451 }));
    expect(await requestIntake("a bot", fetch)).toEqual(body);
  });

  it.each([
    ["an HTML error page", () => new Response("<h1>504</h1>", { status: 504 })],
    ["JSON of another shape", () => Response.json({ hello: 1 })],
    ["a reason we don't know", () => Response.json({ ok: false, reason: "new" })],
    ["nothing at all", () => Response.json(null)],
  ])("falls back when the server sends %s", async (_, response) => {
    expect(await requestIntake("a bot", answering(response))).toEqual(FAILED);
  });

  it("falls back when the network is down", async () => {
    const fetch = vi.fn<typeof globalThis.fetch>().mockRejectedValue(new TypeError("offline"));
    expect(await requestIntake("a bot", fetch)).toEqual(FAILED);
  });
});

describe("FAILURE_MESSAGES", () => {
  it("always points to the form, unless the text itself can be fixed", () => {
    const { "bad-request": empty, "too-long": tooLong, ...others } = FAILURE_MESSAGES;
    expect(empty).not.toBe("");
    expect(tooLong).toContain("2,000");
    for (const message of Object.values(others)) expect(message).toContain("form below");
  });
});
