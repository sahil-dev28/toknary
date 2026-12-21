import { describe, expect, it, vi } from "vitest";

import { createDbClient } from "@/lib/db/client";
import { leadStore } from "@/lib/db/leads";
import { isReportId } from "@/lib/db/report-id";
import { reportStore } from "@/lib/db/reports";
import { exampleLine, parseWorkload } from "@/lib/workload/schema";

const ID = "a".repeat(22);

function exampleLines() {
  const form = parseWorkload([exampleLine()]);
  if (!form.ok) throw new Error("The example must be valid");
  return form.lines;
}

/** The real Supabase client, with the network replaced. */
function setup(status: number, body: unknown) {
  const fetch = vi.fn<typeof globalThis.fetch>(
    async () => new Response(body === null ? null : JSON.stringify(body), { status }),
  );
  const db = createDbClient(
    { SUPABASE_URL: "https://example.supabase.co", SUPABASE_SERVICE_ROLE_KEY: "secret" },
    fetch,
  );
  if (!db) throw new Error("The client must exist");
  const sent = () => {
    const [url, init] = fetch.mock.calls[0];
    return { url: new URL(String(url)), body: init?.body ? JSON.parse(String(init.body)) : null };
  };
  return { db, fetch, sent };
}

describe("createDbClient", () => {
  it("is null when Supabase isn't set up", () => {
    expect(createDbClient({})).toBeNull();
    expect(
      createDbClient({ SUPABASE_URL: "https://example.supabase.co", SUPABASE_SERVICE_ROLE_KEY: "" }),
    ).toBeNull();
  });

  // Supabase's client throws on a bad URL, which would break the whole route.
  it.each(["abcdefghijklmnopqrst", "example.supabase.co", "ftp://example.supabase.co"])(
    "is null for a URL it can't use (%s)",
    (url) => {
      vi.spyOn(console, "error").mockImplementation(() => {});
      expect(createDbClient({ SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: "key" })).toBeNull();
    },
  );
});

describe("reportStore", () => {
  it("saves the workloads and the date under a new id", async () => {
    const { db, sent } = setup(201, null);
    const id = await reportStore(db).create(exampleLines(), "2026-12-20");

    expect(isReportId(id)).toBe(true);
    expect(sent().url.pathname).toBe("/rest/v1/reports");
    expect(sent().body).toEqual({ id, lines: exampleLines(), made_on: "2026-12-20" });
  });

  it("reads a report back", async () => {
    const { db } = setup(200, [{ lines: exampleLines(), made_on: "2026-12-20" }]);
    expect(await reportStore(db).find(ID)).toEqual({
      lines: exampleLines(),
      madeOn: "2026-12-20",
    });
  });

  it("checks whether a report exists without reading it", async () => {
    const found = setup(200, [{ id: ID }]);
    expect(await reportStore(found.db).exists(ID)).toBe(true);
    expect(found.sent().url.searchParams.get("select")).toBe("id");
    expect(await reportStore(setup(200, []).db).exists(ID)).toBe(false);
    await expect(reportStore(setup(500, { code: "XX000" }).db).exists(ID)).rejects.toThrow();
  });

  it("returns null for an unknown report", async () => {
    const { db } = setup(200, []);
    expect(await reportStore(db).find(ID)).toBeNull();
  });

  it("doesn't ask the database about an impossible id", async () => {
    const { db, fetch } = setup(200, []);
    expect(await reportStore(db).find("../leads")).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
  });

  // "Not found" would be a lie when the database is the problem.
  it("throws when the database fails, or holds something unusable", async () => {
    const failing = setup(400, { code: "42501", message: "permission denied" });
    await expect(reportStore(failing.db).find(ID)).rejects.toThrow("42501");
    await expect(reportStore(failing.db).create(exampleLines(), "2026-12-20")).rejects.toThrow("42501");

    const broken = setup(200, [{ lines: [{ model: "gpt-2" }], made_on: "2026-12-20" }]);
    await expect(reportStore(broken.db).find(ID)).rejects.toThrow();
  });
});

describe("leadStore", () => {
  const LEAD = {
    reportId: ID,
    kind: "report",
    email: "visitor@example.com",
    company: "Example Ltd",
    role: null,
    spendBand: "1k-10k",
    wantsCall: true,
  } as const;

  it("saves a lead next to its report", async () => {
    const { db, sent } = setup(201, null);
    expect(await leadStore(db).save(LEAD)).toBe("saved");
    expect(sent().url.pathname).toBe("/rest/v1/leads");
    expect(sent().body).toEqual({
      report_id: ID,
      kind: "report",
      email: "visitor@example.com",
      company: "Example Ltd",
      role: null,
      spend_band: "1k-10k",
      wants_call: true,
    });
  });

  it("says when the report doesn't exist", async () => {
    const { db } = setup(409, { code: "23503", message: "violates foreign key" });
    expect(await leadStore(db).save(LEAD)).toBe("unknown-report");
  });

  it("never puts the email in an error", async () => {
    const { db } = setup(400, { code: "23514", message: "bad", details: LEAD.email });
    const error = await leadStore(db).save(LEAD).catch(String);
    expect(error).toContain("23514");
    expect(error).not.toContain(LEAD.email);
  });
});
