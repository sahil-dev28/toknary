import "server-only";

import { cacheLife } from "next/cache";

import { createDbClient } from "@/lib/db/client";
import { reportStore, type SavedReport } from "@/lib/db/reports";

const db = createDbClient({
  SUPABASE_URL: process.env.SUPABASE_URL,
  SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
});

/**
 * A saved report never changes, so it is cached for as long as possible. The
 * page, its metadata and its preview image all read it.
 */
export async function loadReport(id: string): Promise<SavedReport | null> {
  "use cache";
  cacheLife("max");
  return db ? reportStore(db).find(id) : null;
}
