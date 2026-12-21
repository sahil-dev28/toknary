import { isReportId } from "@/lib/db/report-id";

/**
 * Whether `/r/<id>` should be a 404. Runs before the page starts streaming,
 * because after that the status is already 200.
 */
export function reportExistsCheck(
  exists: (id: string) => Promise<boolean>,
): (id: string) => Promise<boolean> {
  // Reports are never deleted, so a yes stays true. Bounded by real reports.
  const known = new Set<string>();
  return async (id) => {
    if (!isReportId(id)) return false;
    if (known.has(id)) return true;
    try {
      const found = await exists(id);
      if (found) known.add(id);
      return found;
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown";
      console.error("Could not check the report", { message });
      return true;
    }
  };
}
