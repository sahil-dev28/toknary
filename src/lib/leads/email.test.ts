import { describe, expect, it, vi } from "vitest";

import { reportEmail, resendSender } from "@/lib/leads/email";

const LINK = "https://toknary.example/r/aaaaaaaaaaaaaaaaaaaaaa";

describe("reportEmail", () => {
  it("links to the report and repeats its headline", () => {
    const email = reportEmail({ kind: "report", headline: "You could save $3,337/month.", link: LINK });
    expect(email.subject).toBe("Your LLM cost report from Toknary");
    for (const body of [email.html, email.text]) {
      expect(body).toContain(LINK);
      expect(body).toContain("You could save $3,337/month.");
    }
  });

  it("confirms a price-drop signup without promising automatic alerts", () => {
    const email = reportEmail({ kind: "price-drop", headline: "Nothing to change.", link: LINK });
    expect(email.subject).toBe("Your price-drop request at Toknary");
    expect(email.text).toContain("We saved your request");
    expect(email.text).not.toMatch(/we will|we'll|automatic/i);
  });

  it("escapes HTML", () => {
    const email = reportEmail({ kind: "report", headline: "<b>x</b> & y", link: LINK });
    expect(email.html).toContain("&lt;b&gt;x&lt;/b&gt; &amp; y");
  });
});

describe("resendSender", () => {
  const MESSAGE = { to: "visitor@example.com", subject: "S", html: "<p>H</p>", text: "T" };

  it("sends through Resend's API with the test sender", async () => {
    const fetch = vi.fn<typeof globalThis.fetch>(async () => Response.json({ id: "1" }));
    expect(await resendSender("re_key", fetch)(MESSAGE)).toBe(true);

    const [url, init] = fetch.mock.calls[0];
    expect(url).toBe("https://api.resend.com/emails");
    expect(new Headers(init?.headers).get("authorization")).toBe("Bearer re_key");
    expect(JSON.parse(String(init?.body))).toEqual({
      from: "Toknary <onboarding@resend.dev>",
      to: ["visitor@example.com"],
      subject: "S",
      html: "<p>H</p>",
      text: "T",
    });
  });

  // Without a verified domain, Resend only delivers to the account owner (403).
  it("returns false when Resend refuses or can't be reached, without logging the address", async () => {
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    const refused = vi.fn<typeof globalThis.fetch>(async () =>
      Response.json({ message: "You can only send testing emails to your own email address (visitor@example.com)" }, { status: 403 }),
    );
    expect(await resendSender("re_key", refused)(MESSAGE)).toBe(false);
    const down = vi.fn<typeof globalThis.fetch>(async () => Promise.reject(new TypeError("fetch failed")));
    expect(await resendSender("re_key", down)(MESSAGE)).toBe(false);
    expect(JSON.stringify(errors.mock.calls)).not.toContain("visitor@example.com");
    errors.mockRestore();
  });
});
