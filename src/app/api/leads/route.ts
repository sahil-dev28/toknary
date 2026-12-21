import { createDbClient } from "@/lib/db/client";
import { leadStore } from "@/lib/db/leads";
import { reportStore } from "@/lib/db/reports";
import { handleCreateLead } from "@/lib/leads/create";
import { resendSender } from "@/lib/leads/email";
import { sharedRateLimiter } from "@/lib/limits/setup";
import { SITE_URL } from "@/lib/site-url";

const HOUR = 60 * 60 * 1000;

const db = createDbClient({
  SUPABASE_URL: process.env.SUPABASE_URL,
  SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
});
const resendKey = process.env.RESEND_API_KEY;

const deps = {
  reports: db && reportStore(db),
  leads: db && leadStore(db),
  ipLimiter: sharedRateLimiter(process.env, { name: "leads", max: 5, windowMs: HOUR }),
  emailLimiter: sharedRateLimiter(process.env, { name: "lead-email", max: 3, windowMs: 24 * HOUR }),
  send: resendKey ? resendSender(resendKey) : null,
  siteUrl: SITE_URL,
};

export async function POST(request: Request) {
  return handleCreateLead(request, deps);
}
