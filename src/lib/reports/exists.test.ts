import { describe, expect, it, vi } from "vitest";

import { reportExistsCheck } from "@/lib/reports/exists";

const ID = "a".repeat(22);

describe("reportExistsCheck", () => {
  it("answers no for an impossible id without asking the database", async () => {
    const exists = vi.fn(async () => true);
    expect(await reportExistsCheck(exists)("not-an-id")).toBe(false);
    expect(exists).not.toHaveBeenCalled();
  });

  // Reports are never deleted, so a yes can be remembered.
  it("remembers reports that exist, and asks again about missing ones", async () => {
    const exists = vi.fn(async (id: string) => id === ID);
    const check = reportExistsCheck(exists);
    expect(await check(ID)).toBe(true);
    expect(await check(ID)).toBe(true);
    expect(await check("b".repeat(22))).toBe(false);
    expect(await check("b".repeat(22))).toBe(false);
    expect(exists).toHaveBeenCalledTimes(3);
  });

  // The page itself can still show an error; a wrong 404 would be worse.
  it("says yes when the database can't answer", async () => {
    const check = reportExistsCheck(async () => Promise.reject(new Error("down")));
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await check(ID)).toBe(true);
  });
});
