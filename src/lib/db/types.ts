/** The tables in `supabase/schema.sql`, as the Supabase client wants them. */

import type { LeadKind, SpendBand } from "@/lib/leads/fields";
import type { WorkloadLine } from "@/lib/engine";

// Type aliases, not interfaces: the client needs index signatures.
type ReportRow = {
  id: string;
  /** Unchecked: validate after reading. */
  lines: unknown;
  made_on: string;
  created_at: string;
};

type LeadRow = {
  id: string;
  report_id: string;
  kind: LeadKind;
  email: string;
  company: string | null;
  role: string | null;
  spend_band: SpendBand | null;
  wants_call: boolean;
  created_at: string;
};

export type Database = {
  public: {
    Tables: {
      reports: {
        Row: ReportRow;
        Insert: { id: string; lines: readonly WorkloadLine[]; made_on: string };
        Update: never;
        Relationships: [];
      };
      leads: {
        Row: LeadRow;
        Insert: Omit<LeadRow, "id" | "created_at">;
        Update: never;
        Relationships: [];
      };
    };
    Views: Record<never, never>;
    Functions: Record<never, never>;
  };
};
