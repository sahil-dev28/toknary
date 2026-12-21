import "server-only";

import { createClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/db/types";

export interface DbEnv {
  readonly SUPABASE_URL?: string;
  readonly SUPABASE_SERVICE_ROLE_KEY?: string;
}

const TIMEOUT_MS = 5000;

/** Null when Supabase isn't set up: saving and sharing are then off. */
export function createDbClient(
  { SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: key }: DbEnv,
  fetch: typeof globalThis.fetch = globalThis.fetch,
) {
  if (!url || !key) return null;
  return createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) =>
        fetch(input, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) }),
    },
  });
}

export type DbClient = NonNullable<ReturnType<typeof createDbClient>>;

/** Only the code: the database's message can repeat what a visitor typed. */
export function dbError(action: string, { code }: { readonly code: string }): Error {
  return new Error(`Could not ${action} (database error ${code || "unknown"})`);
}
