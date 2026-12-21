import { NextResponse, type NextRequest } from "next/server";

import { createDbClient } from "@/lib/db/client";
import { reportStore } from "@/lib/db/reports";
import { reportExistsCheck } from "@/lib/reports/exists";

const db = createDbClient({
  SUPABASE_URL: process.env.SUPABASE_URL,
  SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
});
const reportExists = db ? reportExistsCheck(reportStore(db).exists) : null;

/** Report pages and their preview images. */
export const config = {
  matcher: ["/r/:id", "/r/:id/opengraph-image", "/r/:id/twitter-image"],
};

/**
 * Pages stream, and streaming starts with a 200. So a missing report is
 * caught here, before the page starts, to answer with a real 404.
 */
export async function proxy(request: NextRequest) {
  const id = request.nextUrl.pathname.split("/")[2] ?? "";
  if (!reportExists || id === "sample" || (await reportExists(id))) {
    return NextResponse.next();
  }
  if (request.nextUrl.pathname.endsWith("-image")) {
    return new Response(null, { status: 404 });
  }
  // "sample" is the build-time example, which is always "not found".
  return NextResponse.rewrite(new URL("/r/sample", request.url), { status: 404 });
}
