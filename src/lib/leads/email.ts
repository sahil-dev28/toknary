/** The one email we send: a link to the visitor's report. */

import type { LeadKind } from "@/lib/leads/fields";

export interface EmailMessage {
  readonly to: string;
  readonly subject: string;
  readonly html: string;
  readonly text: string;
}

/** Resolves to false when the email wasn't sent. Never throws. */
export type SendEmail = (message: EmailMessage) => Promise<boolean>;

/**
 * Resend's shared test sender. Without a verified domain, Resend delivers only
 * to the address the account was opened with (see README, Decisions).
 */
const FROM = "Toknary <onboarding@resend.dev>";
const TIMEOUT_MS = 5000;

const escapeHtml = (text: string) =>
  text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

/** Holds nothing the visitor typed: only our headline and our link. */
export function reportEmail({
  kind,
  headline,
  link,
}: {
  readonly kind: LeadKind;
  readonly headline: string;
  readonly link: string;
}): Omit<EmailMessage, "to"> {
  const [subject, intro] =
    kind === "report"
      ? ["Your LLM cost report from Toknary", "Here is the report you asked us to send you."]
      : [
          "Your price-drop request at Toknary",
          "We saved your request to hear about price drops for this setup. Here is the report it belongs to.",
        ];
  const outro = "You get this email because this address was entered on Toknary. If that wasn't you, you can ignore it.";
  return {
    subject,
    text: `${intro}\n\n${headline}\n\n${link}\n\n${outro}\n`,
    html: [
      `<p>${escapeHtml(intro)}</p>`,
      `<p><strong>${escapeHtml(headline)}</strong></p>`,
      `<p><a href="${escapeHtml(link)}">Open your report</a><br>${escapeHtml(link)}</p>`,
      `<p style="color:#666">${escapeHtml(outro)}</p>`,
    ].join("\n"),
  };
}

export function resendSender(
  apiKey: string,
  fetch: typeof globalThis.fetch = globalThis.fetch,
): SendEmail {
  return async ({ to, subject, html, text }) => {
    try {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        signal: AbortSignal.timeout(TIMEOUT_MS),
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from: FROM, to: [to], subject, html, text }),
      });
      // Only the status: Resend's message can repeat the address.
      if (!response.ok) console.error("Could not send email", { status: response.status });
      return response.ok;
    } catch (error) {
      const name = error instanceof Error ? error.name : "Unknown";
      console.error("Could not send email", { name });
      return false;
    }
  };
}
