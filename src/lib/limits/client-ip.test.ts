import { describe, expect, it } from "vitest";

import { clientIp } from "@/lib/limits/client-ip";

const request = (forwarded?: string) =>
  new Request("http://localhost/", {
    headers: forwarded === undefined ? {} : { "x-forwarded-for": forwarded },
  });

describe("clientIp", () => {
  it("takes the first address Vercel forwards", () => {
    expect(clientIp(request("1.2.3.4, 10.0.0.1"))).toBe("1.2.3.4");
  });

  it("groups requests without an address together", () => {
    expect(clientIp(request())).toBe("unknown");
    expect(clientIp(request(" "))).toBe("unknown");
  });
});
