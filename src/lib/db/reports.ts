import { z } from "zod";

import { dbError, type DbClient } from "@/lib/db/client";
import { isReportId, newReportId } from "@/lib/db/report-id";
import type { WorkloadLine } from "@/lib/engine";
import type { IsoDate } from "@/lib/pricing/models";
import { workloadLinesSchema } from "@/lib/workload/line";

/** Inputs only. The costs are worked out again whenever it is shown. */
export interface SavedReport {
  readonly lines: readonly WorkloadLine[];
  /** The day it was made. Decides which prices apply. */
  readonly madeOn: IsoDate;
}

export interface ReportStore {
  /** Returns the new report's id. */
  create(lines: readonly WorkloadLine[], madeOn: IsoDate): Promise<string>;
  /** Cheap: reads only the id. Throws when the database fails. */
  exists(id: string): Promise<boolean>;
  /** Null when there is no such report. Throws when the database fails. */
  find(id: string): Promise<SavedReport | null>;
}

const rowSchema = z.object({
  lines: workloadLinesSchema,
  made_on: z.iso.date(),
});

export function reportStore(db: DbClient): ReportStore {
  return {
    async create(lines, madeOn) {
      const id = newReportId();
      const { error } = await db
        .from("reports")
        .insert({ id, lines, made_on: madeOn });
      if (error) throw dbError("save the report", error);
      return id;
    },

    async exists(id) {
      if (!isReportId(id)) return false;
      const { data, error } = await db
        .from("reports")
        .select("id")
        .eq("id", id)
        .maybeSingle();
      if (error) throw dbError("check the report", error);
      return data !== null;
    },

    async find(id) {
      if (!isReportId(id)) return null;
      const { data, error } = await db
        .from("reports")
        .select("lines, made_on")
        .eq("id", id)
        .maybeSingle();
      if (error) throw dbError("read the report", error);
      if (!data) return null;
      const { lines, made_on: madeOn } = rowSchema.parse(data);
      return { lines, madeOn };
    },
  };
}
