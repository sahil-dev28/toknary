import { describe, expect, it } from "vitest";

import { isReportId, newReportId } from "@/lib/db/report-id";

describe("report ids", () => {
  it("are valid and don't repeat", () => {
    const ids = Array.from({ length: 1000 }, newReportId);
    expect(ids.every(isReportId)).toBe(true);
    expect(new Set(ids).size).toBe(1000);
  });

  it.each(["", "short", "a".repeat(23), `${"a".repeat(21)}/`, `${"a".repeat(22)}\n`])(
    "rejects %j",
    (id) => {
      expect(isReportId(id)).toBe(false);
    },
  );
});
