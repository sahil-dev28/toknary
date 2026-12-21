import { createDbClient } from "@/lib/db/client";
import { reportStore } from "@/lib/db/reports";
import { sharedRateLimiter } from "@/lib/limits/setup";
import { handleCreateReport } from "@/lib/reports/create";

const db = createDbClient({
  SUPABASE_URL: process.env.SUPABASE_URL,
  SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
});
const reports = db && reportStore(db);
const limiter = sharedRateLimiter(process.env, {
  name: "reports",
  max: 10,
  windowMs: 10 * 60 * 1000,
});

export async function POST(request: Request) {
  return handleCreateReport(request, {
    reports,
    limiter,
    // UTC, the same day the spend cap uses.
    today: () => new Date().toISOString().slice(0, 10),
  });
}
