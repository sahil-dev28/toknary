import { dbError, type DbClient } from "@/lib/db/client";

/** "report": send me this report. "price-drop": tell me when prices drop. */
export const LEAD_KINDS = ["report", "price-drop"] as const;
export type LeadKind = (typeof LEAD_KINDS)[number];

/** What the visitor spends on LLM APIs, in USD per month. */
export const SPEND_BANDS = ["under-1k", "1k-10k", "10k-50k", "over-50k"] as const;
export type SpendBand = (typeof SPEND_BANDS)[number];

export interface Lead {
  readonly reportId: string;
  readonly kind: LeadKind;
  readonly email: string;
  readonly company: string | null;
  readonly role: string | null;
  readonly spendBand: SpendBand | null;
  readonly wantsCall: boolean;
}

/** Write-only: the server's database role isn't allowed to read leads. */
export interface LeadStore {
  save(lead: Lead): Promise<"saved" | "unknown-report">;
}

const FOREIGN_KEY_VIOLATION = "23503";

export function leadStore(db: DbClient): LeadStore {
  return {
    async save(lead) {
      const { error } = await db.from("leads").insert({
        report_id: lead.reportId,
        kind: lead.kind,
        email: lead.email,
        company: lead.company,
        role: lead.role,
        spend_band: lead.spendBand,
        wants_call: lead.wantsCall,
      });
      if (!error) return "saved";
      if (error.code === FOREIGN_KEY_VIOLATION) return "unknown-report";
      throw dbError("save the lead", error);
    },
  };
}
