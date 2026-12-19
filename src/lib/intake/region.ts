/**
 * Where the AI intake may run.
 *
 * Google's Gemini API terms: "You may use only Paid Services when making API
 * Clients available to users in the European Economic Area, Switzerland, or
 * the United Kingdom." We use the free tier, so the intake is off there.
 *
 * Terms: https://aistudio.google.com/docs/terms (effective 2026-03-23)
 * Countries: https://www.gov.uk/eu-eea
 * Both checked on 2026-12-19.
 */

// prettier-ignore
export const PAID_TIER_ONLY_COUNTRIES: ReadonlySet<string> = new Set([
  // EU
  "AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR",
  "HU", "IE", "IT", "LV", "LT", "LU", "MT", "NL", "PL", "PT", "RO", "SK",
  "SI", "ES", "SE",
  // Parts of France and Finland with their own code. Added to be safe, from
  // general knowledge: not in the sources above.
  "GF", "GP", "MQ", "YT", "RE", "MF", "AX",
  // Rest of the EEA
  "IS", "LI", "NO",
  "CH",
  "GB",
]);

/** `country` is a two-letter ISO code. Unknown counts as allowed. */
export function needsPaidTier(country: string | null): boolean {
  return country !== null && PAID_TIER_ONLY_COUNTRIES.has(country.toUpperCase());
}
