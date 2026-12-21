/** Lead options the browser and the server share. Safe to import anywhere. */

/** "report": send me this report. "price-drop": tell me when prices drop. */
export const LEAD_KINDS = ["report", "price-drop"] as const;
export type LeadKind = (typeof LEAD_KINDS)[number];

/** What the visitor spends on LLM APIs, in USD per month. */
export const SPEND_BANDS = ["under-1k", "1k-10k", "10k-50k", "over-50k"] as const;
export type SpendBand = (typeof SPEND_BANDS)[number];
